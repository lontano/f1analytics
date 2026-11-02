import { Chip } from "@/components/workbench/Chip";
import { useWorkbenchStore, type GroupId } from "@/stores/useWorkbenchStore";

import { GROUP_COLOR } from "./model";

type Props = { focusNr: string | null; focusTla: string; visible: number; total: number };

export function GroupsBar({ focusNr, focusTla, visible, total }: Props) {
	const groups = useWorkbenchStore((s) => s.groups);
	const isolated = useWorkbenchStore((s) => s.isolatedGroupIds);
	const toggleIsolate = useWorkbenchStore((s) => s.toggleIsolate);
	const clearIsolate = useWorkbenchStore((s) => s.clearIsolate);
	const removeGroup = useWorkbenchStore((s) => s.removeGroup);
	const addGroup = useWorkbenchStore((s) => s.addGroup);
	const free = (["A", "B", "C", "D", "E"] as GroupId[]).some((id) => !groups.some((group) => group.id === id));
	const names = groups.filter((group) => isolated.includes(group.id)).map((group) => group.id).join(" + ");

	return (
		<div className="dash-groups">
			<Chip selected={isolated.length === 0} onClick={clearIsolate}>All drivers</Chip>
			{groups.map((group) => (
				<span key={group.id} className="dash-gchip" style={{ background: isolated.includes(group.id) ? "var(--color-accent)" : "var(--color-accent-soft)", color: isolated.includes(group.id) ? "var(--color-accent-contrast)" : "var(--color-pill-text)" }}>
					<button type="button" className="dash-gmain" onClick={() => toggleIsolate(group.id)}>
						<span className="dash-gdisc" style={{ background: GROUP_COLOR[group.id] }}>{group.id}</span>
						{group.name}
						<span className="dash-gcount">{group.members.length}</span>
					</button>
					<button type="button" className="dash-gx" aria-label={`Remove ${group.name}`} onClick={(event) => { event.stopPropagation(); removeGroup(group.id); }}>✕</button>
				</span>
			))}
			{free && focusNr && (
				<button type="button" className="dash-new" onClick={() => addGroup(focusNr)}>+ New group with {focusTla}</button>
			)}
			<span className="dash-hint">Click a row to focus · squares add or remove the driver from a group · click a group to isolate it</span>
			{isolated.length > 0 && <span className="dash-note">Isolating {names} · {visible} of {total}</span>}
		</div>
	);
}
