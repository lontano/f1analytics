export const SECTOR_S2 = 0.2917;
export const SECTOR_S3 = 0.6667;

export function trackFraction(leaderFraction: number, gapSeconds: number, refLapSeconds: number): { fraction: number; lapsDown: number } {
	if (refLapSeconds <= 0) {
		const wrapped = ((leaderFraction % 1) + 1) % 1;
		return { fraction: wrapped, lapsDown: 0 };
	}
	let fraction = leaderFraction - gapSeconds / refLapSeconds;
	let lapsDown = 0;
	while (fraction < 0) {
		fraction += 1;
		lapsDown += 1;
	}
	while (fraction >= 1) fraction -= 1;
	return { fraction, lapsDown };
}
