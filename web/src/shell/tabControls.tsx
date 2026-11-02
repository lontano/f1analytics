import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import type { ViewKind } from "./nav";

type Slot = Partial<Record<ViewKind, ReactNode>>;

const TabControlsContext = createContext<{
	controls: Slot;
	setControls: (kind: ViewKind, node: ReactNode | null) => void;
} | null>(null);

export function TabControlsProvider({ children }: { children: ReactNode }) {
	const [controls, setSlot] = useState<Slot>({});
	const setControls = useCallback((kind: ViewKind, node: ReactNode | null) => {
		setSlot((current) => {
			if (node == null) {
				if (current[kind] == null) return current;
				const next = { ...current };
				delete next[kind];
				return next;
			}
			if (current[kind] === node) return current;
			return { ...current, [kind]: node };
		});
	}, []);
	const value = useMemo(() => ({ controls, setControls }), [controls, setControls]);
	return <TabControlsContext.Provider value={value}>{children}</TabControlsContext.Provider>;
}

/** `node` must be memoized by the caller. A fresh element each render re-registers forever. */
export function useTabControls(kind: ViewKind, node: ReactNode) {
	const setControls = useContext(TabControlsContext)?.setControls;
	useEffect(() => {
		if (!setControls) return;
		setControls(kind, node);
		return () => setControls(kind, null);
	}, [setControls, kind, node]);
}

export function ActiveTabControls({ kind }: { kind: ViewKind | null }) {
	const ctx = useContext(TabControlsContext);
	if (!kind || !ctx?.controls[kind]) return null;
	return <div className="tab-controls">{ctx.controls[kind]}</div>;
}
