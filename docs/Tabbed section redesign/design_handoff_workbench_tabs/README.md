# Handoff: F1 Analytics — workbench tab redesign (Dashboard, Track Map, Standings, Stint graph, Session)

## Overview
Redesign of the tabbed workspace in `lontano/f1analytics` (`web/`). The workbench shell (aside, sub-nav, transport bar, tab bar, properties rail) stays; every tab's content moves off the black `.timing-stage` + zinc Tailwind look and onto the shell's own tokens (`styles.css` `:root` / `[data-theme="dark"]`). The per-pane status strip in `TimingSession.tsx` (connection, weather, delay, GPS/Telemetry, lap, track status) is folded into a two-row transport bar. New features: driver groups (isolate/compare), pit-rejoin projection (green / SC / VSC), multi-basis group comparison, stint analysis.

## About the design files
Files in `designs/` are **HTML design references**, not production code. Recreate them in the existing app (React 19 + Vite + Tailwind 4 + zustand, see `web/package.json`) using its patterns: shell components in `web/src/shell/*`, stores in `web/src/stores/*`, data from `useDataStore` (live) and `lib/reviewApi.ts` (laps/stints). Open any `.dc.html` directly in a browser (they need `support.js` and `mock-race.js` next to them). All data is mocked in `mock-race.js` (Singapore GP, lap 38/62, 20 drivers) — replace with real store data.

## Fidelity
**High-fidelity.** Exact colours, type sizes, spacing and interactions. Designed at **1920×1080** (main target), dark theme only so far. Light theme = same layout with the `:root` light tokens.

## Design tokens (all from `web/src/styles.css`, dark theme)
| Token | Value | Use |
|---|---|---|
| `--color-bg` | `#1b1b1a` | workspace, active tab |
| `--color-bg-sidebar` | `#141413` | aside, sub-nav, transport, tab bar |
| `--color-surface` | `#242423` | panels |
| `--color-text` | `#ededea` | primary text |
| `--color-text-muted` | `#9a968d` | labels, secondary |
| `--color-line` | `#34332f` | borders, row dividers |
| `--color-accent` | `#e8e6e1` | active segmented item, switches on, badges |
| `--color-accent-contrast` | `#1b1b1a` | text on accent |
| `--color-accent-soft` / `--color-pill-bg` | `#2c2b28` | buttons, chips, segmented track |
| `--color-pill-text` | `#d8d5cf` | chip text |
| `--color-danger` | `#e5584f` | position loss, brake, reset |
| `--sector-best` | `#c4b5fd` | overall best (purple) |
| `--sector-personal` | `#86efac` | personal best / gain / connected |
| `--sector-slow` | `#fcd34d` | slower segment / SC |
| `--tire-soft/medium/hard` | `#e5584f / #fcd34d / #d8d5cf` | compound badges |

New values (not in the stylesheet yet, add as tokens):
- Pit-lane segment / in-out lap: `oklch(0.78 0.09 235)`
- VSC scenario: `oklch(0.74 0.14 55)`
- Group colours A–E: `oklch(0.74 0.12 35)`, `oklch(0.78 0.09 200)`, `oklch(0.76 0.1 330)`, `oklch(0.8 0.1 140)`, `oklch(0.74 0.1 265)` — always paired with the letter.
- Secondary text on surface: `#b3afa6`; empty mini-segment: `#3a3935`; selected row bg: `#3a3935`; off switch track / dashed borders: `#4a4843`; disabled DRS: `#5a5852`.

Type: Inter (400/500/600/700/800), `font-variant-numeric: tabular-nums` on every number. Sizes used: 10.4px uppercase labels (letter-spacing .04em), 11–11.5px meta, 12–12.5px controls, 13px table body, 13.5px tabs, 15–16px emphasis, 17.6px sub-nav title. Radii: 6px (controls), 10px (panels), 999px (chips/switches). Panel header: 34–38px tall, h3 12.5px uppercase muted, border-bottom line.

