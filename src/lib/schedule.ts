// Pure schedule helpers (no database access), shared by Training and the first-run flow.

type DayLike = { weekday: number; title: string; program_exercises?: unknown[] };

/** A day titled "Rest…" or with no exercises is not a workout. */
export const isRestDay = (d: DayLike) => /\brest\b/i.test(d.title) || d.program_exercises?.length === 0;

/**
 * The next training day counting from `weekday` (1 = Mon … 7 = Sun), skipping rest and empty days and
 * wrapping into next week. With `includeToday`, a workout scheduled on `weekday` itself counts.
 */
export function nextWorkoutDay<T extends DayLike>(days: T[] | null | undefined, weekday: number, includeToday = false): T | null {
  const training = (days ?? []).filter((d) => !isRestDay(d));
  for (let step = includeToday ? 0 : 1; step <= 7; step++) {
    const wd = ((weekday - 1 + step) % 7) + 1;
    const hit = training.find((d) => d.weekday === wd);
    if (hit) return hit;
  }
  return null;
}
