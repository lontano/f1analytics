import { DEFAULT_BOARD_COLUMNS, type BoardColumnKey, type BoardColumnVisibility } from "@/components/dashboard/board/boardColumns";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type GroupId = "A" | "B" | "C" | "D" | "E";
export type ScenarioKey = "green" | "sc" | "vsc";
const LETTERS: GroupId[] = ["A", "B", "C", "D", "E"];

export type WorkGroup = { id: GroupId; name: string; members: string[] };
export type Scenario = { show: boolean; loss: number };

type Pit = {
	colMode: "off" | "pos" | "time";
	marks: boolean;
	scenarios: Record<ScenarioKey, Scenario>;
};

type WorkbenchState = {
	focusDriver: string | null;
	groups: WorkGroup[];
	isolatedGroupIds: string[];
	panel: "focus" | "compare";
	compareFocus: "all" | GroupId;
	compareBasis: "time" | "sectors" | "track";
	pit: Pit;
	leftW: number;
	mapW: number;
	mapOpen: boolean;
	bottomH: number | null;
	bottomSections: { group: boolean; feed: boolean; map: boolean };
	circleHeight: number;
	standingsOrder: "pred" | "now";
	standingsBars: boolean;
	paintMode: "global" | "stint";
	windowScale: "auto" | "30" | "10";
	windowOffset: number;
	analysisOn: boolean;
	lapsOn: boolean;
	analysisStints: string[] | null;
	sectorsPanel: boolean;
	pitGhosts: boolean;
	mapShape: "circuit" | "circle";
	mapHighlightGroups: GroupId[];
	boardColumns: BoardColumnVisibility;
	sectorCompact: boolean;
	setFocusDriver: (racingNumber: string | null) => void;
	toggleMembership: (groupId: GroupId, racingNumber: string) => void;
	addGroup: (racingNumber: string) => void;
	removeGroup: (id: GroupId) => void;
	toggleIsolate: (id: GroupId) => void;
	clearIsolate: () => void;
	setPanel: (panel: "focus" | "compare") => void;
	setCompareFocus: (focus: "all" | GroupId) => void;
	setCompareBasis: (basis: "time" | "sectors" | "track") => void;
	setPitColMode: (colMode: Pit["colMode"]) => void;
	setPitMarks: (marks: boolean) => void;
	toggleScenario: (key: ScenarioKey) => void;
	setScenarioLoss: (key: ScenarioKey, loss: number) => void;
	setLeftW: (width: number) => void;
	setMapW: (width: number) => void;
	setMapOpen: (open: boolean) => void;
	setBottomH: (height: number | null) => void;
	toggleBottomSection: (key: "group" | "feed" | "map") => void;
	resetLeftW: () => void;
	resetMapW: () => void;
	setCircleHeight: (height: number) => void;
	resetCircleHeight: () => void;
	setStandingsOrder: (order: "pred" | "now") => void;
	setStandingsBars: (on: boolean) => void;
	setPaintMode: (mode: "global" | "stint") => void;
	setWindowScale: (scale: "auto" | "30" | "10") => void;
	setWindowOffset: (offset: number) => void;
	setAnalysisOn: (on: boolean) => void;
	setLapsOn: (on: boolean) => void;
	toggleAnalysisStint: (key: string) => void;
	clearAnalysisStints: () => void;
	setSectorsPanel: (on: boolean) => void;
	setPitGhosts: (on: boolean) => void;
	setMapShape: (shape: "circuit" | "circle") => void;
	toggleMapHighlightGroup: (id: GroupId) => void;
	clearMapHighlightGroups: () => void;
	setBoardColumn: (key: BoardColumnKey, visible: boolean) => void;
	setSectorCompact: (compact: boolean) => void;
	resetBoardColumns: () => void;
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const defaultPit = (): Pit => ({
	colMode: "time",
	marks: true,
	scenarios: {
		green: { show: true, loss: 28.5 },
		sc: { show: true, loss: 14 },
		vsc: { show: true, loss: 19.5 },
	},
});

function legacyCircle(): number {
	try {
		if (localStorage.getItem("workbench-storage")) return 520;
		const raw = localStorage.getItem("trackmap.circleHeight");
		const parsed = raw ? Number.parseInt(raw, 10) : NaN;
		return Number.isFinite(parsed) ? clamp(parsed, 280, 760) : 520;
	} catch {
		return 520;
	}
}

const dataDefaults = () => ({
	focusDriver: null as string | null,
	groups: [] as WorkGroup[],
	isolatedGroupIds: [] as string[],
	panel: "compare" as const,
	compareFocus: "all" as const,
	compareBasis: "time" as const,
	pit: defaultPit(),
	leftW: 900,
	mapW: 380,
	mapOpen: true,
	bottomH: null,
	bottomSections: { group: true, feed: true, map: true },
	circleHeight: 520,
	standingsOrder: "pred" as const,
	standingsBars: true,
	paintMode: "global" as const,
	windowScale: "auto" as const,
	windowOffset: 100,
	analysisOn: true,
	lapsOn: false,
	analysisStints: null as string[] | null,
	sectorsPanel: true,
	pitGhosts: true,
	mapShape: "circuit" as const,
	mapHighlightGroups: [] as GroupId[],
	boardColumns: { ...DEFAULT_BOARD_COLUMNS },
	sectorCompact: false,
});

export const useWorkbenchStore = create<WorkbenchState>()(
	persist(
		(set) => ({
			...dataDefaults(),
			circleHeight: legacyCircle(),
			setFocusDriver: (focusDriver) => set({ focusDriver }),
			toggleMembership: (groupId, racingNumber) =>
				set((state) => ({
					groups: state.groups.map((group) =>
						group.id !== groupId
							? group
							: {
									...group,
									members: group.members.includes(racingNumber)
										? group.members.filter((id) => id !== racingNumber)
										: [...group.members, racingNumber],
								},
					),
				})),
			addGroup: (racingNumber) =>
				set((state) => {
					const id = LETTERS.find((letter) => !state.groups.some((group) => group.id === letter));
					if (!id) return state;
					return { groups: [...state.groups, { id, name: `Group ${id}`, members: [racingNumber] }] };
				}),
			removeGroup: (id) =>
				set((state) => ({
					groups: state.groups.filter((group) => group.id !== id),
					isolatedGroupIds: state.isolatedGroupIds.filter((groupId) => groupId !== id),
					mapHighlightGroups: state.mapHighlightGroups.filter((groupId) => groupId !== id),
				})),
			toggleIsolate: (id) =>
				set((state) => ({
					isolatedGroupIds: state.isolatedGroupIds.includes(id)
						? state.isolatedGroupIds.filter((groupId) => groupId !== id)
						: [...state.isolatedGroupIds, id],
				})),
			clearIsolate: () => set({ isolatedGroupIds: [] }),
			setPanel: (panel) => set({ panel }),
			setCompareFocus: (compareFocus) => set({ compareFocus }),
			setCompareBasis: (compareBasis) => set({ compareBasis }),
			setPitColMode: (colMode) => set((state) => ({ pit: { ...state.pit, colMode } })),
			setPitMarks: (marks) => set((state) => ({ pit: { ...state.pit, marks } })),
			toggleScenario: (key) =>
				set((state) => ({
					pit: { ...state.pit, scenarios: { ...state.pit.scenarios, [key]: { ...state.pit.scenarios[key], show: !state.pit.scenarios[key].show } } },
				})),
			setScenarioLoss: (key, loss) =>
				set((state) => ({
					pit: {
						...state.pit,
						scenarios: { ...state.pit.scenarios, [key]: { ...state.pit.scenarios[key], loss: Math.max(0, Math.round(loss * 10) / 10) } },
					},
				})),
			setLeftW: (width) => set({ leftW: clamp(Math.round(width), 460, 1180) }),
			setMapW: (width) => set({ mapW: clamp(Math.round(width), 260, 720) }),
			setMapOpen: (mapOpen) => set((state) => ({ mapOpen, bottomSections: { ...state.bottomSections, map: mapOpen } })),
			setBottomH: (bottomH) => set({ bottomH }),
			toggleBottomSection: (key) =>
				set((state) => {
					const bottomSections = { ...state.bottomSections, [key]: !state.bottomSections[key] };
					return { bottomSections, mapOpen: key === "map" ? bottomSections.map : state.mapOpen };
				}),
			resetLeftW: () => set({ leftW: 900 }),
			resetMapW: () => set({ mapW: 380 }),
			setCircleHeight: (height) => set({ circleHeight: clamp(Math.round(height), 280, 760) }),
			resetCircleHeight: () => set({ circleHeight: 520 }),
			setStandingsOrder: (standingsOrder) => set({ standingsOrder }),
			setStandingsBars: (standingsBars) => set({ standingsBars }),
			setPaintMode: (paintMode) => set({ paintMode }),
			setWindowScale: (windowScale) => set({ windowScale, windowOffset: 100 }),
			setWindowOffset: (offset) => set({ windowOffset: clamp(offset, 0, 100) }),
			setAnalysisOn: (analysisOn) => set({ analysisOn }),
			setLapsOn: (lapsOn) => set({ lapsOn }),
			toggleAnalysisStint: (key) =>
				set((state) => {
					const current = state.analysisStints ?? [];
					return { analysisStints: current.includes(key) ? current.filter((item) => item !== key) : [...current, key] };
				}),
			clearAnalysisStints: () => set({ analysisStints: [] }),
			setSectorsPanel: (sectorsPanel) => set({ sectorsPanel }),
			setPitGhosts: (pitGhosts) => set({ pitGhosts }),
			setMapShape: (mapShape) => set({ mapShape }),
			toggleMapHighlightGroup: (id) =>
				set((state) => ({
					mapHighlightGroups: state.mapHighlightGroups.includes(id)
						? state.mapHighlightGroups.filter((groupId) => groupId !== id)
						: [...state.mapHighlightGroups, id],
				})),
			clearMapHighlightGroups: () => set({ mapHighlightGroups: [] }),
			setBoardColumn: (key, visible) =>
				set((state) => ({ boardColumns: { ...state.boardColumns, [key]: visible } })),
			setSectorCompact: (sectorCompact) => set({ sectorCompact }),
			resetBoardColumns: () => set({ boardColumns: { ...DEFAULT_BOARD_COLUMNS }, sectorCompact: false }),
		}),
		{
			name: "workbench-storage",
			version: 3,
			storage: createJSONStorage(() => localStorage),
			migrate: (persisted, version) => {
				const base = version >= 1 ? (persisted as Partial<WorkbenchState>) : {};
				const sections = dataDefaults().bottomSections;
				return {
					...dataDefaults(),
					...base,
					boardColumns: { ...DEFAULT_BOARD_COLUMNS, ...base.boardColumns },
					sectorCompact: base.sectorCompact ?? false,
					bottomH: base.bottomH ?? null,
					bottomSections: version >= 3 && base.bottomSections ? { ...sections, ...base.bottomSections } : sections,
					mapOpen: version >= 3 ? (base.bottomSections?.map ?? base.mapOpen ?? true) : true,
				};
			},
			partialize: (state) => {
				const {
					setFocusDriver: _a,
					toggleMembership: _b,
					addGroup: _c,
					removeGroup: _d,
					toggleIsolate: _e,
					clearIsolate: _f,
					setPanel: _g,
					setCompareFocus: _h,
					setCompareBasis: _i,
					setPitColMode: _j,
					setPitMarks: _k,
					toggleScenario: _l,
					setScenarioLoss: _m,
					setLeftW: _n,
					setMapW: _o,
					setMapOpen: _p,
					setBottomH: _bottomH,
					toggleBottomSection: _bottomSections,
					resetLeftW: _q,
					resetMapW: _r,
					setCircleHeight: _s,
					resetCircleHeight: _t,
					setStandingsOrder: _u,
					setStandingsBars: _v,
					setPaintMode: _w,
					setWindowScale: _x,
					setWindowOffset: _y,
					setAnalysisOn: _z,
					setLapsOn: _aa,
					toggleAnalysisStint: _ab,
					clearAnalysisStints: _ac,
					setSectorsPanel: _ad,
					setPitGhosts: _ae,
					setMapShape: _af,
					toggleMapHighlightGroup: _ag,
					clearMapHighlightGroups: _ah,
					setBoardColumn: _ai,
					setSectorCompact: _aj,
					resetBoardColumns: _ak,
					...data
				} = state;
				return data;
			},
		},
	),
);
