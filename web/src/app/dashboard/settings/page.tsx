"use client";

import { useEffect, useMemo, useState } from "react";

import DelayInput from "@/components/DelayInput";
import DelayTimer from "@/components/DelayTimer";
import { SegmentedControl } from "@/components/workbench/SegmentedControl";
import { Switch } from "@/components/workbench/Switch";
import { useDataStore } from "@/stores/useDataStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useWorkbenchStore, type ScenarioKey } from "@/stores/useWorkbenchStore";
import { useTabControls } from "@/shell/tabControls";

type Kind = "switch" | "interval" | "speed" | "num" | "slider" | "delay" | "fav";
type Row = { label: string; desc: string; kind: Kind; key?: string };

const SECTIONS: { id: string; title: string; intro?: string; rows: Row[] }[] = [
	{ id: "visual", title: "Visual", rows: [
		{ key: "carMetrics", label: "Car metrics", desc: "Gear, speed, throttle, brake and RPM columns on the leaderboard.", kind: "switch" },
		{ key: "tableHeaders", label: "Table headers", desc: "Column headers above driver tables.", kind: "switch" },
		{ key: "showMiniSectors", label: "Mini-sectors", desc: "Segment bars inside each sector.", kind: "switch" },
		{ key: "showBestSectors", label: "Best sectors", desc: "Each driver's best sector time next to the live one.", kind: "switch" },
		{ key: "showEstimatedLap", label: "Estimated current lap", desc: "Projected lap time column on Dashboard and Track Map.", kind: "switch" },
		{ key: "showCornerNumbers", label: "Corner numbers on track map", desc: "", kind: "switch" },
		{ key: "mainIntervalMode", label: "Main interval", desc: "Which gap is the large number in the gap column.", kind: "interval" },
		{ key: "oledMode", label: "OLED mode", desc: "Pure black background behind timing panels.", kind: "switch" },
		{ key: "useSafetyCarColors", label: "Safety car colours", desc: "Tint the track status and map while SC or VSC is out.", kind: "switch" },
	] },
	{ id: "race-control", title: "Race control", rows: [
		{ key: "raceControlChime", label: "Chime on new message", desc: "Plays when a race control message arrives.", kind: "switch" },
		{ key: "raceControlChimeVolume", label: "Chime volume", desc: "Turn the chime on to use this.", kind: "slider" },
	] },
	{ id: "favorites", title: "Favourite drivers", intro: "Favourites get a subtle highlight in tables, feeds and radio lists.", rows: [{ label: "Favourite drivers", desc: "highlight", kind: "fav" }] },
	{ id: "pit", title: "Pit projection", intro: "Default time lost for the pit rejoin columns and ghosts. Each tab can still override them.", rows: [
		{ key: "pitLossGreen", label: "Green flag stop", desc: "Pit lane plus stationary time at racing speed.", kind: "num" },
		{ key: "pitLossSC", label: "Under safety car", desc: "", kind: "num" },
		{ key: "pitLossVSC", label: "Under virtual safety car", desc: "", kind: "num" },
	] },
	{ id: "stints", title: "Stint detection", intro: "Stints are consecutive laps without entering the pits.", rows: [
		{ key: "maxPitTimeToKeepStintSeconds", label: "Max pit time to keep the same stint", desc: "Stops shorter than this (for example a drive-through) do not start a new stint.", kind: "num" },
	] },
	{ id: "units", title: "Units", rows: [{ key: "speedUnit", label: "Speed", desc: "", kind: "speed" }] },
	{ id: "delay", title: "Delay", intro: "Show data this many seconds behind the live edge, to line up with a TV or stream. The same control sits in the transport bar.", rows: [{ label: "Delay", desc: "", kind: "delay" }] },
];

const PIT: Record<string, ScenarioKey> = { pitLossGreen: "green", pitLossSC: "sc", pitLossVSC: "vsc" };

export default function SettingsPage() {
	const [query, setQuery] = useState("");
	const controls = useMemo(() => <SessionSearch />, []);
	useTabControls("session", controls);
	useEffect(() => {
		const onSearch = (event: Event) => setQuery((event as CustomEvent<string>).detail);
		window.addEventListener("session-search", onSearch);
		return () => window.removeEventListener("session-search", onSearch);
	}, []);
	const q = query.trim().toLowerCase();
	const visible = SECTIONS.map((section) => {
		const titleHit = !q || section.title.toLowerCase().includes(q);
		const rows = section.rows.filter((row) => titleHit || `${row.label} ${row.desc}`.toLowerCase().includes(q));
		return { ...section, rows, show: rows.length > 0 };
	}).filter((section) => section.show);

	return (
		<div className="session">
			<nav>
				{SECTIONS.map((section) => {
					const on = visible.some((item) => item.id === section.id);
					return <a key={section.id} href={`#${section.id}`} style={{ color: on ? "var(--color-text-muted)" : "var(--color-disabled)" }}>{section.title}{on ? "" : " –"}</a>;
				})}
			</nav>
			<div className="session-main">
				{visible.length === 0 && <p className="dash-empty">No matching settings</p>}
				{visible.map((section) => (
					<section key={section.id} id={section.id}>
						<h2>{section.title}</h2>
						{section.intro && <p className="session-intro">{section.intro}</p>}
						{section.id !== "favorites" && section.rows.map((row) => <SettingRow key={row.label} row={row} chimeOn={section.id === "race-control"} />)}
						{section.id === "favorites" && <Favourites />}
					</section>
				))}
			</div>
		</div>
	);
}

