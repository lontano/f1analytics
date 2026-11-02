import { describe, expect, it } from "vitest";

import { circuitInstantMs, gmtOffsetMs, sessionStartOffsetMs, startInstantMs } from "./sessionStart";

describe("session start", () => {
	it("applies a GMT offset to a local start time", () => {
		expect(startInstantMs({ StartDate: "2026-10-04T15:00:00", GmtOffset: "03:00:00" })).toBe(Date.parse("2026-10-04T15:00:00+03:00"));
	});

	it("keeps an offset that falls inside the recording", () => {
		const origin = Date.parse("2026-10-04T11:00:00Z");
		const start = Date.parse("2026-10-04T12:00:00Z");
		expect(sessionStartOffsetMs({ StartDate: "2026-10-04T12:00:00Z" }, origin, 3 * 60 * 60 * 1000, null)).toBe(start - origin);
	});

	it("shifts a UTC instant onto the circuit clock", () => {
		expect(gmtOffsetMs("03:00:00")).toBe(3 * 60 * 60 * 1000);
		expect(gmtOffsetMs("-05:00:00")).toBe(-5 * 60 * 60 * 1000);
		const utcMs = Date.parse("2026-10-04T12:00:00Z");
		const local = new Date(circuitInstantMs(utcMs, "03:00:00"));
		expect(local.getUTCHours()).toBe(15);
		expect(local.getUTCMinutes()).toBe(0);
	});

	it("uses the Started mark when the listed start is outside the recording", () => {
		const origin = Date.parse("2026-10-04T06:00:00Z");
		const started = origin + 90_000;
		expect(sessionStartOffsetMs({ StartDate: "2026-10-04T15:00:00Z" }, origin, 60 * 60 * 1000, started)).toBe(90_000);
	});
});
