import { GroupSquares } from "@/components/workbench/GroupSquares";
import { MiniSectorBar, sectorTextColor } from "@/components/workbench/MiniSectorBar";
import { useDataStore } from "@/stores/useDataStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useWorkbenchStore, type GroupId } from "@/stores/useWorkbenchStore";

import { formatDelta, lapColor, placesColor, SCENARIOS, useBoard, type BoardCar } from "./model";

export function FocusPanel() {
	const board = useBoard();
	const focusDriver = useWorkbenchStore((s) => s.focusDriver);
	const groups = useWorkbenchStore((s) => s.groups);
	const pit = useWorkbenchStore((s) => s.pit);
	const toggle = useWorkbenchStore((s) => s.toggleMembership);
	const speedUnit = useSettingsStore((s) => s.speedUnit);
	const car = board.cars.find((item) => item.nr === focusDriver) ?? board.cars[0];
	const pitOn = pit.colMode !== "off" || pit.marks;
	const shown = SCENARIOS.filter((scenario) => pit.scenarios[scenario.key].show);
	if (!car) return <div className="dash-empty">No timing data</div>;
	const speed = car.speedKmh == null ? "—" : speedUnit === "imperial" ? String(Math.round(car.speedKmh * 0.621371)) : String(Math.round(car.speedKmh));

	return (
		<div className="dash-focus" style={{ gridTemplateColumns: pitOn ? "minmax(0,1fr) minmax(0,0.9fr) 280px" : "minmax(0,1.1fr) minmax(0,1fr)" }}>
			<div className="dash-focus-sec">
				<div className="dash-id">
					<span className="dash-pos">{car.pos}</span>
					<span className="wb-driver-bar" style={{ height: 30, background: car.color }} />
					<div>
						<div><b>{car.tla}</b> <span>{car.nr}</span> {car.first} {car.last}</div>
						<small>{car.team}</small>
					</div>
					<div className="dash-in">
						<span className="wb-k">In</span>
						<GroupSquares size={18} groups={groups.map((group) => ({ id: group.id, name: group.name, member: group.members.includes(car.nr), color: `var(--group-${group.id.toLowerCase()})` }))} onToggle={(id) => toggle(id as GroupId, car.nr)} />
					</div>
				</div>
				<div className="dash-sectors">
					{car.sectors.map((sector, index) => (
						<div key={index}>
							<span>S{index + 1}</span>
							<MiniSectorBar statuses={sector.segs} height={10} />
							<b style={{ color: sectorTextColor(sector.overall, sector.personal, sector.status) }}>{sector.value}</b>
							<span>{formatDelta(sector.ms, board.sessionBest[index] ?? null)}</span>
						</div>
					))}
				</div>
			</div>
			<div>
				<div className="dash-stats">
					<Stat k="Interval" v={car.pos === 1 ? "Leader" : car.intervalText} />
					<Stat k="Leader" v={car.pos === 1 ? "" : car.gapText} />
					<Stat k="Last" v={car.lastLap} color={lapColor(car.lastOverall, car.lastPersonal)} />
					<Stat k="Best" v={car.bestLap} color={car.fastest ? "var(--sector-best)" : "var(--color-text-muted)"} />
				</div>
				<div className="dash-split">
					<div>
						<div className="wb-k">Stints</div>
						<div className="dash-stints">
							{car.stints.map((stint, index) => (
								<span key={index}><img src={`/tires/${(stint.compound ?? "unknown").toLowerCase()}.svg`} alt="" width={18} height={18} />{stint.laps}</span>
							))}
						</div>
					</div>
					<div>
						<div className="wb-k">Car</div>
						<div className="dash-carline"><b>{car.gear}</b> {speed} <span>{speedUnit === "imperial" ? "mph" : "km/h"}</span></div>
						<div className="dash-bars"><i style={{ width: `${car.throttle}%` }} /><em style={{ width: car.brake ? "100%" : "0%" }} /></div>
					</div>
				</div>
			</div>
			{pitOn && <PitDetail car={car} shown={shown} />}
		</div>
	);
}

function Stat({ k, v, color }: { k: string; v: string; color?: string }) {
	return <div><div className="wb-k">{k}</div><div style={{ color }}>{v || "—"}</div></div>;
}

function PitDetail({ car, shown }: { car: BoardCar; shown: typeof SCENARIOS }) {
	const board = useBoard();
	const pit = useWorkbenchStore((s) => s.pit);
	const names = useNames();
	return (
		<div className="dash-pitdetail">
			<div className="wb-k">If {car.tla} pits now</div>
			{shown.length === 0 && <div className="dash-muted">Tick a scenario in the pit projection bar.</div>}
			{shown.map((scenario) => {
				const rejoin = board.project(car, pit.scenarios[scenario.key].loss);
				const between = !rejoin ? "" : [rejoin.ahead ? `${rejoin.ahead.gapSeconds.toFixed(1)}s behind ${names(rejoin.ahead.racingNumber)}` : "Leads", rejoin.behind ? `${rejoin.behind.gapSeconds.toFixed(1)}s ahead of ${names(rejoin.behind.racingNumber)}` : null].filter(Boolean).join(" · ");
				const places = !rejoin ? "" : rejoin.placesLost > 0 ? `−${rejoin.placesLost} ${rejoin.placesLost === 1 ? "place" : "places"}` : "no places lost";
				return (
					<div key={scenario.key}>
						<div className="dash-muted"><i style={{ background: scenario.color }} />{scenario.label} · {pit.scenarios[scenario.key].loss.toFixed(1)}s</div>
						<div><b style={{ color: rejoin ? placesColor(rejoin.placesLost) : "var(--color-text-muted)" }}>{rejoin ? `P${rejoin.position}` : "In pit lane"}</b><span style={{ color: rejoin && rejoin.placesLost > 2 ? "var(--color-text-secondary)" : "var(--color-text)" }}>{places}</span></div>
						<div className="dash-between">{between}</div>
					</div>
				);
			})}
			<div className="dash-fine">Assumes current gaps hold. A line in the table marks where {car.tla} rejoins.</div>
		</div>
	);
}

function useNames() {
	const drivers = useDataStore((s) => s.state?.DriverList);
	return (nr: string) => drivers?.[nr]?.Tla ?? nr;
}