function SessionSearch() {
	const [value, setValue] = useState("");
	return (
		<input className="session-search" value={value} placeholder="Search settings" onChange={(event) => {
			setValue(event.target.value);
			window.dispatchEvent(new CustomEvent("session-search", { detail: event.target.value }));
		}} />
	);
}

function SettingRow({ row }: { row: Row; chimeOn?: boolean }) {
	const settings = useSettingsStore();
	const setScenarioLoss = useWorkbenchStore((s) => s.setScenarioLoss);
	if (row.kind === "delay") {
		return (
			<div className="session-row">
				<div><b>{row.label}</b><small>{settings.delayIsPaused ? "Counting up — press play when your stream catches up." : ""}</small></div>
				<div className="session-delay">
					<DelayTimer />
					<DelayInput />
					<button type="button" className="session-reset" onClick={() => { settings.setDelay(0); settings.setDelayIsPaused(false); }}>Reset</button>
				</div>
			</div>
		);
	}
	if (row.kind === "slider") {
		const off = !settings.raceControlChime;
		return (
			<div className="session-row">
				<div><b>{row.label}</b><small>{off ? row.desc : ""}</small></div>
				<input type="range" min={0} max={100} value={settings.raceControlChimeVolume} style={{ opacity: off ? 0.4 : 1 }} onChange={(event) => { if (!off) settings.setRaceControlChimeVolume(Number(event.target.value)); }} />
			</div>
		);
	}
	if (row.kind === "interval" || row.kind === "speed") {
		return (
			<div className="session-row">
				<div><b>{row.label}</b><small>{row.desc}</small></div>
				{row.kind === "interval"
					? <SegmentedControl value={settings.mainIntervalMode} options={[{ value: "previous", label: "Car ahead" }, { value: "leader", label: "Leader" }]} onChange={settings.setMainIntervalMode} />
					: <SegmentedControl value={settings.speedUnit} options={[{ value: "metric", label: "km/h" }, { value: "imperial", label: "mph" }]} onChange={settings.setSpeedUnit} />}
			</div>
		);
	}
	if (row.kind === "num" && row.key) {
		const value = settings[row.key as "pitLossGreen"];
		const pit = PIT[row.key];
		const step = pit ? 0.5 : 1;
		const set = (next: number) => {
			if (row.key === "pitLossGreen") settings.setPitLossGreen(next);
			else if (row.key === "pitLossSC") settings.setPitLossSC(next);
			else if (row.key === "pitLossVSC") settings.setPitLossVSC(next);
			else settings.setMaxPitTimeToKeepStintSeconds(next);
			if (pit && useWorkbenchStore.getState().pit.scenarios[pit].loss === value) setScenarioLoss(pit, next);
		};
		return (
			<div className="session-row">
				<div><b>{row.label}</b><small>{row.desc}</small></div>
				<span className="dash-step"><button type="button" onClick={() => set(value - step)}>−</button><input type="number" step={step} min={0} value={value} onChange={(event) => set(Number(event.target.value))} /><span>{pit ? "s" : "s"}</span><button type="button" onClick={() => set(value + step)}>+</button></span>
			</div>
		);
	}
	const on = Boolean(settings[row.key as "carMetrics"]);
	const toggle = (next: boolean) => {
		const key = row.key ?? "";
		if (key === "carMetrics") settings.setCarMetrics(next);
		else if (key === "tableHeaders") settings.setTableHeaders(next);
		else if (key === "showMiniSectors") settings.setShowMiniSectors(next);
		else if (key === "showBestSectors") settings.setShowBestSectors(next);
		else if (key === "showEstimatedLap") settings.setShowEstimatedLap(next);
		else if (key === "showCornerNumbers") settings.setShowCornerNumbers(next);
		else if (key === "oledMode") settings.setOledMode(next);
		else if (key === "useSafetyCarColors") settings.setUseSafetyCarColors(next);
		else if (key === "raceControlChime") settings.setRaceControlChime(next);
	};
	return (
		<div className="session-row">
			<div><b>{row.label}</b><small>{row.desc}</small></div>
			<Switch size="md" on={on} label="" onChange={toggle} />
		</div>
	);
}

function Favourites() {
	const drivers = useDataStore((s) => s.state?.DriverList);
	const favs = useSettingsStore((s) => s.favoriteDrivers);
	const setFavs = useSettingsStore((s) => s.setFavoriteDrivers);
	const rows = Object.values(drivers ?? {})
		.filter((driver) => typeof driver?.Tla === "string" && typeof driver.RacingNumber === "string")
		.sort((a, b) => a.Tla.localeCompare(b.Tla));
	return (
		<div className="session-favs">
			{rows.map((driver) => {
				const on = favs.includes(driver.RacingNumber);
				return (
					<button key={driver.RacingNumber} type="button" className={on ? "on" : ""} onClick={() => setFavs(on ? favs.filter((nr) => nr !== driver.RacingNumber) : [...favs, driver.RacingNumber])}>
						<i style={{ background: `#${driver.TeamColour}` }} />{driver.Tla}<span>{driver.RacingNumber}</span>
					</button>
				);
			})}
			<p>{favs.length ? `${favs.length} selected · click to add or remove` : "None selected · click drivers to add them"}</p>
		</div>
	);
}
