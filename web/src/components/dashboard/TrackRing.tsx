import { SECTOR_S2, SECTOR_S3, trackFraction } from "@/lib/trackFraction";
import type { Rejoin } from "@/lib/pitProjection";

import type { BoardCar } from "./board/model";

const R = 170;

type Ghost = { key: string; label: string; color: string; fraction: number; lapsDown: number; rejoin: Rejoin };

type Props = {
	cars: { car: BoardCar; fraction: number; lapsDown: number }[];
	selected?: string;
	ghosts: Ghost[];
	interval: string;
	/** When set, cars outside this list are dimmed. The selected driver stays bright. */
	brightNrs?: string[];
};

function point(fraction: number, radius = R) {
	const angle = -Math.PI / 2 + fraction * Math.PI * 2;
	return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

function arc(from: number, to: number) {
	const a = point(from + 0.003);
	const b = point(to - 0.003);
	const large = to - from > 0.5 ? 1 : 0;
	return `M ${a.x} ${a.y} A ${R} ${R} 0 ${large} 1 ${b.x} ${b.y}`;
}

export function TrackRing({ cars, selected, ghosts, interval, brightNrs }: Props) {
	const focus = cars.find((item) => item.car.nr === selected) ?? cars[0];
	const sector = !focus ? 1 : focus.fraction < SECTOR_S2 ? 1 : focus.fraction < SECTOR_S3 ? 2 : 3;
	return (
		<svg viewBox="-330 -235 660 470" className="ring-svg">
			<circle r={R} fill="none" stroke="var(--color-accent-soft)" strokeWidth={16} />
			<path d={arc(0, SECTOR_S2)} fill="none" stroke="var(--color-line)" strokeWidth={16} />
			<path d={arc(SECTOR_S2, SECTOR_S3)} fill="none" stroke="var(--color-line)" strokeWidth={16} />
			<path d={arc(SECTOR_S3, 0.9999)} fill="none" stroke="var(--color-line)" strokeWidth={16} />
			<Tick fraction={0} len={3} color="var(--color-text)" label="S/F" />
			<Tick fraction={SECTOR_S2} len={2} color="var(--color-disabled)" />
			<Tick fraction={SECTOR_S3} len={2} color="var(--color-disabled)" />
			{ghosts.map((ghost, index) => {
				const p = point(ghost.fraction, R - 22 - index * 16);
				return <circle key={ghost.key} cx={p.x} cy={p.y} r={9} fill="none" stroke={ghost.color} strokeWidth={2} strokeDasharray="3 2" />;
			})}
			{cars.map((item, index) => {
				const p = point(item.fraction);
				const label = point(item.fraction, 214);
				const on = item.car.nr === focus?.car.nr;
				const dimmed = !!brightNrs && !on && !brightNrs.includes(item.car.nr);
				return (
					<g key={item.car.nr} opacity={dimmed ? 0.16 : 1}>
						<line x1={p.x} y1={p.y} x2={label.x} y2={label.y} stroke="var(--color-outline)" strokeWidth={1} />
						<circle cx={p.x} cy={p.y} r={on ? 10 : 7} fill={item.car.color} stroke={on ? "var(--color-text)" : "var(--color-surface)"} strokeWidth={on ? 3 : 2.5} />
						<text x={label.x} y={label.y} textAnchor={index % 2 ? "start" : "end"} fill={on ? "var(--color-text)" : "var(--color-text-secondary)"} fontSize={12} fontWeight={700}>{item.car.tla}{item.lapsDown ? ` −${item.lapsDown}L` : ""}</text>
					</g>
				);
			})}
			{ghosts.map((ghost, index) => {
				const p = point(ghost.fraction, R - 22 - index * 16);
				return <text key={`${ghost.key}-l`} x={p.x} y={p.y - 12} textAnchor="middle" fill={ghost.color} fontSize={10}>{ghost.label} P{ghost.rejoin.position}</text>;
			})}
			{focus && (
				<text textAnchor="middle" fill="var(--color-text)">
					<tspan x={0} y={-4} fontSize={30} fontWeight={700}>{focus.car.tla}</tspan>
					<tspan x={0} y={22} fontSize={13} fill="var(--color-text-muted)">P{focus.car.pos} · Sector {sector} · {Math.round(focus.fraction * 100)}% of lap</tspan>
					<tspan x={0} y={40} fontSize={13} fill="var(--color-text-secondary)">{focus.car.pos === 1 ? "Leader" : `${interval} to car ahead`}</tspan>
				</text>
			)}
		</svg>
	);
}

function Tick({ fraction, len, color, label }: { fraction: number; len: number; color: string; label?: string }) {
	const inner = point(fraction, R - 14);
	const outer = point(fraction, R + 14);
	const text = point(fraction, R + 28);
	return (
		<g>
			<line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke={color} strokeWidth={len} />
			{label && <text x={text.x} y={text.y} textAnchor="middle" fill={color} fontSize={11}>{label}</text>}
		</g>
	);
}

export function carFraction(car: BoardCar, leaderFraction: number, refLap: number, smoothIndex: number | null, total: number) {
	if (smoothIndex != null && total > 0) {
		const fraction = ((smoothIndex / total) % 1 + 1) % 1;
		return { fraction, lapsDown: car.lapsDown };
	}
	if (car.fraction != null) return { fraction: car.fraction, lapsDown: car.lapsDown };
	return trackFraction(leaderFraction, car.gapSeconds ?? 0, refLap);
}
