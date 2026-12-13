import type { ShowStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { globalModuleState } from "@/lib/modules";
import { readVisualAutoplay, type VisualAutoplaySettings } from "@/lib/visual-autoplay";
import { readBackgroundMusic, type BackgroundMusicSettings } from "@/lib/background-music";
import { isVerdictChannel, currentHostVerdict, type HostVerdict } from "@/lib/verdict";
import { jsonRecord } from "@/lib/caller-tags";

export type StudioCaller = {
  id: string;
  name: string;
  age?: number | null;
  location: string;
  occupation?: string | null;
  issueHeadline: string;
  openingSummary: string;
  character: Record<string, unknown>;
  story: Record<string, unknown>;
  performance: Record<string, unknown>;
  hostSupport: Record<string, unknown>;
  assets: { id: string; type: string; label: string; url: string; trigger?: string | null; manualHotkey?: string | null }[];
};

export type StudioState = {
  showStatus: ShowStatus;
  nextGuest?: { itemId: string; portrait?: string; location: string; icebreaker?: string; packId?: string; guestId?: string };
  verdictDesk?: { queueItemId: string; saved: HostVerdict | null };
  visualAutoplay?: VisualAutoplaySettings;
  backgroundMusic?: BackgroundMusicSettings;
  aiHost: null | {
    enabled: boolean;
    available?: boolean;
    configured?: boolean;
    mode: "HUMAN" | "AI_SUPERVISED" | "AI_AUTONOMOUS";
    maxTurnsPerCaller: number;
    betweenCallsSeconds: number;
    visualPolicy: "OFF" | "PREPARE" | "AUTO_SHOW";
    profile: null | { id: string; name: string; publicIdentity?: string | null; voiceId: string; stylePreset: string };
  };
  caller: StudioCaller | null;
  queue: { id: string; callerId: string; position: number; name: string; issue: string; status: string; isReserve: boolean }[];
  events: { type: string; timestamp: string; payload: Record<string, unknown> }[];
  soundEffects: { id: string; label: string; url: string; hotkey?: string | null; volume: number; loop: boolean }[];
};

const object = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

export async function getStudioState(showId: string): Promise<StudioState> {
  const show = await prisma.show.findUniqueOrThrow({
    where: { id: showId },
    include: {
      queueItems: { include: { caller: { include: { assets: { orderBy: { priority: "asc" } } } } }, orderBy: { position: "asc" } },
      events: { take: 30, orderBy: { timestamp: "desc" } },
      soundEffects: { orderBy: { createdAt: "asc" } },
      moduleSettings: true,
      hostProfile: true,
    },
  });
  const current = show.queueItems.find((item) => item.id === show.currentQueueItemId) ?? null;
  const next = show.queueItems.find(item => item.status === "QUEUED" && !item.isReserve);
  const generation = jsonRecord(next?.caller.generation);
  const questions = jsonRecord(next?.caller.hostSupport).suggestedQuestions;
  const modules = await globalModuleState();
  const aiHostSetting = show.moduleSettings.find((setting) => setting.key === "AI_HOST");
  const aiHostConfig = object(aiHostSetting?.config);
  const visualPolicyValue = String(aiHostConfig.visualPolicy ?? (show.hostMode === "AI_AUTONOMOUS" ? "AUTO_SHOW" : "OFF"));
  return {
    showStatus: show.status,
    ...(next && !["CALLER_INCOMING", "CALLER_CONNECTING", "CALLER_LIVE", "CALLER_ON_HOLD"].includes(show.broadcastState) ? {
      nextGuest: {
        itemId: next.id, location: next.caller.location,
        portrait: next.caller.assets.find(asset => asset.type === "PORTRAIT")?.url,
        icebreaker: Array.isArray(questions) && typeof questions[0] === "string" ? questions[0] : undefined,
        packId: typeof generation.packId === "string" ? generation.packId : undefined,
        guestId: typeof generation.guestId === "string" ? generation.guestId : undefined,
      },
    } : {}),
    ...(current && show.broadcastState === "CALLER_LIVE" && isVerdictChannel(show.brandingConfig)
      ? { verdictDesk: { queueItemId: current.id, saved: currentHostVerdict(show.currentVerdict, current.id) } } : {}),
    visualAutoplay: readVisualAutoplay(show.brandingConfig),
    backgroundMusic: readBackgroundMusic(show.brandingConfig),
    aiHost: {
      available: modules.AI_HOST,
      configured: Boolean(process.env.OPENAI_API_KEY),
      enabled: Boolean(modules.AI_HOST && aiHostSetting?.enabled && show.hostProfile?.active),
      mode: show.hostMode,
      maxTurnsPerCaller: Math.max(1, Math.min(8, Number(aiHostConfig.maxTurnsPerCaller ?? 4))),
      betweenCallsSeconds: Math.max(1, Math.min(15, Number(aiHostConfig.betweenCallsSeconds ?? 3))),
      visualPolicy: (["OFF", "PREPARE", "AUTO_SHOW"].includes(visualPolicyValue) ? visualPolicyValue : "OFF") as "OFF" | "PREPARE" | "AUTO_SHOW",
      profile: show.hostProfile ? { id: show.hostProfile.id, name: show.hostProfile.name, publicIdentity: show.hostProfile.publicIdentity, voiceId: show.hostProfile.voiceId, stylePreset: show.hostProfile.stylePreset } : null,
    },
    caller: current ? {
      id: current.caller.id,
      name: `${current.caller.firstName}${current.caller.surnameInitial ? ` ${current.caller.surnameInitial}` : ""}`,
      age: current.caller.age,
      location: current.caller.location,
      occupation: current.caller.occupation,
      issueHeadline: current.caller.issueHeadline,
      openingSummary: current.caller.openingSummary,
      character: object(current.caller.character),
      story: object(current.caller.story),
      performance: object(current.caller.performance),
      hostSupport: object(current.caller.hostSupport),
      assets: current.caller.assets.map((asset) => ({ id: asset.id, type: asset.type, label: asset.label, url: asset.url, trigger: asset.trigger, manualHotkey: asset.manualHotkey })),
    } : null,
    queue: show.queueItems.map((item) => ({
      id: item.id,
      callerId: item.callerId,
      isReserve: item.isReserve,
      position: item.position,
      name: `${item.caller.firstName}${item.caller.surnameInitial ? ` ${item.caller.surnameInitial}` : ""}`,
      issue: item.caller.issueHeadline,
      status: item.status,
    })),
    events: show.events.map((event) => ({ type: event.type, timestamp: event.timestamp.toISOString(), payload: object(event.payload) })),
    soundEffects: show.soundEffects.map((effect) => ({ id: effect.id, label: effect.label, url: effect.url, hotkey: effect.hotkey, volume: effect.volume, loop: effect.loop })),
  };
}
