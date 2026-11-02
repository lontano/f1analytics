import { describe, expect, it } from "vitest";

import { archiveSessionId, assignAbsoluteTimes, parseJsonStream, sessionsFromYear, streamOffsetMs, thinTelemetry } from "./f1Archive";

describe("f1 archive streams", () => {
	it("reads a session clock and payload", () => {
		const [row] = parseJsonStream('\uFEFF02:30:10.640{"PitTimes":{"11":[{"Lap":"1"}]}}\n', "PitStopSeries");
		expect(row.offsetMs).toBe((2 * 3600 + 30 * 60 + 10) * 1000 + 640);
		expect(row.topic).toBe("PitStopSeries");
		expect(row.data).toEqual({ PitTimes: { "11": [{ Lap: "1" }] } });
	});

	it("keeps compressed feeds as strings", () => {
		const [row] = parseJsonStream('00:03:52.392"abc"\n', "CarData.z");
		expect(row.topic).toBe("CarDataZ");
		expect(row.data).toBe("abc");
		expect(streamOffsetMs("00:03:52.392")).toBe((3 * 60 + 52) * 1000 + 392);
	});

	it("anchors the recording clock to an embedded timestamp", () => {
		const stamp = "2026-10-04T06:07:57.458Z";
		const [row] = assignAbsoluteTimes([
			{
				offsetMs: 58_044,
				topic: "WeatherDataSeries",
				data: { Series: [{ Timestamp: stamp }] },
			},
		]);
		expect(row.timeMs).toBe(Date.parse(stamp));
	});

	it("ignores a status time that predates the session clock", () => {
		const clock = "2026-10-03T07:47:17.009Z";
		const rows = assignAbsoluteTimes([
			{ offsetMs: 0, topic: "SessionData", data: { StatusSeries: [{ Utc: "2026-10-03T05:39:34.621Z" }] } },
			{ offsetMs: 2412, topic: "ExtrapolatedClock", data: { Utc: clock, Remaining: "00:18:00", Extrapolating: false } },
		]);
		expect(rows[1]?.timeMs).toBe(Date.parse(clock));
		expect(rows[0]?.timeMs).toBe(Date.parse(clock) - 2412);
	});

	it("keeps one car sample per playback step", () => {
		const kept = thinTelemetry([
			{ timeMs: 0, topic: "CarDataZ", data: "a" },
			{ timeMs: 100, topic: "CarDataZ", data: "b" },
			{ timeMs: 500, topic: "CarDataZ", data: "c" },
			{ timeMs: 100, topic: "TimingData", data: { Lines: {} } },
		]);
		expect(kept.map((row) => row.topic === "CarDataZ" ? row.data : row.topic)).toEqual(["a", "c", "TimingData"]);
	});
});

describe("archive session list", () => {
	it("names the meeting with its season and uses a stable id", () => {
		const [session] = sessionsFromYear(2026, {
			Meetings: [
				{
					Key: 1308,
					Name: "Bahrain Grand Prix",
					Sessions: [
						{
							Key: 11731,
							Type: "Race",
							Name: "Race",
							Path: "2026/2026-10-04_Bahrain_Grand_Prix/2026-10-04_Race/",
							StartDate: "2026-10-04T15:00:00",
						},
					],
				},
			],
		});
		expect(session.id).toBe(archiveSessionId("2026/2026-10-04_Bahrain_Grand_Prix/2026-10-04_Race"));
		expect(session.sessionName).toBe("Race");
		expect((session.sessionInfo as { Meeting: { Name: string } }).Meeting.Name).toBe("Bahrain Grand Prix 2026");
	});
});
