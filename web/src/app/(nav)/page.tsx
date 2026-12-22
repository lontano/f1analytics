import Link from "@/compat/link";

import Button from "@/components/ui/Button";
import ScrollHint from "@/components/ScrollHint";

export default function Home() {
	return (
		<div>
			{/*<div className="absolute left-1/2 mx-auto my-4 -translate-x-1/2 rounded-xl border-2 border-red-600 bg-red-950 p-2 text-red-700 shadow-sm">
				<p className="text-sm text-red-600">Due to changes of the F1 API, some data might not be available anymore.</p>
			</div>*/}

			<section className="flex h-screen w-full flex-col items-center pt-20 sm:justify-center sm:pt-0">
				<h1 className="my-20 text-center text-5xl font-bold">
					Real-time Formula 1 <br />
					telemetry and timing
				</h1>

				<div className="flex flex-wrap gap-4">
					<Link href="/dashboard">
						<Button className="rounded-xl! border-2 border-transparent p-4 font-medium">Go to Dashboard</Button>
					</Link>

					<Link href="/schedule">
						<Button className="rounded-xl! border-2 border-zinc-700 bg-transparent! p-4 font-medium">
							Check Schedule
						</Button>
					</Link>
				</div>

				<ScrollHint />
			</section>

			<section className="pb-20">
				<h2 className="mb-4 text-2xl">What&apos;s F1 Analytics?</h2>

				<p className="text-md">
					F1 Analytics is a personal, modified copy of{" "}
					<a className="text-blue-500" href="https://github.com/slowlydev/f1-dash">
						f1-dash
					</a>{" "}
					by slowlydev. It is a real-time telemetry and timing dashboard for the operator&apos;s own use. It shows lap
					times, sector times, gaps, tire choices, and the rest of the live timing.
				</p>
			</section>

			<section className="pb-20">
				<h2 className="mb-4 text-2xl">What happend to the position data & car metrics?</h2>

				<p className="text-md">
					Formula 1 put positional and car data behind a subscription. This copy does not bypass that login, so that
					data is not available.
				</p>

				<p className="text-md">
					Positions on the map are estimated from mini-sectors. That is less precise than the car positions Formula 1
					now keeps behind the subscription, and it still shows where the cars are on track.
				</p>
			</section>

			<section className="pb-20">
				<h2 className="mb-4 text-2xl">What is the state of F1 Analytics?</h2>

				<p className="text-md">
					This copy stays on the operator&apos;s machine. It is free software under the GNU AGPL v3, modified from
					f1-dash. The upstream project remains at{" "}
					<a className="text-blue-500" href="https://github.com/slowlydev/f1-dash">
						github.com/slowlydev/f1-dash
					</a>
					.
				</p>
			</section>
		</div>
	);
}
