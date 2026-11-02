"use client";

import { useMemo, useState, type CSSProperties } from "react";

import type { Sector, TimingDataDriver, TimingStatsDriver } from "@/types/state.type";
import { useReferenceModel } from "@/hooks/useReferenceModel";
import { computePaceFactor, parseTimeMs, formatLapTimeMs } from "@/lib/lapModel";
import type { ReferenceModel } from "@/lib/lapModel";
import { gapToLeaderSeconds } from "@/lib/gapSeconds";
import { projectRejoin, type GapCar } from "@/lib/pitProjection";
import { referenceLapSeconds } from "@/lib/refLap";
import { useDataStore } from "@/stores/useDataStore";
import { useWorkbenchStore } from "@/stores/useWorkbenchStore";

// ─── Internal types ──────────────────────────────────────────────────────────

type SectorRow = {
	sectorIdx: number;
	status: number;
	currentMs: number | null;
	isEstimate: boolean;
	lastMs: number | null;
	bestMs: number | null;
	refMs: number | null;
};

// ─── Formatting helpers ──────────────────────────────────────────────────────

const fmtMs = (ms: number | null | undefined): string => {
	if (ms == null || ms < 0) return "---";
	return formatLapTimeMs(ms);
};

const pctDiff = (compare: number | null, base: number | null): number | null => {
	if (compare === null || base === null || base === 0) return null;
	return ((compare - base) / base) * 100;
};

const fmtPct = (pct: number | null): string => {
	if (pct === null) return "";
	return `${pct > 0 ? "+" : ""}${pct.toFixed(1)}%`;
};

// ─── Styling helpers ─────────────────────────────────────────────────────────

const ledColor = (status: number): string => {
	if (status === 2048 || status === 2052) return "var(--sector-slow)";
	if (status === 2049) return "var(--sector-personal)";
	if (status === 2051) return "var(--sector-best)";
	if (status === 2064) return "var(--pit)";
	return "var(--color-disabled)";
};

const currentStyle = (status: number, isEstimate: boolean): CSSProperties => {
	if (isEstimate) return { fontStyle: "italic", color: "var(--color-text-muted)" };
	if (status === 2051) return { color: "var(--sector-best)" };
	if (status === 2049) return { color: "var(--sector-personal)" };
	if (status === 2048 || status === 2052) return { color: "var(--sector-slow)" };
	return { color: "var(--color-text)" };
};

const pctStyle = (pct: number | null): CSSProperties => {
	if (pct === null) return { color: "var(--color-disabled)" };
	if (pct > 0.5) return { color: "var(--color-danger)" };
	if (pct < -0.5) return { color: "var(--sector-personal)" };
	return { color: "var(--color-text-muted)" };
};

// ─── Sector status: use sector.Status or derive from last segment in sector ────

function sectorStatus(sector: Sector | undefined): number {
	if (!sector) return 0;
	if ((sector.Status ?? 0) !== 0) return sector.Status;
	const segs = sector.Segments ?? [];
	if (segs.length === 0) return 0;
	const last = segs[segs.length - 1];
	return last?.Status ?? 0;
}

// ─── Row builder (sector-level only) ───────────────────────────────────────────

function buildSectorRows(
	timingDriver: TimingDataDriver,
	statsDriver: TimingStatsDriver | undefined | null,
	refModel: ReferenceModel,
): SectorRow[] {
	const sectors = timingDriver.Sectors ?? [];
	const { factor } = computePaceFactor(timingDriver, refModel);
	const paceFactor = factor ?? 1.0;

	const rows: SectorRow[] = [];

	for (let si = 0; si < Math.min(sectors.length, 3); si++) {
		const sector = sectors[si];
		const siKey = si as 0 | 1 | 2;

		const sectorActualMs = parseTimeMs(sector?.Value);
		const sectorLastMs = parseTimeMs(sector?.PreviousValue);
		const sectorBestMs = parseTimeMs(statsDriver?.BestSectors?.[si]?.Value);
		const refSectorMs = refModel.sectorMs[siKey];
		const sectorEstMs = refSectorMs !== null ? refSectorMs * paceFactor : null;

		const isComplete = sectorActualMs !== null;
		const currentMs = isComplete ? sectorActualMs : sectorEstMs;
		const isEstimate = !isComplete;

		rows.push({
			sectorIdx: si,
			status: sectorStatus(sector),
			currentMs,
			isEstimate,
			lastMs: sectorLastMs,
			bestMs: sectorBestMs,
			refMs: refSectorMs,
		});
	}

	return rows;
}

const partialSum = (values: (number | null)[]): number | null => {
	let total = 0;
	let any = false;
	for (const v of values) {
		if (v !== null) {
			total += v;
			any = true;
		}
	}
	return any ? total : null;
};

const CompareCell = ({ ms, base }: { ms: number | null; base: number | null }) => {
	const pct = pctDiff(ms, base);
	if (ms === null) return <span style={{ color: "var(--color-disabled)" }}>—</span>;
	return (
		<div className="flex flex-col items-end leading-tight">
			<span>{fmtMs(ms)}</span>
			{pct !== null && <span style={{ fontSize: 8.5, ...pctStyle(pct) }}>{fmtPct(pct)}</span>}
		</div>
	);
};

