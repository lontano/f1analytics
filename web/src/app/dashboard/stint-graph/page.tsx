"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import StintAnalysisPanel, { type AnalysisItem } from "@/components/dashboard/StintAnalysisPanel";
import { DriverCell } from "@/components/workbench/DriverCell";
import { SegmentedControl } from "@/components/workbench/SegmentedControl";
import { fetchRawSessions } from "@/lib/rawApi";
import { buildStints, fetchReviewLaps, fetchReviewPitWindows, fetchReviewStints } from "@/lib/reviewApi";
import { formatLapTimeMs } from "@/lib/lapModel";
import { windowBounds } from "@/lib/stintWindow";
import { useDataStore } from "@/stores/useDataStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useWorkbenchStore } from "@/stores/useWorkbenchStore";
import { useTabControls } from "@/shell/tabControls";
import type { DetectedStint, PitWindow, ReviewLap, ReviewStintRow } from "@/types/review.type";
import type { RawSession } from "@/types/raw.type";

type Paint = "best" | "personal" | "slow" | "pit";
const PAINT: Record<Paint, string> = { best: "var(--sector-best)", personal: "var(--sector-personal)", slow: "var(--sector-slow)", pit: "var(--pit)" };
const LETTER: Record<string, string> = { SOFT: "S", MEDIUM: "M", HARD: "H", INTERMEDIATE: "I", WET: "W" };
const TYRE: Record<string, string> = { SOFT: "var(--tire-soft)", MEDIUM: "var(--tire-medium)", HARD: "var(--tire-hard)", INTERMEDIATE: "var(--sector-personal)", WET: "var(--pit)" };

