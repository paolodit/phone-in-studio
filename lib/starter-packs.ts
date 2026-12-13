import type { CallerFormInput } from "@/lib/schemas";
import type { ShowFormatId, VoiceProviderId } from "@/lib/show-format";
import type { StarterPackMenuItem, PackOpening } from "@/lib/channel-creation-options";
import openings from "@/lib/pack-openings.json";
import type { ShowIdentity } from "@/lib/show-identity";
import { verdictCast, revelationsCast, jokeCast, nightCast } from "@/lib/starter-casts";

export type PackImage = { url: string; label: string; creditText?: string; creditUrl?: string };
export type StarterGuest = {
  id: string;
  preview?: string;
  caller: CallerFormInput;
  portrait: PackImage;
  imagery: { query: string; images?: readonly PackImage[] };
};
export type StarterPresenter = {
  name: string; publicIdentity: string; voiceId: string; stylePreset: string;
  guidance: string; boundaries: string;
  characteristics: { warmth: number; energy: number; patience: number; playfulness: number };
};
export type StarterPack = {
  id: string; version: number; mode: "human" | "auto";
  name: string; description: string; instructions: string; formatId: ShowFormatId;
  expectedGuests: 5 | 6;
  editorialStatus: "awaiting-cast" | "awaiting-theme-and-cast" | "ready";
  cast: readonly StarterGuest[];
  presenter?: StarterPresenter;
  opening?: PackOpening;
  imagery: { query: string; imagesPerGuest: number };
  identity: ShowIdentity;
  defaults: {
    voiceProvider: VoiceProviderId;
    music: { enabled: boolean; trackId: string; volume: number; loop: boolean };
    imageAutoplay: { enabled: boolean; intervalSeconds: number };
    maxTurnsPerCaller: number; betweenCallsSeconds: number;
  };
};

const defaults = (trackId: string): StarterPack["defaults"] => ({
  voiceProvider: "openai",
  music: { enabled: true, trackId, volume: 0.12, loop: true },
  imageAutoplay: { enabled: true, intervalSeconds: 10 },
  maxTurnsPerCaller: 4, betweenCallsSeconds: 3,
});
export const independentGuestInstructions = "Every guest is independent. Do not invent relationships, shared history, shared story state or awareness of other callers in this channel. Speak only from this caller’s own story and the current conversation with the host.";

