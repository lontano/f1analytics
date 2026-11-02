"use client";

import { create } from "zustand";

import type { BestLapMark } from "@/lib/bestLapSectors";
import type { JumpIndex } from "@/lib/jumpTargets";
import { useDataStore } from "@/stores/useDataStore";

const emptyJump: JumpIndex = { laps: [], sections: [], totalLaps: 0, driverLaps: {} };

export type ReplayMode = "live" | "replay";
export type ReplayStatus = "idle" | "loading" | "ready" | "error";
export type EntryAt = "data" | "session" | "end";

export type TrackStatusSegment = {
	startMs: number;
	endMs: number;
	status: number;
};

type ReplayStore = {
	mode: ReplayMode;
	status: ReplayStatus;
	error: string | null;
	loadingProgress: string | null;

	sessionId: string | null;

	startTime: string | null; // RFC3339
	endTime: string | null; // RFC3339
	durationMs: number;
	eventCount: number;

	currentMs: number;
	playing: boolean;
	speed: number;

	revealed: boolean;
	sessionStartMs: number | null;
	bestLapMarks: Record<string, BestLapMark[]>;
	jumpIndex: JumpIndex;

	trackStatusTimeline: TrackStatusSegment[];

	setMode: (mode: ReplayMode) => void;
	startReplay: (sessionId: string) => void;
	stopReplay: () => void;

	setStatus: (status: ReplayStatus, error?: string | null) => void;
	setLoadingProgress: (msg: string | null) => void;
	setMeta: (meta: { startTime: string | null; endTime: string | null; durationMs: number; eventCount: number }) => void;
	setTrackStatusTimeline: (timeline: TrackStatusSegment[]) => void;

	setCurrentMs: (ms: number) => void;
	setPlaying: (v: boolean) => void;
	setSpeed: (v: number) => void;
	setSessionStartMs: (ms: number | null) => void;
	setBestLapMarks: (marks: Record<string, BestLapMark[]>) => void;
	setJumpIndex: (index: JumpIndex) => void;
	reveal: (at: EntryAt) => void;
};

export const useReplayStore = create<ReplayStore>((set, get) => ({
	mode: "live",
	status: "idle",
	error: null,
	loadingProgress: null,

	sessionId: null,

	startTime: null,
	endTime: null,
	durationMs: 0,
	eventCount: 0,

	currentMs: 0,
	playing: false,
	speed: 1,
	revealed: false,
	sessionStartMs: null,
	bestLapMarks: {},
	jumpIndex: emptyJump,

	trackStatusTimeline: [],

	setMode: (mode) => {
		if (mode === "live") {
			useDataStore.getState().setState(null);
			useDataStore.getState().setCarsData(null);
			useDataStore.getState().setPositions(null);
			set({
				mode: "live",
				status: "idle",
				error: null,
				sessionId: null,
				startTime: null,
				endTime: null,
				durationMs: 0,
				eventCount: 0,
				currentMs: 0,
				playing: false,
				speed: 1,
				revealed: false,
				sessionStartMs: null,
				bestLapMarks: {},
				jumpIndex: emptyJump,
			});
			return;
		}

		// Switching to replay without selecting a session keeps current selection.
		set({ mode: "replay" });
	},

	startReplay: (sessionId) => {
		useDataStore.getState().setState(null);
		useDataStore.getState().setCarsData(null);
		useDataStore.getState().setPositions(null);
		set({
			mode: "replay",
			status: "loading",
			error: null,
			loadingProgress: "Connecting…",
			sessionId,
			currentMs: 0,
			playing: false,
			revealed: false,
			sessionStartMs: null,
			bestLapMarks: {},
			jumpIndex: emptyJump,
		});
	},

	stopReplay: () => {
		get().setMode("live");
	},

	setStatus: (status, error = null) => set({ status, error, loadingProgress: status === "ready" || status === "error" ? null : undefined }),
	setLoadingProgress: (msg) => set({ loadingProgress: msg }),
	setMeta: ({ startTime, endTime, durationMs, eventCount }) =>
		set({
			startTime,
			endTime,
			durationMs: Math.max(0, Math.floor(durationMs)),
			eventCount,
		}),

	setTrackStatusTimeline: (timeline) => set({ trackStatusTimeline: timeline }),

	setCurrentMs: (ms) => {
		const { durationMs } = get();
		const clamped = Math.min(Math.max(0, Math.floor(ms)), Math.max(0, Math.floor(durationMs)));
		set({ currentMs: clamped });
	},
	setPlaying: (v) => set({ playing: v }),
	setSpeed: (v) => set({ speed: Math.min(Math.max(v, 0.1), 20) }),
	setSessionStartMs: (ms) => set({ sessionStartMs: ms }),
	setBestLapMarks: (marks) => set({ bestLapMarks: marks }),
	setJumpIndex: (index) => set({ jumpIndex: index }),
	reveal: (at) => {
		const { durationMs, sessionStartMs } = get();
		const ms = at === "end" ? durationMs : at === "session" ? (sessionStartMs ?? 0) : 0;
		set({ revealed: true, playing: false, currentMs: ms });
	},
}));

