(function () {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const darken = (hex, f = 0.24) => {
    const r = Math.round(parseInt(hex.slice(0, 2), 16) * f), g = Math.round(parseInt(hex.slice(2, 4), 16) * f), b = Math.round(parseInt(hex.slice(4, 6), 16) * f);
    return `rgb(${r}, ${g}, ${b})`;
  };
  const T = {
    mcl: ["McLaren", "FF8000"], rbr: ["Red Bull Racing", "3671C6"], mer: ["Mercedes", "27F4D2"], fer: ["Ferrari", "E8002D"],
    wil: ["Williams", "64C4FF"], ast: ["Aston Martin", "229971"], alp: ["Alpine", "0093CC"], haa: ["Haas F1 Team", "B6BABD"],
    rb: ["Racing Bulls", "6692FF"], sau: ["Kick Sauber", "52E252"],
  };
  const grid = [
    ["NOR", 4, "Lando", "Norris", "mcl", 2], ["VER", 1, "Max", "Verstappen", "rbr", 1], ["RUS", 63, "George", "Russell", "mer", 3],
    ["PIA", 81, "Oscar", "Piastri", "mcl", 5], ["LEC", 16, "Charles", "Leclerc", "fer", 4], ["ANT", 12, "Andrea Kimi", "Antonelli", "mer", 7],
    ["HAM", 44, "Lewis", "Hamilton", "fer", 6], ["ALO", 14, "Fernando", "Alonso", "ast", 10], ["HAD", 6, "Isack", "Hadjar", "rb", 9],
    ["ALB", 23, "Alexander", "Albon", "wil", 8], ["SAI", 55, "Carlos", "Sainz", "wil", 14], ["BEA", 87, "Oliver", "Bearman", "haa", 11],
    ["GAS", 10, "Pierre", "Gasly", "alp", 16], ["LAW", 30, "Liam", "Lawson", "rb", 12], ["HUL", 27, "Nico", "Hulkenberg", "sau", 15],
    ["STR", 18, "Lance", "Stroll", "ast", 13], ["TSU", 22, "Yuki", "Tsunoda", "rbr", 18], ["OCO", 31, "Esteban", "Ocon", "haa", 17],
    ["BOR", 5, "Gabriel", "Bortoleto", "sau", 19], ["COL", 43, "Franco", "Colapinto", "alp", 20],
  ];
  const SEGS = [7, 9, 8];
  const fmtLap = (s) => `1:${String(Math.floor(s - 60)).padStart(2, "0")}.${String(Math.round((s % 1) * 1000)).padStart(3, "0")}`;
  const fmtSec = (s) => s.toFixed(3);
  let cum = 0;
  const bestS = [28.412, 39.208, 27.655];
  const drivers = grid.map(([tla, nr, first, last, tk, gridPos], i) => {
    const pos = i + 1;
    const inPit = tla === "COL";
    const pitOut = tla === "TSU";
    const interval = i === 0 ? 0 : +(i < 6 ? 0.5 + rnd() * 3.4 : 1.4 + rnd() * 5.2).toFixed(3);
    cum += interval;
    const drsVal = inPit || pitOut ? "pit" : i > 0 && interval < 1 ? "on" : i > 0 && interval < 1.6 ? "possible" : "off";
    const compound = inPit ? "medium" : pick(i < 10 ? ["hard", "hard", "medium"] : ["hard", "medium", "medium", "soft"]);
    const tireLaps = inPit ? 0 : 6 + Math.floor(rnd() * 24);
    const progress = Math.floor(rnd() * 24);
    let seen = 0;
    const lastSec = 95.2 + i * 0.09 + rnd() * 0.9;
    const sectors = SEGS.map((n, si) => {
      const segs = [];
      for (let k = 0; k < n; k++) {
        let s = 0;
        if (inPit) s = seen < progress ? 2064 : 0;
        else if (seen < progress) { const r = rnd(); s = r < 0.06 ? 2051 : r < 0.42 ? 2049 : 2048; }
        segs.push(s); seen++;
      }
      const v = bestS[si] + 0.12 + rnd() * 0.75 + i * 0.012;
      const best = bestS[si] + (i === 0 && si === 1 ? 0 : 0.02 + rnd() * 0.3);
      const r = rnd();
      return {
        segs, value: fmtSec(v), best: fmtSec(best),
        state: r < 0.05 ? "purple" : r < 0.3 ? "green" : "none",
        bestOverall: best === bestS[si],
      };
    });
    const lr = rnd();
    const posChange = gridPos - pos;
    return {
      pos, nr: String(nr), tla, first, last, team: T[tk][0], color: T[tk][1], rowBg: darken(T[tk][1]),
      drs: drsVal, compound, tireLaps, tireNew: rnd() > 0.2, stops: inPit ? 2 : i < 3 ? 1 : 1 + (rnd() > 0.7 ? 1 : 0),
      posChange, posChangeText: posChange > 0 ? `+${posChange}` : posChange < 0 ? String(posChange) : "-",
      posState: posChange > 0 ? "gain" : posChange < 0 ? "loss" : "same",
      status: inPit ? "PIT" : pitOut ? "PIT OUT" : "-",
      gap: i === 0 ? "LAP 38" : `+${cum.toFixed(3)}`, interval: i === 0 ? "" : `+${interval.toFixed(3)}`, catching: i > 0 && rnd() > 0.6,
      lastLap: fmtLap(lastSec), lastState: lr < 0.06 ? "purple" : lr < 0.35 ? "green" : "none",
      bestLap: fmtLap(lastSec - 0.3 - rnd() * 0.6), fastest: tla === "PIA",
      sectors, progress,
      gear: inPit ? 2 : 3 + Math.floor(rnd() * 5), speed: inPit ? 79 : 140 + Math.floor(rnd() * 160),
      throttle: Math.floor(rnd() * 100), brake: rnd() > 0.75 ? 1 : 0, rpm: 8000 + Math.floor(rnd() * 4000),
      fav: tla === "ALO", danger: false,
      tireHistory: inPit ? ["soft", "hard", "medium"] : compound === "hard" ? ["medium", "hard"] : ["hard", compound],
    };
  });
  const feed = [
    { id: 1, type: "flag", lap: 38, time: "21:06:41", track: "21:06", text: "YELLOW IN TRACK SECTOR 9", flag: "yellow", tla: null },
    { id: 2, type: "radio", lap: 38, time: "21:06:12", track: "21:06", text: "Box, box. Box for mediums.", tla: "COL", dur: "0:07" },
    { id: 3, type: "limits", lap: 37, time: "21:05:02", track: "21:05", text: "CAR 22 (TSU) TIME 1:36.904 DELETED - TRACK LIMITS AT TURN 18 LAP 37 21:04:51", tla: "TSU" },
    { id: 4, type: "flag", lap: 37, time: "21:04:30", track: "21:04", text: "CLEAR IN TRACK SECTOR 9", flag: "green", tla: null },
    { id: 5, type: "radio", lap: 37, time: "21:03:48", track: "21:03", text: "Gap to Max is 1.8. Keep pushing.", tla: "NOR", dur: "0:05" },
    { id: 6, type: "steward", lap: 36, time: "21:02:19", track: "21:02", text: "TURN 7 INCIDENT INVOLVING CARS 30 (LAW) AND 27 (HUL) NOTED - CAUSING A COLLISION", tla: "LAW" },
    { id: 7, type: "flag", lap: 36, time: "21:01:55", track: "21:01", text: "BLUE FLAG FOR CAR 43 (COL) TIMED AT 21:01:54", flag: "blue", tla: "COL" },
    { id: 8, type: "limits", lap: 35, time: "21:00:10", track: "21:00", text: "CAR 22 (TSU) TRACK LIMITS AT TURN 18 LAP 35 20:59:58", tla: "TSU" },
    { id: 9, type: "radio", lap: 35, time: "20:59:31", track: "20:59", text: "Tyres are gone, mate. Fronts are gone.", tla: "HAM", dur: "0:09" },
    { id: 10, type: "steward", lap: 34, time: "20:57:44", track: "20:57", text: "FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 31 (OCO) - SPEEDING IN THE PIT LANE", tla: "OCO" },
    { id: 11, type: "limits", lap: 33, time: "20:56:02", track: "20:56", text: "CAR 81 (PIA) TRACK LIMITS AT TURN 5 LAP 33 20:55:51", tla: "PIA" },
    { id: 12, type: "flag", lap: 31, time: "20:52:18", track: "20:52", text: "DRS ENABLED", flag: null, tla: null },
    { id: 13, type: "radio", lap: 30, time: "20:50:40", track: "20:50", text: "Plan B, plan B. We stay out.", tla: "ALO", dur: "0:04" },
    { id: 14, type: "limits", lap: 29, time: "20:48:12", track: "20:48", text: "CAR 22 (TSU) TRACK LIMITS AT TURN 18 LAP 29 20:48:01", tla: "TSU" },
  ];
  const byTla = Object.fromEntries(drivers.map((d) => [d.tla, d]));
  feed.forEach((f) => { if (f.tla) { f.color = byTla[f.tla].color; f.nr = byTla[f.tla].nr; } });
  const violations = [{ tla: "TSU", count: 3 }, { tla: "PIA", count: 1 }].map((v) => ({ ...v, color: byTla[v.tla].color, pos: byTla[v.tla].pos }));
  window.F1Mock = {
    session: { meeting: "Singapore Grand Prix", name: "Race", circuit: "Marina Bay", lap: 38, total: 62, remaining: "00:58:12", now: "21:07:03", elapsed: "1:04:11", duration: "1:52:40", progress: 0.57, track: "Track Clear" },
    weather: { track: 33, air: 29, humidity: 76, rain: false, wind: 1.4, windDir: "NE" },
    drivers, feed, violations, segCounts: SEGS,
  };
})();

