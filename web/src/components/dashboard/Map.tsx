import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";

import type { PositionCar, TimingDataDriver } from "@/types/state.type";
import type { Map, TrackPosition } from "@/types/map.type";

import { fetchMap } from "@/lib/fetchMap";
import { asArray } from "@/lib/merge";
import { resolvePlacement } from "@/lib/carPlacement";
import { pointAtFraction, type TrackPath } from "@/lib/trackPath";
import { useTrackPath } from "@/hooks/useTrackPath";

import { useDataStore } from "@/stores/useDataStore";
import { useSettingsStore } from "@/stores/useSettingsStore";
import { getTrackStatusMessage } from "@/lib/getTrackStatusMessage";
import {
	createSectors,
	findYellowSectors,
	getSectorColor,
	type MapSector,
	positionAlongTrack,
	prioritizeColoredSectors,
	rad,
	rotate,
} from "@/lib/map";

// This is basically fearlessly copied from
// https://github.com/tdjsnelling/monaco

const SPACE = 1000;
const ROTATION_FIX = 90;

/** Place a car by real X/Y when the map shares that frame, else by mini-sector progress along the centreline. */
function placeCar(
	timingDriver: TimingDataDriver | undefined,
	real: PositionCar | undefined,
	path: TrackPath | null,
	calibrated: boolean,
): PositionCar | null {
	if (!timingDriver || !path) return null;
	const placement = resolvePlacement(timingDriver.Sectors, real, path, calibrated);
	if (placement?.source === "xy" && real) return real;
	const point = pointAtFraction(path, placement?.fraction ?? 0);
	return { Status: "OnTrack", X: point.x, Y: point.y, Z: 0 };
}

function getSmoothedSegmentPosition(
	fracIdx: number,
	totalSegments: number,
	trackPoints: { x: number; y: number }[],
): PositionCar | null {
	const point = positionAlongTrack(fracIdx, totalSegments, trackPoints);
	if (!point) return null;
	return { Status: "OnTrack", X: point.x, Y: point.y, Z: 0 };
}

type Corner = {
	number: number;
	pos: TrackPosition;
	labelPos: TrackPosition;
};

type SmoothPositionsProp = {
	getSmoothedIndex: (driverNr: string) => number | null;
	enabled: boolean;
};

type Props = {
	filter?: string[];
	highlightDriver?: string;
	/** When set, cars outside this list are dimmed. The highlighted driver stays bright. */
	brightNrs?: string[];
	smoothPositions?: SmoothPositionsProp | null;
	totalSegmentsForSmooth?: number;
};

