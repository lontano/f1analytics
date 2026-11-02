export function windowBounds(t0: number, t1: number, scale: "auto" | "30" | "10", offset: number): { start: number; end: number } {
	const full = Math.max(0, t1 - t0);
	const win = scale === "auto" ? full : Math.min(full, Number(scale) * 60000);
	const clamped = Math.min(100, Math.max(0, offset));
	const start = t0 + (full - win) * (clamped / 100);
	return { start, end: start + win };
}