// Editorial source of truth. Authored human casts are ready; the auto theme is pending.
// The creation service validates the complete pack again before writing anything.
export const starterPacks: readonly StarterPack[] = [
  {
    id: "am-i-the-asshole", version: 1, mode: "human", name: "Am I the A**hole?",
    description: "Hear the dispute, dig for the missing detail and give your verdict.",
    instructions: "Callers explain a specific personal dispute from their own perspective. Let the human host ask questions, uncover relevant details and deliver a verdict. Do not deliver the host’s verdict for them. React naturally to a fair challenge; do not force every story towards the same answer.",
    formatId: "advice", expectedGuests: 6, editorialStatus: "ready", cast: verdictCast, opening: openings["am-i-the-asshole"],
    identity: { palette: "paper", font: "editorial", motif: "verdict", label: "YOUR CALL. YOUR VERDICT.", tagline: "Two sides. One host. No easy answers.", artworkUrl: null },
    imagery: { query: "everyday life home objects", imagesPerGuest: 3 }, defaults: defaults("cool-vibes"),
  },
  {
    id: "who-booked-these-guests", version: 1, mode: "human", name: "Who Booked These Guests?",
    description: "Pull on one loose thread and watch a perfectly good alibi unravel.",
    instructions: "Bring a heightened, fictional personal story with specific stakes and surprising revelations. Give the host room to question, challenge and react. Reveal details through conversation, not an opening monologue. No shared cast relationships or staged confrontations between guests. Keep the drama in the story, not abuse of real people.",
    formatId: "entertainment", expectedGuests: 6, editorialStatus: "ready", cast: revelationsCast, opening: openings["who-booked-these-guests"],
    identity: { palette: "electric", font: "poster", motif: "burst", label: "EXPECT THE UNEXPECTED", tagline: "The line is open. The stories are something else.", artworkUrl: null },
    imagery: { query: "telephone colorful living room", imagesPerGuest: 3 }, defaults: defaults("local-forecast"),
  },
  {
    id: "bad-joke-hotline", version: 1, mode: "human", name: "Bad Joke Hotline",
    description: "Six hopeful comics. Give them a laugh, a groan or the hang-up tone.",
    instructions: "Bring the caller’s own prepared jokes and distinctive comedy style. Tell one joke at a time and let the host respond. Questionable delivery is part of the caller’s personality, not a reason to ignore interruptions. Stay in a responsive phone conversation; do not turn the call into a stand-up monologue.",
    formatId: "entertainment", expectedGuests: 6, editorialStatus: "ready", cast: jokeCast, opening: openings["bad-joke-hotline"],
    identity: { palette: "butter", font: "mono", motif: "waves", label: "GROAN-UPS WELCOME", tagline: "Six comic voices. Absolutely no laugh guarantee.", artworkUrl: null },
    imagery: { query: "comedy microphone stage", imagesPerGuest: 3 }, defaults: defaults("lobby-time"),
  },
  {
    id: "the-2am-line", version: 1, mode: "human", name: "The 2am Line",
    description: "Keep the night shift company with six curious stories that can’t wait till morning.",
    instructions: "It is the small hours. Confide in one person, not a crowd. Offer a concrete puzzle or decision and let the host follow a hunch. Answer their actual questions, using ordinary details and humour. Let silences breathe. Never manufacture a paranormal explanation or force a twist; end with one small next step if it feels earned.",
    formatId: "stories", expectedGuests: 6, editorialStatus: "ready", cast: nightCast, opening: openings["the-2am-line"],
    identity: { palette: "ocean", font: "editorial", motif: "rings", label: "THE NIGHT SHIFT", tagline: "Still up? Tell me everything.", artworkUrl: null },
    imagery: { query: "seaside town street lights after dark", imagesPerGuest: 3 }, defaults: defaults("late-night-radio"),
  },
  {
    id: "auto-run", version: 1, mode: "auto", name: "Auto-run starter show",
    description: "One AI presenter and five independent guests. The theme, presenter and final cast are still to be confirmed.",
    instructions: "", formatId: "general", expectedGuests: 5,
    editorialStatus: "awaiting-theme-and-cast", cast: [],
    identity: { palette: "ocean", font: "poster", motif: "rings", label: "AI PRESENTER + FIVE GUESTS", tagline: "The next format is still taking shape.", artworkUrl: null },
    imagery: { query: "radio studio microphone", imagesPerGuest: 3 }, defaults: defaults("late-night-radio"),
  },
];

export function starterPackIssue(pack: StarterPack): string | null {
  if (pack.editorialStatus === "awaiting-theme-and-cast") return "Theme, presenter and five guests to be confirmed.";
  if (pack.editorialStatus !== "ready") return `${pack.expectedGuests} curated guests to be confirmed.`;
  if (pack.expectedGuests !== (pack.mode === "auto" ? 5 : 6) || pack.cast.length !== pack.expectedGuests) return "The complete curated cast is not ready yet.";
  if (new Set(pack.cast.map((guest) => guest.id)).size !== pack.cast.length) return "Guest IDs must be unique within a pack.";
  if (!pack.instructions.trim() || (pack.mode === "auto" && !pack.presenter)) return "The show instructions and presenter are not ready yet.";
  return null;
}

// Only public menu content crosses the server/client boundary, never private stories.
export const starterPackMenu: StarterPackMenuItem[] = starterPacks.map((pack) => ({
  id: pack.id, mode: pack.mode, name: pack.name, description: pack.description,
  expectedGuests: pack.expectedGuests, unavailableReason: starterPackIssue(pack),
  ...(pack.opening ? { opening: pack.opening } : {}),
  identity: { ...pack.identity }, guests: pack.cast.map((guest) => ({
    id: guest.id, name: `${guest.caller.firstName} ${guest.caller.surnameInitial ?? ""}`.trim(),
    personality: guest.preview ?? "Independent caller", headline: guest.caller.issueHeadline, portrait: guest.portrait.url,
  })),
}));
