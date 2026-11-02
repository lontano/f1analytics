import type { Map } from "@/types/map.type";

import { circuitOutline } from "@/lib/circuitOutlines";

const EMPTY_LAP = {
	driverNumber: "",
	lapNumber: 0,
	lapStartDate: "",
	lapStartSessionTime: 0,
	lapTime: 0,
	session: "",
	sessionStartTime: 0,
};

type FetchOptions = {
	year?: number;
	shortName?: string | null;
};

export const fetchMap = async (circuitKey: number, options?: FetchOptions): Promise<Map | null> => {
	const year = options?.year && options.year > 2017 ? options.year : new Date().getFullYear();
	const local = circuitOutline(circuitKey, options?.shortName);
	if (local) return outlineMap(circuitKey, options?.shortName, local, year);

	const years = [year, year - 1, year - 2];
	for (const candidate of years) {
		const map = await fetchCircuit(circuitKey, candidate);
		if (map) return map;
	}

	const named = await fetchByName(options?.shortName, circuitKey, years);
	return named;
};

function outlineMap(
	circuitKey: number,
	shortName: string | null | undefined,
	outline: { x: number[]; y: number[] },
	year: number,
): Map {
	return {
		corners: [],
		marshalLights: [],
		marshalSectors: [],
		candidateLap: EMPTY_LAP,
		circuitKey,
		circuitName: shortName ?? "",
		countryIocCode: "",
		countryKey: 0,
		countryName: "",
		location: shortName ?? "",
		meetingKey: "",
		meetingName: "",
		meetingOfficialName: "",
		raceDate: "",
		rotation: 0,
		round: 0,
		trackPositionTime: [],
		x: outline.x,
		y: outline.y,
		year,
	};
}

const circuitCache = new Map<string, Promise<Map | null>>();

async function fetchCircuit(circuitKey: number, year: number): Promise<Map | null> {
	const id = `${circuitKey}/${year}`;
	const cached = circuitCache.get(id);
	if (cached) return cached;

	const pending = (async () => {
		try {
			const mapRequest = await fetch(`https://api.multiviewer.app/api/v1/circuits/${circuitKey}/${year}`);
			if (!mapRequest.ok) return null;
			const map = (await mapRequest.json()) as Map;
			if (!Array.isArray(map?.x) || !Array.isArray(map?.y) || map.x.length < 4) return null;
			return map;
		} catch {
			return null;
		}
	})();
	circuitCache.set(id, pending);
	return pending;
}

let catalogRequest: Promise<Record<string, { name?: string }> | null> | null = null;

function loadCatalog() {
	catalogRequest ??= fetch("https://api.multiviewer.app/api/v1/circuits")
		.then((response) => (response.ok ? (response.json() as Promise<Record<string, { name?: string }>>) : null))
		.catch(() => null);
	return catalogRequest;
}

async function fetchByName(shortName: string | null | undefined, skipKey: number, years: number[]): Promise<Map | null> {
	const want = shortName?.trim().toLowerCase();
	if (!want) return null;
	const catalog = await loadCatalog();
	if (!catalog) return null;
	const key = Object.entries(catalog).find(([, circuit]) => circuit?.name?.trim().toLowerCase() === want)?.[0];
	const circuitKey = key ? Number(key) : Number.NaN;
	if (!Number.isFinite(circuitKey) || circuitKey === skipKey) return null;
	for (const year of years) {
		const map = await fetchCircuit(circuitKey, year);
		if (map) return map;
	}
	return null;
}
