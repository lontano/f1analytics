type CurrentState = {
	SessionStatus?: { Status?: unknown };
	SessionInfo?: { Meeting?: { Name?: unknown } | null; Name?: unknown };
};

function asCurrent(state: unknown): CurrentState | null {
	if (!state || typeof state !== "object") return null;
	return state as CurrentState;
}

/** A timing snapshot is live once Formula 1 marks that named session Started. */
export function liveSessionOpen(state: unknown): boolean {
	const row = asCurrent(state);
	if (!row || row.SessionStatus?.Status !== "Started") return false;
	const info = row.SessionInfo;
	return Boolean(info?.Meeting || (typeof info?.Name === "string" && info.Name));
}

export type LiveSession = { title: string; name: string };

/** Meeting and session name for a live snapshot, or null when nothing is on. */
export function liveSession(state: unknown): LiveSession | null {
	if (!liveSessionOpen(state)) return null;
	const info = asCurrent(state)?.SessionInfo;
	const meeting = typeof info?.Meeting?.Name === "string" ? info.Meeting.Name : "";
	const name = typeof info?.Name === "string" ? info.Name : "";
	const sessionName = name || meeting || "Live session";
	const title = meeting && name ? `${meeting}: ${name}` : sessionName;
	return { title, name: sessionName };
}