## Shell changes (all screens)
- **Aside** collapsed by default (56px) — existing `.aside.collapsed`.
- **Sub-nav** unchanged (220px), labels `white-space:nowrap`.
- **Transport bar** (`TransportBar.tsx`) becomes two rows, bg sidebar, border-bottom:
  - Row 1 (padding 8px 14px, gap 20px): country flag 24×16 · Grand Prix select · Session select | Now · Remaining · Lap `38 / 62` (total muted) · track-status pill (e.g. `rgba(134,239,172,.12)` bg, `#86efac` text + dot) · right: weather inline text `TRC 33° AIR 29° HUM 76% RAIN No WIND 1.4 m/s NE` | connection dot 9px · Delay input with pause/play · GPS·DB and Telemetry·DB pills (`#2c2b28`, 6px green dot when active).
  - Row 2 (padding 6px 14px, border-top): Play · speed select · elapsed · scrubber (4px track `#34332f`, fill + 12px knob `#e8e6e1`) · duration · timestamp · Live.
  - Remove the status strip from `TimingPane`; drop the black `.timing-stage`.
- **Tab bar** 38px: active tab bg `#1b1b1a` with `inset 0 2px 0 #e8e6e1` top bar, ✕ at 0.6 opacity (0.3 inactive). Right side hosts **per-view controls** (see each screen).

## Screens

### 1. Dashboard — `designs/Dashboard 1d Sector Board Groups.dc.html`
Tab-bar controls: `Gap to [Ahead|Leader]` segmented · Car metrics button · Map button.
Content: column, padding 12px 16px, gap 12px.

**Leaderboard panel** (full width, height auto):
1. **Groups bar** — `All drivers` chip, one chip per group (letter dot + name + count + ✕), `+ New group with {focused}` dashed chip (max 5 groups A–E). Clicking a group chip toggles isolation (multi = union). Hint text right.
2. **Pit projection bar** — `Columns [Off|Position|Position + gap]` segmented · `Rejoin lines for {focused}` switch · per scenario chip: checkbox, colour swatch, name, time-lost stepper (±0.5s, editable input). Defaults Green 28.5s, SC 14.0s, VSC 19.5s. Right note: "Assumes current gaps hold".
3. **Table** grid columns: `groups(n×14+2px) 20px P | 74px driver | 34px DRS | 88px tyre | 28px +/- | 68px main gap | 72px sub gap | 72px last | 72px best | [64px or 40px per active pit scenario] | 3×minmax(150px,1fr) sectors | [140px car]`. Column gap 10px, row height 29px, padding 0 12px, 13px.
   - Group squares 12×12, radius 3: member = group colour + dark letter; non-member = 1px `#4a4843` inset outline. Click toggles membership (stopPropagation).
   - **Driver cell** (approved pattern): 4×18 team-colour bar · TLA 700 · racing number 11px muted.
   - DRS: 18px pill, 1.5px border; off `#5a5852`, possible `#9a968d`, on `#86efac`, pit `oklch(.78 .09 235)` with text PIT.
   - Tyre: 18px compound SVG (`web/public/tires/*.svg`) · laps (`*` if used) · `N stop(s)` muted.
   - Sector cell: grid `1fr 50px 44px` — mini-segment bar row (flex:1 each, 8px tall, 2px gap, colours by status 2048 slow/2049 personal/2051 best/2064 pit/0 empty) · sector time (colour = state) · Δ to session-best sector (muted). Column header shows session best sector time.
   - Pit column cell: `P12` (700) + `+1.1` (11px muted, only in "Position + gap"). Colour `#ededea` if no places lost, dimmer as losses grow. Tooltip has full sentence.
   - Row bg: team colour at 11%/7% alpha alternating; focused row `#3a3935` + `inset 0 0 0 1px #9a968d`; fastest-lap driver `inset 2px 0 0 #c4b5fd`. Rejoin markers: inset bottom lines under the row the focused driver would emerge behind (white green-flag, amber SC, orange VSC, stacked 3px apart).
   - Click row → focus driver.

