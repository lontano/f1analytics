You are working in the `lontano/f1analytics` repo (web app in `web/`, React 19 + Vite + Tailwind 4 + zustand). Implement the workbench tab redesign described in `design_handoff_workbench_tabs/README.md`. The HTML files in `design_handoff_workbench_tabs/designs/` are high-fidelity design references (open them in a browser to see layout and behaviour); do not ship them. Rebuild the designs with the app's own components, stores and CSS tokens.

Ground rules
- Use the tokens in `web/src/styles.css` (`--color-*`, `--sector-*`, `--tire-*`, radii). Add the new tokens listed in the README (pit-lane blue, VSC orange, group colours A–E, `#b3afa6`, `#3a3935`, `#4a4843`, `#5a5852`) to both `:root` and `[data-theme="dark"]`. No hard-coded zinc/emerald/violet Tailwind colours in tab content.
- Remove the black `.timing-stage` wrapper and the status strip from `TimingPane` in `web/src/shell/TimingSession.tsx`; keep the sync/"Syncing…" logic.
- Every number uses `tabular-nums`. Inter is already loaded.
- Keep live data from `useDataStore` and review data from `lib/reviewApi.ts`. `mock-race.js` only shows the shape the UI expects.
- Persist new UI state the same way existing prefs are persisted (`shell/storage.ts` `readJson`/`writeJson` or zustand `persist`).

Work in this order, one PR-sized step at a time, and run `npm run build` after each:
1. Shell: two-row `TransportBar.tsx` (README "Shell changes") that absorbs ConnectionStatus, WeatherInfo (inline text version), DelayInput/DelayTimer, DataAvailability, LapCount and TrackInfo. Tab bar gets a right-aligned slot for per-view controls (expose via context so each view can register its controls). Default the aside to collapsed.
2. Shared primitives: `DriverCell` (team bar + TLA + number), `MiniSectorBar`, `SegmentedControl`, `Switch`, `Chip`, `PanelHeader`, `ResizeHandle` (horizontal + vertical, drag + double-click reset), `GroupSquares`.
3. New store `useWorkbenchStore` (focus driver, groups A–E, isolation, compare focus/basis, pit scenarios + column mode + rejoin lines, drawer widths) and pure helpers in `lib/pitProjection.ts` (rejoin position / car ahead / behind) and `lib/trackFraction.ts`, with unit tests.
4. Dashboard (`app/dashboard/page.tsx`): build `Dashboard 1d Sector Board Groups.dc.html` — leaderboard with groups bar, pit projection bar, pit columns and rejoin lines; resizable bottom drawer with Focus/Compare (Time | Sectors | Track position, All groups vs one focused group with summaries), merged filterable feed (RaceControl + TeamRadios + TrackViolations), collapsible map.
5. Track Map (`app/dashboard/track-map/page.tsx`): running order, track position ring (reuse/restyle `TrackCircle.tsx`) with pit ghosts, resizable circuit map, restyled `SectorPanel.tsx` with "If X pits now".
6. Standings (`app/dashboard/standings/page.tsx`): drivers + constructors prediction tables with Δ, race position, now/predicted/gained points, gap to P1, points bars, order toggle.
7. Stint graph (`app/dashboard/stint-graph/page.tsx`): restyle the timeline, paint modes, window scale + slider, stint selection; restyle `StintAnalysisPanel.tsx` to the chart + stats table (best, avg, deg/lap slope); laps panel.
8. Session (`app/dashboard/settings/page.tsx`): sectioned settings with search and section list; add `pitLossGreen/SC/VSC` to `useSettingsStore` and use them as the dashboard defaults.

Match spacing, sizes and colours exactly as given in the README for each screen. Where the README and the HTML disagree, the HTML wins. When you are unsure how something behaves, open the matching `.dc.html` file and interact with it.
