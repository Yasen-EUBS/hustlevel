import { describe, expect, it } from "vitest";
import { nextWorkoutDay } from "@/lib/schedule";

// Mon/Wed/Fri training, Tue/Thu/Sat rest rows, nothing on Sunday (the default program's shape).
const days = [
  { weekday: 1, title: "FULL BODY 1" },
  { weekday: 2, title: "REST DAY" },
  { weekday: 3, title: "FULL BODY 2" },
  { weekday: 4, title: "REST DAY" },
  { weekday: 5, title: "FULL BODY 3" },
  { weekday: 6, title: "Rest day" },
];

describe("nextWorkoutDay", () => {
  it("skips a rest day to the next training day", () => {
    expect(nextWorkoutDay(days, 2)?.title).toBe("FULL BODY 2");
  });
  it("wraps from Saturday and from the empty Sunday to Monday", () => {
    expect(nextWorkoutDay(days, 6)?.title).toBe("FULL BODY 1");
    expect(nextWorkoutDay(days, 7)?.title).toBe("FULL BODY 1");
  });
  it("looks past today's workout unless today is included", () => {
    expect(nextWorkoutDay(days, 1)?.title).toBe("FULL BODY 2");
    expect(nextWorkoutDay(days, 1, true)?.title).toBe("FULL BODY 1");
  });
  it("treats a day without exercises as rest", () => {
    const d = [{ weekday: 1, title: "Mobility", program_exercises: [] }, { weekday: 4, title: "Push", program_exercises: [{}] }];
    expect(nextWorkoutDay(d, 1, true)?.title).toBe("Push");
  });
  it("comes back to the same weekday next week when it is the only workout", () => {
    expect(nextWorkoutDay([{ weekday: 3, title: "Legs" }], 3)?.title).toBe("Legs");
  });
  it("returns null when the program has no training day", () => {
    expect(nextWorkoutDay([{ weekday: 2, title: "REST DAY" }], 1)).toBeNull();
    expect(nextWorkoutDay(undefined, 1)).toBeNull();
  });
});
