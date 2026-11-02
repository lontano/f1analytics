"use client";

import { useMemo, useRef } from "react";
import { motion } from "motion/react";

import Map from "@/components/dashboard/Map";
import SectorPanel from "@/components/dashboard/SectorPanel";
import { TrackRing, carFraction } from "@/components/dashboard/TrackRing";
import { DriverCell } from "@/components/workbench/DriverCell";
import { ResizeHandle } from "@/components/workbench/ResizeHandle";
import { Switch } from "@/components/workbench/Switch";
import { trackFraction } from "@/lib/trackFraction";
import { countSegments, estimateCurrentLap, formatLapTimeMs } from "@/lib/lapModel";
import { useReferenceModel } from "@/hooks/useReferenceModel";
import { asArray } from "@/lib/merge";
import { useSmoothPositions } from "@/hooks/useSmoothPositions";
import { useDataStore } from "@/stores/useDataStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useWorkbenchStore } from "@/stores/useWorkbenchStore";
import { useTabControls } from "@/shell/tabControls";

import { drsStyle, lapColor, useBoard } from "@/components/dashboard/board/model";

const GHOSTS = [
	{ key: "green" as const, label: "Green", color: "var(--color-accent)" },
	{ key: "sc" as const, label: "SC", color: "var(--sector-slow)" },
	{ key: "vsc" as const, label: "VSC", color: "var(--vsc)" },
];

