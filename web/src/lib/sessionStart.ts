type SessionClock = { StartDate?: string; GmtOffset?: string } | null | undefined;

/** Milliseconds to add to UTC to get the circuit's local clock. `03:00:00` is UTC+3. */
export function gmtOffsetMs(offset: string | null | undefined): number {
	if (!offset) return 0;
	const trimmed = offset.trim();
	const negative = trimmed.startsWith("-");
	const [hh = "0", mm = "0", ss = "0"] = trimmed.replace(/^[+-]/, "").split(":");
	const ms = (Number(hh) * 3600 + Number(mm) * 60 + Number(ss)) * 1000;
	if (!Number.isFinite(ms)) return 0;
	return negative ? -ms : ms;
}

/** UTC instant shifted so its UTC fields read as the circuit's wall clock. */
export function circuitInstantMs(utcMs: number, offset: string | null | undefined): number {
	return utcMs + gmtOffsetMs(offset);
}

export function startInstantMs(info: SessionClock): number | null {
	const raw = info?.StartDate?.trim();
	if (!raw) return null;
	if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(raw)) {
		const ms = Date.parse(raw);
		return Number.isFinite(ms) ? ms : null;
	}
	const offset = (info?.GmtOffset ?? "00:00:00").trim();
	const negative = offset.startsWith("-");
	const [hh = "0", mm = "0"] = offset.replace(/^[+-]/, "").split(":");
	const sign = negative ? "-" : "+";
	const ms = Date.parse(`${raw}${sign}${hh.padStart(2, "0")}:${mm.padStart(2, "0")}`);
	return Number.isFinite(ms) ? ms : null;
}

/** Milliseconds from the start of the recording to the official session start, when that instant is inside the recording. */
export function sessionStartOffsetMs(info: SessionClock, originMs: number, durationMs: number, startedAtMs: number | null): number | null {
	const abs = startInstantMs(info);
	if (abs != null) {
		const rel = abs - originMs;
		if (rel >= -2_000 && rel <= durationMs + 2_000) return Math.min(durationMs, Math.max(0, rel));
	}
	if (startedAtMs == null) return null;
	const rel = startedAtMs - originMs;
	if (rel < 0 || rel > durationMs) return null;
	return rel;
}
