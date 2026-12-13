import { Prisma, QueueItemStatus } from "@/generated/prisma/client";
import { createCallerSnapshot } from "@/lib/caller";
import { callerSnapshotSchema } from "@/lib/schemas";
import { prisma } from "@/lib/prisma";
import { publishShowUpdate } from "@/lib/events";
import { readShowIdentity } from "@/lib/show-identity";
import { publicVerdict, verdictRequest, verdictPackId, type HostVerdict } from "@/lib/verdict";
import { publicCallerFromSnapshot, type BroadcastSnapshot } from "@/lib/public-show";
import { transitionShow } from "@/lib/show-state";
import type { StudioControlAction } from "@/lib/schemas";
import { currentPlaylistVisual, readVisualAutoplay, visualPlaylistIndex, type VisualPlaylist } from "@/lib/visual-autoplay";

export async function getBroadcastSnapshot(showId: string): Promise<BroadcastSnapshot> {
  const show = await prisma.show.findUniqueOrThrow({
    where: { id: showId },
    select: {
      id: true,
      title: true,
      broadcastState: true,
      updatedAt: true,
      currentQueueItemId: true,
      currentVisualAssetId: true,
      currentVerdict: true,
      brandingConfig: true,
    },
  });

  const current = show.currentQueueItemId
    ? await prisma.queueItem.findUnique({
        where: { id: show.currentQueueItemId },
        select: { callerSnapshot: true, startedAt: true },
      })
    : null;

  const caller = current ? publicCallerFromSnapshot(current.callerSnapshot, show.currentVisualAssetId) : null;
  // Before the call, the headline is the teaser. Don't even send the fuller copy.
  if (caller && ["CALLER_INCOMING", "CALLER_CONNECTING"].includes(show.broadcastState)) caller.openingSummary = "";
  const verdict = caller && publicVerdict(show.brandingConfig, show.broadcastState, show.currentVerdict, show.currentQueueItemId);
  const autoplay = readVisualAutoplay(show.brandingConfig);
  let visualPlaylist: VisualPlaylist | undefined;
  if (autoplay.enabled && current && show.broadcastState === "CALLER_LIVE") {
    const assets = callerSnapshotSchema.parse(current.callerSnapshot).assets.filter((asset) => asset.type === "SUPPORTING_VISUAL");
    if (assets.length) visualPlaylist = {
      // Explicit public allow-list: never serialize caller prompts or notes.
      visuals: assets.map((asset) => ({ label: asset.label, url: asset.url, ...(asset.creditText ? { creditText: asset.creditText } : {}), ...(asset.creditUrl ? { creditUrl: asset.creditUrl } : {}) })),
      intervalSeconds: autoplay.intervalSeconds,
      startedAt: Math.max(autoplay.startedAt, current.startedAt?.getTime() ?? 0),
      startIndex: Math.max(0, assets.findIndex((asset) => asset.id === show.currentVisualAssetId)),
    };
    if (caller && visualPlaylist) caller.visual = currentPlaylistVisual(visualPlaylist, Date.now());
  }
  return {
    showId: show.id,
    title: show.title,
    identity: readShowIdentity(show.brandingConfig, show.title),
    broadcastState: show.broadcastState,
    updatedAt: show.updatedAt.toISOString(),
    caller,
    ...(verdict ? { verdict } : {}),
    ...(visualPlaylist ? { visualPlaylist } : {}),
  };
}

export async function canViewBroadcast(showId: string, token?: string) {
  const show = await prisma.show.findUnique({
    where: { id: showId },
    select: { broadcastPublic: true, broadcastToken: true },
  });
  return Boolean(show && (show.broadcastPublic || (token && token === show.broadcastToken)));
}

export async function giveHostVerdict(showId: string, input: HostVerdict) {
  const decision = verdictRequest.parse(input);
  // A single conditional write protects against stale tabs, other packs and a
  // caller hanging up between the host opening the panel and pressing Save.
  const result = await prisma.show.updateMany({
    where: { id: showId, status: "LIVE", broadcastState: "CALLER_LIVE", currentQueueItemId: decision.queueItemId,
      brandingConfig: { path: ["starterPack", "id"], equals: verdictPackId } },
    data: { currentVerdict: decision },
  });
  if (!result.count) return false;
  publishShowUpdate(showId, await getBroadcastSnapshot(showId));
  return true;
}

