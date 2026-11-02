import { asArray, merge } from "@/lib/merge";
import { parseTimeMs } from "@/lib/lapModel";
import type { TimingDataDriver } from "@/types/state.type";

export type BestLapSector = {
	value: string;
	ms: number | null;
	status: number;
	overall: boolean;
	personal: boolean;
	segs: number[];
};

export type BestLapMark = {
	timeMs: number;
	lap: string;
	sectors: BestLapSector[];
	score: number;
};

const SUM_TOLERANCE_MS = 80;

export function isTimedSession(info: { Type?: string; Name?: string } | null | undefined): boolean {
	const type = info?.Type?.trim().toLowerCase() ?? "";
	const name = info?.Name?.trim().toLowerCase() ?? "";
	if (!type && !name) return false;
	if (type === "race" || type === "sprint") return false;
	if (name === "race" || name === "sprint") return false;
	return true;
}

function snapshot(driver: TimingDataDriver): { sectors: BestLapSector[]; score: number; lap: string } | null {
	const lap = driver.BestLapTime?.Value?.trim();
	const best = parseTimeMs(lap);
	if (!lap || best == null) return null;
	const raw = asArray(driver.Sectors).slice(0, 3);
	if (raw.length < 3) return null;
	const sectors: BestLapSector[] = raw.map((sector) => ({
		value: sector.Value,
		ms: parseTimeMs(sector.Value),
		status: sector.Status ?? 0,
		overall: !!sector.OverallFastest,
		personal: !!sector.PersonalFastest,
		segs: asArray(sector.Segments).map((segment) => segment.Status ?? 0),
	}));
	if (sectors.some((sector) => sector.ms == null)) return null;
	const sum = sectors.reduce((total, sector) => total + (sector.ms ?? 0), 0);
	if (Math.abs(sum - best) > SUM_TOLERANCE_MS) return null;
	const score = sectors.reduce((total, sector) => total + sector.segs.filter((status) => status > 0).length, 0);
	if (score === 0) return null;
	return { sectors, score, lap };
}

/** Keep the sector picture from the lap that matches the personal best, and ignore a later in-lap. */
export function noteBestLap(prev: BestLapMark | undefined, timeMs: number, driver: TimingDataDriver): BestLapMark | undefined {
	const next = snapshot(driver);
	if (!next) return prev;
	if (!prev || prev.lap !== next.lap) return { timeMs, ...next };
	if (next.score > prev.score) return { timeMs, ...next };
	return prev;
}

export function bestLapAt(marks: BestLapMark[] | undefined, timeMs: number): BestLapMark | undefined {
	if (!marks?.length) return undefined;
	let found: BestLapMark | undefined;
	for (const mark of marks) {
		if (mark.timeMs > timeMs) break;
		found = mark;
	}
	return found;
}

export function collectBestLaps(updates: { timeMs: number; topic: string; data: unknown }[]): Record<string, BestLapMark[]> {
	const state: Record<string, TimingDataDriver> = {};
	const marks: Record<string, BestLapMark[]> = {};
	for (const update of updates) {
		if (update.topic !== "TimingData" || !update.data || typeof update.data !== "object") continue;
		const lines = (update.data as { Lines?: Record<string, unknown> }).Lines;
		if (!lines) continue;
		for (const [key, patch] of Object.entries(lines)) {
			if (!patch || typeof patch !== "object") continue;
			const merged = merge(state[key] ?? {}, patch) as TimingDataDriver;
			state[key] = merged;
			const nr = merged.RacingNumber || key;
			const list = marks[nr] ?? [];
			const noted = noteBestLap(list[list.length - 1], update.timeMs, merged);
			if (noted && noted !== list[list.length - 1]) marks[nr] = [...list, noted];
		}
	}
	return marks;
}
