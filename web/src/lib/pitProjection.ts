export type GapCar = { racingNumber: string; position: number; gapSeconds: number | null; inPit: boolean };

export type Rejoin = {
	position: number;
	placesLost: number;
	ahead: { racingNumber: string; gapSeconds: number } | null;
	behind: { racingNumber: string; gapSeconds: number } | null;
};

export function projectRejoin(car: GapCar, others: GapCar[], lossSeconds: number): Rejoin | null {
	if (car.inPit || car.gapSeconds == null) return null;
	const field = others.filter((other) => other.racingNumber !== car.racingNumber && other.gapSeconds != null);
	const emerge = car.gapSeconds + lossSeconds;
	const aheadCar = field.filter((other) => (other.gapSeconds as number) < emerge).sort((a, b) => (b.gapSeconds as number) - (a.gapSeconds as number))[0];
	const behindCar = field.filter((other) => (other.gapSeconds as number) >= emerge).sort((a, b) => (a.gapSeconds as number) - (b.gapSeconds as number))[0];
	const position = 1 + field.filter((other) => (other.gapSeconds as number) < emerge).length;
	return {
		position,
		placesLost: position - car.position,
		ahead: aheadCar ? { racingNumber: aheadCar.racingNumber, gapSeconds: emerge - (aheadCar.gapSeconds as number) } : null,
		behind: behindCar ? { racingNumber: behindCar.racingNumber, gapSeconds: (behindCar.gapSeconds as number) - emerge } : null,
	};
}
