import { describe, expect, it } from "vitest";

import { gapToLeaderSeconds, timingGapText } from "./gapSeconds";
import { referenceLapSeconds } from "./refLap";

describe("gapToLeaderSeconds", () => {
	it("returns 0 for the leader", () => {
		expect(gapToLeaderSeconds(1, "LAP 38", 90)).toBe(0);
	});
	it("parses a signed gap", () => {
		expect(gapToLeaderSeconds(4, "+1.250", 90)).toBe(1.25);
	});
	it("treats +N LAP as laps times the reference, not seconds", () => {
		expect(gapToLeaderSeconds(8, "+1 LAP", 90)).toBe(90);
		expect(gapToLeaderSeconds(9, "+2 LAP", 90)).toBe(180);
		expect(gapToLeaderSeconds(8, "+1 LAP", 90)).not.toBe(1);
	});
	it("rejects empty and bare LAP", () => {
		expect(gapToLeaderSeconds(3, "", 90)).toBeNull();
		expect(gapToLeaderSeconds(3, "LAP", 90)).toBeNull();
	});
});

describe("timingGapText", () => {
	it("keeps a race gap", () => {
		expect(timingGapText({ GapToLeader: "+13.722", IntervalToPositionAhead: { Value: "+1.102" } })).toEqual({
			gap: "+13.722",
			interval: "+1.102",
		});
	});

	it("uses the current qualifying part, then the last part that has a time", () => {
		const stats = [
			{ TimeDiffToFastest: "+1.406", TimeDifftoPositionAhead: "+0.154" },
			{ TimeDiffToFastest: "", TimeDifftoPositionAhead: "" },
			{ TimeDiffToFastest: "", TimeDifftoPositionAhead: "" },
		];
		expect(timingGapText({ Stats: stats }, 3)).toEqual({ gap: "+1.406", interval: "+0.154" });
		expect(timingGapText({ Stats: [{ TimeDiffToFastest: "+0.1", TimeDifftoPositionAhead: "+0.1" }, { TimeDiffToFastest: "+0.4", TimeDifftoPositionAhead: "+0.2" }] }, 2)).toEqual({
			gap: "+0.4",
			interval: "+0.2",
		});
	});

	it("uses the practice time differences", () => {
		expect(timingGapText({ TimeDiffToFastest: "+1.060", TimeDiffToPositionAhead: "+0.213" })).toEqual({
			gap: "+1.060",
			interval: "+0.213",
		});
	});
});

describe("referenceLapSeconds", () => {
	it("falls back to 90", () => {
		expect(referenceLapSeconds([undefined, ""])).toBe(90);
	});
	it("uses the fastest parsed best lap", () => {
		expect(referenceLapSeconds(["1:35.000", "1:30.000"])).toBe(90);
	});
});
