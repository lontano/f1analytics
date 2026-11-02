import { useEffect, useRef, useState } from "react";
import { utc } from "@/compat/moment";

import { Chip } from "@/components/workbench/Chip";
import { SegmentedControl } from "@/components/workbench/SegmentedControl";
import { SessionDataPanel } from "@/components/dashboard/board/SessionDataPanel";
import { isArchiveSessionId } from "@/lib/f1Archive";
import { classifyRaceControl, type FeedKind } from "@/lib/feedKind";
import { asArray } from "@/lib/merge";
import { useDataStore } from "@/stores/useDataStore";
import { useReplayStore } from "@/stores/useReplayStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useWorkbenchStore } from "@/stores/useWorkbenchStore";

type Filter = "all" | "flag" | "steward" | "limits" | "radio";

type Row = {
	id: string;
	kind: FeedKind;
	utc: string;
	lap?: number;
	nr?: string;
	text: string;
	flag?: string;
	path?: string;
};

export function Feed() {
	const sessionId = useReplayStore((s) => s.sessionId);
	const [view, setView] = useState<"feed" | "data">("feed");
	const [filter, setFilter] = useState<Filter>("all");
	const messages = useDataStore((s) => s.state?.RaceControlMessages?.Messages);
	const radios = useDataStore((s) => s.state?.TeamRadio?.Captures);
	const drivers = useDataStore((s) => s.state?.DriverList);
	const path = useDataStore((s) => s.state?.SessionInfo?.Path);
	const groups = useWorkbenchStore((s) => s.groups);
	const isolated = useWorkbenchStore((s) => s.isolatedGroupIds);
	const chime = useSettingsStore((s) => s.raceControlChime);
	const volume = useSettingsStore((s) => s.raceControlChimeVolume);
	const audio = useRef<HTMLAudioElement | null>(null);
	const seen = useRef<string[] | null>(null);

	useEffect(() => {
		setView(sessionId && isArchiveSessionId(sessionId) ? "data" : "feed");
	}, [sessionId]);

	useEffect(() => {
		const sound = new Audio("/sounds/chime.mp3");
		sound.volume = volume / 100;
		audio.current = sound;
		return () => { audio.current = null; };
	}, [volume]);

	useEffect(() => {
		if (!messages) return;
		if (!seen.current) {
			seen.current = messages.map((message) => message.Utc);
			return;
		}
		const fresh = messages.filter((message) => !seen.current?.includes(message.Utc));
		if (fresh.length && chime) audio.current?.play().catch(() => undefined);
		seen.current = messages.map((message) => message.Utc);
	}, [messages, chime]);

	const isolatedNrs = new Set(groups.filter((group) => isolated.includes(group.id)).flatMap((group) => group.members));
	const rows: Row[] = [
		...asArray(messages).map((message) => ({
			id: `rc-${message.Utc}-${message.Message}`,
			kind: classifyRaceControl(message),
			utc: message.Utc,
			lap: message.Lap,
			nr: message.Message.match(/CAR (\d+)/)?.[1],
			text: message.Message,
			flag: message.Flag,
		})),
		...asArray(radios).map((capture) => ({
			id: `rd-${capture.Utc}-${capture.Path}`,
			kind: "radio" as const,
			utc: capture.Utc,
			nr: capture.RacingNumber,
			text: "Team radio",
			path: capture.Path,
		})),
	].sort((a, b) => utc(b.utc).diff(utc(a.utc)));
	const visible = isolatedNrs.size ? rows.filter((row) => !row.nr || isolatedNrs.has(row.nr)) : rows;
	const shown = filter === "all" ? visible : visible.filter((row) => row.kind === filter);
	const counts: Record<Filter, number> = {
		all: visible.length,
		flag: visible.filter((row) => row.kind === "flag").length,
		steward: visible.filter((row) => row.kind === "steward").length,
		limits: visible.filter((row) => row.kind === "limits").length,
		radio: visible.filter((row) => row.kind === "radio").length,
	};
	const tally = new Map<string, number>();
	for (const row of visible) if (row.kind === "limits" && row.nr) tally.set(row.nr, (tally.get(row.nr) ?? 0) + 1);

	return (
		<div className="wb-panel dash-feed">
			<div className="wb-panel-h">
				<SegmentedControl value={view} options={[{ value: "feed", label: "Feed" }, { value: "data", label: "Session data" }]} onChange={setView} />
				{view === "feed" && isolatedNrs.size > 0 && <span className="dash-muted">Isolated drivers + general</span>}
				{view === "feed" && (
					<div className="dash-tally">
						{[...tally].map(([nr, count]) => (
							<span key={nr}><i style={{ background: drivers?.[nr] ? `#${drivers[nr].TeamColour}` : "var(--color-text-muted)" }} /><b>{drivers?.[nr]?.Tla ?? nr}</b> {count} TL</span>
						))}
					</div>
				)}
			</div>
			{view === "data" ? <SessionDataPanel /> : (
				<>
			<div className="dash-chips">
				{([["all", "All"], ["flag", "Flags"], ["steward", "Stewards"], ["limits", "Track limits"], ["radio", "Radio"]] as [Filter, string][]).map(([key, label]) => (
					<Chip key={key} selected={filter === key} onClick={() => setFilter(key)}>{label}<span>{counts[key]}</span></Chip>
				))}
			</div>
			<div className="dash-feed-list">
				{shown.map((row) => <FeedRow key={row.id} row={row} base={path ? `https://livetiming.formula1.com/static/${path}` : ""} tla={row.nr ? drivers?.[row.nr]?.Tla : undefined} color={row.nr && drivers?.[row.nr] ? `#${drivers[row.nr].TeamColour}` : undefined} />)}
				{shown.length === 0 && <div className="dash-empty">No messages for the isolated drivers in this filter.</div>}
			</div>
				</>
			)}
		</div>
	);
}

