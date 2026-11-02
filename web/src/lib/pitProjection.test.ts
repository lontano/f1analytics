import { describe, expect, it } from "vitest";

import { projectRejoin, type GapCar } from "./pitProjection";

const car = (racingNumber: string, position: number, gapSeconds: number | null, inPit = false): GapCar => ({
	racingNumber,
	position,
	gapSeconds,
	inPit,
});

describe("projectRejoin", () => {
	const field = [car("1", 1, 0), car("4", 2, 2), car("81", 3, 8)];

	it("rejoins behind the car whose gap is still under emerge", () => {
		const result = projectRejoin(car("4", 2, 2), field, 7);
		expect(result?.position).toBe(3);
		expect(result?.placesLost).toBe(1);
		expect(result?.ahead).toEqual({ racingNumber: "81", gapSeconds: 1 });
		expect(result?.behind).toBeNull();
	});

	it("returns null in the pit and for a null gap", () => {
		expect(projectRejoin(car("4", 2, 2, true), field, 7)).toBeNull();
		expect(projectRejoin(car("4", 2, null), field, 7)).toBeNull();
	});

	it("ignores cars with a null gap and reports a lead when nobody is ahead", () => {
		const result = projectRejoin(car("1", 1, 0), [car("1", 1, 0), car("4", 2, null), car("81", 3, 5)], 1);
		expect(result?.ahead).toBeNull();
		expect(result?.position).toBe(1);
		expect(result?.behind?.racingNumber).toBe("81");
	});
});
