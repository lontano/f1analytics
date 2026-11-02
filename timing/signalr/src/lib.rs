use std::{collections::VecDeque, env, str::FromStr};

use futures::{SinkExt, Stream, StreamExt, stream};
use reqwest::{
    Url,
    header::{self, HeaderMap, HeaderValue},
};
use serde::Deserialize;
use serde_json::Value;
use tokio_tungstenite::tungstenite::{Message, client::IntoClientRequest, http::Request};
use tracing::{debug, error, info};
use uuid::Uuid;

const RECORD_SEP: char = '\u{1e}';

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NegotiateResponse {
    connection_token: String,
}

type WsStream =
    tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>;

pub struct SignalrClient {
    pub hub: String,
    stream: WsStream,
    inbox: VecDeque<Value>,
}

fn auth_header() -> Option<HeaderValue> {
    let token = env::var("F1_AUTH_TOKEN").ok()?;
    let token = token.trim();
    if token.is_empty() {
        return None;
    }
    let value = if token.to_ascii_lowercase().starts_with("bearer ") {
        token.to_string()
    } else {
        format!("Bearer {token}")
    };
    HeaderValue::from_str(&value).ok()
}

fn cookie_header(headers: &HeaderMap) -> Option<HeaderValue> {
    let mut parts = Vec::new();
    for value in headers.get_all(header::SET_COOKIE) {
        let Ok(text) = value.to_str() else {
            continue;
        };
        let pair = text.split(';').next().unwrap_or("").trim();
        if !pair.is_empty() {
            parts.push(pair.to_string());
        }
    }
    if parts.is_empty() {
        return None;
    }
    HeaderValue::from_str(&parts.join("; ")).ok()
}

fn host_of(url: &str) -> &str {
    url.split('/').next().filter(|part| !part.is_empty()).unwrap_or(url)
}

async fn negotiate(host: &str) -> Result<(String, Option<HeaderValue>), anyhow::Error> {
    let url = Url::parse_with_params(
        &format!("https://{host}/signalrcore/negotiate"),
        &[("negotiateVersion", "1")],
    )?;

    let client = reqwest::Client::new();
    let mut req = client.post(url);
    if let Some(auth) = auth_header() {
        req = req.header(header::AUTHORIZATION, auth);
    }
    req = req.header(header::USER_AGENT, "BestHTTP");

    let resp = req.send().await?;
    let status = resp.status();
    let headers = resp.headers().clone();
    let body = resp.text().await?;
    if !status.is_success() {
        let snippet: String = body.chars().take(180).collect();
        return Err(anyhow::anyhow!("signalr negotiate failed: {status} {snippet}"));
    }

    let parsed: NegotiateResponse = serde_json::from_str(&body).map_err(|err| {
        let snippet: String = body.chars().take(180).collect();
        anyhow::anyhow!("signalr negotiate body: {err}: {snippet}")
    })?;

    Ok((parsed.connection_token, cookie_header(&headers)))
}

pub async fn create_client(url: &str, hub: &str) -> Result<SignalrClient, anyhow::Error> {
    let host = host_of(url);
    let (token, cookie) = negotiate(host).await?;

    let ws_url = Url::parse_with_params(
        &format!("wss://{host}/signalrcore"),
        &[("id", token.as_str())],
    )?;

    let ws_url = match env::var_os("F1_DEV_URL") {
        Some(env_url) => Url::from_str(&env_url.into_string().unwrap())?,
        None => ws_url,
    };

    info!("connecting to {ws_url}");

    let mut req: Request<()> = ws_url.into_client_request()?;
    let headers = req.headers_mut();
    headers.insert(header::USER_AGENT, HeaderValue::from_static("BestHTTP"));
    if let Some(cookie) = cookie {
        headers.insert(header::COOKIE, cookie);
    }
    if let Some(auth) = auth_header() {
        headers.insert(header::AUTHORIZATION, auth);
    }

    let (stream, res) = tokio_tungstenite::connect_async(req).await?;
    debug!(?res, "ws connected");

    Ok(SignalrClient {
        hub: hub.to_string(),
        stream,
        inbox: VecDeque::new(),
    })
}

#[derive(Clone)]
pub struct UpdateArgs {
    pub topic: String,
    pub data: serde_json::Value,
    pub timestamp: String,
}

