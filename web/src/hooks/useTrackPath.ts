"use client";

import { useEffect, useState } from "react";

import { circuitOutline } from "@/lib/circuitOutlines";
import { fetchMap } from "@/lib/fetchMap";
import { buildTrackPath, type TrackPath } from "@/lib/trackPath";
import { useDataStore } from "@/stores/useDataStore";

/**
 * Centreline for the current circuit in the map's original coordinates. `calibrated` is false for
 * hand-made outlines, whose frame does not match the Position.z X/Y feed.
 */
export function useTrackPath(): { path: TrackPath | null; calibrated: boolean } {
	const circuitKey = useDataStore((s) => s.state?.SessionInfo?.Meeting.Circuit.Key);
	const shortName = useDataStore((s) => s.state?.SessionInfo?.Meeting.Circuit.ShortName);
	const sessionStart = useDataStore((s) => s.state?.SessionInfo?.StartDate);
	const [path, setPath] = useState<TrackPath | null>(null);

	useEffect(() => {
		let cancelled = false;
		setPath(null);
		if (!circuitKey) return;
		const parsed = sessionStart ? Date.parse(sessionStart) : Number.NaN;
		const year = Number.isFinite(parsed) ? new Date(parsed).getFullYear() : undefined;
		fetchMap(circuitKey, { year, shortName }).then((map) => {
			if (cancelled || !map) return;
			setPath(buildTrackPath(map.x.map((x, index) => ({ x, y: map.y[index]! }))));
		});
		return () => {
			cancelled = true;
		};
	}, [circuitKey, shortName, sessionStart]);

	const calibrated = !!circuitKey && !circuitOutline(circuitKey, shortName);
	return { path, calibrated };
}
