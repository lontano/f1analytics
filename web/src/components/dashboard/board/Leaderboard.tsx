import { motion } from "motion/react";

import { DriverCell } from "@/components/workbench/DriverCell";
import { GroupSquares } from "@/components/workbench/GroupSquares";
import { MiniSectorBar, sectorTextColor } from "@/components/workbench/MiniSectorBar";
import { estimateCurrentLap, formatLapTimeMs } from "@/lib/lapModel";
import { useReferenceModel } from "@/hooks/useReferenceModel";
import { useDataStore } from "@/stores/useDataStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useWorkbenchStore, type GroupId, type ScenarioKey } from "@/stores/useWorkbenchStore";

import { buildBoardGridColumns, type BoardColumnVisibility } from "./boardColumns";
import { PitBar } from "./PitBar";
import { drsStyle, formatDelta, formatSectorBest, lapColor, placesColor, SCENARIOS, useBoard, type BoardCar } from "./model";

const rowMove = { layout: { duration: 0.45, ease: "easeOut" as const } };

export function Leaderboard() {
	const board = useBoard();
	const ref = useReferenceModel();
	const timing = useDataStore((s) => s.state?.TimingData);
	const groups = useWorkbenchStore((s) => s.groups);
	const isolated = useWorkbenchStore((s) => s.isolatedGroupIds);
	const focusDriver = useWorkbenchStore((s) => s.focusDriver);
	const setFocus = useWorkbenchStore((s) => s.setFocusDriver);
	const toggleMembership = useWorkbenchStore((s) => s.toggleMembership);
	const pit = useWorkbenchStore((s) => s.pit);
	const columnVis = useWorkbenchStore((s) => s.boardColumns);
	const sectorCompact = useWorkbenchStore((s) => s.sectorCompact);
	const tableHeaders = useSettingsStore((s) => s.tableHeaders);
	const showMini = useSettingsStore((s) => s.showMiniSectors);
	const showBest = useSettingsStore((s) => s.showBestSectors);
	const showEst = useSettingsStore((s) => s.showEstimatedLap);
	const carMetrics = useSettingsStore((s) => s.carMetrics);
	const speedUnit = useSettingsStore((s) => s.speedUnit);
	const favorites = useSettingsStore((s) => s.favoriteDrivers);
	const mode = useSettingsStore((s) => s.mainIntervalMode);
	const presentationFocus = useSettingsStore((s) => s.presentationFocus);

	const members = new Set(groups.filter((group) => isolated.includes(group.id)).flatMap((group) => group.members));
	const rows = members.size ? board.cars.filter((car) => members.has(car.nr)) : board.cars;
	const focus = board.cars.find((car) => car.nr === focusDriver) ?? board.cars[0];
	const shown = SCENARIOS.filter((scenario) => pit.scenarios[scenario.key].show);
	const columns = pit.colMode === "off" ? [] : shown;
	const marks = pit.marks ? shown : [];
	const withGap = pit.colMode === "time";
	const showEstimatedCol = columnVis.estimated && showEst;
	const showCarCol = columnVis.car && carMetrics;
	const cols = buildBoardGridColumns({
		visibility: { ...columnVis, estimated: showEstimatedCol, car: showCarCol },
		groupCount: groups.length,
		pitCols: columns.length,
		pitWithGap: withGap,
		sectorCompact,
	});

	const markers = new Map<string, string[]>();
	if (focus) {
		for (const scenario of marks) {
			const rejoin = board.project(focus, pit.scenarios[scenario.key].loss);
			if (!rejoin?.ahead) continue;
			const list = markers.get(rejoin.ahead.racingNumber) ?? [];
			list.push(scenario.color);
			markers.set(rejoin.ahead.racingNumber, list);
		}
	}

	return (
		<div className="dash-board">
			{!presentationFocus && <PitBar />}
			<motion.div className="dash-rows" layoutScroll>
				{tableHeaders && (
					<div className="dash-head" style={{ gridTemplateColumns: cols }}>
						{columnVis.groups && <span>Grp</span>}
						{columnVis.pos && <span className="r">P</span>}
						{columnVis.driver && <span>Driver</span>}
						{columnVis.drs && <span>DRS</span>}
						{columnVis.tyre && <span>Tyre</span>}
						{columnVis.change && <span className="r">+/−</span>}
						{columnVis.gapMain && <span className="r">{mode === "previous" ? "Ahead" : "Leader"}</span>}
						{columnVis.gapSub && <span className="r">{mode === "previous" ? "Leader" : "Ahead"}</span>}
						{columnVis.last && <span className="r">Last</span>}
						{columnVis.best && <span className="r">Best</span>}
						{showEstimatedCol && <span className="r">Est.</span>}
						{columns.map((scenario) => (
							<span key={scenario.key} className="dash-pithead">
								<span><i style={{ background: scenario.color }} />Pit {scenario.short}</span>
								<span>−{pit.scenarios[scenario.key].loss.toFixed(1)}s</span>
							</span>
						))}
						{columnVis.sectors && board.sessionBest.map((best, index) => (
							<span key={index} className="dash-sechead">Sector {index + 1}<span>{formatSectorBest(best)}</span></span>
						))}
						{showCarCol && <span>Car</span>}
					</div>
				)}
				{rows.map((car, index) => (
					<Row
						key={car.nr}
						car={car}
						index={index}
						cols={cols}
						columnVis={columnVis}
						showEstimatedCol={showEstimatedCol}
						showCarCol={showCarCol}
						sectorCompact={sectorCompact}
						focused={car.nr === focus?.nr}
						favorite={favorites.includes(car.nr)}
						marks={markers.get(car.nr) ?? []}
						mode={mode}
						showMini={showMini}
						showBest={showBest}
						showStops={!board.timed}
						speedUnit={speedUnit}
						columns={columns}
						withGap={withGap}
						losses={pit.scenarios}
						project={board.project}
						sessionBest={board.sessionBest}
						lap={board.lapCount?.CurrentLap}
						laps={board.lapCount?.TotalLaps}
						estimate={showEstimatedCol ? estimateCurrentLap(timing?.Lines?.[car.nr] ?? null, ref).ms : null}
						groups={groups.map((group) => ({ id: group.id, name: group.name, member: group.members.includes(car.nr), color: `var(--group-${group.id.toLowerCase()})` }))}
						onFocus={() => setFocus(car.nr)}
						onToggle={(id) => toggleMembership(id as GroupId, car.nr)}
					/>
				))}
			</motion.div>
		</div>
	);
}

