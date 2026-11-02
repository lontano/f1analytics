import { asArray } from "./merge";
import { pointAtFraction, projectOnPath, type TrackPath, type XY } from "./trackPath";

type SegmentSector = { Segments?: { Status?: number }[] | Record<string, { Status?: number }> | null };

/** Farther than this (map units, 1/10 m) from the centreline means the X/Y frame is not this map's. */
export const MAX_OFF_PATH = 2000;

/**
 * Lap fraction from mini-sector progress. A segment's status appears once the car has
 * passed it, so the car is taken to be halfway through the next one.
 */
export function segmentFraction(sectors: SegmentSector[] | Record<string, SegmentSector> | null | undefined): number | null {
	const segments = asArray(sectors).flatMap((sector) => asArray(sector.Segments));
	if (segments.length === 0) return null;
	let completed = 0;
	for (let i = segments.length - 1; i >= 0; i--) {
		if ((segments[i]?.Status ?? 0) !== 0) {
			completed = i + 1;
			break;
		}
	}
	return completed === 0 ? 0 : ((completed + 0.5) / segments.length) % 1;
}

export type Placement = { fraction: number; source: "xy" | "segments" };

/** Real X/Y projected onto the track when the map shares its frame, otherwise mini-sector progress. */
export function resolvePlacement(
	sectors: SegmentSector[] | Record<string, SegmentSector> | null | undefined,
	real: { X: number; Y: number } | null | undefined,
	path: TrackPath | null,
	calibrated: boolean,
): Placement | null {
	const seg = segmentFraction(sectors);
	if (calibrated && path && real && (real.X !== 0 || real.Y !== 0)) {
		const hit = projectOnPath(path, real.X, real.Y, seg);
		if (hit && hit.distance <= MAX_OFF_PATH) return { fraction: hit.fraction, source: "xy" };
	}
	return seg == null ? null : { fraction: seg, source: "segments" };
}

export function placementPoint(path: TrackPath, placement: Placement): XY {
	return pointAtFraction(path, placement.fraction);
}
