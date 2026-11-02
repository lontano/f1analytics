import { describe, expect, it } from "vitest";

import { resolvePlacement, segmentFraction } from "./carPlacement";
import { buildTrackPath, pointAtFraction, projectOnPath } from "./trackPath";

const square = buildTrackPath([
	{ x: 0, y: 0 },
	{ x: 100, y: 0 },
	{ x: 100, y: 100 },
	{ x: 0, y: 100 },
])!;

const sectors = (statuses: number[]) => [{ Segments: statuses.map((Status) => ({ Status })) }];

describe("trackPath", () => {
	it("measures the closed loop and places points by distance", () => {
		expect(square.length).toBe(400);
		expect(pointAtFraction(square, 0.125)).toEqual({ x: 50, y: 0 });
		expect(pointAtFraction(square, 0.875)).toEqual({ x: 0, y: 50 });
		expect(pointAtFraction(square, 1.25)).toEqual(pointAtFraction(square, 0.25));
	});

	it("projects a point back to its lap fraction", () => {
		expect(projectOnPath(square, 100, 50)?.fraction).toBeCloseTo(0.375);
		expect(projectOnPath(square, 0, 40)?.fraction).toBeCloseTo(0.9);
	});

	it("honours the hint window when the track passes close to itself", () => {
		expect(projectOnPath(square, 50, 1, 0.9, 0.05)).toBeNull();
		expect(projectOnPath(square, 50, 1, 0.1, 0.1)?.fraction).toBeCloseTo(0.125);
	});
});

describe("segmentFraction", () => {
	it("is halfway through the segment after the last completed one", () => {
		expect(segmentFraction(sectors([2049, 2048, 0, 0]))).toBeCloseTo(2.5 / 4);
	});
	it("wraps just past S/F when every segment is done", () => {
		expect(segmentFraction(sectors([2049, 2048, 2049, 2051]))).toBeCloseTo(0.5 / 4);
	});
	it("is 0 before the first segment and null without segments", () => {
		expect(segmentFraction(sectors([0, 0, 0, 0]))).toBe(0);
		expect(segmentFraction([])).toBeNull();
	});
});

describe("resolvePlacement", () => {
	const s = sectors([2049, 2048, 0, 0]);
	it("uses X/Y when calibrated and close to the track", () => {
		expect(resolvePlacement(s, { X: 100, Y: 50 }, square, true)).toEqual({ fraction: expect.closeTo(0.375), source: "xy" });
	});
	it("falls back to segments when uncalibrated or off the track", () => {
		expect(resolvePlacement(s, { X: 100, Y: 50 }, square, false)?.source).toBe("segments");
		expect(resolvePlacement(s, { X: 50000, Y: 50000 }, square, true)?.source).toBe("segments");
		expect(resolvePlacement(s, { X: 0, Y: 0 }, square, true)?.source).toBe("segments");
	});
});
