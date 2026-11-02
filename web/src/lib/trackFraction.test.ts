import { describe, expect, it } from "vitest";

import { trackFraction } from "./trackFraction";

describe("trackFraction", () => {
	it("stays on the same lap when the gap is small", () => {
		expect(trackFraction(0.5, 10, 90)).toEqual({ fraction: 0.5 - 10 / 90, lapsDown: 0 });
	});
	it("wraps once", () => {
		const result = trackFraction(0.1, 90, 90);
		expect(result.lapsDown).toBe(1);
		expect(result.fraction).toBeCloseTo(0.1);
	});
	it("does not divide when the reference lap is not positive", () => {
		expect(trackFraction(0.25, 10, 0)).toEqual({ fraction: 0.25, lapsDown: 0 });
	});
});