export default function StintGraph() {
	const controls = useMemo(() => <StintControls />, []);
	useTabControls("stint", controls);
	const drivers = useDataStore((s) => s.state?.DriverList);
	const timing = useDataStore((s) => s.state?.TimingData);
	const sessionInfo = useDataStore((s) => s.state?.SessionInfo);
	const maxPit = useSettingsStore((s) => s.maxPitTimeToKeepStintSeconds);
	const focus = useWorkbenchStore((s) => s.focusDriver);
	const setFocus = useWorkbenchStore((s) => s.setFocusDriver);
	const setLapsOn = useWorkbenchStore((s) => s.setLapsOn);
	const lapsOn = useWorkbenchStore((s) => s.lapsOn);
	const analysisOn = useWorkbenchStore((s) => s.analysisOn);
	const paintMode = useWorkbenchStore((s) => s.paintMode);
	const scale = useWorkbenchStore((s) => s.windowScale);
	const offset = useWorkbenchStore((s) => s.windowOffset);
	const setOffset = useWorkbenchStore((s) => s.setWindowOffset);
	const analysisStints = useWorkbenchStore((s) => s.analysisStints);
	const toggleStint = useWorkbenchStore((s) => s.toggleAnalysisStint);
	const [sessions, setSessions] = useState<RawSession[]>([]);
	const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
	const [laps, setLaps] = useState<ReviewLap[]>([]);
	const [stintRows, setStintRows] = useState<ReviewStintRow[]>([]);
	const [pitWindows, setPitWindows] = useState<PitWindow[]>([]);

	useEffect(() => { fetchRawSessions(100).then((data) => setSessions(data ?? [])).catch(() => setSessions([])); }, []);
	useEffect(() => {
		if (!sessions.length || !sessionInfo || selectedSessionId) return;
		const match = sessions.find((session) => session.sessionKey === sessionInfo.Key);
		if (match) setSelectedSessionId(match.id);
	}, [sessions, sessionInfo, selectedSessionId]);

	const load = useCallback(() => {
		if (!selectedSessionId) return;
		Promise.all([fetchReviewLaps(selectedSessionId), fetchReviewStints(selectedSessionId), fetchReviewPitWindows(selectedSessionId)])
			.then(([lapRes, stintRes, pitRes]) => { setLaps(lapRes); setStintRows(stintRes); setPitWindows(pitRes); })
			.catch(() => { setLaps([]); setStintRows([]); setPitWindows([]); });
	}, [selectedSessionId]);
	useEffect(() => { load(); }, [load]);

	const signature = useDataStore((s) => {
		const lines = s.state?.TimingData?.Lines;
		if (!lines) return null;
		return Object.entries(lines).map(([nr, line]) => `${nr}:${line.NumberOfLaps ?? 0}`).sort().join(",");
	});
	const viewing = !!selectedSessionId && !!sessionInfo && sessions.some((session) => session.id === selectedSessionId && session.sessionKey === sessionInfo.Key);
	const prev = useRef<string | null>(null);
	useEffect(() => {
		if (!viewing || signature == null) return;
		if (prev.current !== signature) {
			const first = prev.current === null;
			prev.current = signature;
			if (!first) load();
		}
	}, [viewing, signature, load]);

	const stints = useMemo(() => {
		const type = sessions.find((session) => session.id === selectedSessionId)?.sessionType ?? sessionInfo?.Type;
		return buildStints(laps, stintRows, type, pitWindows, maxPit);
	}, [laps, stintRows, sessions, selectedSessionId, sessionInfo, pitWindows, maxPit]);

	useEffect(() => {
		if (analysisStints !== null || stints.size === 0 || !timing) return;
		const order = Object.values(timing.Lines).sort((a, b) => Number.parseInt(a.Position, 10) - Number.parseInt(b.Position, 10)).slice(0, 4);
		for (const line of order) {
			const list = stints.get(Number(line.RacingNumber));
			if (list?.length) toggleStint(`${line.RacingNumber}-${list.length - 1}`);
		}
		if (!order.some((line) => stints.get(Number(line.RacingNumber))?.length)) useWorkbenchStore.getState().clearAnalysisStints();
	}, [analysisStints, stints, timing, toggleStint]);

	const paint = useMemo(() => paintAll([...stints.values()].flat()), [stints]);
	const times = laps.map((lap) => Date.parse(lap.time)).filter((time) => Number.isFinite(time));
	const t0 = times.length ? Math.min(...times) : 0;
	const t1 = times.length ? Math.max(...times) : 0;
	const bounds = windowBounds(t0, t1, scale, offset);
	const selected = new Set(analysisStints ?? []);
	const items: AnalysisItem[] = [];
	const teamCount = new Map<string, number>();
	for (const key of analysisStints ?? []) {
		const [nr, indexText] = key.split("-");
		const list = stints.get(Number(nr));
		const stint = list?.[Number(indexText)];
		const driver = drivers?.[nr];
		if (!stint || !driver) continue;
		const seen = teamCount.get(driver.TeamName) ?? 0;
		teamCount.set(driver.TeamName, seen + 1);
		items.push({ key, tla: driver.Tla, team: driver.TeamName, color: `#${driver.TeamColour}`, compound: stint.compound, stint, live: indexText === String((list?.length ?? 1) - 1), dashed: seen === 1 });
	}
	const order = Object.values(timing?.Lines ?? {}).sort((a, b) => Number.parseInt(a.Position, 10) - Number.parseInt(b.Position, 10));
	const focusLaps = focus ? stints.get(Number(focus)) ?? [] : [];
	const cols = analysisOn && lapsOn ? "minmax(0,1fr) 520px 380px" : analysisOn ? "minmax(0,1fr) 520px" : lapsOn ? "minmax(0,1fr) 380px" : "minmax(0,1fr)";

	return (
		<div className="stint" style={{ gridTemplateColumns: cols }}>
			<div className="wb-panel">
				<div className="wb-panel-h">
					<h3>Stints</h3>
					<span className="dash-muted">{scale === "auto" ? "Full session" : `${scale} min`}</span>
					{scale !== "auto" && <input type="range" min={0} max={100} value={offset} onChange={(event) => setOffset(Number(event.target.value))} />}
					<span className="stint-axis">{[0, 1 / 3, 2 / 3, 1].map((part) => <span key={part}>{clock(bounds.start + (bounds.end - bounds.start) * part)}</span>)}</span>
				</div>
				<div className="dash-rows">
					{order.map((line) => {
						const driver = drivers?.[line.RacingNumber];
						const list = stints.get(Number(line.RacingNumber)) ?? [];
						const last = [...list].reverse().flatMap((stint) => stint.laps).at(-1);
						const lastKey = last ? `${line.RacingNumber}-${last.lap}` : "";
						const on = lapsOn && focus === line.RacingNumber;
						return (
							<div key={line.RacingNumber} className="stint-row" style={{ background: on ? "var(--color-row-selected)" : undefined }} onClick={() => { setFocus(line.RacingNumber); setLapsOn(true); }}>
								<span>{line.Position}</span>
								{driver && <DriverCell color={driver.TeamColour} tla={driver.Tla} number={driver.RacingNumber} />}
								<span className="stint-tyre">{list.length ? <><i style={{ borderColor: TYRE[list[list.length - 1].compound.toUpperCase()] }}>{LETTER[list[list.length - 1].compound.toUpperCase()] ?? "—"}</i>S{list.length} · {list[list.length - 1].lapCount}L</> : "—"}</span>
								<span />
								<span style={{ color: PAINT[paint.global.get(lastKey) ?? "slow"] }}>{last?.lastLaptimeMs != null ? formatLapTimeMs(last.lastLaptimeMs) : "—"}</span>
								<span className="stint-track">
									{list.flatMap((stint, index) => stint.laps.map((lap) => {
										if (lap.lastLaptimeMs == null) return null;
										const time = Date.parse(lap.time);
										const left = ((time - bounds.start) / Math.max(1, bounds.end - bounds.start)) * 100;
										const key = `${line.RacingNumber}-${lap.lap}`;
										const tone = paint.inout.has(key) ? "pit" : (paintMode === "global" ? paint.global : paint.mode).get(key) ?? "slow";
										const isLast = key === lastKey;
										const colour = isLast ? paint.global.get(key) ?? tone : tone;
										return <button key={key} type="button" title={`S${index + 1} L${lap.lap}`} style={{ left: `${left}%`, background: PAINT[colour], boxShadow: selected.has(`${line.RacingNumber}-${index}`) ? "0 0 0 1px var(--color-text)" : undefined }} onClick={(event) => { event.stopPropagation(); toggleStint(`${line.RacingNumber}-${index}`); }} />;
									}))}
									{bounds.end >= t1 - 1 && <i className="live" />}
								</span>
							</div>
						);
					})}
				</div>
				<div className="stint-legend">
					{(paintMode === "global" ? [["best", "Session best so far"], ["personal", "Personal best so far"], ["slow", "Slower"]] : [["best", "Fastest in stint"], ["personal", "Faster than previous lap"], ["slow", "Slower"]]).map(([key, label]) => <span key={key}><i style={{ background: PAINT[key as Paint] }} />{label}</span>)}
					<span><i style={{ background: PAINT.pit }} />In / out lap</span>
					<span className="dash-hint">Click a driver for laps · click lap bars to add or remove a stint from the analysis</span>
				</div>
			</div>
			{analysisOn && <StintAnalysisPanel items={items} onRemove={toggleStint} />}
			{lapsOn && focus && (
				<div className="wb-panel">
					<div className="wb-panel-h"><h3>{drivers?.[focus]?.Tla}</h3><span className="dash-muted">{focusLaps.length} stints · {focusLaps.reduce((sum, stint) => sum + stint.laps.length, 0)} laps</span></div>
					<div className="dash-rows">
						{focusLaps.flatMap((stint, index) => stint.laps.map((lap, lapIndex) => {
							const key = `${focus}-${lap.lap}`;
							const role = paint.inout.has(key) ? (lap === stint.laps[0] ? "Out" : "In") : "";
							return (
								<div key={key} className="laps-row" style={{ background: `color-mix(in srgb, ${drivers?.[focus] ? `#${drivers[focus].TeamColour}` : "#888"} ${[0.14, 0.08, 0.11, 0.05][lapIndex % 4] * 100}%, transparent)` }}>
									<i style={{ background: PAINT[paint.inout.has(key) ? "pit" : (paintMode === "global" ? paint.global : paint.mode).get(key) ?? "slow"] }} />
									<span>L{lap.lap} {role}</span>
									<span>S{index + 1}</span>
									<span>{clock(Date.parse(lap.time), true)}</span>
									<span>{lap.lastLaptimeMs != null ? formatLapTimeMs(lap.lastLaptimeMs) : "—"}</span>
								</div>
							);
						}))}
					</div>
				</div>
			)}
		</div>
	);
}

function paintAll(stints: DetectedStint[]) {
	const mode = new Map<string, Paint>();
	const global = new Map<string, Paint>();
	const inout = new Set<string>();
	const clean: { key: string; driver: number; ms: number; time: number }[] = [];
	for (const stint of stints) {
		const counted = new Set(stint.countedLaps.map((lap) => lap.lap));
		for (const lap of stint.laps) {
			const key = `${stint.driverNr}-${lap.lap}`;
			if (!counted.has(lap.lap)) inout.add(key);
		}
		const rows = stint.countedLaps.filter((lap) => lap.lastLaptimeMs != null);
		const fastest = rows.length ? Math.min(...rows.map((lap) => lap.lastLaptimeMs as number)) : Infinity;
		let previous: number | null = null;
		for (const lap of rows) {
			const key = `${stint.driverNr}-${lap.lap}`;
			const ms = lap.lastLaptimeMs as number;
			mode.set(key, ms === fastest ? "best" : previous != null && ms < previous ? "personal" : "slow");
			previous = ms;
			clean.push({ key, driver: stint.driverNr, ms, time: Date.parse(lap.time) });
		}
	}
	clean.sort((a, b) => a.time - b.time);
	let session = Infinity;
	const driverBest = new Map<number, number>();
	for (const lap of clean) {
		const own = driverBest.get(lap.driver) ?? Infinity;
		global.set(lap.key, lap.ms < session ? "best" : lap.ms < own ? "personal" : "slow");
		if (lap.ms < session) session = lap.ms;
		if (lap.ms < own) driverBest.set(lap.driver, lap.ms);
	}
	return { mode, global, inout };
}

function clock(ms: number, full = false) {
	const date = new Date(ms);
	if (Number.isNaN(date.getTime())) return "—";
	const hh = String(date.getHours()).padStart(2, "0");
	const mm = String(date.getMinutes()).padStart(2, "0");
	if (!full) return `${hh}:${mm}`;
	return `${hh}:${mm}:${String(date.getSeconds()).padStart(2, "0")}.${String(date.getMilliseconds()).padStart(3, "0")}`;
}

function StintControls() {
	const paint = useWorkbenchStore((s) => s.paintMode);
	const setPaint = useWorkbenchStore((s) => s.setPaintMode);
	const analysis = useWorkbenchStore((s) => s.analysisOn);
	const setAnalysis = useWorkbenchStore((s) => s.setAnalysisOn);
	const laps = useWorkbenchStore((s) => s.lapsOn);
	const setLaps = useWorkbenchStore((s) => s.setLapsOn);
	const scale = useWorkbenchStore((s) => s.windowScale);
	const setScale = useWorkbenchStore((s) => s.setWindowScale);
	return (
		<>
			<SegmentedControl value={paint} options={[{ value: "global", label: "Global" }, { value: "stint", label: "Stint" }]} onChange={setPaint} />
			<SegmentedControl value={scale} options={[{ value: "auto", label: "Auto" }, { value: "30", label: "30 min" }, { value: "10", label: "10 min" }]} onChange={setScale} />
			<button type="button" className={`wb-toggle${analysis ? " on" : ""}`} onClick={() => setAnalysis(!analysis)}>Analysis</button>
			<button type="button" className={`wb-toggle${laps ? " on" : ""}`} onClick={() => setLaps(!laps)}>Laps</button>
		</>
	);
}
