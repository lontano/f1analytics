import { useEffect, useState } from "react";

import { livePath } from "@/env";
import { liveSession, type LiveSession } from "@/lib/liveSession";
import { useReplayStore } from "@/stores/useReplayStore";

const POLL_MS = 15_000;

type Props = {
	onOpen: () => void;
};

export function LiveSessionNav({ onOpen }: Props) {
	const watching = useReplayStore((state) => state.mode === "live");
	const [session, setSession] = useState<LiveSession | null>(null);

	useEffect(() => {
		let cancelled = false;
		let timer = 0;

		const load = () => {
			fetch(livePath("/api/current"), { cache: "no-store" })
				.then((res) => (res.ok ? res.json() : null))
				.then((state) => {
					if (!cancelled) setSession(liveSession(state));
				})
				.catch(() => {
					// A dropped poll is not a finished session. Keep the last reading.
				});
		};

		const tick = () => {
			load();
			timer = window.setTimeout(tick, POLL_MS);
		};
		tick();

		const onVisible = () => {
			if (document.visibilityState === "visible") load();
		};
		document.addEventListener("visibilitychange", onVisible);
		return () => {
			cancelled = true;
			window.clearTimeout(timer);
			document.removeEventListener("visibilitychange", onVisible);
		};
	}, []);

	if (!session) return null;

	return (
		<button
			type="button"
			className={`nav-row live-nav${watching ? " active" : ""}`}
			title={`${session.title}. Open the live session.`}
			aria-label={`Live session is on: ${session.title}. Open it.`}
			onClick={onOpen}
		>
			<span className="live-dot" aria-hidden="true" />
			<span className="live-compact">LIVE</span>
			<span className="label live-copy">
				<strong>Live</strong>
				<small>{session.name}</small>
			</span>
			<span className="label live-open">Open</span>
		</button>
	);
}
