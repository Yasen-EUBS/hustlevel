import { beforeEach, describe, expect, it, vi } from "vitest";

const ai = vi.hoisted(() => ({ complete: vi.fn(), takeQuota: vi.fn() }));
vi.mock("@/lib/server/ai", async (orig) => ({
  ...(await orig<typeof import("@/lib/server/ai")>()),
  userFromRequest: async () => ({ sb: {}, userId: "u1", guest: false }),
  takeQuota: ai.takeQuota,
  complete: ai.complete,
}));
import { Route } from "@/routes/api/meal-adjust";

const BOWL = { name: "Chicken rice bowl", calories: 860, protein_g: 68, carbs_g: 118, fat_g: 8 };
type Handler = (ctx: { request: Request }) => Promise<Response>;
const post = async (body: unknown) => {
  const handler = (Route.options as unknown as { server: { handlers: { POST: Handler } } }).server.handlers.POST;
  const res = await handler({ request: new Request("http://x/api/meal-adjust", { method: "POST", body: JSON.stringify(body) }) });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
const answer = (o: unknown) => ai.complete.mockResolvedValue({ ok: true, text: JSON.stringify(o) });

beforeEach(() => {
  ai.complete.mockReset();
  ai.takeQuota.mockReset().mockResolvedValue(true);
});

describe("/api/meal-adjust", () => {
  it("returns the updated numbers and the list of changes, counted against the food estimate allowance", async () => {
    answer({ name: "Chicken rice bowl", changes: [{ name: "1 tbsp olive oil", calories: 120 }, { name: "Broccoli", calories: -35 }],
      calories: 945, protein_g: 65, carbs_g: 112, fat_g: 21.5, note: null });
    const r = await post({ meal: BOWL, change: "+ 1 tbsp olive oil, no broccoli" });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ calories: 945, protein_g: 65, carbs_g: 112, fat_g: 21.5, changes: [{ calories: 120 }, { calories: -35 }] });
    expect(ai.takeQuota).toHaveBeenCalledWith({}, "u1", "meal_estimate", 20);
    expect(JSON.parse(ai.complete.mock.calls[0]![0].user)).toEqual({ meal: BOWL, change: "+ 1 tbsp olive oil, no broccoli" });
  });

  it("keeps calories in line with the macros when the AI's total drifts", async () => {
    answer({ changes: [{ name: "Banana", calories: 105 }], calories: 1400, protein_g: 69, carbs_g: 145, fat_g: 8.5 });
    const r = await post({ meal: BOWL, change: "+ 1 banana" });
    expect(r.body["calories"]).toBe(Math.round(69 * 4 + 145 * 4 + 8.5 * 9));
  });

  it("trusts a calorie number the user typed", async () => {
    answer({ changes: [{ name: "Calories corrected", calories: -160 }], calories: 700, protein_g: 68, carbs_g: 118, fat_g: 8 });
    expect((await post({ meal: BOWL, change: "it was 700 kcal" })).body["calories"]).toBe(700);
  });

  it("never returns negative values", async () => {
    answer({ changes: [{ name: "Rice", calories: -900 }], calories: -40, protein_g: -2, carbs_g: 0, fat_g: 8 });
    const r = await post({ meal: BOWL, change: "no rice" });
    expect(r.body["protein_g"]).toBe(0);
    expect(r.body["calories"]).toBeGreaterThanOrEqual(0);
  });

  it("says so when it couldn't tell what changed", async () => {
    answer({ ...BOWL, changes: [], note: "Couldn't tell what to change." });
    expect((await post({ meal: BOWL, change: "hello" })).status).toBe(422);
  });

  it("rejects an empty change or bad numbers without calling the AI", async () => {
    expect((await post({ meal: BOWL, change: "  " })).status).toBe(400);
    expect((await post({ meal: { ...BOWL, calories: "lots" }, change: "+ 1 egg" })).status).toBe(400);
    expect(ai.complete).not.toHaveBeenCalled();
    expect(ai.takeQuota).not.toHaveBeenCalled();
  });
});
