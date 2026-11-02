export type FeedKind = "flag" | "steward" | "limits" | "radio" | "other";

export function classifyRaceControl(message: { Category?: string; Flag?: string; Message: string }): FeedKind {
	if (/track limits/i.test(message.Message)) return "limits";
	if (message.Flag) return "flag";
	if (/\b(penalty|investigation|stewards|reprimand)\b/i.test(message.Message) || /steward/i.test(message.Category ?? "")) return "steward";
	return "other";
}
