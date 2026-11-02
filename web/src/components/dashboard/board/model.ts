import { useEffect, useMemo } from "react";

import { asArray } from "@/lib/merge";
import { bestLapAt, isTimedSession, noteBestLap } from "@/lib/bestLapSectors";
import { countSegments, formatLapTimeMs, parseTimeMs } from "@/lib/lapModel";
import { gapToLeaderSeconds, lapsBehind, timingGapText } from "@/lib/gapSeconds";
import { resolvePlacement } from "@/lib/carPlacement";
import { useTrackPath } from "@/hooks/useTrackPath";
import { leaderFractionFromSegments, referenceLapSeconds } from "@/lib/refLap";
import { projectRejoin, type GapCar, type Rejoin } from "@/lib/pitProjection";
import { useDataStore } from "@/stores/useDataStore";
import { useReplayStore } from "@/stores/useReplayStore";
import type { GroupId, ScenarioKey } from "@/stores/useWorkbenchStore";

export const GROUP_COLOR: Record<GroupId, string> = {
	A: "var(--group-a)",
	B: "var(--group-b)",
	C: "var(--group-c)",
	D: "var(--group-d)",
	E: "var(--group-e)",
};

export const SCENARIOS: { key: ScenarioKey; label: string; short: string; color: string }[] = [
	{ key: "green", label: "Green flag", short: "green", color: "var(--color-accent)" },
	{ key: "sc", label: "Safety car", short: "SC", color: "var(--sector-slow)" },
	{ key: "vsc", label: "Virtual SC", short: "VSC", color: "var(--vsc)" },
];

export type BoardSector = {
	value: string;
	ms: number | null;
	status: number;
	overall: boolean;
	personal: boolean;
	segs: number[];
};

export type BoardCar = {
	nr: string;
	tla: string;
	first: string;
	last: string;
	team: string;
	color: string;
	pos: number;
	gapSeconds: number | null;
	gapText: string;
	intervalText: string;
	catching: boolean;
	inPit: boolean;
	sectors: BoardSector[];
	lastLap: string;
	lastOverall: boolean;
	lastPersonal: boolean;
	bestLap: string;
	fastest: boolean;
	gridPos?: number;
	laps: number;
	compound?: string;
	tireLaps: number;
	tireNew: boolean;
	stops: number;
	stints: { compound?: string; laps: string }[];
	drs: "pit" | "on" | "possible" | "off";
	gear: string;
	speedKmh: number | null;
	throttle: number;
	brake: boolean;
	/** Lap fraction from real X/Y (calibrated maps) or mini-sector progress; null without either. */
	fraction: number | null;
	lapsDown: number;
};

const dash = (value: string | undefined) => {
	const text = value?.trim();
	return text && text !== "-- ---" && text !== "-- -- ---" ? text : "—";
};

