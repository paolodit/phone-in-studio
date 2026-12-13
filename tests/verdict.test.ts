import { describe, expect, it } from "vitest";
import { currentHostVerdict, isVerdictChannel, publicVerdict, verdictRequest } from "@/lib/verdict";

const branding = { starterPack: { id: "am-i-the-asshole" } };
const decision = { queueItemId: "call-1", choice: "everyone", published: true };

describe("the host’s verdict", () => {
  it("uses the copied pack ID, not a title, generic advice format or visual style", () => {
    expect(isVerdictChannel({ ...branding, title: "Renamed channel" })).toBe(true);
    expect(isVerdictChannel({ title: "Am I the A**hole?", formatId: "advice", motif: "verdict" })).toBe(false);
  });
  it("publishes only the choice for this live call, on explicit opt-in", () => {
    expect(publicVerdict(branding, "CALLER_LIVE", decision, "call-1")).toBe("everyone");
    expect(publicVerdict(branding, "CALLER_LIVE", { ...decision, published: false }, "call-1")).toBeUndefined();
    expect(publicVerdict(branding, "CALLER_LIVE", decision, "call-2")).toBeUndefined();
    expect(publicVerdict({}, "CALLER_LIVE", decision, "call-1")).toBeUndefined();
    for (const state of ["CALLER_CONNECTING", "CALLER_ON_HOLD", "CALLER_ENDED", "SHOW_IDLE", "SHOW_ENDED"]) {
      expect(publicVerdict(branding, state, decision, "call-1")).toBeUndefined();
    }
  });
  it("never accepts free text, implicit publish, or extra private fields", () => {
    for (const invalid of [{ ...decision, choice: "private note" }, { ...decision, published: "yes" }, { ...decision, notes: "private" }, { choice: "clear", queueItemId: "call-1" }]) {
      expect(verdictRequest.safeParse(invalid).success).toBe(false);
      expect(currentHostVerdict(invalid, "call-1")).toBeNull();
    }
  });
});
