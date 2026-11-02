import type { RawSession } from "@/types/raw.type";

const ARCHIVE_ROOT = "/f1-static";
const ARCHIVE_PREFIX = "archive:";
const YEARS = [2026, 2025, 2024];

export type TimedUpdate = {
	timeMs: number;
	topic: string;
	data: unknown;
};

type StreamUpdate = {
	offsetMs: number;
	topic: string;
	data: unknown;
};

type FeedMeta = {
	KeyFramePath?: string;
	StreamPath?: string;
};

type ArchiveSession = {
	Key?: number;
	Type?: string;
	Name?: string;
	Path?: string;
	StartDate?: string;
	EndDate?: string;
};

type ArchiveMeeting = {
	Key?: number;
	Name?: string;
	OfficialName?: string;
	Location?: string;
	Country?: { Key?: number; Code?: string; Name?: string };
	Circuit?: { Key?: number; ShortName?: string };
	Sessions?: ArchiveSession[];
};

export type ArchiveYearIndex = {
	Meetings?: ArchiveMeeting[];
};

const CLOCK = /^(\d+):(\d{2}):(\d{2})\.(\d+)/;

export function isArchiveSessionId(id: string): boolean {
	return id.startsWith(ARCHIVE_PREFIX);
}

export function archivePathFromId(id: string): string {
	return id.slice(ARCHIVE_PREFIX.length).replace(/^\/+|\/+$/g, "");
}

export function archiveSessionId(path: string): string {
	return `${ARCHIVE_PREFIX}${path.replace(/^\/+|\/+$/g, "")}`;
}

export function normalizeTopic(topic: string): string {
	const trimmed = topic.trim();
	return trimmed.endsWith(".z") ? `${trimmed.slice(0, -2)}Z` : trimmed;
}

export function streamOffsetMs(prefix: string): number | null {
	const match = CLOCK.exec(prefix);
	if (!match) return null;
	const fraction = match[4].padEnd(3, "0").slice(0, 3);
	return ((Number(match[1]) * 60 + Number(match[2])) * 60 + Number(match[3])) * 1000 + Number(fraction);
}

export function parseJsonStream(text: string, topic: string): StreamUpdate[] {
	const normalized = normalizeTopic(topic);
	const out: StreamUpdate[] = [];
	for (const line of text.replace(/^\uFEFF/, "").split("\n")) {
		const trimmed = line.trim();
		if (!trimmed) continue;
		const match = CLOCK.exec(trimmed);
		if (!match) continue;
		const offsetMs = streamOffsetMs(match[0]);
		if (offsetMs == null) continue;
		try {
			out.push({ offsetMs, topic: normalized, data: JSON.parse(trimmed.slice(match[0].length)) });
		} catch {
			// A truncated archive line is skipped; the rest of the feed still loads.
		}
	}
	return out;
}

function firstUtc(value: unknown, depth = 0): number | null {
	if (depth > 5 || value == null) return null;
	if (Array.isArray(value)) {
		for (const item of value) {
			const found = firstUtc(item, depth + 1);
			if (found != null) return found;
		}
		return null;
	}
	if (typeof value !== "object") return null;
	const record = value as Record<string, unknown>;
	for (const key of ["Timestamp", "Utc"]) {
		if (typeof record[key] !== "string") continue;
		const ms = Date.parse(record[key]);
		if (Number.isFinite(ms)) return ms;
	}
	for (const child of Object.values(record)) {
		const found = firstUtc(child, depth + 1);
		if (found != null) return found;
	}
	return null;
}

function topLevelUtc(data: unknown): number | null {
	if (!data || typeof data !== "object" || Array.isArray(data)) return null;
	const utc = (data as { Utc?: unknown }).Utc;
	if (typeof utc !== "string") return null;
	const ms = Date.parse(utc);
	return Number.isFinite(ms) ? ms : null;
}

/** Recording origin. Prefer the live clock; a nested status time can predate the recording by hours. */
function recordingEpoch(updates: StreamUpdate[]): number | null {
	let heartbeat: number | null = null;
	for (const update of updates) {
		const utc = topLevelUtc(update.data);
		if (utc == null) continue;
		if (update.topic === "ExtrapolatedClock") return utc - update.offsetMs;
		if (update.topic === "Heartbeat" && heartbeat == null) heartbeat = utc - update.offsetMs;
	}
	if (heartbeat != null) return heartbeat;
	for (const update of updates) {
		const utc = firstUtc(update.data);
		if (utc == null) continue;
		return utc - update.offsetMs;
	}
	return null;
}

export function assignAbsoluteTimes(updates: StreamUpdate[], fallbackIso?: string | null): TimedUpdate[] {
	let epoch = recordingEpoch(updates);
	if (epoch == null) {
		const parsed = fallbackIso ? Date.parse(fallbackIso) : Number.NaN;
		epoch = Number.isFinite(parsed) ? parsed : 0;
	}
	return updates.map((update) => ({
		timeMs: epoch + update.offsetMs,
		topic: update.topic,
		data: update.data,
	}));
}

