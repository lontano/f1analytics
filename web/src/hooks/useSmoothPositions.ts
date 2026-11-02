"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useReferenceModel } from "@/hooks/useReferenceModel";
import { computePaceFactor, countSegments, parseTimeMs } from "@/lib/lapModel";
import { useDataStore } from "@/stores/useDataStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useSegmentWeightStore } from "@/stores/useSegmentWeightStore";
import type { Sector, TimingDataDriver } from "@/types/state.type";
import type { ReferenceModel } from "@/lib/lapModel";

export type SmoothPositionsResult = {
	/** Fractional segment index in [0, totalSegments); wraps continuously across the S/F line. */
	getSmoothedIndex: (driverNr: string) => number | null;
	delayMs: number;
	extraDelayMs: number;
	pageDelayMs: number;
	enabled: boolean;
};

const MIN_SEG_MS = 80;

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value));
}

function mod(value: number, n: number) {
	return ((value % n) + n) % n;
}

function currentSegmentIndex(sectors: Sector[]): number {
	const all = sectors.flatMap((s) => s.Segments ?? []);
	for (let i = all.length - 1; i >= 0; i--) {
		if ((all[i]?.Status ?? 0) !== 0) return i;
	}
	return 0;
}

function buildSectorRanges(sectors: Sector[]) {
	let segIdx = 0;
	return sectors.map((s) => {
		const start = segIdx;
		const len = s.Segments?.length ?? 0;
		segIdx += len;
		return { start, end: segIdx, len };
	});
}

function buildEstimatedSegmentDurationsMs(
	timingDriver: TimingDataDriver,
	refModel: ReferenceModel,
	sectorWeights: [number[] | null, number[] | null, number[] | null] | null | undefined,
) {
	const sectors = timingDriver.Sectors ?? [];
	const ranges = buildSectorRanges(sectors);
	const { factor } = computePaceFactor(timingDriver, refModel);
	const paceFactor = factor ?? 1;
	const fallbackPerSeg =
		refModel.lapMs !== null && countSegments(sectors) > 0
			? refModel.lapMs / Math.max(countSegments(sectors), 1)
			: 4000;

	const durations: number[] = [];

	for (let si = 0; si < Math.min(sectors.length, 3); si++) {
		const sector = sectors[si];
		const range = ranges[si];
		if (!range || range.len <= 0) continue;

		const liveMs = parseTimeMs(sector?.Value);
		const prevMs = parseTimeMs(sector?.PreviousValue);
		const refSectorMs = refModel.sectorMs[si];
		const sectorTotalMs =
			liveMs ??
			(refSectorMs !== null
				? refSectorMs * paceFactor
				: prevMs !== null
					? prevMs
					: Math.max(MIN_SEG_MS * range.len, fallbackPerSeg * range.len));

		const weights = sectorWeights?.[si];
		if (weights && weights.length === range.len) {
			for (let seg = 0; seg < range.len; seg++) {
				durations.push(Math.max(MIN_SEG_MS, (weights[seg] ?? 1 / range.len) * sectorTotalMs));
			}
		} else {
			const perSegMs = Math.max(MIN_SEG_MS, sectorTotalMs / range.len);
			for (let seg = 0; seg < range.len; seg++) {
				durations.push(perSegMs);
			}
		}
	}

	return durations;
}

/**
 * Lap-continuous fractional segment position (absolute index: lap * lapSegs + i) at wall time `t`,
 * interpolated between recorded crossings. Returns null without any crossing history.
 */