export async function applyShowControl(showId: string, action: StudioControlAction) {
  await prisma.$transaction(async (tx) => {
    const show = await tx.show.findUniqueOrThrow({ where: { id: showId } });
    const current = show.currentQueueItemId
      ? await tx.queueItem.findUnique({ where: { id: show.currentQueueItemId } })
      : null;
    const next = action === "CUE_NEXT" || (action === "START_SHOW" && show.status === "ENDED")
      ? await tx.queueItem.findFirst({
          where: { showId, status: "QUEUED", isReserve: false },
          orderBy: { position: "asc" },
        })
      : null;

    const transition = transitionShow(
      { showStatus: show.status, broadcastState: show.broadcastState, queueStatus: current?.status ?? null },
      action,
      Boolean(next),
    );

    const autoplay = readVisualAutoplay(show.brandingConfig);
    let heldVisualId = show.currentVisualAssetId;
    if (action === "HOLD_CALLER" && autoplay.enabled && current) {
      const assets = callerSnapshotSchema.parse(current.callerSnapshot).assets.filter((asset) => asset.type === "SUPPORTING_VISUAL");
      const index = visualPlaylistIndex({ visuals: assets, intervalSeconds: autoplay.intervalSeconds, startedAt: Math.max(autoplay.startedAt, current.startedAt?.getTime() ?? 0), startIndex: Math.max(0, assets.findIndex((asset) => asset.id === heldVisualId)) }, Date.now());
      heldVisualId = assets[index]?.id ?? null;
    }

    let currentQueueItemId = show.currentQueueItemId;
    const now = new Date();

    if (action === "CUE_NEXT" && next) {
      await tx.queueItem.update({ where: { id: next.id }, data: { status: "CONNECTING" } });
      currentQueueItemId = next.id;
    }
    if (action === "MOCK_CONNECT" && current) {
      await tx.queueItem.update({ where: { id: current.id }, data: { status: "LIVE", startedAt: current.startedAt ?? now } });
    }
    if (["END_CALL", "CALLER_HANGS_UP"].includes(action) && current) {
      await tx.queueItem.update({ where: { id: current.id }, data: { status: "COMPLETED", endedAt: now } });
    }
    if (action === "SKIP_CALLER" && current) {
      await tx.queueItem.update({ where: { id: current.id }, data: { status: "SKIPPED", endedAt: now } });
    }
    if (action === "END_SHOW" && current && ["LIVE", "CONNECTING"].includes(current.status)) {
      await tx.queueItem.update({ where: { id: current.id }, data: current.status === "LIVE"
        ? { status: "COMPLETED", endedAt: now } : { status: "QUEUED", startedAt: null, endedAt: null } });
    }
    if (["SKIP_CALLER", "EMERGENCY_STOP", "END_SHOW"].includes(action)) currentQueueItemId = null;
    if (action === "EMERGENCY_STOP" && current && ["CONNECTING", "LIVE"].includes(current.status)) {
      await tx.queueItem.update({ where: { id: current.id }, data: { status: "FAILED", endedAt: now } });
    }

    await tx.show.update({
      where: { id: showId },
      data: {
        status: transition.showStatus,
        broadcastState: transition.broadcastState,
        currentQueueItemId,
        ...(action === "HOLD_CALLER" ? { currentVisualAssetId: heldVisualId } : {}),
        ...(action === "RESUME_CALLER" && autoplay.enabled ? { brandingConfig: { ...(show.brandingConfig as Prisma.JsonObject), visualAutoplay: { ...autoplay, startedAt: Date.now() } } } : {}),
        ...(["CUE_NEXT", "END_CALL", "CALLER_HANGS_UP", "SKIP_CALLER", "EMERGENCY_STOP", "END_SHOW"].includes(action) ? { currentVisualAssetId: null, currentVerdict: Prisma.DbNull } : {}),
        ...(action === "START_SHOW" ? { startedAt: now, endedAt: null } : {}),
        ...(action === "END_SHOW" ? { endedAt: now } : {}),
      },
    });

    await tx.showEvent.create({
      data: {
        showId,
        type: transition.eventType,
        payload: {
          action,
          currentQueueItemId,
          queueStatus: action === "MOCK_CONNECT" ? "LIVE" : (current?.status ?? next?.status ?? null),
        } as Prisma.InputJsonValue,
      },
    });
  });

  const snapshot = await getBroadcastSnapshot(showId);
  publishShowUpdate(showId, snapshot);
  return snapshot;
}

