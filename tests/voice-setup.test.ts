import { expect, it } from "vitest";
import { missingVoiceSettings } from "@/lib/voice-setup";
import { queueCallerSchema } from "@/lib/schemas";

it("gives the host only the missing setting names, including multi-key routes", () => {
  expect(missingVoiceSettings({}).fish).toEqual(["FISH_API_KEY", "OPENAI_API_KEY"]);
  const result = missingVoiceSettings({
    OPENAI_API_KEY: "private", FISH_AUDIO_API_KEY: "private", ELEVENLABS_API_KEY: "private",
  });
  expect(result).toEqual({ openai: [], "openai-live": [], gemini: ["GEMINI_API_KEY"], fish: [], elevenlabs: ["ELEVENLABS_AGENT_ID"] });
});

it("accepts a caller ID or a curated guest reference but no injected caller data", () => {
  const pack = { packId: "the-2am-line", guestId: "kit-arcade" };
  expect(queueCallerSchema.parse(pack)).toEqual(pack);
  expect(queueCallerSchema.parse({ callerId: "existing" })).toMatchObject({ callerId: "existing" });
  for (const item of [{ ...pack, callerId: "existing" }, { ...pack, status: "APPROVED" }, { guestId: "x" }]) {
    expect(queueCallerSchema.safeParse(item).success).toBe(false);
  }
});
