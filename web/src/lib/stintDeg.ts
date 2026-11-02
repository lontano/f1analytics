export function degPerLap(points: { stintLap: number; seconds: number }[]): number {
	if (points.length < 3) return 0;
	const n = points.length;
	const mx = points.reduce((sum, point) => sum + point.stintLap, 0) / n;
	const my = points.reduce((sum, point) => sum + point.seconds, 0) / n;
	const denom = points.reduce((sum, point) => sum + (point.stintLap - mx) ** 2, 0);
	if (denom === 0) return 0;
	return points.reduce((sum, point) => sum + (point.stintLap - mx) * (point.seconds - my), 0) / denom;
}
