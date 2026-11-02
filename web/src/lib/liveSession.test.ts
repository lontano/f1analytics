import { describe, expect, it } from "vitest";

import { liveSession, liveSessionOpen } from "./liveSession";

const mexico = {
	SessionInfo: { Meeting: { Name: "Mexico City Grand Prix" }, Name: "Qualifying" },
	SessionStatus: { Status: "Started" },
};

describe("live session", () => {
	it("treats a started session as live", () => {
		expect(liveSessionOpen(mexico)).toBe(true);
		expect(liveSession(mexico)).toEqual({ title: "Mexico City Grand Prix: Qualifying", name: "Qualifying" });
	});

	it("uses the session name when the meeting name is missing", () => {
		const state = { SessionInfo: { Name: "Practice 1" }, SessionStatus: { Status: "Started" } };
		expect(liveSession(state)).toEqual({ title: "Practice 1", name: "Practice 1" });
	});

	it("stays closed until the session is started", () => {
		expect(liveSessionOpen({ SessionInfo: { Name: "Practice 1" } })).toBe(false);
		const inactive = { ...mexico, SessionStatus: { Status: "Inactive" } };
		expect(liveSessionOpen(inactive)).toBe(false);
		expect(liveSession(inactive)).toBeNull();
	});

	it("closes when the session has finished", () => {
		for (const status of ["Ends", "Finalised", "Finished"]) {
			const state = { ...mexico, SessionStatus: { Status: status } };
			expect(liveSessionOpen(state)).toBe(false);
			expect(liveSession(state)).toBeNull();
		}
	});

	it("ignores an empty feed", () => {
		expect(liveSessionOpen(null)).toBe(false);
		expect(liveSessionOpen({})).toBe(false);
		expect(liveSession({})).toBeNull();
	});
});
