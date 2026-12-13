import Link from "next/link";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/auth";
import { getBroadcastSnapshot } from "@/lib/show-service";
import { prisma } from "@/lib/prisma";
import { BroadcastPreview } from "@/components/BroadcastPreview";
import { isVerdictChannel } from "@/lib/verdict";
import { StudioNav } from "@/components/StudioNav";

export default async function OutputPreviewPage({ params }: { params: Promise<{ showId: string }> }) {
  await requireAdmin();
  const { showId } = await params;
  let data;
  try { data = await Promise.all([getBroadcastSnapshot(showId), prisma.show.findUniqueOrThrow({ where: { id: showId }, select: { broadcastToken: true, brandingConfig: true } })]); }
  catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") redirect("/shows");
    throw error;
  }
  const [snapshot, show] = data;
  return <main className="shell"><StudioNav activeShowId={showId} /><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">Output workbench</p><h1 className="title mt-1">Check your canvas</h1><p className="mt-2 text-sm text-slate-400">{snapshot.title} · isolated from the live broadcast</p></div><Link href={`/shows/${showId}`} className="button-secondary">Back to show</Link></div><BroadcastPreview verdictAvailable={isVerdictChannel(show.brandingConfig)} initialSnapshot={snapshot} broadcastUrl={`/broadcast/${showId}?token=${show.broadcastToken}&mode=full&layout=web`} /></main>;
}