**Bottom drawer** (flex:1, min 260px): grid `{leftW}px 12px 1fr 12px {mapW|40}px` with **drag handles** (3×36 grip; drag to resize, double-click resets; left 460–1180, default 900; map 260–720, default 380).
- **Focus / Compare panel** (tabs 34px, underline active):
  - *Focus*: driver header (pos 20px, bar, TLA, number, name, team, group squares 18px) · S1–S3 rows (big mini-segment bars 10px, time, Δ session best) · Interval/Leader/Last/Best stat grid · stints (tyre icons + laps) · car (gear, speed, throttle/brake bars) · **If {TLA} pits now** column (per scenario: rejoin P, places lost, "x.xs behind AAA · y.ys ahead of BBB").
  - *Compare*: sticky toolbar `Show [All groups | A … | B …]` + `Compare by [Time | Sectors | Track position]`. Groups compared = isolated groups or all groups. Non-focused groups collapse to a 30px summary row (members with positions, best last, spread, `Focus ›`).
    - Time: columns Driver 86 · To head 66 · Interval 66 · Last 72 · Best 72 · S1/S2/S3 (value + Δ to group best; group best underlined `inset 0 -2px 0 {groupColour}`).
    - Sectors: per driver 3 sector cells with mini-segment bars + time + Δ group; footer "Group best" row.
    - Track position: horizontal lap strip (S1 at 0, S2 at 29.17%, S3 at 66.67%, line at 100%), 12px dots in team colours, labels alternating above/below, gap labels between neighbours (>3.5% apart), `−1L` for lapped, coloured span bar, "Covers N% of the lap".
- **Feed** (merged race control + radio + track limits + stewards): filter chips All/Flags/Stewards/Track limits/Radio with counts, track-limit tally chips in header, rows `36px lap+time | 22px icon | text` (flag SVGs from `web/public/flags`, `FIA`/`TL`/`RC` mini badges, radio play dot). Filtered to isolated drivers when isolating.
- **Track map**: collapsible (40px vertical "‹ Track map" rail when collapsed). Placeholder — reuse `components/dashboard/Map.tsx`.

### 2. Track Map — `designs/Track Map.dc.html`
Tab-bar switches: Smooth positions · Pit rejoin ghosts · Sectors panel.
Grid `560px | 1fr | 330px` (sectors optional).
- **Running order** panel: columns `20 P | 74 driver | 34 DRS | 28 +/- | 72 interval | 72 leader | 72 last | 72 best`, 30px rows, click to follow.
- **Track position ring** (resizable height 280–760, default 520, row-resize handle; double-click reset): SVG ring r=170, 16px stroke `#2c2b28`, S/F tick at top, S2/S3 ticks. Car dots placed by lap fraction; label TLA outside (alternating radius); selected dot r=10 with light stroke; centre text: TLA 30px, "P1 · Sector 2 · 46% of lap", interval. Pit ghosts: dashed circles at projected rejoin fraction with "SC P5" labels in scenario colour.
- **Circuit** panel below: existing MapLibre/SVG `Map.tsx` with selected car highlighted.
- **Sectors panel** (from `SectorPanel.tsx`): header with driver; table Sector | Current | Last | Best | Ref, LED per sector, % diff (>+0.5% `#e5584f`, <−0.5% `#86efac`, else muted), italic = estimate; Total row (2px top border `#4a4843`); mini-sector bars; "If {TLA} pits now".

### 3. Standings — `designs/Standings.dc.html`
Tab-bar: `Order by [Predicted | Before race]` · Points bars switch.
Title row: "Championship prediction" + "Points if the race finished in the current order · Lap 38 / 62" + legend (before race `#5a5852`, gained `#e8e6e1`).
Two panels `1.1fr | 1fr`:
- Drivers: `22 Δ (▲n green / ▼n red / – ) | 30 pos | driver cell + last name | team | 54 in race (P#) | 44 now | 46 pred (700) | 34 +pts | 50 to P1 | 110 bar`. 38px rows.
- Constructors: same + 24px team logo (`web/public/team-logos/*.svg`; Mercedes has no logo → colour square), drivers list under name, race positions "P3 P6". 48px rows.
- Non-race session: keep the existing empty state text.

### 4. Stint graph — `designs/Stint Graph.dc.html` (Analysis section)
Tab-bar: `Paint [Global | Stint]` · Analysis toggle · Laps toggle.
Grid `1fr | 520px analysis | 380px laps`.
- **Stints panel**: header `Window [Full race | 30 min | 10 min]` + range slider + time span when windowed. Columns `20 P | 74 driver | 64 tyre (compound circle S/M/H + "S2 · 14L") | 30 laps | 72 last | 1fr timeline`. Time axis 4 labels (HH:MM local). Timeline row 18px `#2c2b28`; each lap a rect positioned by (lapEnd − lapTime … lapEnd), colours: Global = purple session-best-so-far / green personal-best-so-far / yellow; Stint = purple fastest in stint / green faster than previous lap / yellow; in/out laps pit blue. Bars of stints in the analysis get `0 0 0 1px #ededea`. Live-edge line 1px `#e8e6e1`. Footer: legend + hint.
- **Stint analysis**: SVG chart lap time (y) vs stint lap (x), in/out laps and lap 1 excluded, one polyline per selected stint in team colour (second driver of a team dashed). Table: line swatch · TLA S# (Live) · tyre · laps · best · avg · deg/lap (linear-regression slope; >+0.06 red, <0 green) · ✕. Clicking lap bars toggles stints. "Clear" empties.
- **Laps panel** (opens when a driver is clicked): `LED | Lap (+In/Out) | Stint (Live) | Time of day HH:mm:ss.SSS | Lap time`, rows tinted per stint.

