import { parseTimeMs } from "./lapModel";
import { asArray } from "./merge";

const LAPPED = /^\+\d+ LAPS?$/i;

type GapStat = { TimeDiffToFastest?: string; TimeDifftoPositionAhead?: string };

export type GapSource = {
	GapToLeader?: string;
	TimeDiffToFastest?: string;
	TimeDiffToPositionAhead?: string;
	IntervalToPositionAhead?: { Value?: string };
	Stats?: GapStat[] | Record<string, GapStat> | null;
};

function filled(value: string | undefined): string | undefined {
	const text = value?.trim();
	return text ? text : undefined;
}

function statRow(stats: GapSource["Stats"], sessionPart: number | undefined): GapStat | undefined {
	const rows = asArray(stats);
	if (!rows.length) return undefined;
	const index = sessionPart && sessionPart > 0 ? Math.min(sessionPart - 1, rows.length - 1) : rows.length - 1;
	const current = rows[index];
	if (filled(current?.TimeDiffToFastest) || filled(current?.TimeDifftoPositionAhead)) return current;
	for (let i = rows.length - 1; i >= 0; i--) {
		if (filled(rows[i]?.TimeDiffToFastest) || filled(rows[i]?.TimeDifftoPositionAhead)) return rows[i];
	}
	return current;
}

/** Race gaps, or the qualifying/practice time difference when those fields are empty. */
export function timingGapText(line: GapSource, sessionPart?: number): { gap?: string; interval?: string } {
	const stat = statRow(line.Stats, sessionPart);
	return {
		gap: filled(line.GapToLeader) ?? filled(stat?.TimeDiffToFastest) ?? filled(line.TimeDiffToFastest),
		interval: filled(line.IntervalToPositionAhead?.Value) ?? filled(stat?.TimeDifftoPositionAhead) ?? filled(line.TimeDiffToPositionAhead),
	};
}

/** Whole laps behind the leader from a "+N LAP(S)" gap, else 0. */
export function lapsBehind(gapToLeader: string | undefined): number {
	const gap = gapToLeader?.trim() ?? "";
	return LAPPED.test(gap) ? Number.parseInt(gap.replace(/[^\d]/g, ""), 10) || 0 : 0;
}

export function gapToLeaderSeconds(position: number, gapToLeader: string | undefined, refLapSeconds: number): number | null {
	if (position === 1) return 0;
	const gap = gapToLeader?.trim() ?? "";
	const laps = LAPPED.exec(gap);
	if (laps) {
		const count = Number.parseInt(gap.replace(/[^\d]/g, ""), 10);
		return Number.isFinite(count) ? count * refLapSeconds : null;
	}
	const ms = parseTimeMs(gap);
	if (ms == null) return null;
	return ms / 1000;
}