export async function reorderShowQueue(showId: string, queueItemIds: string[]) {
  await prisma.$transaction(async (tx) => {
    const items = await tx.queueItem.findMany({ where: { showId }, orderBy: { position: "asc" }, select: { id: true, position: true } });
    if (items.length !== queueItemIds.length) throw new Error("The running order changed. Refresh and try again.");
    const knownIds = new Set(items.map((item) => item.id));
    if (queueItemIds.some((id) => !knownIds.has(id))) throw new Error("The caller order contains an item from another show.");

    const offset = Math.max(...items.map((item) => item.position), 0) + items.length + 1;
    await tx.queueItem.updateMany({ where: { showId }, data: { position: { increment: offset } } });
    for (const [index, id] of queueItemIds.entries()) {
      await tx.queueItem.update({ where: { id }, data: { position: index + 1 } });
    }
    await tx.showEvent.create({ data: { showId, type: "QUEUE_REORDERED", payload: { queueItemIds } as Prisma.InputJsonValue } });
  });

  publishShowUpdate(showId, await getBroadcastSnapshot(showId));
}

export async function queueApprovedCaller(showId: string, source: string | ((tx: Prisma.TransactionClient) => Promise<string>)) {
  // Queue position is unique per show. Retry a collision so two producers can
  // safely append at nearly the same time.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const queueItem = await prisma.$transaction(async (tx) => {
        const [show, last] = await Promise.all([
          tx.show.findUniqueOrThrow({ where: { id: showId }, select: { id: true } }),
          tx.queueItem.findFirst({ where: { showId }, orderBy: { position: "desc" }, select: { position: true } }),
        ]);
        // Materialise a guest only on explicit booking. A position collision
        // rolls back their library copy as well as the queue entry.
        const callerId = typeof source === "string" ? source : await source(tx);
        const caller = await tx.caller.findUniqueOrThrow({ where: { id: callerId }, include: { assets: true } });
        if (caller.status !== "APPROVED") throw new Error("Only manually approved callers may enter the live queue.");

        const existing = await tx.queueItem.findFirst({
          where: { showId, callerId, status: { in: ["QUEUED", "CONNECTING", "LIVE"] } },
        });
        if (existing) return existing;

        return tx.queueItem.create({
          data: {
            showId: show.id,
            callerId,
            position: (last?.position ?? 0) + 1,
            callerSnapshot: createCallerSnapshot(caller) as Prisma.InputJsonValue,
          },
        });
      });

      // The host studio receives this immediately through its existing event stream.
      publishShowUpdate(showId, await getBroadcastSnapshot(showId));
      return queueItem;
    } catch (error) {
      const retryableCollision = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!retryableCollision || attempt === 2) throw error;
    }
  }
  throw new Error("Unable to add caller to the queue.");
}

export async function reactivateQueueItem(showId: string, queueItemId: string) {
  await prisma.$transaction(async (tx) => {
    const [show, item] = await Promise.all([
      tx.show.findUniqueOrThrow({ where: { id: showId }, select: { status: true, broadcastState: true } }),
      tx.queueItem.findUniqueOrThrow({ where: { id: queueItemId }, select: { showId: true, status: true } }),
    ]);
    if (item.showId !== showId) throw new Error("Caller does not belong to this show.");
    if (!["COMPLETED", "SKIPPED", "FAILED"].includes(item.status)) throw new Error("Only finished callers can be reactivated.");
    await tx.queueItem.update({ where: { id: queueItemId }, data: { status: "QUEUED", startedAt: null, endedAt: null } });
    if (show.status === "ENDED" || show.broadcastState === "SHOW_ENDED") {
      await tx.show.update({
        where: { id: showId },
        data: { status: "READY", broadcastState: "SHOW_IDLE", currentQueueItemId: null, currentVisualAssetId: null, currentVerdict: Prisma.DbNull, endedAt: null },
      });
    }
  });
  publishShowUpdate(showId, await getBroadcastSnapshot(showId));
}

const replayableBroadcastStates = new Set(["SHOW_IDLE", "CALLER_ENDED", "SHOW_BREAK", "SHOW_ENDED"]);

export function canResetShowForReplay(broadcastState: string) {
  return replayableBroadcastStates.has(broadcastState);
}

export async function resetShowForReplay(showId: string) {
  await prisma.$transaction(async (tx) => {
    const show = await tx.show.findUniqueOrThrow({ where: { id: showId } });
    if (!canResetShowForReplay(show.broadcastState)) {
      throw new Error("End the active caller before resetting this running order.");
    }
    const activeItems = await tx.queueItem.count({ where: { showId, status: { in: ["CONNECTING", "LIVE"] } } });
    if (activeItems > 0) throw new Error("End the active caller before resetting this running order.");

    await tx.queueItem.updateMany({
      where: { showId, status: { in: ["COMPLETED", "SKIPPED", "FAILED"] } },
      data: { status: "QUEUED", startedAt: null, endedAt: null },
    });
    await tx.show.update({
      where: { id: showId },
      data: {
        status: "READY",
        broadcastState: "SHOW_IDLE",
        currentQueueItemId: null,
        currentVisualAssetId: null,
        currentVerdict: Prisma.DbNull,
        startedAt: null,
        endedAt: null,
      },
    });
    await tx.showEvent.create({
      data: {
        showId,
        type: "SHOW_RESET",
        payload: { action: "RESET_FOR_REPLAY" } as Prisma.InputJsonValue,
      },
    });
  });

  const snapshot = await getBroadcastSnapshot(showId);
  publishShowUpdate(showId, snapshot);
  return snapshot;
}

