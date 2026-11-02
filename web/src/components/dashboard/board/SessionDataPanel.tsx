import { asArray } from "@/lib/merge";
import { useDataStore } from "@/stores/useDataStore";
import type { Stint, WeatherData } from "@/types/state.type";

type Stop = { nr: string; lap: string; stop: string; lane: string; utc: string };
type WeatherRow = WeatherData & { time: string };

function positionsOf(value: unknown): string[] {
	if (Array.isArray(value)) return value.map((item) => String(item));
	if (!value || typeof value !== "object") return [];
	return Object.keys(value)
		.filter((key) => /^\d+$/.test(key))
		.sort((a, b) => Number(a) - Number(b))
		.map((key) => String((value as Record<string, unknown>)[key]));
}

function pitStops(times: Record<string, unknown>): Stop[] {
	const rows: Stop[] = [];
	for (const [nr, value] of Object.entries(times)) {
		if (nr === "_deleted" || value == null) continue;
		for (const item of asArray(value as never)) {
			if (!item || typeof item !== "object") continue;
			const record = item as { Timestamp?: string; PitStop?: Record<string, string>; RacingNumber?: string; PitStopTime?: string; PitLaneTime?: string; Lap?: string };
			const stop = record.PitStop ?? record;
			rows.push({
				nr: String(stop.RacingNumber ?? nr),
				lap: String(stop.Lap ?? ""),
				stop: String(stop.PitStopTime ?? ""),
				lane: String(stop.PitLaneTime ?? ""),
				utc: record.Timestamp ?? "",
			});
		}
	}
	return rows.sort((a, b) => a.utc.localeCompare(b.utc) || a.nr.localeCompare(b.nr));
}

function stintsOf(value: unknown): Stint[] {
	return asArray(value as Stint[] | Record<string, Stint> | null | undefined).filter((stint) => stint && (stint.Compound || stint.TotalLaps != null));
}

