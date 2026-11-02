"use client";

import { useEffect, useState } from "react";

import { remainingText } from "@/lib/remaining";
import { useDataStore } from "@/stores/useDataStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { useReplayStore } from "@/stores/useReplayStore";

import Flag from "@/components/Flag";

const sessionPartPrefix = (name: string) => {
	switch (name) {
		case "Sprint Qualifying":
			return "SQ";
		case "Qualifying":
			return "Q";
		default:
			return "";
	}
};

export default function SessionInfo() {
	const replayMode = useReplayStore((s) => s.mode);
	const startTime = useReplayStore((s) => s.startTime);
	const currentMs = useReplayStore((s) => s.currentMs);
	const clock = useDataStore((state) => state.state?.ExtrapolatedClock);
	const session = useDataStore((state) => state.state?.SessionInfo);
	const timingData = useDataStore((state) => state.state?.TimingData);
	const delay = useSettingsStore((state) => state.delay);
	const [now, setNow] = useState(() => Date.now());

	useEffect(() => {
		if (replayMode === "replay") return;
		const id = window.setInterval(() => setNow(Date.now()), 1000);
		return () => window.clearInterval(id);
	}, [replayMode]);

	const startAbs = startTime ? Date.parse(startTime) : Number.NaN;
	const clockAt = replayMode === "replay" ? (Number.isFinite(startAbs) ? startAbs + currentMs : Number.NaN) : now - delay * 1000;
	const timeRemaining = remainingText(clock, clockAt) ?? undefined;

	return (
		<div className="flex items-center gap-2">
			<Flag countryCode={session?.Meeting.Country.Code} />

			<div className="flex flex-col justify-center">
				{session ? (
					<h1 className="truncate text-sm leading-none font-medium text-white">
						{session.Meeting.Name}: {session.Name ?? "Unknown"}
						{timingData?.SessionPart ? ` ${sessionPartPrefix(session.Name)}${timingData.SessionPart}` : ""}
					</h1>
				) : (
					<div className="h-4 w-[250px] animate-pulse rounded-md bg-zinc-800" />
				)}

				{timeRemaining !== undefined ? (
					<p className="text-2xl leading-none font-extrabold">{timeRemaining}</p>
				) : (
					<div className="mt-1 h-6 w-[150px] animate-pulse rounded-md bg-zinc-800 font-semibold" />
				)}
			</div>
		</div>
	);
}