export function useBoard() {
	const drivers = useDataStore((s) => s.state?.DriverList);
	const timing = useDataStore((s) => s.state?.TimingData);
	const app = useDataStore((s) => s.state?.TimingAppData);
	const stats = useDataStore((s) => s.state?.TimingStats);
	const carsData = useDataStore((s) => s.carsData);
	const rawPositions = useDataStore((s) => s.positions);
	const { path, calibrated } = useTrackPath();
	const positions = calibrated && path ? rawPositions : null;
	const lapCount = useDataStore((s) => s.state?.LapCount);
	const sessionInfo = useDataStore((s) => s.state?.SessionInfo);
	const mode = useReplayStore((s) => s.mode);
	const currentMs = useReplayStore((s) => s.currentMs);
	const startTime = useReplayStore((s) => s.startTime);
	const bestLapMarks = useReplayStore((s) => s.bestLapMarks);
	const timed = isTimedSession(sessionInfo);

	useEffect(() => {
		if (mode !== "live" || !timing?.Lines) return;
		const now = Date.now();
		const prev = useReplayStore.getState().bestLapMarks;
		let next = prev;
		for (const line of Object.values(timing.Lines)) {
			const nr = line.RacingNumber;
			if (!nr) continue;
			const list = next[nr] ?? [];
			const noted = noteBestLap(list[list.length - 1], now, line);
			if (noted && noted !== list[list.length - 1]) {
				if (next === prev) next = { ...prev };
				next[nr] = [...list, noted];
			}
		}
		if (next !== prev) useReplayStore.getState().setBestLapMarks(next);
	}, [mode, timing]);

	return useMemo(() => {
		const lines = timing?.Lines ?? {};
		const bestValues = Object.values(lines).map((line) => line.BestLapTime?.Value);
		const refLap = referenceLapSeconds(bestValues);
		const sessionBest = [0, 1, 2].map((index) => {
			let min: number | null = null;
			for (const line of Object.values(stats?.Lines ?? {})) {
				const ms = parseTimeMs(line.BestSectors?.[index]?.Value);
				if (ms != null && (min == null || ms < min)) min = ms;
			}
			return min;
		});
		const playhead = mode === "live" ? Number.POSITIVE_INFINITY : startTime ? Date.parse(startTime) + currentMs : Number.NaN;
		const cars: BoardCar[] = Object.values(lines)
			.map((line) => {
				const driver = drivers?.[line.RacingNumber];
				const stints = asArray(app?.Lines?.[line.RacingNumber]?.Stints);
				const last = stints[stints.length - 1];
				const grid = Number.parseInt(app?.Lines?.[line.RacingNumber]?.GridPos ?? "", 10);
				const channels = carsData?.[line.RacingNumber]?.Channels;
				const pos = Number.parseInt(line.Position, 10);
				const place = Number.isFinite(pos) ? pos : 99;
				const gaps = timingGapText(line, timing?.SessionPart);
				const inPit = !!(line.InPit || line.PitOut);
				const remembered = timed && line.InPit ? bestLapAt(bestLapMarks[line.RacingNumber], playhead) : undefined;
				let drs: BoardCar["drs"] = "off";
				if (inPit) drs = "pit";
				else if ((channels?.["45"] ?? 0) > 9) drs = "on";
				else if (channels?.["45"] === 8) drs = "possible";
				return {
					nr: line.RacingNumber,
					tla: driver?.Tla ?? line.RacingNumber,
					first: driver?.FirstName ?? "",
					last: driver?.LastName ?? "",
					team: driver?.TeamName ?? "",
					color: driver?.TeamColour ? `#${driver.TeamColour}` : "var(--color-text-muted)",
					pos: place,
					gapSeconds: gapToLeaderSeconds(place, gaps.gap, refLap),
					gapText: place === 1 ? "" : dash(gaps.gap),
					intervalText: dash(gaps.interval),
					catching: !!line.IntervalToPositionAhead?.Catching,
					inPit,
					sectors: remembered
						? remembered.sectors
						: asArray(line.Sectors).slice(0, 3).map((sector) => ({
						value: dash(sector.Value),
						ms: parseTimeMs(sector.Value),
						status: sector.Status,
						overall: sector.OverallFastest,
						personal: sector.PersonalFastest,
						segs: asArray(sector.Segments).map((segment) => segment.Status),
					})),
					lastLap: dash(line.LastLapTime?.Value),
					lastOverall: !!line.LastLapTime?.OverallFastest,
					lastPersonal: !!line.LastLapTime?.PersonalFastest,
					bestLap: dash(line.BestLapTime?.Value),
					fastest: line.BestLapTime?.Position === 1,
					gridPos: Number.isFinite(grid) && grid > 0 ? grid : undefined,
					laps: line.NumberOfLaps ?? 0,
					compound: last?.Compound,
					tireLaps: last?.TotalLaps ?? 0,
					tireNew: last?.New === "TRUE",
					stops: Math.max(0, stints.length - 1),
					stints: stints.map((stint) => ({ compound: stint.Compound, laps: stint.TotalLaps != null ? `${stint.TotalLaps} L` : "—" })),
					drs,
					gear: channels ? String(channels["3"]) : "—",
					speedKmh: channels ? channels["2"] : null,
					throttle: channels?.["4"] ?? 0,
					brake: !!channels?.["5"],
					fraction: resolvePlacement(line.Sectors, positions?.[line.RacingNumber], path, calibrated)?.fraction ?? null,
					lapsDown: place === 1 ? 0 : lapsBehind(gaps.gap),
				};
			})
			.sort((a, b) => a.pos - b.pos);

		const leader = cars.find((car) => car.pos === 1) ?? cars[0];
		const leaderTiming = leader ? lines[leader.nr] : undefined;
		const sectors = asArray(leaderTiming?.Sectors);
		const total = countSegments(sectors);
		const completed = sectors.flatMap((sector) => asArray(sector.Segments)).filter((segment) => segment.Status !== 0).length;
		const leaderFraction = leaderFractionFromSegments(completed, total);

		const gapCars: GapCar[] = cars.map((car) => ({
			racingNumber: car.nr,
			position: car.pos,
			gapSeconds: car.gapSeconds,
			inPit: car.inPit,
		}));

		return { cars, sessionBest, refLap, leaderFraction, lapCount, meeting: sessionInfo?.Meeting, timed, gapCars, project: (car: BoardCar, loss: number): Rejoin | null => {
			const self = gapCars.find((item) => item.racingNumber === car.nr);
			return self ? projectRejoin(self, gapCars, loss) : null;
		} };
	}, [drivers, timing, app, stats, carsData, positions, path, calibrated, lapCount, sessionInfo, mode, currentMs, startTime, bestLapMarks, timed]);
}

export function formatSectorBest(ms: number | null): string {
	if (ms == null) return "—";
	return formatLapTimeMs(ms);
}

export function formatDelta(value: number | null, best: number | null): string {
	if (value == null || best == null) return "—";
	const delta = (value - best) / 1000;
	return `${delta >= 0 ? "+" : ""}${delta.toFixed(3)}`;
}

export function drsStyle(drs: BoardCar["drs"]): { label: string; color: string } {
	if (drs === "pit") return { label: "PIT", color: "var(--pit)" };
	if (drs === "on") return { label: "DRS", color: "var(--sector-personal)" };
	if (drs === "possible") return { label: "DRS", color: "var(--color-text-muted)" };
	return { label: "DRS", color: "var(--color-disabled)" };
}

export function lapColor(overall: boolean, personal: boolean): string {
	if (overall) return "var(--sector-best)";
	if (personal) return "var(--sector-personal)";
	return "var(--color-text)";
}

export function placesColor(lost: number): string {
	if (lost <= 0) return "var(--color-text)";
	if (lost <= 2) return "var(--color-pill-text)";
	return "var(--color-text-secondary)";
}
