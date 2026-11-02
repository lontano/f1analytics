type Option<T extends string> = { label: string; value: T };

type Props<T extends string> = {
	label?: string;
	value: T;
	options: Option<T>[];
	onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({ label, value, options, onChange }: Props<T>) {
	return (
		<span className="wb-seg">
			{label && <span className="wb-k">{label}</span>}
			<span className="wb-seg-track">
				{options.map((option) => (
					<button key={option.value} type="button" className={option.value === value ? "on" : ""} onClick={() => onChange(option.value)}>
						{option.label}
					</button>
				))}
			</span>
		</span>
	);
}
