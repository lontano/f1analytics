import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useWorkbenchStore } from "@/stores/useWorkbenchStore";

import { BOARD_COLUMN_LABELS, DEFAULT_BOARD_COLUMNS, type BoardColumnKey } from "./boardColumns";

function menuStyle(anchor: HTMLElement | null): { top: number; left: number } {
	const button = anchor?.querySelector("button");
	if (!button) return { top: -9999, left: 8 };
	const rect = button.getBoundingClientRect();
	return { top: rect.bottom + 4, left: Math.max(8, rect.right - 240) };
}

const ORDER: BoardColumnKey[] = [
	"groups",
	"pos",
	"driver",
	"drs",
	"tyre",
	"change",
	"gapMain",
	"gapSub",
	"last",
	"best",
	"estimated",
	"sectors",
	"car",
];

export function BoardColumnMenu() {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const pop = useRef<HTMLDivElement>(null);
	const columns = useWorkbenchStore((s) => s.boardColumns) ?? DEFAULT_BOARD_COLUMNS;
	const sectorCompact = useWorkbenchStore((s) => s.sectorCompact);
	const setBoardColumn = useWorkbenchStore((s) => s.setBoardColumn);
	const setSectorCompact = useWorkbenchStore((s) => s.setSectorCompact);
	const resetBoardColumns = useWorkbenchStore((s) => s.resetBoardColumns);

	useEffect(() => {
		if (!open) return;
		function place() {
			const anchor = root.current?.querySelector("button");
			const panel = pop.current;
			if (!anchor || !panel) return;
			const rect = anchor.getBoundingClientRect();
			const width = panel.offsetWidth;
			const height = panel.offsetHeight;
			let left = rect.right - width;
			let top = rect.bottom + 4;
			if (left < 8) left = 8;
			if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8);
			if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 4);
			panel.style.top = `${top}px`;
			panel.style.left = `${left}px`;
		}
		function onPointer(event: PointerEvent) {
			const target = event.target as Node;
			if (root.current?.contains(target) || pop.current?.contains(target)) return;
			setOpen(false);
		}
		function onKey(event: KeyboardEvent) {
			if (event.key === "Escape") setOpen(false);
		}
		place();
		window.addEventListener("pointerdown", onPointer, true);
		window.addEventListener("keydown", onKey);
		window.addEventListener("scroll", place, true);
		window.addEventListener("resize", place);
		return () => {
			window.removeEventListener("pointerdown", onPointer, true);
			window.removeEventListener("keydown", onKey);
			window.removeEventListener("scroll", place, true);
			window.removeEventListener("resize", place);
		};
	}, [open]);

	const hidden = ORDER.filter((key) => !columns[key]).length;

	return (
		<div className="dash-colmenu" ref={root}>
			<button type="button" className={`dash-colmenu-btn${open ? " on" : ""}`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
				Columns{hidden > 0 ? ` (${hidden} off)` : ""}
			</button>
			{open && createPortal(
				<div className="dash-colmenu-pop" ref={pop} role="dialog" aria-label="Leaderboard columns" style={menuStyle(root.current)}>
					<div className="dash-colmenu-head">
						<span>Show columns</span>
						<button type="button" className="dash-colmenu-reset" onClick={resetBoardColumns}>Reset</button>
					</div>
					<ul className="dash-colmenu-list">
						{ORDER.map((key) => (
							<li key={key}>
								<label>
									<input
										type="checkbox"
										checked={!!columns[key]}
										onChange={() => setBoardColumn(key, !columns[key])}
									/>
									{BOARD_COLUMN_LABELS[key]}
								</label>
							</li>
						))}
					</ul>
					<div className="dash-colmenu-divider" />
					<label className="dash-colmenu-stack">
						<input type="checkbox" checked={sectorCompact} onChange={() => setSectorCompact(!sectorCompact)} />
						<span>
							<strong>Compact sectors</strong>
							<small>Stack mini-sectors with sector time in one cell (same row height)</small>
						</span>
					</label>
				</div>,
				document.body,
			)}
		</div>
	);
}
