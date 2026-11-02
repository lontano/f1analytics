"use client";

import { useMemo } from "react";
import clsx from "clsx";

import { useDataStore } from "@/stores/useDataStore";

type SignalStatus = "active" | "stale" | "none";

function useGpsStatus(): SignalStatus {
	const positions = useDataStore((s) => s.positions);
	return useMemo(() => {
		if (!positions) return "none";
		const entries = Object.values(positions);
		if (entries.length === 0) return "stale";
		// At least one car has non-zero coordinates.
		const hasCoords = entries.some((p) => p.X !== 0 || p.Y !== 0);
		return hasCoords ? "active" : "stale";
	}, [positions]);
}

function useTelemetryStatus(): SignalStatus {
	const carsData = useDataStore((s) => s.carsData);
	return useMemo(() => {
		if (!carsData) return "none";
		const entries = Object.values(carsData);
		if (entries.length === 0) return "stale";
		// At least one car reports a speed reading.
		const hasChannels = entries.some((c) => c.Channels?.["2"] !== undefined);
		return hasChannels ? "active" : "stale";
	}, [carsData]);
}

type PillProps = {
	label: string;
	subLabel: string;
	status: SignalStatus;
};

function DataPill({ label, subLabel, status }: PillProps) {
	const isActive = status === "active";
	const isNone = status === "none";

	return (
		<span
			className={clsx(
				"flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] font-semibold",
				isNone ? "opacity-50" : "",
			)}
			style={{ background: "var(--color-pill-bg)", color: "var(--color-pill-text)" }}
			title={
				isActive
					? `${label} data is live and being recorded to database`
					: isNone
						? `${label} data is not available from the feed`
						: `${label} feed connected but no data received yet`
			}
		>
			<span
				className="h-1.5 w-1.5 shrink-0 rounded-full"
				style={{ background: isActive ? "var(--sector-personal)" : "var(--color-disabled)" }}
			/>
			<span>{label}</span>
			{isActive && <span style={{ color: "var(--color-text-muted)" }}>{subLabel}</span>}
		</span>
	);
}

/**
 * Shows live availability of GPS position data and car telemetry.
 * Both streams are always recorded to the database when active.
 */
export default function DataAvailability() {
	const gpsStatus = useGpsStatus();
	const telemetryStatus = useTelemetryStatus();

	return (
		<div className="flex items-center gap-1.5">
			<DataPill label="GPS" subLabel="·DB" status={gpsStatus} />
			<DataPill label="Telemetry" subLabel="·DB" status={telemetryStatus} />
		</div>
	);
}