export default function TrackMap() {
	const controls = useMemo(() => <TrackControls />, []);
	useTabControls("track-map", controls);
	const board = useBoard();
	const refModel = useReferenceModel();
	const focus = useWorkbenchStore((s) => s.focusDriver);
	const setFocus = useWorkbenchStore((s) => s.setFocusDriver);
	const circleHeight = useWorkbenchStore((s) => s.circleHeight);
	const setCircle = useWorkbenchStore((s) => s.setCircleHeight);
	const resetCircle = useWorkbenchStore((s) => s.resetCircleHeight);
	const sectorsPanel = useWorkbenchStore((s) => s.sectorsPanel);
	const pitGhosts = useWorkbenchStore((s) => s.pitGhosts);
	const pit = useWorkbenchStore((s) => s.pit);
	const smoothOn = useSettingsStore((s) => s.smoothPositions);
	const headers = useSettingsStore((s) => s.tableHeaders);
	const showEst = useSettingsStore((s) => s.showEstimatedLap);
	const favorites = useSettingsStore((s) => s.favoriteDrivers);
	const timing = useDataStore((s) => s.state?.TimingData);
	const stats = useDataStore((s) => s.state?.TimingStats);
	const leader = board.cars.find((car) => car.pos === 1) ?? board.cars[0];
	const leaderTiming = leader ? timing?.Lines[leader.nr] : undefined;
	const total = countSegments(asArray(leaderTiming?.Sectors));
	const smooth = useSmoothPositions(smoothOn, total);
	const selected = board.cars.find((car) => car.nr === focus) ?? leader;
	const h0 = useRef(circleHeight);
	const placed = board.cars.map((car) => ({ car, ...carFraction(car, board.leaderFraction, board.refLap, smooth.enabled ? smooth.getSmoothedIndex(car.nr) : null, total) }));
	const ghosts = !pitGhosts || !selected ? [] : GHOSTS.filter((ghost) => pit.scenarios[ghost.key].show).flatMap((ghost) => {
		const rejoin = board.project(selected, pit.scenarios[ghost.key].loss);
		if (!rejoin) return [];
		const base = placed.find((item) => item.car.nr === selected.nr);
		const at = base
			? { fraction: ((((base.fraction - pit.scenarios[ghost.key].loss / board.refLap) % 1) + 1) % 1), lapsDown: 0 }
			: trackFraction(board.leaderFraction, (selected.gapSeconds ?? 0) + pit.scenarios[ghost.key].loss, board.refLap);
		return [{ ...ghost, ...at, rejoin }];
	});
	const cols = `20px 74px 34px 28px 72px 72px 72px 72px${showEst ? " 72px" : ""}`;

	return (
		<div className="tmap" style={{ gridTemplateColumns: sectorsPanel ? "560px minmax(0,1fr) 330px" : "560px minmax(0,1fr)" }}>
			<div className="wb-panel">
				<div className="wb-panel-h"><h3>Running order</h3><span className="dash-muted">Click a driver to follow</span></div>
				<motion.div className="dash-rows" layoutScroll>
					{headers && (
						<div className="dash-head" style={{ gridTemplateColumns: cols }}>
							<span className="r">P</span><span>Driver</span><span>DRS</span><span className="r">+/−</span><span className="r">Interval</span><span className="r">Leader</span><span className="r">Last</span><span className="r">Best</span>
							{showEst && <span className="r">Est.</span>}
						</div>
					)}
					{board.cars.map((car, index) => {
						const change = car.gridPos ? car.gridPos - car.pos : undefined;
						const drs = drsStyle(car.drs);
						const on = car.nr === selected?.nr;
						const rings = [on ? "inset 0 0 0 1px var(--color-text-muted)" : car.fastest ? "inset 2px 0 0 var(--sector-best)" : "", favorites.includes(car.nr) ? "inset 3px 0 0 var(--sector-personal)" : ""].filter(Boolean);
						return (
							<motion.div layout="position" transition={{ layout: { duration: 0.45, ease: "easeOut" } }} key={car.nr} className="dash-row" style={{ gridTemplateColumns: cols, height: 30, background: on ? "var(--color-row-selected)" : `color-mix(in srgb, ${car.color} ${index % 2 ? 7 : 11}%, transparent)`, boxShadow: rings.join(", ") || "none", ["--team" as string]: car.color }} onClick={() => setFocus(car.nr)}>
								<span className="r pos">{car.pos}</span>
								<DriverCell color={car.color} tla={car.tla} number={car.nr} />
								<span className={drs.label === "PIT" ? "dash-drs pit" : "dash-drs"} style={drs.label === "PIT" ? undefined : { borderColor: drs.color, color: drs.color }}>{drs.label}</span>
								<span className="r" style={{ color: change && change > 0 ? "var(--sector-personal)" : change && change < 0 ? "var(--color-danger)" : "var(--color-text-muted)" }}>{change === undefined ? `${car.laps}L` : change > 0 ? `+${change}` : change < 0 ? String(change) : "-"}</span>
								<span className="r" style={{ color: car.pos !== 1 && car.catching ? "var(--sector-personal)" : undefined }}>{car.pos === 1 ? `LAP ${board.lapCount?.CurrentLap ?? "—"}` : car.intervalText}</span>
								<span className="r">{car.pos === 1 ? "" : car.gapText}</span>
								<span className="r" style={{ color: lapColor(car.lastOverall, car.lastPersonal) }}>{car.lastLap}</span>
								<span className="r" style={{ color: car.fastest ? "var(--sector-best)" : "var(--color-text-muted)" }}>{car.bestLap}</span>
								{showEst && <span className="r est">{(() => { const ms = estimateCurrentLap(timing?.Lines[car.nr] ?? null, refModel).ms; return ms != null ? formatLapTimeMs(ms) : "—"; })()}</span>}
							</motion.div>
						);
					})}
				</motion.div>
			</div>
			<div className="tmap-mid">
				<div className="wb-panel" style={{ height: circleHeight }}>
					<div className="wb-panel-h">
						<h3>Lap circle</h3>
						<span className="dash-muted">Lap fraction from gap to leader · start/finish at top</span>
						<span className="dash-hint">{smooth.enabled ? `Smoothed · ${(smooth.extraDelayMs / 1000).toFixed(1)}s extra delay` : "Raw positions"}</span>
					</div>
					<div className="ring-wrap"><TrackRing cars={placed} selected={selected?.nr} ghosts={ghosts} interval={selected?.intervalText ?? ""} /></div>
				</div>
				<div onPointerDown={() => { h0.current = circleHeight; }}>
					<ResizeHandle axis="y" onDrag={(delta) => setCircle(h0.current + delta)} onReset={resetCircle} />
				</div>
				<div className="tmap-circuit"><Map highlightDriver={selected?.nr} smoothPositions={smooth.enabled ? smooth : null} totalSegmentsForSmooth={total} /></div>
			</div>
			{sectorsPanel && (
				<SectorPanel timingDriver={selected ? timing?.Lines[selected.nr] : undefined} timingStatsDriver={selected ? stats?.Lines[selected.nr] : undefined} />
			)}
		</div>
	);
}

function TrackControls() {
	const smooth = useSettingsStore((s) => s.smoothPositions);
	const setSmooth = useSettingsStore((s) => s.setSmoothPositions);
	const ghosts = useWorkbenchStore((s) => s.pitGhosts);
	const setGhosts = useWorkbenchStore((s) => s.setPitGhosts);
	const sectors = useWorkbenchStore((s) => s.sectorsPanel);
	const setSectors = useWorkbenchStore((s) => s.setSectorsPanel);
	return (
		<>
			<Switch size="sm" on={smooth} label="Smooth positions" onChange={setSmooth} />
			<Switch size="sm" on={ghosts} label="Pit rejoin ghosts" onChange={setGhosts} />
			<Switch size="sm" on={sectors} label="Sectors panel" onChange={setSectors} />
		</>
	);
}
