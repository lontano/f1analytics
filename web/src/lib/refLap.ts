import { parseTimeMs } from "./lapModel";

export function referenceLapSeconds(bestLapValues: (string | undefined)[]): number {
	let best: number | null = null;
	for (const value of bestLapValues) {
		const ms = parseTimeMs(value);
		if (ms == null) continue;
		const seconds = ms / 1000;
		if (best == null || seconds < best) best = seconds;
	}
	return best ?? 90;
}

/** Completed segments with Status !== 0, plus half a segment, over countSegments. */
export function leaderFractionFromSegments(completed: number, total: number): number {
	if (total <= 0) return 0;
	return (completed + 0.5) / total;
}
