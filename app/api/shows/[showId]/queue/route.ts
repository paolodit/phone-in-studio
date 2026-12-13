import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/auth";
import { queueCallerSchema, queueReactivateSchema, queueReorderSchema } from "@/lib/schemas";
import { queueApprovedCaller, reactivateQueueItem, reorderShowQueue } from "@/lib/show-service";
import { prepareGuestBooking } from "@/lib/channel-creation";
import { starterPackMenu } from "@/lib/starter-packs";
import { jsonRecord } from "@/lib/caller-tags";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ showId: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { showId } = await params;
  const items = await prisma.queueItem.findMany({
    where: { showId }, select: { caller: { select: { generation: true } } },
  });
  const booked = new Set(items.map(({ caller }) => {
    const { packId, guestId } = jsonRecord(caller.generation);
    return `${packId}/${guestId}`;
  }));
  const available = starterPackMenu.filter(pack => pack.mode === "human" && !pack.unavailableReason)
    .flatMap(pack => pack.guests.filter(guest => !booked.has(`${pack.id}/${guest.id}`))
      .map(guest => ({ ...guest, packId: pack.id, packName: pack.name })));
  return NextResponse.json(available, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ showId: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { showId } = await params;
  try {
    const input = queueCallerSchema.parse(await request.json());
    const source = "callerId" in input ? input.callerId : await prepareGuestBooking(showId, input.packId, input.guestId);
    const queueItem = await queueApprovedCaller(showId, source);
    return NextResponse.json({ queueItemId: queueItem.id, callerId: queueItem.callerId }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to add caller to the live queue." }, { status: 400 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ showId: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { showId } = await params;
  try {
    const input = queueReactivateSchema.parse(await request.json());
    await reactivateQueueItem(showId, input.queueItemId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to reactivate caller." }, { status: 400 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ showId: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { showId } = await params;
  try {
    const input = queueReorderSchema.parse(await request.json());
    await reorderShowQueue(showId, input.queueItemIds);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to reorder callers." }, { status: 400 });
  }
}
