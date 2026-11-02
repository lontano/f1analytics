import { SegmentedControl } from "@/components/workbench/SegmentedControl";
import { MiniSectorBar, sectorTextColor } from "@/components/workbench/MiniSectorBar";
import { SECTOR_S2, SECTOR_S3, trackFraction } from "@/lib/trackFraction";
import { useWorkbenchStore, type GroupId } from "@/stores/useWorkbenchStore";

import { formatDelta, GROUP_COLOR, useBoard, type BoardCar } from "./model";

export function ComparePanel() {
	const board = useBoard();
	const groups = useWorkbenchStore((s) => s.groups);
	const isolated = useWorkbenchStore((s) => s.isolatedGroupIds);
	const compareFocus = useWorkbenchStore((s) => s.compareFocus);
	const compareBasis = useWorkbenchStore((s) => s.compareBasis);
	const setFocus = useWorkbenchStore((s) => s.setCompareFocus);
	const setBasis = useWorkbenchStore((s) => s.setCompareBasis);
	const setDriver = useWorkbenchStore((s) => s.setFocusDriver);
	const setPanel = useWorkbenchStore((s) => s.setPanel);
	const set = isolated.length ? groups.filter((group) => isolated.includes(group.id)) : groups;
	const focus = set.some((group) => group.id === compareFocus) ? compareFocus : "all";
	const leader = board.cars.find((car) => car.pos === 1) ?? board.cars[0];

	return (
		<div className="dash-compare">
			<div className="dash-compare-bar">
				<span className="wb-k">Show</span>
				<SegmentedControl
					value={focus}
					options={[{ value: "all", label: "All groups" }, ...set.map((group) => ({ value: group.id, label: group.name }))]}
					onChange={(value) => setFocus(value as "all" | GroupId)}
				/>
				<span className="wb-k" style={{ marginLeft: "auto" }}>Compare by</span>
				<SegmentedControl value={compareBasis} options={[{ value: "time", label: "Time" }, { value: "sectors", label: "Sectors" }, { value: "track", label: "Track position" }]} onChange={setBasis} />
			</div>
			{compareBasis === "track" && set.length > 0 && (
				<div className="dash-track-legend"><span>S1 ›</span><span style={{ left: `${SECTOR_S2 * 100}%` }}>S2 ›</span><span style={{ left: `${SECTOR_S3 * 100}%` }}>S3 ›</span><span className="end">Line ›</span></div>
			)}
			{set.length === 0 && <div className="dash-empty">No groups yet. Use the group squares on a row, or “+ New group”.</div>}
			{set.map((group) => {
				const members = board.cars.filter((car) => group.members.includes(car.nr));
				const expanded = focus === "all" || focus === group.id;
				return (
					<GroupBlock
						key={group.id}
						id={group.id}
						name={group.name}
						color={GROUP_COLOR[group.id]}
						members={members}
						expanded={expanded}
						basis={compareBasis}
						sessionBest={board.sessionBest}
						leaderFraction={leader ? board.leaderFraction : 0}
						refLap={board.refLap}
						onExpand={() => setFocus(group.id)}
						onPick={(nr) => { setDriver(nr); setPanel("focus"); }}
					/>
				);
			})}
		</div>
	);
}