export default function Map({ filter, highlightDriver, brightNrs, smoothPositions, totalSegmentsForSmooth = 0 }: Props) {
	const showCornerNumbers = useSettingsStore((state) => state.showCornerNumbers);
	const favoriteDrivers = useSettingsStore((state) => state.favoriteDrivers);
	const pageDelay = useSettingsStore((state) => state.delay);
	const livePositions = useDataStore((state) => state.positions);
	const { path: trackPath, calibrated } = useTrackPath();

	const drivers = useDataStore((state) => state?.state?.DriverList);
	const trackStatus = useDataStore((state) => state?.state?.TrackStatus);
	const timingDrivers = useDataStore((state) => state?.state?.TimingData);
	const rawRCM = useDataStore((state) => state?.state?.RaceControlMessages?.Messages);
	const raceControlMessages = rawRCM ? asArray(rawRCM) : undefined;
	const circuitKey = useDataStore((state) => state?.state?.SessionInfo?.Meeting.Circuit.Key);
	const circuitName = useDataStore((state) => state?.state?.SessionInfo?.Meeting.Circuit.ShortName);
	const sessionStart = useDataStore((state) => state?.state?.SessionInfo?.StartDate);

	const [[minX, minY, widthX, widthY], setBounds] = useState<(null | number)[]>([null, null, null, null]);
	const [[centerX, centerY], setCenter] = useState<(null | number)[]>([null, null]);

	const [points, setPoints] = useState<null | { x: number; y: number }[]>(null);
	const [sectors, setSectors] = useState<MapSector[]>([]);
	const [corners, setCorners] = useState<Corner[]>([]);
	const [rotation, setRotation] = useState<number>(0);
	const [finishLine, setFinishLine] = useState<null | { x: number; y: number; startAngle: number }>(null);
	const [originalTrackPoints, setOriginalTrackPoints] = useState<null | { x: number; y: number }[]>(null);
	const [mapStatus, setMapStatus] = useState<"loading" | "ready" | "missing">("loading");

	useEffect(() => {
		let cancelled = false;
		setMapStatus(circuitKey ? "loading" : "missing");
		setPoints(null);
		setOriginalTrackPoints(null);
		setSectors([]);
		setCorners([]);
		setFinishLine(null);

		(async () => {
			if (!circuitKey) return;
			const parsedStart = sessionStart ? Date.parse(sessionStart) : Number.NaN;
			const year = Number.isFinite(parsedStart) ? new Date(parsedStart).getFullYear() : undefined;
			const mapJson = await fetchMap(circuitKey, { year, shortName: circuitName });
			if (cancelled) return;

			if (!mapJson || mapJson.x.length < 4) {
				setMapStatus("missing");
				return;
			}

			const centerX = (Math.max(...mapJson.x) - Math.min(...mapJson.x)) / 2;
			const centerY = (Math.max(...mapJson.y) - Math.min(...mapJson.y)) / 2;

			const fixedRotation = mapJson.rotation + ROTATION_FIX;

			const sectors = createSectors(mapJson)
				.filter((s) => s.start && s.end && s.points.length > 0)
				.map((s) => ({
					...s,
					start: rotate(s.start.x, s.start.y, fixedRotation, centerX, centerY),
					end: rotate(s.end.x, s.end.y, fixedRotation, centerX, centerY),
					points: s.points.map((p) => rotate(p.x, p.y, fixedRotation, centerX, centerY)),
				}));

			const cornerPositions: Corner[] = (mapJson.corners ?? [])
				.filter((corner) => corner.trackPosition)
				.map((corner) => ({
					number: corner.number,
					pos: rotate(corner.trackPosition.x, corner.trackPosition.y, fixedRotation, centerX, centerY),
					labelPos: rotate(
						corner.trackPosition.x + 540 * Math.cos(rad(corner.angle)),
						corner.trackPosition.y + 540 * Math.sin(rad(corner.angle)),
						fixedRotation,
						centerX,
						centerY,
					),
				}));

			const rotatedPoints = mapJson.x.map((x, index) => rotate(x, mapJson.y[index], fixedRotation, centerX, centerY));

			const pointsX = rotatedPoints.map((item) => item.x);
			const pointsY = rotatedPoints.map((item) => item.y);

			const cMinX = Math.min(...pointsX) - SPACE;
			const cMinY = Math.min(...pointsY) - SPACE;
			const cWidthX = Math.max(...pointsX) - cMinX + SPACE * 2;
			const cWidthY = Math.max(...pointsY) - cMinY + SPACE * 2;

			const rotatedFinishLine = rotate(mapJson.x[0], mapJson.y[0], fixedRotation, centerX, centerY);
			const ahead = rotatedPoints[Math.min(3, rotatedPoints.length - 1)];

			const dx = ahead.x - rotatedPoints[0].x;
			const dy = ahead.y - rotatedPoints[0].y;
			const startAngle = Math.atan2(dy, dx) * (180 / Math.PI);

			const originalPoints = mapJson.x.map((x, index) => ({ x, y: mapJson.y[index] }));

			setCenter([centerX, centerY]);
			setBounds([cMinX, cMinY, cWidthX, cWidthY]);
			setSectors(sectors);
			setPoints(rotatedPoints);
			setRotation(fixedRotation);
			setCorners(cornerPositions);
			setFinishLine({ x: rotatedFinishLine.x, y: rotatedFinishLine.y, startAngle });
			setOriginalTrackPoints(originalPoints);
			setMapStatus("ready");
		})();

		return () => {
			cancelled = true;
		};
	}, [circuitKey, circuitName, sessionStart]);

	const yellowSectors = useMemo(() => findYellowSectors(raceControlMessages), [raceControlMessages]);

	const useSafetyCarColors = useSettingsStore((state) => state.useSafetyCarColors);
	const renderedSectors = useMemo(() => {
		const code = trackStatus?.Status ? parseInt(trackStatus.Status) : undefined;
		const suppress = !useSafetyCarColors && (code === 4 || code === 6 || code === 7);
		const status = suppress ? null : getTrackStatusMessage(code);

		return sectors
			.filter((sector) => sector.points.length > 0)
			.map((sector) => {
				const color = getSectorColor(sector, status?.bySector, status?.trackColor, yellowSectors);
				return {
					color,
					pulse: status?.pulse,
					number: sector.number,
					strokeWidth: color === "stroke-white" ? 60 : 120,
					d: `M${sector.points[0].x},${sector.points[0].y} ${sector.points.map((point) => `L${point.x},${point.y}`).join(" ")}`,
				};
			})
			.sort(prioritizeColoredSectors);
	}, [trackStatus, sectors, yellowSectors, useSafetyCarColors]);

	if (!points || !minX || !minY || !widthX || !widthY) {
		if (mapStatus === "missing") {
			return (
				<div className="flex h-full w-full items-center justify-center p-2 text-sm text-zinc-500" style={{ minHeight: "35rem" }}>
					No track map for {circuitName || "this circuit"}
				</div>
			);
		}
		return (
			<div className="h-full w-full p-2" style={{ minHeight: "35rem" }}>
				<div className="h-full w-full animate-pulse rounded-lg bg-zinc-800" />
			</div>
		);
	}

	return (
		<svg
			viewBox={`${minX} ${minY} ${widthX} ${widthY}`}
			className="h-full w-full xl:max-h-screen"
			xmlns="http://www.w3.org/2000/svg"
		>
			<path
				className="stroke-gray-800"
				strokeWidth={300}
				strokeLinejoin="round"
				fill="transparent"
				d={`M${points[0].x},${points[0].y} ${points.map((point) => `L${point.x},${point.y}`).join(" ")}`}
			/>

			{renderedSectors.map((sector) => {
				const style = sector.pulse
					? {
							animation: `${sector.pulse * 100}ms linear infinite pulse`,
						}
					: {};
				return (
					<path
						key={`map.sector.${sector.number}`}
						className={sector.color}
						strokeWidth={sector.strokeWidth}
						strokeLinecap="round"
						strokeLinejoin="round"
						fill="transparent"
						d={sector.d}
						style={style}
					/>
				);
			})}

			{finishLine && (
				<rect
					x={finishLine.x - 75}
					y={finishLine.y}
					width={240}
					height={20}
					fill="red"
					stroke="red"
					strokeWidth={70}
					transform={`rotate(${finishLine.startAngle + 90}, ${finishLine.x + 25}, ${finishLine.y})`}
				/>
			)}

			{showCornerNumbers &&
				corners.map((corner) => (
					<CornerNumber
						key={`corner.${corner.number}`}
						number={corner.number}
						x={corner.labelPos.x}
						y={corner.labelPos.y}
					/>
				))}

			{centerX && centerY && drivers && timingDrivers && (
				<>
					{Object.values(drivers ?? {})
						.reverse()
						.filter((driver) => (filter ? filter.includes(driver.RacingNumber) : true))
						.map((driver) => {
							const timingDriver = timingDrivers?.Lines[driver.RacingNumber];
							const hidden = timingDriver
								? timingDriver.KnockedOut || timingDriver.Stopped || timingDriver.Retired
								: false;
							const pit = timingDriver ? timingDriver.InPit : false;

							let driverPosition: PositionCar | null = null;
							let interpolated = false;
							const real = livePositions?.[driver.RacingNumber];
							if (smoothPositions?.enabled && calibrated && pageDelay > 0 && real && (real.X !== 0 || real.Y !== 0)) {
								driverPosition = real;
								interpolated = true;
							}
							if (
								!driverPosition &&
								smoothPositions?.enabled &&
								totalSegmentsForSmooth > 0 &&
								originalTrackPoints &&
								smoothPositions.getSmoothedIndex(driver.RacingNumber) !== null
							) {
								const fracIdx = smoothPositions.getSmoothedIndex(driver.RacingNumber)!;
								driverPosition = getSmoothedSegmentPosition(
									fracIdx,
									totalSegmentsForSmooth,
									originalTrackPoints,
								);
							}
							if (!driverPosition) {
								driverPosition = placeCar(timingDriver, real, trackPath, calibrated);
								interpolated = !!real && driverPosition === real;
							}

							if (!driverPosition) return null;

							const highlighted = !!highlightDriver && driver.RacingNumber === highlightDriver;
							const dimmed = !!brightNrs && !highlighted && !brightNrs.includes(driver.RacingNumber);

							return (
								<CarDot
									key={`map.driver.${driver.RacingNumber}`}
									favoriteDriver={favoriteDrivers.length > 0 ? favoriteDrivers.includes(driver.RacingNumber) : false}
									highlighted={highlighted}
									dimmed={dimmed}
									name={driver.Tla}
									color={driver.TeamColour}
									pit={pit}
									hidden={hidden}
									pos={driverPosition}
									rotation={rotation}
									centerX={centerX}
									centerY={centerY}
									smoothActive={(smoothPositions?.enabled ?? false) && !interpolated}
									interpolated={interpolated}
								/>
							);
						})}
				</>
			)}
		</svg>
	);
}