export function sessionsFromYear(year: number, index: ArchiveYearIndex): RawSession[] {
	const sessions: RawSession[] = [];
	for (const meeting of index.Meetings ?? []) {
		const meetingName = meeting.Name?.trim();
		if (!meetingName) continue;
		const label = meetingName.includes(String(year)) ? meetingName : `${meetingName} ${year}`;
		for (const session of meeting.Sessions ?? []) {
			if (!session.Path) continue;
			const start = session.StartDate ?? "";
			sessions.push({
				id: archiveSessionId(session.Path),
				createdAt: start,
				startedAt: start || null,
				endedAt: session.EndDate ?? null,
				meetingKey: meeting.Key ?? null,
				sessionKey: session.Key ?? null,
				sessionName: session.Name ?? session.Type ?? "Session",
				sessionType: session.Type ?? null,
				sessionPath: session.Path,
				startDate: start || null,
				endDate: session.EndDate ?? null,
				sessionInfo: {
					Meeting: {
						Name: label,
						OfficialName: meeting.OfficialName,
						Location: meeting.Location,
						Country: meeting.Country,
						Circuit: meeting.Circuit ?? (meeting.Location ? { ShortName: meeting.Location } : undefined),
					},
					Key: session.Key,
					Type: session.Type,
					Name: session.Name,
					StartDate: session.StartDate,
					EndDate: session.EndDate,
					Path: session.Path,
				},
			});
		}
	}
	return sessions;
}

async function fetchText(url: string): Promise<string> {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`${res.status} ${url}`);
	return (await res.text()).replace(/^\uFEFF/, "");
}

async function fetchJson<T>(url: string): Promise<T> {
	return JSON.parse(await fetchText(url)) as T;
}

async function eachLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
	let cursor = 0;
	const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (cursor < items.length) {
			const item = items[cursor];
			cursor += 1;
			await fn(item);
		}
	});
	await Promise.all(workers);
}

export async function fetchArchiveSessions(): Promise<RawSession[]> {
	const lists = await Promise.all(
		YEARS.map(async (year) => {
			try {
				const index = await fetchJson<ArchiveYearIndex>(`${ARCHIVE_ROOT}/${year}/Index.json`);
				return sessionsFromYear(year, index);
			} catch {
				return [];
			}
		}),
	);
	const sessions = lists.flat();
	if (!sessions.length) throw new Error("F1 archive returned no sessions");
	return sessions;
}

export async function loadArchiveSession(
	path: string,
	hooks: {
		onProgress: (message: string) => void;
		onFrames: (frames: Record<string, unknown>) => void;
	},
): Promise<{ updates: TimedUpdate[] }> {
	const clean = path.replace(/^\/+|\/+$/g, "");
	hooks.onProgress("Opening archive session…");
	const index = await fetchJson<{ Feeds?: Record<string, FeedMeta> }>(`${ARCHIVE_ROOT}/${clean}/Index.json`);
	const feeds = Object.entries(index.Feeds ?? {});
	if (!feeds.length) throw new Error("Archive session has no feeds");

	const frames: Record<string, unknown> = {};
	let framesDone = 0;
	hooks.onProgress("Reading the finished session…");
	await eachLimit(feeds, 6, async ([topic, meta]) => {
		framesDone += 1;
		hooks.onProgress(`Reading ${topic} (${framesDone}/${feeds.length})…`);
		if (!meta.KeyFramePath) return;
		try {
			frames[normalizeTopic(topic)] = await fetchJson(`${ARCHIVE_ROOT}/${clean}/${meta.KeyFramePath}`);
		} catch {
			// One missing keyframe should not hide the rest of the session.
		}
	});
	hooks.onFrames(frames);

	const streamed: StreamUpdate[] = [];
	let streamsDone = 0;
	await eachLimit(feeds, 4, async ([topic, meta]) => {
		streamsDone += 1;
		hooks.onProgress(`Reading ${topic} timeline (${streamsDone}/${feeds.length})…`);
		if (!meta.StreamPath) return;
		try {
			const text = await fetchText(`${ARCHIVE_ROOT}/${clean}/${meta.StreamPath}`);
			const parsed = parseJsonStream(text, topic);
			if (parsed.length) streamed.push(...parsed);
		} catch {
			// Keep the keyframe for this feed if the stream is missing.
		}
	});

	const start = typeof frames.SessionInfo === "object" && frames.SessionInfo && "StartDate" in frames.SessionInfo
		? String((frames.SessionInfo as { StartDate?: string }).StartDate ?? "")
		: null;
	const updates = assignAbsoluteTimes(streamed, start);
	updates.sort((a, b) => a.timeMs - b.timeMs);
	return { updates: thinTelemetry(updates) };
}

/** Car and position streams are dozens of samples a second. Keep two per second so scrubbing stays usable; the finished keyframe still has the final frame. */
export function thinTelemetry(updates: TimedUpdate[], stepMs = 500): TimedUpdate[] {
	const last = new Map<string, number>();
	return updates.filter((update) => {
		if (update.topic !== "CarDataZ" && update.topic !== "PositionZ") return true;
		const bucket = Math.floor(update.timeMs / stepMs);
		if (last.get(update.topic) === bucket) return false;
		last.set(update.topic, bucket);
		return true;
	});
}
