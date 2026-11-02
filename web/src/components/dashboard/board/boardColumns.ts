export type BoardColumnKey =
	| "groups"
	| "pos"
	| "driver"
	| "drs"
	| "tyre"
	| "change"
	| "gapMain"
	| "gapSub"
	| "last"
	| "best"
	| "estimated"
	| "sectors"
	| "car";

export type BoardColumnVisibility = Record<BoardColumnKey, boolean>;

export const BOARD_COLUMN_LABELS: Record<BoardColumnKey, string> = {
	groups: "Groups",
	pos: "P",
	driver: "Driver",
	drs: "DRS",
	tyre: "Tyre",
	change: "+/−",
	gapMain: "Gap (main)",
	gapSub: "Gap (sub)",
	last: "Last",
	best: "Best",
	estimated: "Est.",
	sectors: "Sectors",
	car: "Car metrics",
};

export const DEFAULT_BOARD_COLUMNS: BoardColumnVisibility = {
	groups: true,
	pos: true,
	driver: true,
	drs: true,
	tyre: true,
	change: true,
	gapMain: true,
	gapSub: true,
	last: true,
	best: true,
	estimated: true,
	sectors: true,
	car: true,
};

const WIDTH: Record<BoardColumnKey, string> = {
	groups: "0",
	pos: "20px",
	driver: "74px",
	drs: "34px",
	tyre: "88px",
	change: "28px",
	gapMain: "68px",
	gapSub: "72px",
	last: "72px",
	best: "72px",
	estimated: "72px",
	sectors: "minmax(88px, 1fr)",
	car: "140px",
};

export function buildBoardGridColumns(opts: {
	visibility: BoardColumnVisibility;
	groupCount: number;
	pitCols: number;
	pitWithGap: boolean;
	sectorCompact: boolean;
}): string {
	const parts: string[] = [];
	const vis = opts.visibility;
	if (vis.groups) parts.push(`${opts.groupCount * 14 + 2}px`);
	if (vis.pos) parts.push(WIDTH.pos);
	if (vis.driver) parts.push(WIDTH.driver);
	if (vis.drs) parts.push(WIDTH.drs);
	if (vis.tyre) parts.push(WIDTH.tyre);
	if (vis.change) parts.push(WIDTH.change);
	if (vis.gapMain) parts.push(WIDTH.gapMain);
	if (vis.gapSub) parts.push(WIDTH.gapSub);
	if (vis.last) parts.push(WIDTH.last);
	if (vis.best) parts.push(WIDTH.best);
	if (vis.estimated) parts.push(WIDTH.estimated);
	for (let i = 0; i < opts.pitCols; i++) {
		parts.push(opts.pitWithGap ? "64px" : "40px");
	}
	if (vis.sectors) {
		const sectorWidth = opts.sectorCompact ? "minmax(72px, 1fr)" : WIDTH.sectors;
		parts.push(`repeat(3, ${sectorWidth})`);
	}
	if (vis.car) parts.push(WIDTH.car);
	return parts.join(" ");
}
