import { describe, expect, it } from "vitest";

import { degPerLap } from "./stintDeg";

describe("degPerLap", () => {
	it("returns 0 for fewer than three points", () => {
		expect(degPerLap([{ stintLap: 1, seconds: 90 }, { stintLap: 2, seconds: 91 }])).toBe(0);
	});
	it("is positive when laps get slower", () => {
		expect(degPerLap([
			{ stintLap: 1, seconds: 90 },
			{ stintLap: 2, seconds: 91 },
			{ stintLap: 3, seconds: 92 },
		])).toBeCloseTo(1);
	});
	it("is 0 when the slope is flat", () => {
		expect(degPerLap([
			{ stintLap: 1, seconds: 90 },
			{ stintLap: 2, seconds: 90 },
			{ stintLap: 3, seconds: 90 },
		])).toBe(0);
	});
});
