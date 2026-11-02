export function pointsGain(current: number, predicted: number): number {
	return predicted - current;
}

export function placeDelta(currentPosition: number, predictedPosition: number): number {
	return currentPosition - predictedPosition;
}

export function gapToLeaderPoints(points: number, leaderPoints: number): string {
	if (points === leaderPoints) return "—";
	return `−${leaderPoints - points}`;
}
