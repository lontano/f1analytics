export type GroupMark = { id: string; name: string; member: boolean; color: string };

type Props = { groups: GroupMark[]; size?: number; onToggle: (id: string) => void };

export function GroupSquares({ groups, size = 12, onToggle }: Props) {
	return (
		<span className="wb-squares" style={{ gap: 2 }}>
			{groups.map((group) => (
				<button
					key={group.id}
					type="button"
					title={group.member ? `Remove from ${group.name}` : `Add to ${group.name}`}
					className={`wb-square${group.member ? " on" : ""}`}
					style={{
						width: size,
						height: size,
						fontSize: size <= 12 ? 7.5 : 10,
						background: group.member ? group.color : "transparent",
						color: group.member ? "var(--color-accent-contrast)" : "var(--color-disabled)",
						boxShadow: group.member ? "none" : "inset 0 0 0 1px var(--color-outline)",
					}}
					onClick={(event) => {
						event.stopPropagation();
						onToggle(group.id);
					}}
				>
					{group.id}
				</button>
			))}
		</span>
	);
}
