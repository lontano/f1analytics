import { describe, expect, it } from "vitest";

import { windowBounds } from "./stintWindow";

describe("windowBounds", () => {
	it("uses the full span on auto", () => {
		expect(windowBounds(0, 1000, "auto", 40)).toEqual({ start: 0, end: 1000 });
	});
	it("ends at t1 for a 10 minute window at offset 100", () => {
		const t1 = 20 * 60000;
		expect(windowBounds(0, t1, "10", 100).end).toBe(t1);
	});
	it("starts at t0 when the offset is 0", () => {
		expect(windowBounds(50, 50 + 20 * 60000, "10", 0).start).toBe(50);
	});
});