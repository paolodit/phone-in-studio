import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/auth";
import { verdictRequest } from "@/lib/verdict";
import { giveHostVerdict } from "@/lib/show-service";

export async function POST(request: Request, { params }: { params: Promise<{ showId: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const input = verdictRequest.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Choose a verdict and whether to show it." }, { status: 400 });
  const saved = await giveHostVerdict((await params).showId, input.data);
  return saved ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "This caller is no longer live on this verdict show." }, { status: 409 });
}
