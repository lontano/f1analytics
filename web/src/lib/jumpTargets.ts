import { merge } from "@/lib/merge";

export type LapJump = { lap: number; atMs: number };

export type SectionJump = {
	label: string;
	atMs: number;
	endMs: number;
	clockAtMs: number | null;
	clockRemainingMs: number | null;
};

export type JumpIndex = {
	laps: LapJump[];
	sections: SectionJump[];
	totalLaps: number;
	/** Start of each lap, in replay milliseconds, keyed by racing number. */
	driverLaps: Record<string, number[]>;
};

type Update = { timeMs: number; topic: string; data: unknown };
type TimingLine = { Position?: string; RacingNumber?: string; NumberOfLaps?: unknown };

const EMPTY: JumpIndex = { laps: [], sections: [], totalLaps: 0, driverLaps: {} };

const LAP_STICK_MS = 400;

function lapNumber(value: unknown): number | null {
	if (typeof value === "number" && Number.isFinite(value)) return value;
	return null;
}

/**
 * Line crossings for each driver. The first time a lap count is seen is where the
 * recording joined that lap, so only a later increase is a start/finish crossing.
 */
export function collectDriverLaps(updates: Update[], originMs: number, durationMs: number): Record<string, number[]> {
	const state: Record<string, TimingLine> = {};
	const marks: Record<string, number[]> = {};
	for (const update of updates) {
		if (update.topic !== "TimingData") continue;
		const data = asRecord(update.data);
		const lines = data?.Lines;
		if (!lines || typeof lines !== "object" || Array.isArray(lines)) continue;
		const rel = Math.max(0, Math.min(durationMs, update.timeMs - originMs));
		for (const [key, patch] of Object.entries(lines as Record<string, unknown>)) {
			if (!patch || typeof patch !== "object" || Array.isArray(patch)) continue;
			const prev = state[key];
			const merged = merge(prev ?? {}, patch) as TimingLine;
			state[key] = merged;
			const before = lapNumber(prev?.NumberOfLaps);
			const next = lapNumber(merged.NumberOfLaps);
			if (before == null || next == null || next <= before) continue;
			const list = marks[key] ?? [];
			if (list[list.length - 1] !== rel) list.push(rel);
			marks[key] = list;
		}
	}
	return marks;
}

/** Next crossing after the playhead, or the start of the current lap when stepping back. */
export function adjacentLap(marks: number[] | undefined, currentMs: number, direction: 1 | -1): number | null {
	if (!marks?.length) return null;
	if (direction > 0) {
		for (const at of marks) {
			if (at > currentMs + LAP_STICK_MS) return at;
		}
		return null;
	}
	let found: number | null = null;
	for (const at of marks) {
		if (at >= currentMs - LAP_STICK_MS) break;
		found = at;
	}
	return found;
}

export function leaderRacingNumber(lines: Record<string, TimingLine> | null | undefined): string | null {
	if (!lines) return null;
	for (const [key, line] of Object.entries(lines)) {
		if (Number.parseInt(line?.Position ?? "", 10) === 1) return line.RacingNumber || key;
	}
	return null;
}

/** Selected driver when that car is in this session, otherwise the current leader. */
export function lapDriver(
	focus: string | null | undefined,
	lines: Record<string, TimingLine> | null | undefined,
	marks: Record<string, number[]> | null | undefined,
): string | null {
	if (focus && (marks?.[focus] || lines?.[focus])) return focus;
	return leaderRacingNumber(lines);
}

function hmsToMs(value: string): number | null {
	const parts = value.trim().split(":");
	if (parts.length < 2 || parts.length > 3) return null;
	const nums = parts.map((part) => Number(part));
	if (nums.some((n) => !Number.isInteger(n) || n < 0)) return null;
	if (nums.length === 2) return ((nums[0] ?? 0) * 60 + (nums[1] ?? 0)) * 1000;
	return ((nums[0] ?? 0) * 3600 + (nums[1] ?? 0) * 60 + (nums[2] ?? 0)) * 1000;
}

/** Blank jumps to the start of a section. A colon time is remaining time. */
export function parseJumpTime(value: string): number | null | "invalid" {
	const text = value.trim();
	if (!text) return null;
	const ms = hmsToMs(text);
	return ms == null ? "invalid" : ms;
}

