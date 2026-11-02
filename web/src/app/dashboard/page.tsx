"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";

import Map from "@/components/dashboard/Map";
import { ComparePanel } from "@/components/dashboard/board/ComparePanel";
import { Feed } from "@/components/dashboard/board/Feed";
import { FocusPanel } from "@/components/dashboard/board/FocusPanel";
import { GroupsBar } from "@/components/dashboard/board/GroupsBar";
import { Leaderboard } from "@/components/dashboard/board/Leaderboard";
import { GROUP_COLOR, useBoard } from "@/components/dashboard/board/model";
import { carFraction, TrackRing } from "@/components/dashboard/TrackRing";
import { Chip } from "@/components/workbench/Chip";
import { PanelHeader } from "@/components/workbench/PanelHeader";
import { ResizeHandle } from "@/components/workbench/ResizeHandle";
import { SegmentedControl } from "@/components/workbench/SegmentedControl";
import { useDataStore } from "@/stores/useDataStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useWorkbenchStore } from "@/stores/useWorkbenchStore";
import { useTabControls } from "@/shell/tabControls";

export default function Page() {
	const controls = useMemo(() => <DashboardControls />, []);
	useTabControls("dashboard", controls);
	const panel = useWorkbenchStore((s) => s.panel);
	const setPanel = useWorkbenchStore((s) => s.setPanel);
	const leftW = useWorkbenchStore((s) => s.leftW);
	const mapW = useWorkbenchStore((s) => s.mapW);
	const setLeft = useWorkbenchStore((s) => s.setLeftW);
	const setMapW = useWorkbenchStore((s) => s.setMapW);
	const resetLeft = useWorkbenchStore((s) => s.resetLeftW);
	const resetMap = useWorkbenchStore((s) => s.resetMapW);
	const focus = useWorkbenchStore((s) => s.focusDriver);
	const isolated = useWorkbenchStore((s) => s.isolatedGroupIds);
	const groups = useWorkbenchStore((s) => s.groups);
	const mapShape = useWorkbenchStore((s) => s.mapShape);
	const setMapShape = useWorkbenchStore((s) => s.setMapShape);
	const highlightGroups = useWorkbenchStore((s) => s.mapHighlightGroups);
	const toggleHighlight = useWorkbenchStore((s) => s.toggleMapHighlightGroup);
	const clearHighlight = useWorkbenchStore((s) => s.clearMapHighlightGroups);
	const board = useBoard();
	const meeting = useDataStore((s) => s.state?.SessionInfo?.Meeting);
	const left0 = useRef(leftW);
	const map0 = useRef(mapW);
	const dashRef = useRef<HTMLDivElement>(null);
	const dock0 = useRef(0);
	const [fitH, setFitH] = useState(0);
	const bottomH = useWorkbenchStore((s) => s.bottomH);
	const setBottomH = useWorkbenchStore((s) => s.setBottomH);
	const sections = useWorkbenchStore((s) => s.bottomSections);
	const toggleSection = useWorkbenchStore((s) => s.toggleBottomSection);
	const selectedNr = board.cars.find((car) => car.nr === focus)?.nr ?? board.cars[0]?.nr;
	const brightNrs = highlightGroups.length
		? groups.filter((group) => highlightGroups.includes(group.id)).flatMap((group) => group.members)
		: undefined;
	const highlightNames = groups.filter((group) => highlightGroups.includes(group.id)).map((group) => group.id).join(" + ");
	const focusTla = useDataStore((s) => (focus ? s.state?.DriverList?.[focus]?.Tla : undefined));
	const compareCount = (isolated.length ? groups.filter((group) => isolated.includes(group.id)) : groups).length;
	const presentationFocus = useSettingsStore((s) => s.presentationFocus);
	const openSections = [sections.group, sections.feed, sections.map].filter(Boolean).length;
	const dockH = bottomH ?? fitH;
	const members = new Set(groups.filter((group) => isolated.includes(group.id)).flatMap((group) => group.members));
	const visibleCars = members.size ? board.cars.filter((car) => members.has(car.nr)).length : board.cars.length;

	useLayoutEffect(() => {
		if (presentationFocus) return;
		const dash = dashRef.current;
		if (!dash) return;
		const measure = () => {
			if (useWorkbenchStore.getState().bottomH != null) return;
			const flags = dash.querySelector(".dash-flags")?.getBoundingClientRect().height ?? 36;
			const room = dash.clientHeight - classificationHeight(dash) - flags - 12;
			const next = Math.max(0, Math.floor(room));
			setFitH((prev) => (prev === next ? prev : next));
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(dash);
		return () => observer.disconnect();
	}, [presentationFocus, board.cars.length, bottomH]);

	function resizeDock(delta: number) {
		const dash = dashRef.current;
		const max = dash ? Math.max(0, dash.clientHeight - 80) : 640;
		setBottomH(Math.min(max, Math.max(0, Math.round(dock0.current - delta))));
	}

	return (
		<div ref={dashRef} className={`dash${presentationFocus ? " dash-focus-surface" : ""}`}>
			<Leaderboard />
			{!presentationFocus && (
				<div className="dash-dock">
					{openSections > 0 && (
						<div onPointerDown={() => { dock0.current = dockH; }}>
							<ResizeHandle axis="y" onDrag={resizeDock} onReset={() => setBottomH(null)} />
						</div>
					)}
					{openSections > 0 && dockH > 0 && (
						<div className="dash-drawer" style={{ height: dockH, gridTemplateColumns: dockColumns(sections, leftW, mapW) }}>
							{sections.group && (
								<div className="wb-panel">
									<GroupsBar focusNr={focus} focusTla={focusTla ?? ""} visible={visibleCars} total={board.cars.length} />
									<PanelHeader title={panel === "focus" ? "Focus" : "Compare"}>
										<SegmentedControl value={panel} options={[{ value: "focus", label: focusTla ? `Focus ${focusTla}` : "Focus" }, { value: "compare", label: `Compare ${compareCount}` }]} onChange={setPanel} />
										{panel === "focus" && <span className="dash-hint">Δ to session-best sector</span>}
									</PanelHeader>
									<div className="dash-panel-body">{panel === "focus" ? <FocusPanel /> : <ComparePanel />}</div>
								</div>
							)}
							{sections.group && (sections.feed || sections.map) && (
								<div onPointerDown={() => { left0.current = leftW; }}>
									<ResizeHandle axis="x" onDrag={(delta) => setLeft(left0.current + delta)} onReset={resetLeft} />
								</div>
							)}
							{sections.feed && <Feed />}
							{sections.feed && sections.map && (
								<div onPointerDown={() => { map0.current = mapW; }}>
									<ResizeHandle axis="x" onDrag={(delta) => setMapW(map0.current - delta)} onReset={resetMap} />
								</div>
							)}
							{sections.map && (
								<div className="wb-panel">
									<PanelHeader title="Track map">
										<span className="dash-muted">{highlightNames ? `Highlighting ${highlightNames}` : meeting?.Circuit.ShortName || meeting?.Name}</span>
									</PanelHeader>
									<div className="dash-map-tools">
										<SegmentedControl value={mapShape} options={[{ value: "circuit", label: "Circuit" }, { value: "circle", label: "Circle" }]} onChange={setMapShape} />
										{groups.length > 0 && (
											<>
												<Chip selected={highlightGroups.length === 0} onClick={clearHighlight}>All</Chip>
												{groups.map((group) => (
													<Chip key={group.id} selected={highlightGroups.includes(group.id)} title={`Highlight ${group.name}`} onClick={() => toggleHighlight(group.id)}>
														<span className="dash-gdisc" style={{ width: 14, height: 14, fontSize: 8, background: GROUP_COLOR[group.id] }}>{group.id}</span>
														{group.name}
													</Chip>
												))}
											</>
										)}
									</div>
									<div className="dash-map">
										{mapShape === "circle" ? (
											<CircleMap highlight={selectedNr} brightNrs={brightNrs} />
										) : (
											<Map highlightDriver={selectedNr} brightNrs={brightNrs} />
										)}
									</div>
								</div>
							)}
						</div>
					)}
					<div className="dash-flags">
						<button type="button" className={`wb-toggle${sections.group ? " on" : ""}`} onClick={() => toggleSection("group")}>Group</button>
						<button type="button" className={`wb-toggle${sections.feed ? " on" : ""}`} onClick={() => toggleSection("feed")}>Feed</button>
						<button type="button" className={`wb-toggle${sections.map ? " on" : ""}`} onClick={() => toggleSection("map")}>Track map</button>
					</div>
				</div>
			)}
		</div>
	);
}

function classificationHeight(dash: HTMLElement) {
	const board = dash.querySelector(".dash-board");
	const rows = dash.querySelector(".dash-rows");
	if (!(board instanceof HTMLElement) || !(rows instanceof HTMLElement)) return 0;
	const pit = board.querySelector(".dash-pit")?.getBoundingClientRect().height ?? 0;
	const head = board.querySelector(".dash-head")?.getBoundingClientRect().height ?? 0;
	return pit + head + rows.scrollHeight;
}

function dockColumns(sections: { group: boolean; feed: boolean; map: boolean }, leftW: number, mapW: number) {
	const parts: string[] = [];
	const add = (size: string) => {
		if (parts.length) parts.push("12px");
		parts.push(size);
	};
	if (sections.group) add(`minmax(220px, ${leftW}px)`);
	if (sections.feed) add("minmax(220px, 1fr)");
	if (sections.map) add(`minmax(220px, ${mapW}px)`);
	return parts.join(" ");
}

function CircleMap({ highlight, brightNrs }: { highlight?: string; brightNrs?: string[] }) {
	const board = useBoard();
	const selected = board.cars.find((car) => car.nr === highlight) ?? board.cars[0];
	const placed = board.cars.map((car) => ({ car, ...carFraction(car, board.leaderFraction, board.refLap, null, 0) }));
	return (
		<div className="ring-wrap">
			<TrackRing cars={placed} selected={selected?.nr} ghosts={[]} interval={selected?.intervalText ?? ""} brightNrs={brightNrs} />
		</div>
	);
}

function DashboardControls() {
	const mode = useSettingsStore((s) => s.mainIntervalMode);
	const setMode = useSettingsStore((s) => s.setMainIntervalMode);
	const metrics = useSettingsStore((s) => s.carMetrics);
	const setMetrics = useSettingsStore((s) => s.setCarMetrics);
	const presentationFocus = useSettingsStore((s) => s.presentationFocus);
	const setPresentationFocus = useSettingsStore((s) => s.setPresentationFocus);
	return (
		<>
			<button type="button" className={`wb-toggle${presentationFocus ? " on" : ""}`} title="Hide navigation and side panels" onClick={() => setPresentationFocus(!presentationFocus)}>Focused</button>
			<SegmentedControl label="Gap to" value={mode} options={[{ value: "previous", label: "Ahead" }, { value: "leader", label: "Leader" }]} onChange={setMode} />
			<button type="button" className={`wb-toggle${metrics ? " on" : ""}`} onClick={() => setMetrics(!metrics)}>Car metrics</button>
		</>
	);
}
