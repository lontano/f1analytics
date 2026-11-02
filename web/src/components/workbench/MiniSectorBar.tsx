export function segmentTone(status: number | undefined): string {
	if (status === 2048 || status === 2052) return "var(--sector-slow)";
	if (status === 2049) return "var(--sector-personal)";
	if (status === 2051) return "var(--sector-best)";
	if (status === 2064) return "var(--pit)";
	return "var(--color-segment-empty)";
}

export function sectorTextColor(overall: boolean, personal: boolean, status: number): string {
	if (overall || status === 2051) return "var(--sector-best)";
	if (personal || status === 2049) return "var(--sector-personal)";
	return "var(--color-text)";
}

type Props = { statuses: number[]; height?: number };

export function MiniSectorBar({ statuses, height = 8 }: Props) {
	return (
		<span className="wb-minis" style={{ height }}>
			{statuses.map((status, index) => (
				<span key={index} style={{ background: segmentTone(status), height }} />
			))}
		</span>
	);
}