export async function applyBroadcastVisual(showId: string, assetId: string | null) {
  await prisma.$transaction(async (tx) => {
    const show = await tx.show.findUniqueOrThrow({ where: { id: showId } });
    const current = show.currentQueueItemId ? await tx.queueItem.findUnique({ where: { id: show.currentQueueItemId } }) : null;
    if (assetId) {
      if (!current) throw new Error("A caller must be selected before a visual can be shown.");
      const snapshot = callerSnapshotSchema.parse(current.callerSnapshot);
      const asset = snapshot.assets.find((candidate) => candidate.id === assetId && candidate.type === "SUPPORTING_VISUAL");
      if (!asset) {
        // A producer may add a prepared visual after the caller has already been
        // queued. Copy that safe, public asset into this queue snapshot so it is
        // available instantly without exposing any other later caller edits.
        const latestAsset = await tx.callerAsset.findFirst({
          where: { id: assetId, callerId: current.callerId, type: "SUPPORTING_VISUAL" },
        });
        if (!latestAsset) throw new Error("That visual does not belong to the active caller.");
        await tx.queueItem.update({
          where: { id: current.id },
          data: {
            callerSnapshot: {
              ...snapshot,
              assets: [...snapshot.assets, {
                id: latestAsset.id,
                type: latestAsset.type,
                label: latestAsset.label,
                url: latestAsset.url,
                creditText: latestAsset.creditText,
                creditUrl: latestAsset.creditUrl,
                trigger: latestAsset.trigger,
                manualHotkey: latestAsset.manualHotkey,
                priority: latestAsset.priority,
              }],
            } as Prisma.InputJsonValue,
          },
        });
      }
    }
    const autoplay = readVisualAutoplay(show.brandingConfig);
    await tx.show.update({ where: { id: showId }, data: {
      currentVisualAssetId: assetId,
      // A manual image restarts its dwell time; Clear also stops the slideshow.
      brandingConfig: { ...(show.brandingConfig as Prisma.JsonObject), visualAutoplay: { ...autoplay, enabled: assetId ? autoplay.enabled : false, startedAt: Date.now() } },
    } });
    await tx.showEvent.create({
      data: {
        showId,
        type: assetId ? "VISUAL_SHOWN" : "VISUAL_CLEARED",
        payload: (assetId ? { assetId } : { reason: "host_clear" }) as Prisma.InputJsonValue,
      },
    });
  });
  const snapshot = await getBroadcastSnapshot(showId);
  publishShowUpdate(showId, snapshot);
  return snapshot;
}

export async function updateVisualAutoplay(showId: string, enabled: boolean, intervalSeconds: number) {
  const now = Date.now();
  await prisma.$transaction(async (tx) => {
    const show = await tx.show.findUniqueOrThrow({ where: { id: showId } });
    const settings = readVisualAutoplay(show.brandingConfig);
    const current = show.currentQueueItemId ? await tx.queueItem.findUnique({ where: { id: show.currentQueueItemId } }) : null;
    let assetId = show.currentVisualAssetId;
    if (current && settings.enabled && show.broadcastState === "CALLER_LIVE") {
      const assets = callerSnapshotSchema.parse(current.callerSnapshot).assets.filter((asset) => asset.type === "SUPPORTING_VISUAL");
      const index = visualPlaylistIndex({ visuals: assets, intervalSeconds: settings.intervalSeconds, startedAt: Math.max(settings.startedAt, current.startedAt?.getTime() ?? 0), startIndex: Math.max(0, assets.findIndex((asset) => asset.id === assetId)) }, now);
      assetId = assets[index]?.id ?? null;
    }
    await tx.show.update({ where: { id: showId }, data: { currentVisualAssetId: assetId, brandingConfig: { ...(show.brandingConfig as Prisma.JsonObject), visualAutoplay: { enabled, intervalSeconds, startedAt: now } } } });
  });
  const snapshot = await getBroadcastSnapshot(showId);
  publishShowUpdate(showId, snapshot);
  return snapshot;
}

export function isTerminalQueueStatus(status: QueueItemStatus) {
  return ["COMPLETED", "SKIPPED", "FAILED"].includes(status);
}
