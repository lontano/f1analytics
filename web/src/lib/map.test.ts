import { describe, expect, it } from "vitest";

import { positionAlongTrack } from "./map";

const line = [
	{ x: 0, y: 0 },
	{ x: 10, y: 0 },
	{ x: 20, y: 0 },
];

describe("positionAlongTrack", () => {
	it("wraps past the end of the lap back to the start", () => {
		expect(positionAlongTrack(10, 10, line)?.x).toBeCloseTo(0);
		expect(positionAlongTrack(15, 10, line)).toEqual(positionAlongTrack(5, 10, line));
	});

	it("interpolates inside the lap and closes the loop", () => {
		expect(positionAlongTrack(0, 10, line)?.x).toBe(0);
		expect(positionAlongTrack(5, 10, line)?.x).toBeCloseTo(15);
		expect(positionAlongTrack(9, 10, line)?.x).toBeCloseTo(6);
	});

	it("returns null when there is no track", () => {
		expect(positionAlongTrack(1, 10, [])).toBeNull();
		expect(positionAlongTrack(Number.NaN, 10, line)).toBeNull();
	});
});
