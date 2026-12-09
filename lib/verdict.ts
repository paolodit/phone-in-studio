import { z } from "zod";

// Stable pack ID, never the editable channel title or generic "advice" format.
export const verdictPackId = "am-i-the-asshole";
export const verdictChoices = {
  clear: "In the clear",
  wrong: "In the wrong",
  everyone: "Everyone shares the blame",
  nobody: "Nobody’s in the wrong",
} as const;
export type VerdictChoice = keyof typeof verdictChoices;
const choice = z.enum(["clear", "wrong", "everyone", "nobody"]);
export const verdictRequest = z.object({
  queueItemId: z.string().min(1).max(128), choice, published: z.boolean(),
}).strict();
export type HostVerdict = z.infer<typeof verdictRequest>;

export function isVerdictChannel(branding: unknown) {
  return z.object({ starterPack: z.object({ id: z.literal(verdictPackId) }) }).safeParse(branding).success;
}
export function currentHostVerdict(raw: unknown, queueItemId: string | null): HostVerdict | null {
  const parsed = verdictRequest.safeParse(raw);
  return parsed.success && parsed.data.queueItemId === queueItemId ? parsed.data : null;
}
export function publicVerdict(branding: unknown, state: string, raw: unknown, queueItemId: string | null) {
  if (state !== "CALLER_LIVE" || !isVerdictChannel(branding)) return undefined;
  const verdict = currentHostVerdict(raw, queueItemId);
  return verdict?.published ? verdict.choice : undefined;
}
