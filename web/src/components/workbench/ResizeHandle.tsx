type Props = {
	axis: "x" | "y";
	active?: boolean;
	disabled?: boolean;
	onDrag: (delta: number) => void;
	onReset: () => void;
};

export function ResizeHandle({ axis, active, disabled, onDrag, onReset }: Props) {
	return (
		<div
			className={`wb-resize ${axis}${active ? " on" : ""}${disabled ? " off" : ""}`}
			title="Drag to resize · double-click to reset"
			onDoubleClick={() => {
				if (!disabled) onReset();
			}}
			onPointerDown={(event) => {
				if (disabled) return;
				event.preventDefault();
				const start = axis === "x" ? event.clientX : event.clientY;
				const move = (ev: PointerEvent) => onDrag((axis === "x" ? ev.clientX : ev.clientY) - start);
				const up = () => {
					window.removeEventListener("pointermove", move);
					window.removeEventListener("pointerup", up);
				};
				window.addEventListener("pointermove", move);
				window.addEventListener("pointerup", up);
			}}
		>
			<span />
		</div>
	);
}
