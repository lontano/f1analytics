"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import maplibregl, { Map, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import { fetchCoords } from "@/lib/geocode";
import { getRainviewer } from "@/lib/rainviewer";

import { useDataStore } from "@/stores/useDataStore";

import PlayControls from "@/components/ui/PlayControls";

import Timeline from "./map-timeline";

export function WeatherMap() {
	const meeting = useDataStore((state) => state.state?.SessionInfo?.Meeting);
	const country = meeting?.Country.Name ?? "";
	const location = meeting?.Location ?? "";
	const place = meeting ? `${meeting.Key}|${meeting.Circuit.Key}|${country}|${location}` : "";

	const [loading, setLoading] = useState<boolean>(true);

	const mapContainerRef = useRef<HTMLDivElement>(null);
	const mapRef = useRef<Map>(null);

	const [playing, setPlaying] = useState<boolean>(false);

	const [frames, setFrames] = useState<{ id: number; time: number }[]>([]);
	const currentFrameRef = useRef<number>(0);

	useEffect(() => {
		const container = mapContainerRef.current;
		if (!container || !place) {
			setLoading(true);
			setFrames([]);
			return;
		}

		let cancelled = false;
		setLoading(true);
		setFrames([]);
		currentFrameRef.current = 0;

		(async () => {
			const [coordsC, coordsA] = await Promise.all([
				fetchCoords(`${country}, ${location} circuit`),
				fetchCoords(`${country}, ${location} autodrome`),
			]);
			if (cancelled || !mapContainerRef.current) return;

			const coords = coordsC || coordsA;
			const libMap = new maplibregl.Map({
				container: mapContainerRef.current,
				style: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
				center: coords ? [coords.lon, coords.lat] : undefined,
				zoom: 10,
				canvasContextAttributes: {
					antialias: true,
				},
			});
			mapRef.current = libMap;

			libMap.on("load", async () => {
				if (cancelled || mapRef.current !== libMap) return;

				if (coords) {
					new Marker().setLngLat([coords.lon, coords.lat]).addTo(libMap);
				}

				const rainviewer = await getRainviewer();
				if (cancelled || mapRef.current !== libMap || !rainviewer || !libMap.isStyleLoaded()) {
					if (!cancelled && mapRef.current === libMap) setLoading(false);
					return;
				}

				const pathFrames = [...rainviewer.radar.past, ...rainviewer.radar.nowcast];
				for (let i = 0; i < pathFrames.length; i++) {
					const frame = pathFrames[i];
					libMap.addLayer({
						id: `rainviewer-frame-${i}`,
						type: "raster",
						source: {
							type: "raster",
							tiles: [`${rainviewer.host}${frame.path}/256/{z}/{x}/{y}/8/1_0.webp`],
							tileSize: 256,
						},
						paint: {
							"raster-opacity": 0,
							"raster-fade-duration": 200,
							"raster-resampling": "nearest",
						},
					});
				}

				if (cancelled || mapRef.current !== libMap) return;
				setFrames(pathFrames.map((frame, i) => ({ time: frame.time, id: i })));
				setLoading(false);
			});
		})();

		return () => {
			cancelled = true;
			mapRef.current?.remove();
			mapRef.current = null;
		};
	}, [place, country, location]);

	const setFrame = useCallback((idx: number) => {
		const map = mapRef.current;
		if (!map?.isStyleLoaded()) return;

		const hide = `rainviewer-frame-${currentFrameRef.current}`;
		const show = `rainviewer-frame-${idx}`;
		try {
			if (!map.getLayer(hide) && !map.getLayer(show)) return;
			if (map.getLayer(hide)) map.setPaintProperty(hide, "raster-opacity", 0);
			if (map.getLayer(show)) map.setPaintProperty(show, "raster-opacity", 0.8);
			currentFrameRef.current = idx;
		} catch {
			// MapLibre throws while a session change swaps the style out from under the timeline.
		}
	}, []);

	return (
		<div className="relative h-full w-full">
			<div ref={mapContainerRef} className="absolute h-full w-full" />

			{!loading && frames.length > 0 && (
				<div className="absolute right-0 bottom-0 left-0 z-20 m-2 flex gap-4 rounded-lg bg-black/80 p-4 backdrop-blur-xs md:right-auto md:w-lg">
					<PlayControls playing={playing} onClick={() => setPlaying((v) => !v)} />

					<Timeline frames={frames} setFrame={setFrame} playing={playing} />
				</div>
			)}

			{loading && <div className="h-full w-full animate-pulse rounded-lg bg-zinc-800" />}
		</div>
	);
}
