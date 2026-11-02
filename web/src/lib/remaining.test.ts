import { describe, expect, it } from "vitest";

import { remainingText } from "./remaining";

const start = Date.parse("2026-10-04T08:33:00.996Z");

describe("remainingText", () => {
	it("keeps a paused clock as sent", () => {
		expect(remainingText({ Remaining: "02:00:00", Utc: "2026-10-04T06:07:02.009Z", Extrapolating: false }, start)).toBe("02:00:00");
	});

	it("counts down from the clock sample while the session is running", () => {
		const clock = { Remaining: "01:59:59", Utc: "2026-10-04T08:33:00.996Z", Extrapolating: true };
		expect(remainingText(clock, start)).toBe("01:59:59");
		expect(remainingText(clock, start + 90_000)).toBe("01:58:29");
		expect(remainingText(clock, start + (2 * 60 * 60 - 1) * 1000)).toBe("00:00:00");
	});

	it("returns nothing when the feed has no remaining time", () => {
		expect(remainingText(undefined, start)).toBeNull();
		expect(remainingText({ Remaining: "" }, start)).toBeNull();
	});
});
