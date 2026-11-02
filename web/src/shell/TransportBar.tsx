import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { isTimedSession } from "@/lib/bestLapSectors";
import { fetchArchiveSessions, isArchiveSessionId } from "@/lib/f1Archive";
import { adjacentLap, jumpToLap, jumpToSection, lapDriver, parseJumpTime } from "@/lib/jumpTargets";
import { remainingText } from "@/lib/remaining";
import { circuitInstantMs } from "@/lib/sessionStart";
import { fetchRawSessions } from "@/lib/rawApi";
import type { RawSession } from "@/types/raw.type";
import ConnectionStatus from "@/components/ConnectionStatus";
import DataAvailability from "@/components/DataAvailability";
import DelayInput from "@/components/DelayInput";
import DelayTimer from "@/components/DelayTimer";
import { getTrackStatusMessage } from "@/lib/getTrackStatusMessage";
import { getWindDirection } from "@/lib/getWindDirection";
import { useDataStore } from "@/stores/useDataStore";
import { useReplayStore } from "@/stores/useReplayStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useWorkbenchStore } from "@/stores/useWorkbenchStore";

import { BoardColumnMenu } from "@/components/dashboard/board/BoardColumnMenu";

import { readJson, writeJson } from "./storage";
import { useTimingSync } from "./TimingSession";

type Pref = { mode: "live" | "replay"; sessionId: string | null };

const PREF_KEY = "f1a.transport";

function meetingName(session: RawSession): string {
	const info = session.sessionInfo as { Meeting?: { Name?: string } } | null;
	return info?.Meeting?.Name ?? "Unknown Grand Prix";
}

