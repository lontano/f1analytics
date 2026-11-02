import type { Positions } from "@/types/state.type";

const valid = (c: { X: number; Y: number } | undefined) => !!c && (c.X !== 0 || c.Y !== 0);

export function lerpPositions(prev: Positions, next: Positions | null, t: number): Positions {
	if (!next || t <= 0) return prev;
	if (t >= 1) return next;

	const out: Positions = { ...next };
	for (const nr of Object.keys(next)) {
		const a = prev[nr];
		const b = next[nr];
		if (!valid(a) || !valid(b)) continue;
		out[nr] = {
			Status: t < 0.5 ? a.Status : b.Status,
			X: a.X + (b.X - a.X) * t,
			Y: a.Y + (b.Y - a.Y) * t,
			Z: a.Z + (b.Z - a.Z) * t,
		};
	}
	return out;
}
