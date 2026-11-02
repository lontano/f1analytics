import { describe, expect, it } from "vitest";

import { bestLapAt, collectBestLaps, isTimedSession, noteBestLap, type BestLapMark } from "./bestLapSectors";
import type { TimingDataDriver } from "@/types/state.type";

function driver(patch: Partial<TimingDataDriver>): TimingDataDriver {
	return patch as TimingDataDriver;
}

const flying = driver({
	RacingNumber: "3",
	BestLapTime: { Value: "1:35.130", Position: 1 },
	Sectors: [
		{ Value: "24.609", Status: 0, OverallFastest: false, PersonalFastest: false, Stopped: false, Segments: [{ Status: 2048 }, { Status: 2049 }] },
		{ Value: "31.505", Status: 0, OverallFastest: false, PersonalFastest: false, Stopped: false, Segments: [{ Status: 2051 }, { Status: 2048 }] },
		{ Value: "39.016", Status: 0, OverallFastest: true, PersonalFastest: true, Stopped: false, Segments: [{ Status: 2048 }, { Status: 2049 }] },
	],
});

describe("best lap sectors", () => {
	it("treats practice and qualifying as timed, and a race as not", () => {
		expect(isTimedSession({ Type: "Qualifying", Name: "Qualifying" })).toBe(true);
		expect(isTimedSession({ Type: "Practice", Name: "Practice 1" })).toBe(true);
		expect(isTimedSession({ Type: "Race", Name: "Race" })).toBe(false);
		expect(isTimedSession({ Type: "Sprint", Name: "Sprint" })).toBe(false);
	});

	it("keeps the flying lap and ignores the later in-lap", () => {
		const saved = noteBestLap(undefined, 1_000, flying);
		const inLap = noteBestLap(
			saved,
			2_000,
			driver({
				BestLapTime: { Value: "1:35.130", Position: 1 },
				Sectors: [
					{ Value: "33.878", Status: 0, OverallFastest: false, PersonalFastest: false, Stopped: false, Segments: [{ Status: 2048 }] },
					{ Value: "41.826", Status: 0, OverallFastest: false, PersonalFastest: false, Stopped: false, Segments: [{ Status: 2048 }] },
					{ Value: "59.283", Status: 0, OverallFastest: false, PersonalFastest: false, Stopped: false, Segments: [{ Status: 2064 }] },
				],
			}),
		);
		expect(inLap?.sectors.map((sector) => sector.value)).toEqual(["24.609", "31.505", "39.016"]);
		expect(inLap?.sectors[1]?.segs).toEqual([2051, 2048]);
	});

	it("does not replace colored minisectors with a reset bar", () => {
		const saved = noteBestLap(undefined, 1_000, flying);
		const reset = noteBestLap(saved, 2_000, {
			...flying,
			Sectors: flying.Sectors.map((sector) => ({ ...sector, Segments: sector.Segments.map(() => ({ Status: 0 })) })),
		});
		expect(reset).toBe(saved);
	});

	it("collects marks in time order", () => {
		const marks = collectBestLaps([
			{ timeMs: 1_000, topic: "TimingData", data: { Lines: { "3": flying } } },
			{ timeMs: 2_000, topic: "WeatherData", data: { AirTemp: "28" } },
		]);
		expect(bestLapAt(marks["3"], 500)).toBeUndefined();
		expect(bestLapAt(marks["3"], 1_000)?.sectors[0]?.value).toBe("24.609");
		expect(bestLapAt(undefined as BestLapMark[] | undefined, 1_000)).toBeUndefined();
	});
});
