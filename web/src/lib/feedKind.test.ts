import { describe, expect, it } from "vitest";

import { classifyRaceControl } from "./feedKind";

describe("classifyRaceControl", () => {
	it("prefers track limits over a flag", () => {
		expect(classifyRaceControl({ Flag: "YELLOW", Message: "CAR 22 TRACK LIMITS AT TURN 18" })).toBe("limits");
	});
	it("classifies a flag", () => {
		expect(classifyRaceControl({ Flag: "YELLOW", Message: "YELLOW IN TRACK SECTOR 9" })).toBe("flag");
	});
	it("classifies a steward note", () => {
		expect(classifyRaceControl({ Message: "5 SECOND TIME PENALTY FOR CAR 4" })).toBe("steward");
	});
	it("leaves other race control in All only", () => {
		expect(classifyRaceControl({ Category: "Drs", Message: "DRS ENABLED" })).toBe("other");
	});
});