### 5. Session — `designs/Session.dc.html` (was `app/dashboard/settings/page.tsx`)
Tab-bar: search field (280px, radius 16, filters sections/rows live).
Layout: 220px section list (sidebar bg) | scrolling content max-width 820px, padding 24px 32px.
Rows follow `.setting` (flex space-between, 12px padding, border-bottom line, label 14px + `small` 12.5px muted). Controls: switch 34×20 (on `#e8e6e1`, knob `#1b1b1a`), segmented, number stepper, range slider, delay (pause/play + seconds + red outline Reset).
Sections: Visual (car metrics, table headers, mini-sectors, best sectors, estimated lap, corner numbers, main interval [Car ahead|Leader], OLED, SC colours) · Race control (chime + volume, disabled when chime off) · Favourite drivers (toggle chips per driver) · **Pit projection (new)** default time lost Green/SC/VSC · Stint detection (max pit time) · Units (km/h | mph) · Delay. All map to `useSettingsStore` keys; add `pitLossGreen`, `pitLossSC`, `pitLossVSC`.

## Interactions & state
New/changed state (suggest a `useWorkbenchStore` or extend `useSettingsStore`, persisted):
- `focusDriver` (Dashboard/Track Map/Stint graph share it).
- `groups: {id:'A'..'E', name, members: string[]}[]`, `isolatedGroupIds: string[]`.
- `compare: { focus: 'all' | groupId, basis: 'time'|'sectors'|'track' }`, `panel: 'focus'|'compare'`.
- `pit: { colMode: 'off'|'pos'|'time', marks: boolean, scenarios: { green|sc|vsc: { show, loss } } }`.
- `gapMode: 'ahead'|'leader'` (= existing `mainIntervalMode`), `carMetrics`, `mapOpen`, drawer widths, Track Map `circleHeight` (already persisted as `trackmap.circleHeight`).
- Stint graph: `paintMode`, `windowScale`, `windowOffset`, `analysisStints: Set<"nr-idx">`, panel toggles.

Calculations:
- **Gap number**: leader = 0, else `GapToLeader` seconds (lapped cars: use laps × ref lap time).
- **Pit rejoin**: `emerge = gap + loss`; rejoin position = 1 + count(other cars with gap < emerge); car ahead = max gap below emerge; car behind = min gap ≥ emerge. Cars in pit → "—". Assumes gaps hold (state this in UI).
- **Track fraction** (ring/strip): `f = leaderFraction − gap / refLapTime`, wrapped to [0,1). Use GPS/`useSmoothPositions` where available instead.
- **Sector Δ**: sector value − session best of that sector (TimingStats BestSectors).
- **Deg/lap**: least-squares slope of clean lap times over stint lap.

## Assets
From the repo (copied into `designs/web/public/`): `tires/*.svg`, `flags/*-flag.svg`, `country-flags/sgp.svg`, `team-logos/*.svg`, `icons/cloud.rain.svg`, `icons/humidity.svg`, `icons/play.svg`, `icons/pause.svg`. Circuit map is a placeholder — keep `Map.tsx`.

## Files
- `designs/Dashboard 1d Sector Board Groups.dc.html` — Dashboard (approved direction)
- `designs/Track Map.dc.html`, `designs/Standings.dc.html`, `designs/Stint Graph.dc.html`, `designs/Session.dc.html`
- `designs/Reference - Current Dashboard.dc.html` — recreation of today's UI for comparison
- `designs/mock-race.js` — mock data shape (drivers, sectors/segments, feed, laps, stints, standings)
- `designs/support.js` — runtime needed to open the `.dc.html` files in a browser
- `CURSOR_PROMPT.md` — paste-ready prompt
