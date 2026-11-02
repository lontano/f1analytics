import type { ReactNode } from "react";

type Props = { selected?: boolean; children: ReactNode; onClick?: () => void; title?: string };

export function Chip({ selected, children, onClick, title }: Props) {
	return (
		<button type="button" title={title} className={`wb-chip${selected ? " on" : ""}`} onClick={onClick}>
			{children}
		</button>
	);
}
