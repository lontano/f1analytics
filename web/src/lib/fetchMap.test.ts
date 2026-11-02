import { afterEach, describe, expect, it, vi } from "vitest";

import { circuitOutline } from "./circuitOutlines";
import { fetchMap } from "./fetchMap";

describe("circuitOutline", () => {
	it("provides Sepang for the 2026 Kuala Lumpur circuit key", () => {
		const outline = circuitOutline(12, "Kuala Lumpur");
		expect(outline).not.toBeNull();
		expect(outline!.x.length).toBe(outline!.y.length);
		expect(outline!.x.length).toBeGreaterThan(4);
	});

	it("does not replace a circuit Multiviewer already publishes", () => {
		expect(circuitOutline(61, "Singapore")).toBeNull();
	});
});

describe("fetchMap", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.resetModules();
	});

	it("draws Sepang from the local outline and does not call Multiviewer", async () => {
		const fetchMock = vi.fn(async () => new Response("", { status: 404 }));
		vi.stubGlobal("fetch", fetchMock);
		const map = await fetchMap(12, { year: 2026, shortName: "Kuala Lumpur" });
		expect(fetchMock).not.toHaveBeenCalled();
		expect(map?.circuitKey).toBe(12);
		expect(map?.x.length).toBeGreaterThan(4);
		expect(map?.marshalSectors).toEqual([]);
	});
});