// ─── Component ────────────────────────────────────────────────────────────────

type Props = {
	timingDriver: TimingDataDriver | undefined;
	timingStatsDriver: TimingStatsDriver | undefined;
};

export default function SectorPanel({ timingDriver, timingStatsDriver }: Props) {
	const [isOpen, setIsOpen] = useState(true);
	const refModel = useReferenceModel();

	const rows = useMemo(
		() =>
			timingDriver
				? buildSectorRows(timingDriver, timingStatsDriver, refModel)
				: [],
		[timingDriver, timingStatsDriver, refModel],
	);

	const totals = useMemo(
		() => ({
			currentMs: partialSum(rows.map((r) => r.currentMs)),
			lastMs: partialSum(rows.map((r) => r.lastMs)),
			bestMs: partialSum(rows.map((r) => r.bestMs)),
			refMs: partialSum(rows.map((r) => r.refMs)),
		}),
		[rows],
	);

	return (
		<div className="sector-panel">
			{!isOpen && (
				<button type="button" className="sector-rail" onClick={() => setIsOpen(true)} title="Open sectors panel">Sectors ‹</button>
			)}
			{isOpen && (
				<div className="sector-body">
					<div className="wb-panel-h">
						<h3>Sectors</h3>
						<button type="button" className="dash-x" onClick={() => setIsOpen(false)} title="Collapse">›</button>
					</div>
					<div className="dash-rows">
						{rows.length === 0 ? (
							<div className="dash-empty">No driver selected</div>
						) : (
							<table className="sector-table">
								<thead>
									<tr>
										<th>Sector</th><th>Current</th><th>Last</th><th>Best</th><th>Ref</th>
									</tr>
								</thead>
								<tbody>
									{rows.map((row) => (
										<tr key={row.sectorIdx}>
											<td><span className="sector-led" style={{ background: ledColor(row.status) }} />S{row.sectorIdx + 1}</td>
											<td style={currentStyle(row.status, row.isEstimate)}>{fmtMs(row.currentMs)}</td>
											<td><CompareCell ms={row.lastMs} base={row.currentMs} /></td>
											<td><CompareCell ms={row.bestMs} base={row.currentMs} /></td>
											<td><CompareCell ms={row.refMs} base={row.currentMs} /></td>
										</tr>
									))}
								</tbody>
								<tfoot>
									<tr>
										<td>Total</td>
										<td style={{ fontStyle: "italic" }}>{fmtMs(totals.currentMs)}</td>
										{[totals.lastMs, totals.bestMs, totals.refMs].map((ms, index) => (
											<td key={index}><CompareCell ms={ms} base={totals.currentMs} /></td>
										))}
									</tr>
								</tfoot>
							</table>
						)}
						{timingDriver && <PitNow timingDriver={timingDriver} />}
					</div>
				</div>
			)}
		</div>
	);
}

const GHOSTS = [
	{ key: "green" as const, label: "Green", color: "var(--color-accent)" },
	{ key: "sc" as const, label: "SC", color: "var(--sector-slow)" },
	{ key: "vsc" as const, label: "VSC", color: "var(--vsc)" },
];

function PitNow({ timingDriver }: { timingDriver: TimingDataDriver }) {
	const lines = useDataStore((s) => s.state?.TimingData?.Lines);
	const drivers = useDataStore((s) => s.state?.DriverList);
	const pit = useWorkbenchStore((s) => s.pit);
	const tla = drivers?.[timingDriver.RacingNumber]?.Tla ?? timingDriver.RacingNumber;
	const values = Object.values(lines ?? {});
	const ref = referenceLapSeconds(values.map((item) => item.BestLapTime?.Value));
	const cars: GapCar[] = values.map((line) => {
		const pos = Number.parseInt(line.Position, 10);
		return { racingNumber: line.RacingNumber, position: pos, gapSeconds: gapToLeaderSeconds(pos, line.GapToLeader, ref), inPit: !!(line.InPit || line.PitOut) };
	});
	const self = cars.find((car) => car.racingNumber === timingDriver.RacingNumber);
	return (
		<div className="sector-pit">
			<div className="wb-k">If {tla} pits now</div>
			{GHOSTS.filter((ghost) => pit.scenarios[ghost.key].show).map((ghost) => {
				const rejoin = self ? projectRejoin(self, cars, pit.scenarios[ghost.key].loss) : null;
				const between = !rejoin ? "In pit lane" : [rejoin.ahead ? `+${rejoin.ahead.gapSeconds.toFixed(1)}s to ${drivers?.[rejoin.ahead.racingNumber]?.Tla ?? rejoin.ahead.racingNumber}` : "Leads", rejoin.behind ? `${rejoin.behind.gapSeconds.toFixed(1)}s on ${drivers?.[rejoin.behind.racingNumber]?.Tla ?? rejoin.behind.racingNumber}` : null].filter(Boolean).join(" · ");
				return <div key={ghost.key}><i style={{ background: ghost.color }} />{ghost.label} · {between}</div>;
			})}
		</div>
	);
}
