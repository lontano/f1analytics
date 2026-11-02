import { SegmentedControl } from "@/components/workbench/SegmentedControl";
import { Switch } from "@/components/workbench/Switch";
import { useWorkbenchStore, type ScenarioKey } from "@/stores/useWorkbenchStore";

import { BoardColumnMenu } from "./BoardColumnMenu";
import { SCENARIOS } from "./model";

export function PitBar() {
	const pit = useWorkbenchStore((s) => s.pit);
	const setPitColMode = useWorkbenchStore((s) => s.setPitColMode);
	const setPitMarks = useWorkbenchStore((s) => s.setPitMarks);
	const toggleScenario = useWorkbenchStore((s) => s.toggleScenario);
	const setScenarioLoss = useWorkbenchStore((s) => s.setScenarioLoss);

	return (
		<div className="dash-pit">
			<span className="wb-k">Scenarios · time lost</span>
			{SCENARIOS.map((scenario) => {
				const state = pit.scenarios[scenario.key];
				const step = (delta: number) => setScenarioLoss(scenario.key, state.loss + delta);
				return (
					<span key={scenario.key} className="dash-scenario" style={{ opacity: state.show ? 1 : 0.6 }}>
						<button type="button" className="dash-check" title="Include this scenario" onClick={() => toggleScenario(scenario.key as ScenarioKey)}>
							<span style={{ background: state.show ? "var(--color-accent)" : "transparent", boxShadow: state.show ? "none" : "inset 0 0 0 1px var(--color-disabled)", color: "var(--color-accent-contrast)" }}>{state.show ? "✓" : ""}</span>
							<i style={{ background: scenario.color }} />
							{scenario.label}
						</button>
						<span className="dash-step">
							<button type="button" onClick={() => step(-0.5)}>−</button>
							<input type="number" step={0.5} min={0} value={state.loss} onChange={(event) => setScenarioLoss(scenario.key, Number(event.target.value))} />
							<span>s</span>
							<button type="button" onClick={() => step(0.5)}>+</button>
						</span>
					</span>
				);
			})}
			<SegmentedControl
				value={pit.colMode}
				options={[{ value: "off", label: "Off" }, { value: "pos", label: "Position" }, { value: "time", label: "Position + gap" }]}
				onChange={setPitColMode}
			/>
			<Switch on={pit.marks} label="Rejoin lines" onChange={setPitMarks} />
			<BoardColumnMenu />
			<span className="dash-hint">Assumes current gaps hold</span>
		</div>
	);
}