function Row({ car, index, cols, columnVis, showEstimatedCol, showCarCol, sectorCompact, focused, favorite, marks, mode, showMini, showBest, showStops, speedUnit, columns, withGap, losses, project, sessionBest, lap, laps, estimate, groups, onFocus, onToggle }: {
	car: BoardCar; index: number; cols: string; columnVis: BoardColumnVisibility;
	showEstimatedCol: boolean; showCarCol: boolean; sectorCompact: boolean;
	focused: boolean; favorite: boolean; marks: string[];
	mode: "leader" | "previous"; showMini: boolean; showBest: boolean; showStops: boolean;
	speedUnit: "metric" | "imperial"; columns: typeof SCENARIOS; withGap: boolean;
	losses: Record<ScenarioKey, { show: boolean; loss: number }>;
	project: (car: BoardCar, loss: number) => ReturnType<ReturnType<typeof useBoard>["project"]>;
	sessionBest: (number | null)[]; lap?: number; laps?: number; estimate: number | null;
	groups: { id: string; name: string; member: boolean; color: string }[];
	onFocus: () => void; onToggle: (id: string) => void;
}) {
	const change = car.gridPos ? car.gridPos - car.pos : undefined;
	const changeText = change === undefined ? `${car.laps}L` : change > 0 ? `+${change}` : change < 0 ? String(change) : "-";
	const changeColor = change && change > 0 ? "var(--sector-personal)" : change && change < 0 ? "var(--color-danger)" : "var(--color-text-muted)";
	const leaderMode = mode !== "previous";
	const leaderLap = car.pos === 1;
	const main = leaderLap ? "" : leaderMode ? car.gapText : car.intervalText;
	const sub = leaderLap ? "" : leaderMode ? car.intervalText : car.gapText;
	const mainColor = !leaderMode && car.pos !== 1 && car.catching ? "var(--sector-personal)" : "var(--color-text)";
	const drs = drsStyle(car.drs);
	const rings = [
		focused ? "inset 0 0 0 1px var(--color-text-muted)" : car.fastest ? "inset 2px 0 0 var(--sector-best)" : "",
		favorite ? "inset 3px 0 0 var(--sector-personal)" : "",
		...marks.map((color, n) => `inset 0 ${-2 - n * 3}px 0 ${color}`),
	].filter(Boolean);
	const speed = car.speedKmh == null ? "—" : speedUnit === "imperial" ? String(Math.round(car.speedKmh * 0.621371)) : String(Math.round(car.speedKmh));
	const secClass = sectorCompact ? "dash-sec compact" : "dash-sec";

	return (
		<motion.div layout="position" transition={rowMove} className="dash-row" style={{ gridTemplateColumns: cols, background: focused ? "var(--color-row-selected)" : `color-mix(in srgb, ${car.color} ${index % 2 ? 7 : 11}%, transparent)`, boxShadow: rings.join(", ") || "none", ["--team" as string]: car.color }} onClick={onFocus}>
			{columnVis.groups && <GroupSquares groups={groups} onToggle={onToggle} />}
			{columnVis.pos && <span className="r pos">{car.pos}</span>}
			{columnVis.driver && <DriverCell color={car.color} tla={car.tla} number={car.nr} />}
			{columnVis.drs && <span className={drs.label === "PIT" ? "dash-drs pit" : "dash-drs"} style={drs.label === "PIT" ? undefined : { borderColor: drs.color, color: drs.color }}>{drs.label}</span>}
			{columnVis.tyre && (
				<span className="dash-tyre">
					<img src={`/tires/${(car.compound ?? "unknown").toLowerCase()}.svg`} alt={car.compound ?? "tyre"} width={18} height={18} onError={(event) => { event.currentTarget.src = "/tires/unknown.svg"; }} />
					{car.tireLaps}{car.tireNew ? "" : "*"}
					{showStops && <span>{car.stops === 1 ? "1 stop" : `${car.stops} stops`}</span>}
				</span>
			)}
			{columnVis.change && <span className="r" style={{ color: changeColor }}>{changeText}</span>}
			{columnVis.gapMain && (leaderLap && leaderMode ? <LeaderLap current={lap} total={laps} /> : <span className="r main" style={{ color: mainColor }}>{main}</span>)}
			{columnVis.gapSub && (leaderLap && !leaderMode ? <LeaderLap current={lap} total={laps} /> : <span className="r sub">{sub}</span>)}
			{columnVis.last && <span className="r main" style={{ color: lapColor(car.lastOverall, car.lastPersonal) }}>{car.lastLap}</span>}
			{columnVis.best && <span className="r" style={{ color: car.fastest ? "var(--sector-best)" : "var(--color-text-muted)" }}>{car.bestLap}</span>}
			{showEstimatedCol && <span className="r est">{estimate != null ? formatLapTimeMs(estimate) : "—"}</span>}
			{columns.map((scenario) => {
				const rejoin = project(car, losses[scenario.key].loss);
				const title = !rejoin ? "In pit lane" : `${scenario.label}: rejoins P${rejoin.position}${rejoin.ahead ? `, ${rejoin.ahead.gapSeconds.toFixed(1)}s behind ${tlaOf(rejoin.ahead.racingNumber)}` : ""}${rejoin.behind ? `, ${rejoin.behind.gapSeconds.toFixed(1)}s ahead of ${tlaOf(rejoin.behind.racingNumber)}` : ""}`;
				return (
					<span key={scenario.key} className="dash-pitcell" title={title}>
						<span style={{ color: rejoin ? placesColor(rejoin.placesLost) : "var(--color-text-muted)" }}>{rejoin ? `P${rejoin.position}` : "—"}</span>
						{withGap && rejoin?.ahead && <span>+{rejoin.ahead.gapSeconds.toFixed(1)}</span>}
					</span>
				);
			})}
			{columnVis.sectors && car.sectors.map((sector, index) => (
				<span key={index} className={secClass}>
					{showMini && <MiniSectorBar statuses={sector.segs} height={sectorCompact ? 5 : 8} />}
					<span style={{ color: sectorTextColor(sector.overall, sector.personal, sector.status) }}>{sector.value}</span>
					{showBest && <span className="delta">{formatDelta(sector.ms, sessionBest[index] ?? null)}</span>}
				</span>
			))}
			{columnVis.sectors && Array.from({ length: Math.max(0, 3 - car.sectors.length) }, (_, index) => <span key={`empty-${index}`} />)}
			{showCarCol && (
				<span className="dash-car">
					<b>{car.gear}</b>
					{speed}<span>{speedUnit === "imperial" ? "mph" : "km/h"}</span>
					<i style={{ width: `${car.throttle}%` }} />
					<em style={{ background: car.brake ? "var(--color-danger)" : "var(--color-line)" }} />
				</span>
			)}
		</motion.div>
	);
}

function LeaderLap({ current, total }: { current?: number; total?: number }) {
	return (
		<span className="r main" title="Current lap">
			{current ?? "—"}<span className="sub">/{total ?? "—"}</span>
		</span>
	);
}

function tlaOf(nr: string) {
	return useDataStore.getState().state?.DriverList?.[nr]?.Tla ?? nr;
}
