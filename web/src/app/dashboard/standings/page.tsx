"use client";

import { useMemo, useState } from "react";

import { SegmentedControl } from "@/components/workbench/SegmentedControl";
import { Switch } from "@/components/workbench/Switch";
import { gapToLeaderPoints, placeDelta, pointsGain } from "@/lib/championshipRows";
import { useDataStore } from "@/stores/useDataStore";
import { useWorkbenchStore } from "@/stores/useWorkbenchStore";
import { useTabControls } from "@/shell/tabControls";

export default function Standings() {
	const controls = useMemo(() => <StandingsControls />, []);
	useTabControls("standings", controls);
	const order = useWorkbenchStore((s) => s.standingsOrder);
	const bars = useWorkbenchStore((s) => s.standingsBars);
	const isRace = useDataStore((s) => s.state?.SessionInfo?.Type === "Race");
	const drivers = useDataStore((s) => s.state?.ChampionshipPrediction?.Drivers);
	const teams = useDataStore((s) => s.state?.ChampionshipPrediction?.Teams);
	const list = useDataStore((s) => s.state?.DriverList);
	const timing = useDataStore((s) => s.state?.TimingData);
	const lap = useDataStore((s) => s.state?.LapCount);
	if (!isRace) {
		return (
			<div className="stand-empty">
				<p>championship standings unavailable</p>
				<p>currently only available during a race</p>
			</div>
		);
	}
	const driverRows = Object.values(drivers ?? {}).sort((a, b) => (order === "pred" ? a.PredictedPosition - b.PredictedPosition : a.CurrentPosition - b.CurrentPosition));
	const teamRows = Object.values(teams ?? {}).sort((a, b) => (order === "pred" ? a.PredictedPosition - b.PredictedPosition : a.CurrentPosition - b.CurrentPosition));
	const dMax = Math.max(1, ...driverRows.map((row) => row.PredictedPoints));
	const tMax = Math.max(1, ...teamRows.map((row) => row.PredictedPoints));
	const dLeader = order === "pred" ? Math.max(0, ...driverRows.map((row) => row.PredictedPoints)) : Math.max(0, ...driverRows.map((row) => row.CurrentPoints));
	const tLeader = order === "pred" ? Math.max(0, ...teamRows.map((row) => row.PredictedPoints)) : Math.max(0, ...teamRows.map((row) => row.CurrentPoints));
	const dCols = `22px 30px minmax(160px,1.4fr) minmax(0,1fr) 54px 44px 46px 34px 50px${bars ? " 110px" : ""}`;
	const tCols = `22px 30px 24px minmax(0,1fr) 78px 44px 46px 34px 50px${bars ? " 110px" : ""}`;

	return (
		<div className="stand">
			<div className="stand-title">
				<h2>Championship prediction</h2>
				<p>Points if the race finished in the current order{lap ? ` · Lap ${lap.CurrentLap} / ${lap.TotalLaps}` : ""}</p>
				<div className="stand-legend"><i /> before the race <b /> gained</div>
				<p>{order === "pred" ? "Δ = places gained vs before the race" : "Ordered by points before this race"}</p>
			</div>
			<div className="stand-grid">
				<section className="wb-panel">
					<div className="dash-head" style={{ gridTemplateColumns: dCols }}><span /><span>P</span><span>Driver</span><span>Team</span><span className="r">Now</span><span className="r">Gain</span><span className="r">Pred</span><span className="r">Δ</span><span className="r">To P1</span>{bars && <span>Points</span>}</div>
					{driverRows.map((row) => {
						const driver = list?.[row.RacingNumber];
						const pos = order === "pred" ? row.PredictedPosition : row.CurrentPosition;
						const points = order === "pred" ? row.PredictedPoints : row.CurrentPoints;
						const delta = placeDelta(row.CurrentPosition, row.PredictedPosition);
						const gain = pointsGain(row.CurrentPoints, row.PredictedPoints);
						return (
							<div key={row.RacingNumber} className="stand-row" style={{ gridTemplateColumns: dCols, height: 38 }}>
								<span>{delta > 0 ? "▲" : delta < 0 ? "▼" : ""}</span>
								<span>{pos}</span>
								<span className="dash-who"><i style={{ background: driver ? `#${driver.TeamColour}` : undefined, height: 18 }} />{driver?.Tla} <em>P{timing?.Lines[row.RacingNumber]?.Position ?? "—"}</em></span>
								<span>{driver?.TeamName}</span>
								<span className="r">{row.CurrentPoints}</span>
								<span className="r">{gain === 0 ? "–" : `+${gain}`}</span>
								<span className="r">{row.PredictedPoints}</span>
								<span className="r">{delta > 0 ? `+${delta}` : delta}</span>
								<span className="r">{gapToLeaderPoints(points, dLeader)}</span>
								{bars && <Bar now={row.CurrentPoints} pred={row.PredictedPoints} max={dMax} />}
							</div>
						);
					})}
				</section>
				<section className="wb-panel">
					<div className="dash-head" style={{ gridTemplateColumns: tCols }}><span /><span>P</span><span /><span>Team</span><span>Drivers</span><span className="r">Now</span><span className="r">Gain</span><span className="r">Pred</span><span className="r">Δ</span><span className="r">To P1</span>{bars && <span>Points</span>}</div>
					{teamRows.map((row) => {
						const members = Object.values(list ?? {}).filter((driver) => driver.TeamName === row.TeamName);
						const pos = order === "pred" ? row.PredictedPosition : row.CurrentPosition;
						const points = order === "pred" ? row.PredictedPoints : row.CurrentPoints;
						const delta = placeDelta(row.CurrentPosition, row.PredictedPosition);
						const gain = pointsGain(row.CurrentPoints, row.PredictedPoints);
						return (
							<div key={row.TeamName} className="stand-row" style={{ gridTemplateColumns: tCols, height: 48 }}>
								<span>{delta > 0 ? "▲" : delta < 0 ? "▼" : ""}</span>
								<span>{pos}</span>
								<TeamLogo name={row.TeamName} color={members[0]?.TeamColour} />
								<span>{row.TeamName}<small>{members.map((driver) => driver.Tla).join(" · ")}</small></span>
								<span>{members.map((driver) => timing?.Lines[driver.RacingNumber]?.Position).filter(Boolean).join(" ")}</span>
								<span className="r">{row.CurrentPoints}</span>
								<span className="r">{gain === 0 ? "–" : `+${gain}`}</span>
								<span className="r">{row.PredictedPoints}</span>
								<span className="r">{delta > 0 ? `+${delta}` : delta}</span>
								<span className="r">{gapToLeaderPoints(points, tLeader)}</span>
								{bars && <Bar now={row.CurrentPoints} pred={row.PredictedPoints} max={tMax} />}
							</div>
						);
					})}
				</section>
			</div>
		</div>
	);
}

function TeamLogo({ name, color }: { name: string; color?: string }) {
	const [failed, setFailed] = useState(false);
	if (failed) return <span className="stand-logo" style={{ background: `#${color ?? "888"}` }} />;
	return <img src={`/team-logos/${name.replace(/ /g, "-").toLowerCase()}.svg`} alt="" width={24} height={24} onError={() => setFailed(true)} />;
}

function Bar({ now, pred, max }: { now: number; pred: number; max: number }) {
	return (
		<span className="stand-bar">
			<i style={{ width: `${(now / max) * 100}%` }} />
			<b style={{ width: `${(Math.max(0, pred - now) / max) * 100}%` }} />
		</span>
	);
}

function StandingsControls() {
	const order = useWorkbenchStore((s) => s.standingsOrder);
	const setOrder = useWorkbenchStore((s) => s.setStandingsOrder);
	const bars = useWorkbenchStore((s) => s.standingsBars);
	const setBars = useWorkbenchStore((s) => s.setStandingsBars);
	return (
		<>
			<SegmentedControl value={order} options={[{ value: "pred", label: "Predicted" }, { value: "now", label: "Before race" }]} onChange={setOrder} />
			<Switch size="sm" on={bars} label="Points bars" onChange={setBars} />
		</>
	);
}
