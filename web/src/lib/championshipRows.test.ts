import { describe, expect, it } from "vitest";

import { gapToLeaderPoints, placeDelta, pointsGain } from "./championshipRows";

describe("championship rows", () => {
	it("counts places gained and lost", () => {
		expect(placeDelta(4, 2)).toBe(2);
		expect(placeDelta(2, 5)).toBe(-3);
	});
	it("counts points gained, including zero", () => {
		expect(pointsGain(10, 18)).toBe(8);
		expect(pointsGain(10, 10)).toBe(0);
	});
	it("dashes the leader and uses a unicode minus otherwise", () => {
		expect(gapToLeaderPoints(25, 25)).toBe("—");
		expect(gapToLeaderPoints(18, 25)).toBe("−7");
	});
});