function FeedRow({ row, base, tla, color }: { row: Row; base: string; tla?: string; color?: string }) {
	const time = utc(row.utc).local().format("HH:mm:ss").slice(0, 5);
	const flag = row.flag && row.flag !== "CLEAR" ? `/flags/${row.flag.toLowerCase().replaceAll(" ", "-")}-flag.svg` : null;
	const mark = row.kind === "flag" ? "RC" : row.kind === "limits" ? "TL" : row.kind === "steward" ? "FIA" : "";
	return (
		<div className="dash-frow">
			<div><b>L{row.lap ?? "—"}</b><span>{time}</span></div>
			<div>
				{flag && <img src={flag} alt="" width={18} height={18} />}
				{!flag && mark && <span className="dash-mark">{mark}</span>}
				{row.kind === "radio" && row.path && <Radio src={`${base}${row.path}`} />}
			</div>
			<div>{tla && <b className="dash-who"><i style={{ background: color }} />{tla}</b>} <span style={{ color: row.kind === "radio" ? "var(--color-text-muted)" : "var(--color-text)" }}>{row.kind === "radio" ? <RadioText src={`${base}${row.path}`} /> : row.text}</span></div>
		</div>
	);
}

function Radio({ src }: { src: string }) {
	const ref = useRef<HTMLAudioElement>(null);
	const [on, setOn] = useState(false);
	return (
		<button type="button" className="dash-play" onClick={() => {
			const audio = ref.current;
			if (!audio) return;
			if (on) audio.pause();
			else void audio.play();
			setOn(!on);
		}}>
			<audio ref={ref} src={src} preload="none" onEnded={() => setOn(false)} />
			{on ? "❚❚" : "▶"}
		</button>
	);
}

function RadioText({ src }: { src: string }) {
	const [duration, setDuration] = useState<number | null>(null);
	const label = duration != null && Number.isFinite(duration) ? ` · ${Math.floor(duration / 60)}:${Math.floor(duration % 60).toString().padStart(2, "0")}` : "";
	return <><audio src={src} preload="metadata" onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)} hidden />Team radio{label}</>;
}
