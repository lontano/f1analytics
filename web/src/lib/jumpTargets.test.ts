import { describe, expect, it } from "vitest";

import { adjacentLap, collectDriverLaps, collectJumpTargets, jumpToLap, jumpToSection, lapDriver, parseJumpTime } from "./jumpTargets";

const origin = 1_000_000;

describe("collectJumpTargets", () => {
	it("puts race lap 1 on the green flag and later laps on the lap counter", () => {
		const index = collectJumpTargets(
			[
				{ timeMs: origin + 5_604, topic: "LapCount", data: { CurrentLap: 1, TotalLaps: 56 } },
				{ timeMs: origin + 8_185_164, topic: "LapCount", data: { TotalLaps: 55 } },
				{ timeMs: origin + 8_760_700, topic: "SessionStatus", data: { Status: "Started" } },
				{ timeMs: origin + 8_912_777, topic: "LapCount", data: { CurrentLap: 2 } },
			],
			origin,
			9_000_000,
			"Race",
		);
		expect(jumpToLap(index.laps, 1)).toBe(8_760_700);
		expect(jumpToLap(index.laps, 2)).toBe(8_912_777);
		expect(index.totalLaps).toBe(55);
		expect(jumpToLap(index.laps, 3)).toBeNull();
	});

	it("splits qualifying into parts and counts down from each running clock", () => {
		const index = collectJumpTargets(
			[
				{ timeMs: origin + 10_500, topic: "TimingData", data: { SessionPart: 1 } },
				{ timeMs: origin + 765_575, topic: "SessionStatus", data: { Status: "Started" } },
				{ timeMs: origin + 766_403, topic: "ExtrapolatedClock", data: { Remaining: "00:17:59", Extrapolating: true } },
				{ timeMs: origin + 1_845_533, topic: "SessionStatus", data: { Status: "Finished" } },
				{ timeMs: origin + 2_205_000, topic: "TimingData", data: { SessionPart: 2 } },
				{ timeMs: origin + 2_265_514, topic: "SessionStatus", data: { Status: "Started" } },
				{ timeMs: origin + 2_266_405, topic: "ExtrapolatedClock", data: { Remaining: "00:14:59", Extrapolating: true } },
				{ timeMs: origin + 3_165_522, topic: "SessionStatus", data: { Status: "Finished" } },
			],
			origin,
			5_000_000,
			"Qualifying",
		);
		expect(index.sections.map((section) => section.label)).toEqual(["Q1", "Q2"]);
		const q1 = index.sections[0];
		expect(q1 && jumpToSection(q1, null)).toBe(765_575);
		expect(q1 && jumpToSection(q1, 10 * 60 * 1000)).toBe(766_403 + ((17 * 60 + 59) * 1000 - 600_000));
	});

	it("names a single practice run from the session", () => {
		const index = collectJumpTargets(
			[
				{ timeMs: origin + 1_000, topic: "SessionStatus", data: { Status: "Started" } },
				{ timeMs: origin + 2_000, topic: "ExtrapolatedClock", data: { Remaining: "01:00:00", Extrapolating: true } },
				{ timeMs: origin + 3_602_000, topic: "SessionStatus", data: { Status: "Finished" } },
			],
			origin,
			4_000_000,
			"Practice 1",
		);
		expect(index.sections.map((section) => section.label)).toEqual(["Practice 1"]);
	});
});

describe("driver laps", () => {
	it("records a line crossing when the lap count increases", () => {
		const laps = collectDriverLaps(
			[
				{ timeMs: origin + 1_000, topic: "TimingData", data: { Lines: { "1": { NumberOfLaps: 0 }, "44": { NumberOfLaps: 0 } } } },
				{ timeMs: origin + 5_000, topic: "TimingData", data: { Lines: { "1": { NumberOfLaps: 1 }, "44": { NumberOfLaps: 1 } } } },
				{ timeMs: origin + 90_000, topic: "TimingData", data: { Lines: { "44": { NumberOfLaps: 2 } } } },
				{ timeMs: origin + 95_000, topic: "TimingData", data: { Lines: { "1": { Sectors: [] } } } },
			],
			origin,
			200_000,
		);
		expect(laps["1"]).toEqual([5_000]);
		expect(laps["44"]).toEqual([5_000, 90_000]);
	});

	it("steps forward to the next crossing and back to the start of the current lap", () => {
		const marks = [5_000, 90_000, 170_000];
		expect(adjacentLap(marks, 10_000, 1)).toBe(90_000);
		expect(adjacentLap(marks, 10_000, -1)).toBe(5_000);
		expect(adjacentLap(marks, 5_000, -1)).toBeNull();
		expect(adjacentLap(marks, 170_000, 1)).toBeNull();
		expect(adjacentLap(marks, 170_000, -1)).toBe(90_000);
		expect(adjacentLap(marks, 170_500, -1)).toBe(170_000);
		expect(adjacentLap(undefined, 0, 1)).toBeNull();
	});

	it("uses the selected driver, and the leader when nobody is selected", () => {
		const lines = { "1": { Position: "1", RacingNumber: "1" }, "44": { Position: "2", RacingNumber: "44" } };
		const marks = { "44": [5_000] };
		expect(lapDriver("44", lines, marks)).toBe("44");
		expect(lapDriver(null, lines, marks)).toBe("1");
		expect(lapDriver("63", lines, {})).toBe("1");
	});
});

describe("parseJumpTime", () => {
	it("accepts a blank start or a remaining time", () => {
		expect(parseJumpTime("")).toBeNull();
		expect(parseJumpTime("12:00")).toBe(12 * 60 * 1000);
		expect(parseJumpTime("1:05:00")).toBe((60 + 5) * 60 * 1000);
		expect(parseJumpTime("noon")).toBe("invalid");
	});
});
