import { describe, expect, it } from "vitest";
import { GUEST_AI_LIMIT, isOverGuestLimit } from "@/lib/server/ai";

describe("guest AI allowance", () => {
  it("is 3 AI calls a day across every feature, guide questions included", () => {
    expect(GUEST_AI_LIMIT).toBe(3);
    expect(isOverGuestLimit(2, 0)).toBe(false);
    expect(isOverGuestLimit(1, 1)).toBe(false);
    expect(isOverGuestLimit(3, 0)).toBe(true);
    expect(isOverGuestLimit(2, 1)).toBe(true);
    expect(isOverGuestLimit(0, 3)).toBe(true);
  });
});
