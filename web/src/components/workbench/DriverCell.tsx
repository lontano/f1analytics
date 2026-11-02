type Props = { color: string; tla: string; number: string };

export function DriverCell({ color, tla, number }: Props) {
	return (
		<span className="wb-driver">
			<span className="wb-driver-bar" style={{ background: color.startsWith("#") ? color : `#${color}` }} />
			<span className="wb-driver-tla">{tla}</span>
			<span className="wb-driver-nr">{number}</span>
		</span>
	);
}
