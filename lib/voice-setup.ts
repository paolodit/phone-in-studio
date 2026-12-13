import type { VoiceProviderId } from "@/lib/show-format";

// The host needs setting names, never the contents or a provider request.
export function missingVoiceSettings(env: Record<string, string | undefined>): Record<VoiceProviderId, string[]> {
  const openai = env.OPENAI_API_KEY?.trim() ? [] : ["OPENAI_API_KEY"];
  const fish = (env.FISH_API_KEY ?? env.FISH_AUDIO_API_KEY)?.trim() ? [] : ["FISH_API_KEY"];
  return {
    openai, "openai-live": openai,
    gemini: env.GEMINI_API_KEY?.trim() ? [] : ["GEMINI_API_KEY"],
    elevenlabs: ["ELEVENLABS_API_KEY", "ELEVENLABS_AGENT_ID"].filter(key => !env[key]?.trim()),
    fish: [...fish, ...openai],
  };
}