pub async fn subscribe(client: &mut SignalrClient, topics: &[&str]) -> Result<Value, anyhow::Error> {
    send_record(&mut client.stream, &serde_json::json!({ "protocol": "json", "version": 1 })).await?;

    loop {
        let record = next_record(client).await?;
        if record.get("error").is_some() {
            return Err(anyhow::anyhow!("signalr handshake: {record}"));
        }
        if record.get("type").is_none() {
            break;
        }
        client.inbox.push_back(record);
    }

    let invocation_id = Uuid::new_v4().to_string();
    send_record(
        &mut client.stream,
        &serde_json::json!({
            "type": 1,
            "target": "Subscribe",
            "arguments": [topics],
            "invocationId": invocation_id,
        }),
    )
    .await?;

    loop {
        let record = next_record(client).await?;
        let kind = record.get("type").and_then(Value::as_i64);
        if kind == Some(3) {
            let id = record.get("invocationId").and_then(Value::as_str);
            if id.is_some() && id != Some(invocation_id.as_str()) && env::var_os("F1_DEV_URL").is_none() {
                return Err(anyhow::anyhow!("signalr subscribe response id does not match"));
            }
            if let Some(error) = record.get("error").and_then(Value::as_str) {
                return Err(anyhow::anyhow!("signalr subscribe: {error}"));
            }
            return record
                .get("result")
                .cloned()
                .ok_or_else(|| anyhow::anyhow!("signalr subscribe returned no result"));
        }
        client.inbox.push_back(record);
    }
}

async fn send_record(stream: &mut WsStream, value: &Value) -> Result<(), anyhow::Error> {
    let text = format!("{value}{RECORD_SEP}");
    stream.send(Message::text(text)).await?;
    Ok(())
}

async fn next_record(client: &mut SignalrClient) -> Result<Value, anyhow::Error> {
    loop {
        if let Some(record) = client.inbox.pop_front() {
            match record.get("type").and_then(Value::as_i64) {
                Some(6) => {
                    send_record(&mut client.stream, &serde_json::json!({ "type": 6 })).await?;
                    continue;
                }
                Some(7) => {
                    let reason = record
                        .get("error")
                        .and_then(Value::as_str)
                        .unwrap_or("server closed the connection");
                    return Err(anyhow::anyhow!(reason.to_string()));
                }
                _ => return Ok(record),
            }
        }

        let message = client
            .stream
            .next()
            .await
            .ok_or_else(|| anyhow::anyhow!("signalr socket closed"))??;

        let Message::Text(text) = message else {
            continue;
        };

        for part in text.as_str().split(RECORD_SEP) {
            let part = part.trim();
            if part.is_empty() {
                continue;
            }
            client.inbox.push_back(serde_json::from_str(part)?);
        }
    }
}

fn updates_from_record(record: &Value) -> Option<Vec<UpdateArgs>> {
    if record.get("type").and_then(Value::as_i64) != Some(1) {
        return None;
    }
    if record.get("target").and_then(Value::as_str) != Some("feed") {
        return None;
    }
    let args = record.get("arguments")?.as_array()?;
    if args.len() < 2 || !args[0].is_string() {
        return None;
    }
    Some(vec![UpdateArgs {
        topic: args[0].as_str().unwrap_or("").to_string(),
        data: args[1].clone(),
        timestamp: args.get(2).and_then(Value::as_str).unwrap_or("").to_string(),
    }])
}

/// Listen to WebSocket messages and parse them into structured UpdateArgs.
pub fn listen(client: SignalrClient) -> impl Stream<Item = Vec<UpdateArgs>> + Unpin {
    let SignalrClient { stream, inbox, .. } = client;

    Box::pin(stream::unfold((stream, inbox), |(mut stream, mut inbox)| async move {
        loop {
            while let Some(record) = inbox.pop_front() {
                match record.get("type").and_then(Value::as_i64) {
                    Some(6) => {
                        if send_record(&mut stream, &serde_json::json!({ "type": 6 })).await.is_err() {
                            return None;
                        }
                    }
                    Some(7) => return None,
                    _ => {
                        if let Some(updates) = updates_from_record(&record) {
                            return Some((updates, (stream, inbox)));
                        }
                    }
                }
            }

            let message = match stream.next().await {
                Some(Ok(message)) => message,
                _ => return None,
            };

            let Message::Text(text) = message else {
                continue;
            };

            for part in text.as_str().split(RECORD_SEP) {
                let part = part.trim();
                if part.is_empty() {
                    continue;
                }
                match serde_json::from_str::<Value>(part) {
                    Ok(record) => inbox.push_back(record),
                    Err(err) => error!(?err, "failed to parse signalr record"),
                }
            }
        }
    }))
}

/// Listen to raw protocol records, one JSON object per item.
pub fn listen_raw(client: SignalrClient) -> impl Stream<Item = String> {
    listen(client).filter_map(|updates| async move {
        let mut lines = Vec::new();
        for update in updates {
            let record = serde_json::json!({
                "M": [{ "A": [update.topic, update.data, update.timestamp] }]
            });
            lines.push(record.to_string());
        }
        if lines.is_empty() {
            None
        } else {
            Some(lines.join("\n"))
        }
    })
}
