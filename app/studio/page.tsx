import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getBroadcastSnapshot } from "@/lib/show-service";
import { getStudioState } from "@/lib/studio-state";
import { StudioNav } from "@/components/StudioNav";
import { StudioClient } from "@/components/StudioClient";
import { readShowFormatConfig } from "@/lib/show-format";
import { ChannelArtwork } from "@/components/ChannelArtwork";
import { readShowIdentity } from "@/lib/show-identity";
import { StudioGuestButton, StudioGuestScope } from "@/components/StudioGuestPicker";
import { missingVoiceSettings } from "@/lib/voice-setup";
import { hostedMode } from "@/lib/hosted-platform";

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireAdmin();
  const { show: requestedShow } = await searchParams;
  const shows = await prisma.show.findMany({ orderBy: { updatedAt: "desc" }, select: { id: true, title: true, status: true } });
  if (!shows.length) redirect("/shows?new=1");
  if (!requestedShow) redirect(`/studio?show=${shows.find((show) => show.status === "LIVE")?.id ?? shows[0].id}`);
  if (!shows.some((show) => show.id === requestedShow)) redirect("/shows");
  const showId = requestedShow;

  const [show, snapshot, studioState] = await Promise.all([
    prisma.show.findUniqueOrThrow({ where: { id: showId }, select: { id: true, title: true, broadcastToken: true, brandingConfig: true } }),
    getBroadcastSnapshot(showId),
    getStudioState(showId),
  ]);

  const formatConfig = readShowFormatConfig(show.brandingConfig, show.title);
  return <main className="shell"><StudioGuestScope key={showId}><StudioNav activeShowId={showId} inStudio />
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 items-center gap-4"><Link href={`/shows/${showId}?section=options#channel-artwork`} target="_blank" rel="noopener" title="Edit channel artwork in a new tab"><ChannelArtwork title={show.title} identity={readShowIdentity(show.brandingConfig, show.title)} compact className="h-16 w-16 shrink-0 rounded-xl" /></Link><div><p className="eyebrow">Host Studio · {formatConfig.formatLabel}</p><h1 className="title mt-1">{show.title}</h1></div></div>
      <div className="flex flex-wrap gap-2"><Link className="button-secondary" href={`/shows/${showId}`} target="_blank" rel="noopener">Prepare show ↗</Link><StudioGuestButton className="button-secondary">+ Add callers</StudioGuestButton><Link className="button-secondary" href={`/broadcast/${showId}?token=${show.broadcastToken}&mode=full`} target="_blank" rel="noopener">Preview broadcast</Link></div>
    </div><StudioClient showId={showId} initialSnapshot={snapshot} initialStudioState={studioState} initialVoiceProvider={formatConfig.voiceProvider} missingSettings={hostedMode() ? null : missingVoiceSettings(process.env)} />
  </StudioGuestScope></main>;
}
