"use client";

import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { degPerLap } from "@/lib/stintDeg";
import { useWorkbenchStore } from "@/stores/useWorkbenchStore";
import { formatLapTimeMs } from "@/lib/lapModel";
import type { DetectedStint } from "@/types/review.type";

export type AnalysisItem = {
	key: string;
	tla: string;
	team: string;
	color: string;
	compound: string;
	stint: DetectedStint;
	live: boolean;
	dashed: boolean;
};

const LETTER: Record<string, string> = { SOFT: "S", MEDIUM: "M", HARD: "H", INTERMEDIATE: "I", WET: "W" };
const TYRE: Record<string, string> = { SOFT: "var(--tire-soft)", MEDIUM: "var(--tire-medium)", HARD: "var(--tire-hard)", INTERMEDIATE: "var(--sector-personal)", WET: "var(--pit)" };

export default function StintAnalysisPanel({ items, onRemove }: { items: AnalysisItem[]; onRemove: (key: string) => void }) {
	const chart = useMemo(() => {
		const maxLap = Math.max(0, ...items.flatMap((item) => item.stint.countedLaps.filter((lap) => lap.lap > 1).map((lap) => lap.lap - item.stint.startLap + 1)));
		const rows: Record<string, number | null>[] = [];
		for (let lap = 2; lap <= maxLap + 1; lap++) rows.push({ lap });
		let min = Infinity;
		let max = -Infinity;
		for (const item of items) {
			for (const lap of item.stint.countedLaps) {
				if (lap.lap <= 1 || lap.lastLaptimeMs == null) continue;
				const stintLap = lap.lap - item.stint.startLap + 1;
				const row = rows.find((entry) => entry.lap === stintLap);
				if (!row) continue;
				row[item.key] = lap.lastLaptimeMs / 1000;
				min = Math.min(min, lap.lastLaptimeMs / 1000);
				max = Math.max(max, lap.lastLaptimeMs / 1000);
			}
		}
		const pad = 0.5;
		const lo = Number.isFinite(min) ? Math.floor((min - pad) * 2) / 2 : 0;
		const hi = Number.isFinite(max) ? Math.ceil((max + pad) * 2) / 2 : 1;
		return { rows, lo, hi, step: hi - lo > 4 ? 1 : 0.5 };
	}, [items]);

	const clear = useWorkbenchStore((s) => s.clearAnalysisStints);
	return (
		<div className="wb-panel stint-ana">
			<div className="wb-panel-h"><h3>Stint analysis</h3><span className="dash-muted">Lap time by stint lap · in/out laps excluded</span><button type="button" className="dash-x" onClick={clear}>Clear</button></div>
			<div className="stint-chart">
				{items.length === 0 ? <div className="dash-empty">No stints selected</div> : (
					<ResponsiveContainer width="100%" height="100%">
						<LineChart data={chart.rows}>
							<CartesianGrid stroke="var(--color-line)" vertical={false} />
							<XAxis dataKey="lap" stroke="var(--color-text-muted)" fontSize={11} />
							<YAxis domain={[chart.lo, chart.hi]} tickCount={Math.round((chart.hi - chart.lo) / chart.step) + 1} stroke="var(--color-text-muted)" fontSize={11} />
							<Tooltip />
							{items.map((item) => <Line key={item.key} dataKey={item.key} name={`${item.tla} S${item.stint.startLap}`} stroke={item.color} strokeDasharray={item.dashed ? "5 4" : undefined} dot={false} connectNulls />)}
						</LineChart>
					</ResponsiveContainer>
				)}
			</div>
			<div className="stint-atable">
				{items.map((item) => {
					const clean = item.stint.countedLaps.filter((lap) => lap.lap > 1 && lap.lastLaptimeMs != null);
					const best = clean.length ? Math.min(...clean.map((lap) => lap.lastLaptimeMs as number)) : null;
					const avg = clean.length ? clean.reduce((sum, lap) => sum + (lap.lastLaptimeMs as number), 0) / clean.length : null;
					const deg = degPerLap(clean.map((lap) => ({ stintLap: lap.lap - item.stint.startLap + 1, seconds: (lap.lastLaptimeMs as number) / 1000 })));
					const letter = LETTER[item.compound.toUpperCase()] ?? "—";
					return (
						<div key={item.key} className="stint-arow">
							<i style={{ background: item.color }} />
							<span>{item.tla} S{itemIndex(item)}{item.live && <em>Live</em>}</span>
							<span className="tyre-letter" style={{ borderColor: TYRE[item.compound.toUpperCase()] ?? "var(--color-outline)", color: TYRE[item.compound.toUpperCase()] }}>{letter}</span>
							<span>{item.stint.lapCount}</span>
							<span>{best != null ? formatLapTimeMs(best) : "—"}</span>
							<span>{avg != null ? formatLapTimeMs(avg) : "—"}</span>
							<span style={{ color: deg > 0.06 ? "var(--color-danger)" : deg < 0 ? "var(--sector-personal)" : "var(--color-text-secondary)" }}>{`${deg >= 0 ? "+" : ""}${deg.toFixed(3)}s`}</span>
							<button type="button" onClick={() => onRemove(item.key)}>✕</button>
						</div>
					);
				})}
			</div>
		</div>
	);
}

function itemIndex(item: AnalysisItem) {
	return item.key.split("-").pop();
}