type CornerNumberProps = {
	number: number;
	x: number;
	y: number;
};

const CornerNumber: React.FC<CornerNumberProps> = ({ number, x, y }) => {
	return (
		<text x={x} y={y} className="fill-zinc-700" fontSize={300} fontWeight="semibold">
			{number}
		</text>
	);
};

type CarDotProps = {
	name: string;
	color: string | undefined;
	favoriteDriver: boolean;
	highlighted: boolean;
	dimmed: boolean;

	pit: boolean;
	hidden: boolean;

	pos: PositionCar;
	rotation: number;

	centerX: number;
	centerY: number;

	smoothActive?: boolean;
	interpolated?: boolean;
};

const CarDot = ({ pos, name, color, favoriteDriver, highlighted, dimmed, pit, hidden, rotation, centerX, centerY, smoothActive, interpolated }: CarDotProps) => {
	const rotatedPos = rotate(pos.X, pos.Y, rotation, centerX, centerY);
	const transform = [`translateX(${rotatedPos.x}px)`, `translateY(${rotatedPos.y}px)`].join(" ");
	const transitionStyle = interpolated ? "all 200ms linear" : smoothActive ? undefined : "all 1s linear";
	const opacity = hidden ? 0 : dimmed ? 0.16 : pit ? 0.3 : 1;

	return (
		<g
			className={clsx("fill-zinc-700")}
			style={{
				opacity,
				...(transitionStyle && { transition: transitionStyle }),
				transform,
				...(color && { fill: `#${color}` }),
			}}
		>
			{highlighted && (
				<circle
					id="map.driver.highlight"
					r={260}
					fill="transparent"
					stroke="var(--color-text)"
					strokeWidth={48}
				/>
			)}
			<circle id={`map.driver.circle`} r={120} />
			<text
				id={`map.driver.text`}
				fontWeight="bold"
				fontSize={120 * 3}
				style={{
					transform: "translateX(150px) translateY(-120px)",
				}}
			>
				{name}
			</text>

			{favoriteDriver && (
				<circle
					id={`map.driver.favorite`}
					className="stroke-sky-400"
					r={180}
					fill="transparent"
					strokeWidth={40}
					style={transitionStyle ? { transition: transitionStyle } : undefined}
				/>
			)}
		</g>
	);
};
