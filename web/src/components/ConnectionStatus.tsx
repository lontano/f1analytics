"use client";

import clsx from "clsx";

type Props = {
	connected?: boolean;
};

export default function ConnectionStatus({ connected }: Props) {
	return <div className={clsx("transport-conn", connected ? "" : "off")} />;
}
