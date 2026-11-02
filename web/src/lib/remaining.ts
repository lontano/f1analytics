type SessionClock = {
	Remaining?: string;
	Utc?: string;
	Extrapolating?: boolean;
} | null | undefined;

function parseHms(value: string): number | null {
	const match = /^(\d+):(\d{2}):(\d{2})$/.exec(value.trim());
	if (!match) return null;
	return (Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])) * 1000;
}

export function formatHms(ms: number): string {
	const total = Math.max(0, Math.floor(ms / 1000));
	const hh = Math.floor(total / 3600);
	const mm = Math.floor((total % 3600) / 60);
	const ss = total % 60;
	return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

/**
 * Remaining session time at an absolute instant.
 * The feed sends Remaining once, then sets Extrapolating and expects the client to count down from Utc.
 */
export function remainingText(clock: SessionClock, atUtcMs: number): string | null {
	const raw = clock?.Remaining?.trim();
	if (!raw) return null;
	if (!clock?.Extrapolating) return raw;
	const base = parseHms(raw);
	const utcMs = clock.Utc ? Date.parse(clock.Utc) : Number.NaN;
	if (base == null || !Number.isFinite(utcMs) || !Number.isFinite(atUtcMs)) return raw;
	return formatHms(base - (atUtcMs - utcMs));
}
