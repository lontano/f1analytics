type Props = { on: boolean; label: string; size?: "sm" | "md"; onChange: (on: boolean) => void };

export function Switch({ on, label, size = "sm", onChange }: Props) {
	return (
		<button type="button" className={`wb-switch ${size}${on ? " on" : ""}`} onClick={() => onChange(!on)}>
			<span className="wb-switch-track"><span className="wb-switch-knob" /></span>
			{label}
		</button>
	);
}