function fractionalAbs(
	trail: { abs: number; ms: number }[],
	durations: number[],
	lapSegs: number,
	t: number,
): number | null {
	if (trail.length === 0 || lapSegs <= 0) return null;

	const dur = (abs: number) => Math.max(MIN_SEG_MS, durations[mod(abs, lapSegs)] ?? MIN_SEG_MS);
	const gap = (from: number, to: number) => {
		let sum = 0;
		for (let a = from; a < to; a++) sum += dur(a);
		return sum;
	};

	const e = trail.map((x) => ({ ...x }));
	// Batched arrivals share a timestamp: the newest keeps it, earlier ones are spread backwards.
	for (let i = e.length - 2; i >= 0; i--) {
		if (e[i]!.ms >= e[i + 1]!.ms) e[i]!.ms = e[i + 1]!.ms - gap(e[i]!.abs, e[i + 1]!.abs);
	}

	if (t <= e[0]!.ms) return e[0]!.abs;

	let k = 0;
	for (let i = 1; i < e.length; i++) {
		if (e[i]!.ms <= t) k = i;
		else break;
	}

	const a = e[k]!;
	const b = e[k + 1];

	if (!b) return a.abs + clamp((t - a.ms) / dur(a.abs), 0, 1);

	const scale = (b.ms - a.ms) / gap(a.abs, b.abs);
	let rem = t - a.ms;
	for (let abs = a.abs; abs < b.abs; abs++) {
		const d = dur(abs) * scale;
		if (rem < d) return abs + rem / d;
		rem -= d;
	}
	return b.abs;
}

/**
 * When enabled, returns a function that yields a fractional segment index per driver
 * by interpolating between wall-clock mini-sector crossing times. The display lags
 * ~2 segments behind the (already page-delayed) timing data so there is always a
 * known next crossing to move towards. Crossings are tracked across laps, so cars
 * pass the S/F line without pausing.
 */
export function useSmoothPositions(
	enabled: boolean,
	totalSegments: number,
): SmoothPositionsResult {
	const refModel = useReferenceModel();
	const timingData = useDataStore((s) => s.state?.TimingData);
	const pageDelaySeconds = useSettingsStore((s) => s.delay);
	const drivers = useSegmentWeightStore((s) => s.drivers);
	const pageDelayMs = pageDelaySeconds * 1000;

	// Crossings are stamped when the page-delayed TimingData is applied, so the lag
	// is needed on top of the page delay.
	const delayMs = useMemo(() => {
		if (!enabled) return 0;
		if (refModel.lapMs != null && refModel.lapMs > 0 && totalSegments > 0) {
			return (refModel.lapMs / totalSegments) * 2;
		}
		return 6000;
	}, [enabled, refModel.lapMs, totalSegments]);
	const extraDelayMs = delayMs;

	const [renderNowMs, setRenderNowMs] = useState(() => Date.now());

	useEffect(() => {
		if (!enabled) return;
		let rafId: number;
		const tick = () => setRenderNowMs(Date.now());
		const loop = () => {
			tick();
			rafId = requestAnimationFrame(loop);
		};
		rafId = requestAnimationFrame(loop);
		const intervalId = setInterval(tick, 100);
		return () => {
			cancelAnimationFrame(rafId);
			clearInterval(intervalId);
		};
	}, [enabled]);

	const getSmoothedIndex = useCallback(
		(driverNr: string): number | null => {
			if (totalSegments < 2) return null;

			const driverState = drivers[driverNr];
			const timingDriver = timingData?.Lines?.[driverNr];
			if (!driverState || !timingDriver) return null;

			const sectors = timingDriver.Sectors ?? [];
			const lapSegs = driverState.total || countSegments(sectors) || totalSegments;
			const durations = buildEstimatedSegmentDurationsMs(timingDriver, refModel, driverState.sectorWeights);
			const abs = fractionalAbs(driverState.trail, durations, lapSegs, renderNowMs - extraDelayMs);

			const local = abs === null ? currentSegmentIndex(sectors) : mod(abs, lapSegs);
			return (local / lapSegs) * totalSegments;
		},
		[drivers, extraDelayMs, refModel, renderNowMs, timingData?.Lines, totalSegments],
	);

	return {
		getSmoothedIndex,
		delayMs,
		extraDelayMs,
		pageDelayMs,
		enabled,
	};
}
