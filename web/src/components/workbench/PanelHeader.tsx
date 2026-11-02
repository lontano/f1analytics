import type { ReactNode } from "react";

type Props = { title: string; children?: ReactNode };

export function PanelHeader({ title, children }: Props) {
	return (
		<div className="wb-panel-h">
			<h3>{title}</h3>
			{children}
		</div>
	);
}