export function SessionDataPanel() {
	const drivers = useDataStore((s) => s.state?.DriverList);
	const laps = useDataStore((s) => s.state?.LapSeries);
	const pits = useDataStore((s) => s.state?.PitStopSeries);
	const overtakes = useDataStore((s) => s.state?.OvertakeSeries);
	const weather = useDataStore((s) => s.state?.WeatherDataSeries);
	const stints = useDataStore((s) => s.state?.TyreStintSeries);
	const audio = useDataStore((s) => s.state?.AudioStreams);
	const content = useDataStore((s) => s.state?.ContentStreams);
	const raceInfo = useDataStore((s) => s.state?.DriverRaceInfo);

	const tla = (nr: string) => drivers?.[nr]?.Tla ?? nr;
	const color = (nr: string) => (drivers?.[nr]?.TeamColour ? `#${drivers[nr].TeamColour}` : "var(--color-text-muted)");

	const lapRows = Object.entries(laps ?? {})
		.map(([nr, row]) => ({ nr: row?.RacingNumber ?? nr, positions: positionsOf(row?.LapPosition) }))
		.filter((row) => row.positions.length)
		.sort((a, b) => Number.parseInt(a.positions[a.positions.length - 1] ?? "99", 10) - Number.parseInt(b.positions[b.positions.length - 1] ?? "99", 10));
	const field = Math.max(1, ...lapRows.flatMap((row) => row.positions.map((pos) => Number.parseInt(pos, 10) || 1)));

	const stops = pits?.PitTimes ? pitStops(pits.PitTimes as Record<string, unknown>) : [];
	const passRows = Object.entries(overtakes?.Overtakes ?? {})
		.map(([nr, value]) => {
			const items = asArray(value);
			const last = items[items.length - 1];
			return { nr, count: last?.count ?? items.length };
		})
		.filter((row) => row.count > 0)
		.sort((a, b) => b.count - a.count);

	const weatherAll = asArray(weather?.Series);
	const weatherRows: WeatherRow[] = weatherAll.map((sample) => ({ time: sample.Timestamp, ...sample.Weather }));
	const temps = weatherRows.map((row) => Number.parseFloat(row.AirTemp)).filter((n) => Number.isFinite(n));
	const tracks = weatherRows.map((row) => Number.parseFloat(row.TrackTemp)).filter((n) => Number.isFinite(n));
	const rainCount = weatherRows.filter((row) => row.Rainfall === "1").length;
	const weatherShown = weatherRows.length <= 8
		? weatherRows
		: [...new Map([weatherRows[0], ...weatherRows.filter((row) => row.Rainfall === "1").slice(0, 3), weatherRows[weatherRows.length - 1]].filter((row): row is WeatherRow => !!row).map((row) => [row.time, row])).values()];

	const stintRows = Object.entries(stints?.Stints ?? {})
		.map(([nr, value]) => ({ nr, stints: stintsOf(value) }))
		.filter((row) => row.stints.length);

	const streams = [...asArray(audio?.Streams), ...asArray(content?.Streams)].filter((stream) => stream.Uri || stream.Name);

	const hasAny = lapRows.length || stops.length || passRows.length || weatherRows.length || stintRows.length || streams.length;
	if (!hasAny) return <div className="dash-empty">No lap chart, pit log, or weather history in this session.</div>;

	return (
		<div className="session-data">
			{lapRows.length > 0 && (
				<section>
					<h4>Positions by lap</h4>
					<div className="lap-chart">
						{lapRows.map((row) => (
							<div className="lap-row" key={row.nr}>
								<b className="dash-who"><i style={{ background: color(row.nr) }} />{tla(row.nr)}</b>
								<div className="lap-cells">
									{row.positions.map((pos, index) => {
										const n = Number.parseInt(pos, 10) || field;
										const mix = Math.round((1 - (n - 1) / field) * 100);
										return <i key={`${row.nr}-${index}`} title={`L${index + 1} P${pos}`} style={{ background: `color-mix(in srgb, var(--sector-personal) ${mix}%, var(--color-line))` }} />;
									})}
								</div>
							</div>
						))}
					</div>
				</section>
			)}
			{stops.length > 0 && (
				<section>
					<h4>Pit stops <span>{stops.length}</span></h4>
					<table className="session-table">
						<thead>
							<tr><th>Driver</th><th>Lap</th><th>Stop</th><th>Lane</th></tr>
						</thead>
						<tbody>
							{stops.map((stop, index) => (
								<tr key={`${stop.nr}-${stop.utc}-${index}`}>
									<td><b className="dash-who"><i style={{ background: color(stop.nr) }} />{tla(stop.nr)}</b></td>
									<td>{stop.lap || "—"}</td>
									<td>{stop.stop ? `${stop.stop}s` : "—"}</td>
									<td>{stop.lane ? `${stop.lane}s` : "—"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</section>
			)}
			{stintRows.length > 0 && (
				<section>
					<h4>Tyre stints</h4>
					<ul className="session-stints">
						{stintRows
							.sort((a, b) => Number(a.nr) - Number(b.nr))
							.map((row) => (
								<li key={row.nr}>
									<b className="dash-who"><i style={{ background: color(row.nr) }} />{tla(row.nr)}</b>
									<span>{row.stints.map((stint) => `${stint.Compound ?? "?"} ${stint.TotalLaps ?? 0}`).join(" · ")}</span>
									{raceInfo?.[row.nr]?.IsOut && <em>out</em>}
								</li>
							))}
					</ul>
				</section>
			)}
			{passRows.length > 0 && (
				<section>
					<h4>Overtakes</h4>
					<ul className="session-stints">
						{passRows.map((row) => (
							<li key={row.nr}><b className="dash-who"><i style={{ background: color(row.nr) }} />{tla(row.nr)}</b><span>{row.count}</span></li>
						))}
					</ul>
				</section>
			)}
			{weatherRows.length > 0 && (
				<section>
					<h4>Weather history <span>{weatherRows.length}</span></h4>
					<p className="session-note">
						{temps.length > 0 && tracks.length > 0
							? `Air ${Math.round(Math.min(...temps))}–${Math.round(Math.max(...temps))}° · track ${Math.round(Math.min(...tracks))}–${Math.round(Math.max(...tracks))}°`
							: `${weatherRows.length} readings`}
						{rainCount ? ` · rain in ${rainCount} readings` : " · dry"}
					</p>
					<table className="session-table">
						<thead>
							<tr><th>Time</th><th>Air</th><th>Track</th><th>Hum</th><th>Rain</th></tr>
						</thead>
						<tbody>
							{weatherShown.map((row) => (
								<tr key={row.time}>
									<td>{row.time.slice(11, 16)}</td>
									<td>{Math.round(Number.parseFloat(row.AirTemp))}°</td>
									<td>{Math.round(Number.parseFloat(row.TrackTemp))}°</td>
									<td>{Math.round(Number.parseFloat(row.Humidity))}%</td>
									<td>{row.Rainfall === "1" ? "Yes" : "No"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</section>
			)}
			{streams.length > 0 && (
				<section>
					<h4>Audio</h4>
					<ul className="session-stints">
						{streams.map((stream) => (
							<li key={`${stream.Name}-${stream.Uri}`}>
								{stream.Uri ? <a href={stream.Uri} target="_blank" rel="noreferrer">{stream.Name ?? stream.Type ?? "Stream"}</a> : <span>{stream.Name}</span>}
								{stream.Language && <span>{stream.Language}</span>}
							</li>
						))}
					</ul>
				</section>
			)}
		</div>
	);
}
