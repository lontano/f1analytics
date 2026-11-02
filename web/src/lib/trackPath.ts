export type XY = { x: number; y: number };

/** Closed centreline. `cum[i]` is the distance from point 0 to point i; the last edge wraps to point 0. */
export type TrackPath = { pts: XY[]; cum: number[]; length: number };

export function buildTrackPath(points: XY[]): TrackPath | null {
	if (points.length < 3) return null;
	const cum = [0];
	for (let i = 1; i < points.length; i++) {
		cum.push(cum[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y));
	}
	const last = points[points.length - 1]!;
	const length = cum[cum.length - 1]! + Math.hypot(points[0]!.x - last.x, points[0]!.y - last.y);
	return length > 0 ? { pts: points, cum, length } : null;
}

/** Point at a lap fraction measured by distance from the S/F point (wraps). */
export function pointAtFraction(path: TrackPath, fraction: number): XY {
	const target = ((((fraction % 1) + 1) % 1)) * path.length;
	const { pts, cum } = path;
	let lo = 0;
	let hi = pts.length - 1;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		if (cum[mid]! <= target) lo = mid;
		else hi = mid - 1;
	}
	const a = pts[lo]!;
	const b = pts[(lo + 1) % pts.length]!;
	const end = lo + 1 < pts.length ? cum[lo + 1]! : path.length;
	const span = end - cum[lo]!;
	const t = span > 0 ? (target - cum[lo]!) / span : 0;
	return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const wrapDelta = (a: number, b: number) => {
	const d = Math.abs(a - b) % 1;
	return Math.min(d, 1 - d);
};

/** Nearest lap fraction for a world point; `hint` limits the search to ±`window` of a lap. */
export function projectOnPath(
	path: TrackPath,
	x: number,
	y: number,
	hint?: number | null,
	window = 0.25,
): { fraction: number; distance: number } | null {
	const { pts, cum, length } = path;
	let best: { fraction: number; distance: number } | null = null;

	for (let i = 0; i < pts.length; i++) {
		const a = pts[i]!;
		const b = pts[(i + 1) % pts.length]!;
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const len2 = dx * dx + dy * dy;
		const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / len2)) : 0;
		const distance = Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
		if (best && distance >= best.distance) continue;

		const fraction = (cum[i]! + Math.sqrt(len2) * t) / length;
		if (hint != null && wrapDelta(fraction, hint) > window) continue;
		best = { fraction: fraction % 1, distance };
	}
	return best;
}
