import { useEffect, useState } from "react";

import { livePath } from "@/env";
import { liveSessionOpen } from "@/lib/liveSession";
import { useReplayStore } from "@/stores/useReplayStore";
import { writeJson } from "./storage";

export function EntryGate() {
	const mode = useReplayStore((s) => s.mode);
	const sessionId = useReplayStore((s) => s.sessionId);
	const revealed = useReplayStore((s) => s.revealed);
	const status = useReplayStore((s) => s.status);
	const error = useReplayStore((s) => s.error);
	const loading = useReplayStore((s) => s.loadingProgress);
	const sessionStartMs = useReplayStore((s) => s.sessionStartMs);
	const reveal = useReplayStore((s) => s.reveal);
	const stopReplay = useReplayStore((s) => s.stopReplay);
	const [live, setLive] = useState<boolean | null>(null);

	useEffect(() => {
		if (mode !== "replay" || !sessionId) return;
		let cancelled = false;
		setLive(null);
		fetch(livePath("/api/current"), { cache: "no-store" })
			.then((res) => (res.ok ? res.json() : null))
			.then((state) => {
				if (!cancelled) setLive(liveSessionOpen(state));
			})
			.catch(() => {
				if (!cancelled) setLive(false);
			});
		return () => {
			cancelled = true;
		};
	}, [mode, sessionId]);

	if (mode !== "replay" || !sessionId || revealed) return null;

	const ready = status === "ready";
	const sessionKnown = sessionStartMs != null;

	return (
		<div className="entry-gate" role="dialog" aria-modal="true" aria-labelledby="entry-title">
			<form
				className="entry-card"
				onSubmit={(event) => {
					event.preventDefault();
				}}
			>
				<h2 id="entry-title">Open this session</h2>
				<p>Nothing is shown until you choose where to start.</p>
				{status === "loading" && <p className="entry-note">{loading ?? "Loading session…"}</p>}
				{status === "error" && <p className="entry-note">{error ?? "This session could not be loaded."}</p>}
				<div className="entry-options">
					{live && (
						<button
							type="button"
							onClick={() => {
								writeJson("f1a.transport", { mode: "live", sessionId });
								stopReplay();
							}}
						>
							Live
							<small>Watch the session that is on now</small>
						</button>
					)}
					<button type="button" disabled={!ready} onClick={() => reveal("data")}>
						Start of the data
						<small>First sample in the recording</small>
					</button>
					<button type="button" disabled={!ready || !sessionKnown} onClick={() => reveal("session")}>
						Start of the session
						<small>{ready && !sessionKnown ? "No session start in this recording" : "When the session clock starts"}</small>
					</button>
					<button type="button" disabled={!ready} onClick={() => reveal("end")}>
						End
						<small>Finished session</small>
					</button>
				</div>
			</form>
		</div>
	);
}