function GroupBlock({ id, name, color, members, expanded, basis, sessionBest, leaderFraction, refLap, onExpand, onPick }: {
	id: string; name: string; color: string; members: BoardCar[]; expanded: boolean; basis: "time" | "sectors" | "track";
	sessionBest: (number | null)[]; leaderFraction: number; refLap: number; onExpand: () => void; onPick: (nr: string) => void;
}) {
	const head = members[0];
	const multi = members.length > 1;
	const bestLast = members.reduce((best, car) => (lapMs(car.lastLap) < lapMs(best.lastLap) ? car : best), head);
	const bestBest = members.reduce((best, car) => (lapMs(car.bestLap) < lapMs(best.bestLap) ? car : best), head);
	const spread = !head || !multi || head.gapSeconds == null || members[members.length - 1].gapSeconds == null ? "—" : `${((members[members.length - 1].gapSeconds as number) - head.gapSeconds).toFixed(3)}s`;
	const underline = multi ? `inset 0 -2px 0 ${color}` : "none";
	if (!expanded) {
		return (
			<button type="button" className="dash-collapsed" onClick={onExpand}>
				<span className="dash-gdisc" style={{ background: color }}>{id}</span>
				<b>{name}</b>
				<span className="dash-members">{members.map((car) => <span key={car.nr}><i style={{ background: car.color }} />{car.tla} <em>P{car.pos}</em></span>)}</span>
				{!members.length && <span>empty</span>}
				<span className="dash-spread">Best last <b>{bestLast?.lastLap ?? "—"}</b> {bestLast && multi ? bestLast.tla : ""} · Spread <b>{members.length ? spread : "—"}</b></span>
				<span>Focus ›</span>
			</button>
		);
	}
	const groupBest = [0, 1, 2].map((index) => {
		const values = members.map((car) => car.sectors[index]?.ms).filter((ms): ms is number => ms != null);
		return values.length ? Math.min(...values) : null;
	});
	return (
		<div className="dash-group">
			<div className="dash-group-h">
				<span className="dash-gdisc" style={{ background: color }}>{id}</span>
				<b>{name}</b>
				<span>{members.length ? `${members.length} ${members.length === 1 ? "driver" : "drivers"}` : "empty"}{head ? ` · ${members.length > 1 ? `P${head.pos}–P${members[members.length - 1].pos}` : `P${head.pos}`}` : ""}</span>
				<span className="dash-spread">Best last <b>{bestLast?.lastLap ?? "—"}</b> {bestLast?.tla ?? ""} · Spread <b>{spread}</b></span>
			</div>
			{basis === "time" && members.map((car, index) => (
				<div key={car.nr} className="dash-crow time" onClick={() => onPick(car.nr)}>
					<Who car={car} />
					<span>{index === 0 || head.gapSeconds == null || car.gapSeconds == null ? "—" : `+${(car.gapSeconds - head.gapSeconds).toFixed(3)}`}</span>
					<span>{index === 0 || members[index - 1].gapSeconds == null || car.gapSeconds == null ? "—" : `+${(car.gapSeconds - (members[index - 1].gapSeconds as number)).toFixed(3)}`}</span>
					<span style={{ color: car === bestLast && multi ? "var(--color-text)" : "var(--color-text-secondary)", boxShadow: car === bestLast && multi ? underline : "none" }}>{car.lastLap}</span>
					<span style={{ color: car === bestBest && multi ? "var(--color-text)" : "var(--color-text-muted)" }}>{car.bestLap}</span>
					{[0, 1, 2].map((sector) => {
						const ms = car.sectors[sector]?.ms ?? null;
						const best = ms != null && ms === groupBest[sector];
						return <span key={sector}><b style={{ boxShadow: best && multi ? underline : "none" }}>{car.sectors[sector]?.value ?? "—"}</b><em>{best ? "best" : formatDelta(ms, groupBest[sector])}</em></span>;
					})}
				</div>
			))}
			{basis === "sectors" && (
				<>
					{members.map((car) => (
						<div key={car.nr} className="dash-crow sec" onClick={() => onPick(car.nr)}>
							<Who car={car} />
							{[0, 1, 2].map((sector) => {
								const item = car.sectors[sector];
								const best = item?.ms != null && item.ms === groupBest[sector];
								return (
									<span key={sector} className="dash-sec">
										<MiniSectorBar statuses={item?.segs ?? []} height={9} />
										<b style={{ color: item ? sectorTextColor(item.overall, item.personal, item.status) : undefined, boxShadow: best && multi ? underline : "none" }}>{item?.value ?? "—"}</b>
										<em>{best ? "best" : formatDelta(item?.ms ?? null, groupBest[sector])}</em>
									</span>
								);
							})}
						</div>
					))}
					<div className="dash-gbest"><span>Group best</span>{groupBest.map((ms, index) => <span key={index}><b>{ms == null ? "—" : (ms / 1000).toFixed(3)}</b> {members.find((car) => car.sectors[index]?.ms === ms)?.tla}</span>)}</div>
				</>
			)}
			{basis === "track" && <Track members={members} color={color} leaderFraction={leaderFraction} refLap={refLap} onPick={onPick} />}
		</div>
	);
}

function Who({ car }: { car: BoardCar }) {
	return <span className="dash-who"><i style={{ background: car.color }} />{car.tla} <em>P{car.pos}</em></span>;
}

function Track({ members, color, leaderFraction, refLap, onPick }: { members: BoardCar[]; color: string; leaderFraction: number; refLap: number; onPick: (nr: string) => void }) {
	const placed = members.map((car) => ({ car, ...(car.fraction != null ? { fraction: car.fraction, lapsDown: car.lapsDown } : trackFraction(leaderFraction, car.gapSeconds ?? 0, refLap)) })).sort((a, b) => b.fraction - a.fraction);
	if (!placed.length) return null;
	const max = placed[0].fraction;
	const min = placed[placed.length - 1].fraction;
	return (
		<div className="dash-track">
			<div>Covers <b>{placed.length > 1 ? `${((max - min) * 100).toFixed(0)}%` : "—"}</b> of the lap</div>
			<div className="dash-line">
				<i className="span" style={{ left: `${min * 100}%`, width: `${(max - min) * 100}%`, background: color }} />
				<span className="tick s2" /><span className="tick s3" /><span className="tick line" />
				{placed.map((item, index) => (
					<button key={item.car.nr} type="button" style={{ left: `${item.fraction * 100}%` }} title={`${item.car.tla} · P${item.car.pos} · ${Math.round(item.fraction * 100)}% of lap`} onClick={() => onPick(item.car.nr)}>
						<i style={{ background: item.car.color }} />
						<em style={{ top: index % 2 ? 38 : 2 }}>{item.car.tla}{item.lapsDown ? ` −${item.lapsDown}L` : ""}</em>
					</button>
				))}
				{placed.slice(1).map((item, index) => {
					const prev = placed[index];
					if (prev.fraction - item.fraction <= 0.035) return null;
					return <span key={item.car.nr} className="gap" style={{ left: `${((prev.fraction + item.fraction) / 2) * 100}%` }}>{((prev.fraction - item.fraction) * refLap).toFixed(1)}s</span>;
				})}
			</div>
		</div>
	);
}

function lapMs(value: string): number {
	const parsed = Number.parseFloat(value);
	return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
}