(function () {
  const M = window.F1Mock; let seed = 99;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const LAP = 38, START = Date.UTC(2025, 9, 5, 12, 3, 0);
  const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, "0")}`;
  const tod = (ms) => { const d = new Date(ms); return [d.getUTCHours() + 8, d.getUTCMinutes(), d.getUTCSeconds()].map((x) => String(x).padStart(2, "0")).join(":") + "." + String(d.getUTCMilliseconds()).padStart(3, "0"); };
  const base = { soft: 0, medium: 0.35, hard: 0.7, intermediate: 6 }, deg = { soft: 0.09, medium: 0.055, hard: 0.035, intermediate: 0.05 };
  M.drivers.forEach((d, i) => {
    const nLaps = d.gap && d.gap.startsWith("+") && parseFloat(d.gap) > 95 ? LAP - 1 : LAP;
    const hist = d.tireHistory, cur = hist.length - 1;
    const curStart = d.status === "PIT" ? nLaps + 1 : nLaps - d.tireLaps + 1;
    const starts = [1]; if (hist.length === 3) starts.push(curStart - 9); if (hist.length > 1) starts.push(curStart);
    const stints = hist.map((c, k) => ({ idx: k, compound: c, start: starts[k], end: k < hist.length - 1 ? starts[k + 1] - 1 : nLaps, live: k === hist.length - 1 })).filter((s) => s.end >= s.start);
    const laps = []; let t = START + i * 250;
    for (let L = 1; L <= nLaps; L++) {
      const st = stints.find((s) => L >= s.start && L <= s.end) || stints[stints.length - 1];
      const sl = L - st.start + 1, total = st.end - st.start + 1;
      let lt = 95.1 + i * 0.045 + base[st.compound] + deg[st.compound] * sl - 0.045 * L + (rnd() - 0.5) * 0.7;
      if (L === 1) lt += 6.5;
      const isOut = sl === 1 && st.idx > 0, isIn = sl === total && !st.live && total > 1;
      if (isOut) lt += 19; if (isIn) lt += 3.2;
      t += lt * 1000;
      laps.push({ lap: L, stint: st.idx + 1, stintLap: sl, ms: Math.round(lt * 1000), time: fmt(lt), tod: tod(t), endMs: t, role: isOut ? "out" : isIn ? "in" : null });
    }
    d.laps = laps; d.stints = stints.map((s) => ({ ...s, laps: laps.filter((l) => l.stint === s.idx + 1) }));
  });
  M.raceStart = START; M.raceNow = Math.max(...M.drivers.map((d) => d.laps[d.laps.length - 1].endMs)) + 40000;
  const pts = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  const champ = { PIA: 324, NOR: 299, VER: 255, RUS: 212, LEC: 165, HAM: 121, ANT: 78, ALB: 70, HAD: 39, HUL: 37, STR: 32, ALO: 30, OCO: 28, SAI: 24, LAW: 20, TSU: 20, GAS: 20, BOR: 18, BEA: 16, COL: 0 };
  const cur = Object.entries(champ).sort((a, b) => b[1] - a[1]).map(([t], k) => [t, k + 1]);
  const curPos = Object.fromEntries(cur);
  M.standings = M.drivers.map((d) => ({ tla: d.tla, nr: d.nr, first: d.first, last: d.last, team: d.team, color: d.color, racePos: d.pos, current: champ[d.tla], gain: pts[d.pos - 1] || 0, currentPos: curPos[d.tla] }))
    .map((s) => ({ ...s, predicted: s.current + s.gain })).sort((a, b) => b.predicted - a.predicted || a.currentPos - b.currentPos).map((s, k) => ({ ...s, predictedPos: k + 1 }));
  const teams = {};
  M.standings.forEach((s) => { const t = (teams[s.team] = teams[s.team] || { team: s.team, color: s.color, current: 0, gain: 0, drivers: [] }); t.current += s.current; t.gain += s.gain; t.drivers.push(s.tla); });
  const tl = Object.values(teams).map((t) => ({ ...t, predicted: t.current + t.gain }));
  const tcur = [...tl].sort((a, b) => b.current - a.current).map((t, k) => [t.team, k + 1]); const tcp = Object.fromEntries(tcur);
  M.teamStandings = tl.sort((a, b) => b.predicted - a.predicted).map((t, k) => ({ ...t, currentPos: tcp[t.team], predictedPos: k + 1, logo: t.team === "Mercedes" ? null : `web/public/team-logos/${t.team.replace(/ /g, "-").toLowerCase()}.svg` }));
})();
