import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ admin: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/auth", () => ({ isAdminSession: mocks.admin }));
vi.mock("@/lib/show-service", () => ({ giveHostVerdict: mocks.save }));
import { POST } from "@/app/api/shows/[showId]/verdict/route";
const decision = { queueItemId: "call-1", choice: "nobody", published: false };
const send = (body: unknown) => POST(new Request("http://localhost/api/shows/a/verdict", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ showId: "a" }) });
beforeEach(() => { vi.resetAllMocks(); });
it("requires a producer and rejects mixed or invalid fields before writing", async () => {
  expect((await send(decision)).status).toBe(401);
  mocks.admin.mockResolvedValue(true);
  expect((await send({ ...decision, contents: "private" })).status).toBe(400);
  expect(mocks.save).not.toHaveBeenCalled();
});
it("returns a conflict for a stale call and routes a valid decision to exactly this show", async () => {
  mocks.admin.mockResolvedValue(true); mocks.save.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  expect((await send(decision)).status).toBe(409);
  expect((await send(decision)).status).toBe(200);
  expect(mocks.save).toHaveBeenCalledWith("a", decision);
});
