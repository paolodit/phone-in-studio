// Public menu labels only. Private template cast/story data stays server-side.
export const channelCreationModes = [
  { id: "custom", name: "Give Me the Keys", description: "Create your own channel from scratch." },
  { id: "human", name: "I’ll Take the Mic", description: "You present. Start with a pack of six independent AI guests." },
  { id: "auto", name: "Auto-run the Show", description: "An AI presenter takes the mic with five independent guests." },
] as const;
export type ChannelCreationMode = typeof channelCreationModes[number]["id"];
export const defaultChannelCreationMode: ChannelCreationMode = "human";
export type PackOpening = {
  guestId: string; speaker: string; transcript: string; src: string;
  choices: { ask: string; reply: string; src: string }[];
};
export type GuestPreview = { id: string; name: string; personality: string; headline: string; portrait: string };
export type StarterPackMenuItem = {
  id: string; mode: "human" | "auto"; name: string; description: string; expectedGuests: number;
  unavailableReason: string | null; opening?: PackOpening;
  identity: import("@/lib/show-identity").ShowIdentity; guests: GuestPreview[];
};