function sectionLabel(sessionName: string, part: number): string {
	const name = sessionName.toLowerCase();
	if (name.includes("qualifying")) {
		const prefix = name.includes("sprint") ? "SQ" : "Q";
		return `${prefix}${Math.max(1, part)}`;
	}
	return sessionName.trim() || "Session";
}

function asRecord(data: unknown): Record<string, unknown> | null {
	if (!data || typeof data !== "object" || Array.isArray(data)) return null;
	return data as Record<string, unknown>;
}

export function collectJumpTargets(updates: Update[], originMs: number, durationMs: number, sessionName: string): JumpIndex {
	const ordered = [...updates].sort((a, b) => a.timeMs - b.timeMs);
	const laps: LapJump[] = [];
	const seenLaps = new Set<number>();
	const sections: SectionJump[] = [];
	const usedLabels = new Map<string, number>();
	let totalLaps = 0;
	let part = 0;
	let open = false;
	let starts = 0;

	function unique(label: string): string {
		const count = (usedLabels.get(label) ?? 0) + 1;
		usedLabels.set(label, count);
		return count === 1 ? label : `${label} ${count}`;
	}

	function close(atMs: number) {
		const section = sections[sections.length - 1];
		if (!open || !section) return;
		section.endMs = atMs;
		open = false;
	}

	for (const update of ordered) {
		const rel = Math.max(0, Math.min(durationMs, update.timeMs - originMs));
		const data = asRecord(update.data);
		if (!data) continue;

		if (update.topic === "TimingData" && typeof data.SessionPart === "number") part = data.SessionPart;

		if (update.topic === "SessionStatus" && data.Status === "Started") {
			starts += 1;
			close(rel);
			const partNo = part > 0 ? part : sections.length + 1;
			sections.push({
				label: unique(sectionLabel(sessionName, partNo)),
				atMs: rel,
				endMs: durationMs,
				clockAtMs: null,
				clockRemainingMs: null,
			});
			open = true;
		}

		if (update.topic === "SessionStatus" && data.Status === "Finished") close(rel);

		if (update.topic === "ExtrapolatedClock" && data.Extrapolating === true && open) {
			const section = sections[sections.length - 1];
			const remaining = typeof data.Remaining === "string" ? hmsToMs(data.Remaining) : null;
			if (section && section.clockAtMs == null && remaining != null && rel >= section.atMs - 3000) {
				section.clockAtMs = rel;
				section.clockRemainingMs = remaining;
			}
		}

		if (update.topic === "LapCount") {
			if (typeof data.TotalLaps === "number" && data.TotalLaps > 0) totalLaps = data.TotalLaps;
			if (typeof data.CurrentLap === "number" && data.CurrentLap > 0 && !seenLaps.has(data.CurrentLap)) {
				seenLaps.add(data.CurrentLap);
				laps.push({ lap: data.CurrentLap, atMs: rel });
			}
		}
	}

	const first = laps.find((lap) => lap.lap === 1);
	const green = sections[0];
	if (starts === 1 && first && green && first.atMs < green.atMs) first.atMs = green.atMs;

	const driverLaps = collectDriverLaps(ordered, originMs, durationMs);
	if (!sections.length && !laps.length && Object.keys(driverLaps).length === 0) return EMPTY;
	return { laps, sections, totalLaps: Math.max(totalLaps, ...laps.map((lap) => lap.lap), 0), driverLaps };
}

export function jumpToLap(laps: LapJump[], lap: number): number | null {
	if (!Number.isInteger(lap) || lap < 1) return null;
	return laps.find((item) => item.lap === lap)?.atMs ?? null;
}

/** `remainingMs` null jumps to the green flag. Null result means the section never started its clock. */
export function jumpToSection(section: SectionJump, remainingMs: number | null): number | null {
	if (remainingMs == null) return section.atMs;
	if (section.clockAtMs == null || section.clockRemainingMs == null) return null;
	const at = section.clockAtMs + (section.clockRemainingMs - remainingMs);
	return Math.min(section.endMs, Math.max(section.atMs, at));
}