function fmt(ms: number) {
	const s = Math.max(0, Math.floor(ms / 1000));
	const hh = Math.floor(s / 3600);
	const mm = Math.floor((s % 3600) / 60);
	const ss = s % 60;
	if (hh > 0) return `${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
	return `${mm}:${String(ss).padStart(2, "0")}`;
}

export function TransportBar() {
	const [sessions, setSessions] = useState<RawSession[] | null>(null);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [archiveError, setArchiveError] = useState<string | null>(null);
	const [pickedId, setPickedId] = useState<string | null>(() => readJson<Pref>(PREF_KEY, { mode: "replay", sessionId: null }).sessionId);
	const [now, setNow] = useState(() => new Date());
	const [jumpOpen, setJumpOpen] = useState(false);
	const [jumpLap, setJumpLap] = useState("1");
	const [jumpSection, setJumpSection] = useState("");
	const [jumpTime, setJumpTime] = useState("");
	const [jumpAutoplay, setJumpAutoplay] = useState(false);
	const [jumpError, setJumpError] = useState<string | null>(null);
	const jumpField = useRef<HTMLInputElement>(null);

	const mode = useReplayStore((s) => s.mode);
	const sessionId = useReplayStore((s) => s.sessionId);
	const status = useReplayStore((s) => s.status);
	const error = useReplayStore((s) => s.error);
	const loadingProgress = useReplayStore((s) => s.loadingProgress);
	const startTime = useReplayStore((s) => s.startTime);
	const durationMs = useReplayStore((s) => s.durationMs);
	const currentMs = useReplayStore((s) => s.currentMs);
	const playing = useReplayStore((s) => s.playing);
	const speed = useReplayStore((s) => s.speed);
	const startReplay = useReplayStore((s) => s.startReplay);
	const stopReplay = useReplayStore((s) => s.stopReplay);
	const setCurrentMs = useReplayStore((s) => s.setCurrentMs);
	const setPlaying = useReplayStore((s) => s.setPlaying);
	const setSpeed = useReplayStore((s) => s.setSpeed);
	const jumpIndex = useReplayStore((s) => s.jumpIndex);

	const clock = useDataStore((s) => s.state?.ExtrapolatedClock);
	const sessionInfo = useDataStore((s) => s.state?.SessionInfo);
	const timingLines = useDataStore((s) => s.state?.TimingData?.Lines);
	const driverList = useDataStore((s) => s.state?.DriverList);
	const focusNr = useWorkbenchStore((s) => s.focusDriver);
	const lapCount = useDataStore((s) => s.state?.LapCount);
	const weather = useDataStore((s) => s.state?.WeatherData);
	const trackStatus = useDataStore((s) => s.state?.TrackStatus);
	const delay = useSettingsStore((s) => s.delay);
	const safetyColors = useSettingsStore((s) => s.useSafetyCarColors);
	const presentationFocus = useSettingsStore((s) => s.presentationFocus);
	const setPresentationFocus = useSettingsStore((s) => s.setPresentationFocus);
	const { connected } = useTimingSync();

	useEffect(() => {
		const id = window.setInterval(() => setNow(new Date()), 1000);
		return () => window.clearInterval(id);
	}, []);

	useEffect(() => {
		if (!jumpOpen) return;
		jumpField.current?.focus();
		jumpField.current?.select();
		function onKey(event: KeyboardEvent) {
			if (event.key === "Escape") setJumpOpen(false);
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [jumpOpen]);

	useEffect(() => {
		let cancelled = false;
		Promise.all([
			fetchRawSessions(200).then(
				(data) => ({ data, error: null as string | null }),
				(e: unknown) => ({ data: [] as RawSession[], error: e instanceof Error ? e.message : "Could not load stored sessions" }),
			),
			fetchArchiveSessions().then(
				(data) => ({ data, error: null as string | null }),
				() => ({ data: [] as RawSession[], error: "Completed Grands Prix from the F1 archive are unavailable, so Bahrain will not appear in this list." }),
			),
		]).then(([stored, archive]) => {
			if (cancelled) return;
			const seen = new Set<string>();
			const merged: RawSession[] = [];
			for (const session of [...stored.data, ...archive.data]) {
				if (seen.has(session.id)) continue;
				seen.add(session.id);
				merged.push(session);
			}
			setSessions(merged);
			setLoadError(stored.error);
			setArchiveError(archive.data.length ? null : archive.error);
		});
		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (sessionId) setPickedId(sessionId);
	}, [sessionId]);

	useEffect(() => {
		if (!sessions?.length) return;
		const pref = readJson<Pref>(PREF_KEY, { mode: "replay", sessionId: null });
		if (pref.mode === "live") return;
		const preferred = pref.sessionId && sessions.some((session) => session.id === pref.sessionId) ? pref.sessionId : null;
		const stored = sessions.find((session) => !isArchiveSessionId(session.id));
		const id = preferred ?? stored?.id ?? null;
		if (!id) return;
		setPickedId(id);
		const current = useReplayStore.getState();
		if (current.mode === "replay" && current.sessionId === id && (current.status === "loading" || current.status === "ready")) return;
		writeJson(PREF_KEY, { mode: "replay", sessionId: id });
		startReplay(id);
	}, [sessions, startReplay]);

	const meetings = useMemo(() => {
		const map = new Map<string, RawSession[]>();
		for (const session of sessions ?? []) {
			const name = meetingName(session);
			const list = map.get(name) ?? [];
			list.push(session);
			map.set(name, list);
		}
		return [...map.entries()]
			.map(([name, list]) => {
				list.sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? ""));
				const latest = list.reduce((max, session) => ((session.startDate ?? "") > max ? (session.startDate ?? "") : max), "");
				return { name, sessions: list, latest };
			})
			.sort((a, b) => b.latest.localeCompare(a.latest));
	}, [sessions]);

	const picked = sessions?.find((session) => session.id === pickedId) ?? null;
	const gpName = picked ? meetingName(picked) : (meetings[0]?.name ?? "");
	const gpSessions = meetings.find((meeting) => meeting.name === gpName)?.sessions ?? [];

	function choose(id: string) {
		setPickedId(id);
		writeJson(PREF_KEY, { mode: "replay", sessionId: id });
		const current = useReplayStore.getState();
		if (current.mode === "replay" && current.sessionId === id && current.status !== "error") return;
		setPlaying(false);
		startReplay(id);
	}

	function onMeeting(name: string) {
		const group = meetings.find((meeting) => meeting.name === name);
		const next = group?.sessions[group.sessions.length - 1];
		if (next) choose(next.id);
	}

	function goLive() {
		setPlaying(false);
		writeJson(PREF_KEY, { mode: "live", sessionId: pickedId });
		stopReplay();
	}

	function nudge(seconds: number) {
		setCurrentMs(currentMs + seconds * 1000);
	}

	const lapNr = lapDriver(focusNr, timingLines, jumpIndex.driverLaps);
	const lapMarks = lapNr ? jumpIndex.driverLaps[lapNr] : undefined;
	const prevLapAt = adjacentLap(lapMarks, currentMs, -1);
	const nextLapAt = adjacentLap(lapMarks, currentMs, 1);
	const lapWho = focusNr && lapNr === focusNr ? (driverList?.[focusNr]?.Tla || focusNr) : "leader";

	const timed = isTimedSession(sessionInfo);
	const lapMax = jumpIndex.totalLaps || jumpIndex.laps.at(-1)?.lap || 1;

	function openJump() {
		if (!canPlay) return;
		setJumpAutoplay(playing);
		setJumpError(null);
		setJumpLap(String(lapCount?.CurrentLap || jumpIndex.laps[0]?.lap || 1));
		const section = jumpIndex.sections.find((item) => currentMs >= item.atMs && currentMs < item.endMs) ?? jumpIndex.sections[0];
		setJumpSection(section?.label ?? "");
		setJumpTime("");
		setJumpOpen(true);
	}

	function commitJump(event: FormEvent) {
		event.preventDefault();
		if (timed) {
			const section = jumpIndex.sections.find((item) => item.label === jumpSection) ?? jumpIndex.sections[0];
			if (!section) {
				setJumpError("This session has no sections to jump to.");
				return;
			}
			const remaining = parseJumpTime(jumpTime);
			if (remaining === "invalid") {
				setJumpError("Use a remaining time like 12:00 or 1:05:00.");
				return;
			}
			const at = jumpToSection(section, remaining);
			if (at == null) {
				setJumpError("That section has no running clock.");
				return;
			}
			setCurrentMs(at);
		} else {
			const lap = Number.parseInt(jumpLap, 10);
			const at = jumpToLap(jumpIndex.laps, lap);
			if (at == null) {
				setJumpError(`Lap ${jumpLap} isn't in this recording.`);
				return;
			}
			setCurrentMs(at);
		}
		if (jumpAutoplay !== playing) setPlaying(jumpAutoplay);
		setJumpOpen(false);
	}

	const startAbs = startTime ? Date.parse(startTime) : NaN;
	const playheadUtc = Number.isFinite(startAbs) ? startAbs + currentMs : Number.NaN;
	const clockAt = mode === "replay" ? playheadUtc : now.getTime() - delay * 1000;
	const timeRemaining = remainingText(clock, clockAt);

	const at = Number.isFinite(startAbs) ? new Date(startAbs + currentMs) : null;
	const trackClock = at ? new Date(circuitInstantMs(at.getTime(), sessionInfo?.GmtOffset)) : null;
	const clockFormat: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" };
	const revealed = useReplayStore((s) => s.revealed);
	const showReadout = mode === "live" || revealed;
	const canPlay = mode === "replay" && revealed && status === "ready" && durationMs > 0;
	const sessionClock = timeRemaining ?? (mode === "replay" ? fmt(currentMs) : "—");
	const sessionClockLabel = timeRemaining ? "Remaining" : "Session";

	let note = loadError;
	if (!note && status === "loading") note = loadingProgress ?? "Loading session…";
	if (!note && status === "error") note = error ?? "Session failed to load";
	if (!note && mode === "live" && !sessionInfo) note = "No live timing. Pick a stored Grand Prix to load its data.";
	if (!note && mode === "replay" && status === "ready" && durationMs === 0) note = "Snapshot — this recording has no timeline to play.";
	if (!note && archiveError) note = archiveError;

	const country = sessionInfo?.Meeting?.Country?.Code?.toLowerCase();
	const trackCode = trackStatus?.Status ? Number.parseInt(trackStatus.Status, 10) : undefined;
	const trackMsg = getTrackStatusMessage(trackCode);
	const muteSc = !safetyColors && (trackCode === 4 || trackCode === 6 || trackCode === 7);
	const pillColor = muteSc || !trackMsg ? "var(--color-text-muted)" : trackCode === 1 ? "var(--sector-personal)" : trackMsg.hex;
	const fill = durationMs > 0 ? `${Math.min(100, (currentMs / durationMs) * 100)}%` : "0%";
	const wind = weather ? `${Number.parseFloat(weather.WindSpeed).toFixed(1)} m/s ${getWindDirection(Number.parseInt(weather.WindDirection, 10) || 0)}` : null;

	return (
		<div className="transport">
			<div className="transport-row">
				<div className="transport-cluster">
					{showReadout && country && <Flag code={country} />}
					<label className="transport-field gp">
						<span className="transport-k">Grand Prix</span>
						<select value={gpName} disabled={!meetings.length} onChange={(event) => onMeeting(event.target.value)}>
							{meetings.length === 0 && <option value="">{sessions ? "No sessions" : "Loading…"}</option>}
							{meetings.map((meeting) => (
								<option key={meeting.name} value={meeting.name}>{meeting.name}</option>
							))}
						</select>
					</label>
					<label className="transport-field session">
						<span className="transport-k">Session</span>
						<select value={pickedId ?? ""} disabled={!gpSessions.length} onChange={(event) => choose(event.target.value)}>
							{!gpSessions.some((session) => session.id === pickedId) && <option value="">Select session</option>}
							{gpSessions.map((session) => (
								<option key={session.id} value={session.id}>{session.sessionName ?? "Session"}</option>
							))}
						</select>
					</label>
				</div>
				<div className="transport-split" />
				<div className="transport-clock">
					<span className="transport-k">{mode === "replay" && revealed ? "Track" : "Now"}</span>
					<strong>
						{mode === "replay" && revealed && trackClock
							? trackClock.toLocaleTimeString([], clockFormat)
							: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
					</strong>
				</div>
				{showReadout && (
				<button type="button" className="transport-clock" disabled={!canPlay} onClick={openJump}>
					<span className="transport-k">{sessionClockLabel}</span>
					<strong>{sessionClock}</strong>
				</button>
				)}
				{showReadout && (
				<button type="button" className="transport-clock" disabled={!canPlay} onClick={openJump}>
					<span className="transport-k">Lap</span>
					<strong>
						{lapCount ? lapCount.CurrentLap : "—"} <span className="muted">/ {lapCount ? lapCount.TotalLaps : "—"}</span>
					</strong>
				</button>
				)}
				{showReadout && trackMsg && (
					<span className="transport-status" style={{ color: pillColor, background: `color-mix(in srgb, ${pillColor} 12%, transparent)` }}>
						<i />
						{trackMsg.message}
					</span>
				)}
				<div className="transport-right transport-wx">
					{showReadout && weather ? (
						<>
							<span><span className="k">TRC </span>{Math.round(Number.parseFloat(weather.TrackTemp))}°</span>
							<span><span className="k">AIR </span>{Math.round(Number.parseFloat(weather.AirTemp))}°</span>
							<span><span className="k">HUM </span>{Math.round(Number.parseFloat(weather.Humidity))}%</span>
							<span><span className="k">RAIN </span>{weather.Rainfall === "1" ? "Yes" : "No"}</span>
							<span><span className="k">WIND </span>{wind}</span>
						</>
					) : (
						showReadout && <span className="muted">No weather</span>
					)}
				</div>
				<div className="transport-split" />
				<div className="transport-cluster">
					<ConnectionStatus connected={connected} />
					<span className="transport-delay">
						<span className="muted">Delay</span>
						<DelayInput saveDelay={500} className="!w-9 !border-0 !bg-transparent !p-0 text-right" />
						<DelayTimer />
					</span>
					<DataAvailability />
				</div>
			</div>
			<div className="transport-row">
				<div className="transport-play">
					<button type="button" disabled={!canPlay} onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>
						{playing ? "Pause" : "Play"}
					</button>
					<button type="button" disabled={!canPlay || prevLapAt == null} onClick={() => prevLapAt != null && setCurrentMs(prevLapAt)} aria-label={`Previous ${lapWho} lap`} title={`Previous ${lapWho} lap`}>−Lap</button>
					<button type="button" disabled={!canPlay} onClick={() => nudge(-30)} aria-label="Back 30 seconds">−30</button>
					<button type="button" disabled={!canPlay} onClick={() => nudge(-10)} aria-label="Back 10 seconds">−10</button>
					<select aria-label="Playback speed" value={speed} disabled={mode !== "replay"} onChange={(event) => setSpeed(Number.parseFloat(event.target.value))}>
						{[0.25, 0.5, 1, 2, 5, 10].map((value) => (
							<option key={value} value={value}>{value}×</option>
						))}
					</select>
					<button type="button" disabled={!canPlay} onClick={() => nudge(10)} aria-label="Forward 10 seconds">+10</button>
					<button type="button" disabled={!canPlay} onClick={() => nudge(30)} aria-label="Forward 30 seconds">+30</button>
					<button type="button" disabled={!canPlay || nextLapAt == null} onClick={() => nextLapAt != null && setCurrentMs(nextLapAt)} aria-label={`Next ${lapWho} lap`} title={`Next ${lapWho} lap`}>+Lap</button>
					{showReadout && <span className="transport-elapsed">{fmt(currentMs)}</span>}
					<input
						type="range"
						min={0}
						max={Math.max(0, durationMs)}
						step={250}
						value={Math.min(currentMs, Math.max(0, durationMs))}
						disabled={!canPlay}
						aria-label="Session position"
						style={{ ["--fill" as string]: fill }}
						onChange={(event) => {
							setPlaying(false);
							setCurrentMs(Number.parseInt(event.target.value, 10));
						}}
					/>
					{showReadout && <span className="transport-elapsed muted">{fmt(durationMs)}</span>}
					{showReadout && trackClock && <span className="transport-k">{trackClock.toLocaleString([], { ...clockFormat, year: "numeric", month: "numeric", day: "numeric" })}</span>}
					<button type="button" className={mode === "live" ? "active" : ""} onClick={goLive}>Live</button>
					<button type="button" className={presentationFocus ? "active" : ""} title="Hide navigation and side panels" onClick={() => setPresentationFocus(!presentationFocus)}>Focused</button>
					{presentationFocus && <BoardColumnMenu />}
				</div>
			</div>
			{note && showReadout && <p className="transport-note">{note}</p>}
			{jumpOpen && (
				<div className="jump-gate" onClick={() => setJumpOpen(false)}>
					<form className="jump-card" role="dialog" aria-labelledby="jump-title" onClick={(event) => event.stopPropagation()} onSubmit={commitJump}>
						<h2 id="jump-title">{timed ? "Jump to a section" : "Jump to a lap"}</h2>
						{timed ? (
							<>
								{jumpIndex.sections.length > 1 && (
									<label className="jump-field">
										<span className="transport-k">Section</span>
										<select value={jumpSection} onChange={(event) => setJumpSection(event.target.value)}>
											{jumpIndex.sections.map((section) => (
												<option key={section.label} value={section.label}>{section.label}</option>
											))}
										</select>
									</label>
								)}
								{jumpIndex.sections.length === 1 && <p>{jumpIndex.sections[0]?.label}</p>}
								<label className="jump-field">
									<span className="transport-k">Remaining</span>
									<input ref={jumpField} value={jumpTime} placeholder="12:00" onChange={(event) => setJumpTime(event.target.value)} aria-label="Remaining time" />
								</label>
								<p>Leave the time blank to jump to the start.</p>
							</>
						) : (
							<label className="jump-field">
								<span className="transport-k">Lap</span>
								<input ref={jumpField} value={jumpLap} inputMode="numeric" onChange={(event) => setJumpLap(event.target.value)} aria-label={`Lap, 1 to ${lapMax}`} />
							</label>
						)}
						{!timed && <p>1–{lapMax}</p>}
						<label className="jump-check">
							<input type="checkbox" checked={jumpAutoplay} onChange={(event) => setJumpAutoplay(event.target.checked)} />
							Autoplay
						</label>
						{jumpError && <p className="jump-error">{jumpError}</p>}
						<div className="jump-actions">
							<button type="button" onClick={() => setJumpOpen(false)}>Cancel</button>
							<button type="submit">Jump</button>
						</div>
					</form>
				</div>
			)}
		</div>
	);
}

function Flag({ code }: { code: string }) {
	const [ok, setOk] = useState(true);
	if (!ok) return null;
	return <img className="transport-flag" src={`/country-flags/${code}.svg`} alt={code} onError={() => setOk(false)} />;
}
