import { supabase } from "@/integrations/supabase/client";
import type { ExerciseSwap } from "@/lib/swaps";

export const normKey = (name: string) => name.trim().toLowerCase();

export const epley = (w: number, r: number) => (r > 0 && w > 0 ? Math.round(w * (1 + r / 30)) : 0);

export function toISO(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export function fromISO(s: string) {
  const [y = 0, m = 1, d = 1] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export const isoWeekday = (d: Date) => ((d.getDay() + 6) % 7) + 1;

export function fmtKg(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
}

export function fmtRest(min: number, max: number) {
  const m = (s: number) => (s % 60 === 0 ? `${s / 60}` : `${(s / 60).toFixed(1)}`);
  return min === max ? `${m(min)}min` : `${m(min)}-${m(max)}min`;
}

export function fmtDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export type ProgramExercise = {
  id: string;
  letter: string;
  section: string;
  name: string;
  sets: number;
  rep_min: number | null;
  rep_max: number | null;
  duration_seconds: number | null;
  tempo: string | null;
  rest_min_seconds: number;
  rest_max_seconds: number;
  note: string | null;
};

export function repText(e: ProgramExercise) {
  if (e.duration_seconds) return `${e.sets} x ${fmtDuration(e.duration_seconds)}`;
  const r = e.rep_max && e.rep_max !== e.rep_min ? `${e.rep_min}-${e.rep_max}` : `${e.rep_min ?? ""}`;
  return `${e.sets} x ${r}`;
}

export type SetRow = { reps: number | null; weight_kg: number | null };

export function formatLast(sets: SetRow[]) {
  const s = sets.filter((x) => x.reps != null);
  const first = s[0];
  if (!first) return "—";
  const ws = s.map((x) => Number(x.weight_kg ?? 0));
  const w0 = ws[0] ?? 0;
  const sameW = ws.every((w) => w === w0);
  const sameR = s.every((x) => x.reps === first.reps);
  if (sameW && sameR && s.length > 1) return `${s.length} x ${first.reps} @ ${fmtKg(w0)} kg`;
  if (sameW) return `${s.map((x) => x.reps).join(", ")} @ ${fmtKg(w0)} kg`;
  return s.map((x, i) => `${x.reps}@${fmtKg(ws[i] ?? 0)}`).join(", ") + " kg";
}

/** TrainHeroic-style summary of completed sets: "2 x 9 @ 104kg", "5,4 @ 97kg", "8,8 @ 60,65kg". */
export function formatDone(sets: SetRow[]) {
  const s = sets.filter((x) => x.reps != null);
  const first = s[0];
  if (!first) return "Done";
  const reps = s.map((x) => x.reps);
  const ws = s.map((x) => Number(x.weight_kg ?? 0));
  const sameR = reps.every((r) => r === first.reps);
  const sameW = ws.every((w) => w === ws[0]);
  const repPart = sameR ? `${s.length} x ${first.reps}` : reps.join(",");
  if (ws.every((w) => w === 0)) return repPart; // bodyweight
  return `${repPart} @ ${sameW ? fmtKg(ws[0] ?? 0) : ws.map(fmtKg).join(",")}kg`;
}

const PROGRAM_SELECT = "*, program_days(*, program_exercises(*))" as const;

/** The program the signed-in user follows (profiles.program_id), else the built-in default (is_active). */
export async function fetchActiveProgram() {
  const { data: auth } = await supabase.auth.getSession();
  const uid = auth.session?.user.id;
  const chosen = uid
    ? (await supabase.from("profiles").select("program_id").eq("id", uid).maybeSingle()).data?.program_id ?? null
    : null;
  let { data, error } = chosen
    ? await supabase.from("programs").select(PROGRAM_SELECT).eq("id", chosen).maybeSingle()
    : { data: null, error: null };
  if (!data) {
    ({ data, error } = await supabase
      .from("programs")
      .select(PROGRAM_SELECT)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle());
  }
  if (error) throw error;
  if (data) sortExercises(data);
  return data;
}

export type FullProgram = NonNullable<Awaited<ReturnType<typeof fetchActiveProgram>>>;

function sortExercises<T extends { program_days: { program_exercises: { letter: string }[] }[] }>(p: T): T {
  p.program_days.forEach((d) => d.program_exercises.sort((a, b) => a.letter.localeCompare(b.letter)));
  return p;
}

/**
 * The blocks Training shows, oldest first. Following the built-in default (program_id NULL) returns every
 * built-in block, so each date shows the block that ran on it; a pinned program (a previous block chosen
 * on purpose, or an import) is the only entry and repeats on every date.
 */
export async function fetchProgramTimeline(): Promise<FullProgram[]> {
  const { data: auth } = await supabase.auth.getSession();
  const uid = auth.session?.user.id;
  const chosen = uid
    ? (await supabase.from("profiles").select("program_id").eq("id", uid).maybeSingle()).data?.program_id ?? null
    : null;
  if (chosen) {
    const { data, error } = await supabase.from("programs").select(PROGRAM_SELECT).eq("id", chosen).maybeSingle();
    if (error) throw error;
    if (data) return [sortExercises(data)];
  }
  const { data, error } = await supabase
    .from("programs")
    .select(PROGRAM_SELECT)
    .is("created_by", null)
    .order("start_date", { ascending: true });
  if (error) throw error;
  return data.map(sortExercises);
}

/** The block covering `date`: the latest one that had started by then (the first block for earlier dates). */
export function blockFor<T extends { start_date: string }>(blocks: T[] | undefined, date: Date): T | undefined {
  let pick = blocks?.[0];
  for (const b of blocks ?? []) if (fromISO(b.start_date) <= date) pick = b;
  return pick;
}

/** The program a given day belongs to, whichever block or program the lifter follows now. */
export async function fetchProgramOfDay(dayId: string): Promise<FullProgram | null> {
  const { data: day, error: dayError } = await supabase
    .from("program_days")
    .select("program_id")
    .eq("id", dayId)
    .maybeSingle();
  if (dayError) throw dayError;
  if (!day) return null;
  const { data, error } = await supabase.from("programs").select(PROGRAM_SELECT).eq("id", day.program_id).maybeSingle();
  if (error) throw error;
  return data ? sortExercises(data) : null;
}

export function weekOf(startDate: string, date: Date) {
  const diff = Math.floor((date.getTime() - fromISO(startDate).getTime()) / 86400000);
  return Math.floor(diff / 7) + 1;
}

export async function myId() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Not signed in");
  return id;
}

export async function fetchSessions() {
  const uid = await myId();
  const { data, error } = await supabase
    .from("workout_sessions")
    .select("*")
    .eq("user_id", uid)
    .order("session_date", { ascending: false });
  if (error) throw error;
  return data;
}

// Timer beeps. On iPhone they must never take over the phone's audio: the beeps play on top of
// the lifter's music (audio session "ambient", Safari 16.4+), and the audio is released whenever
// the app is left, so opening or returning to the app never pauses Spotify or Apple Music.
let audioCtx: AudioContext | null = null;
let audioWanted = false; // a set was ticked or a timer started during this visit
function ambientAudio() {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session && session.type !== "ambient") session.type = "ambient";
  } catch {}
}
export function unlockAudio() {
  try {
    audioWanted = true;
    ambientAudio();
    if (!audioCtx || audioCtx.state === "closed") audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (audioCtx.state !== "running") audioCtx.resume().catch(() => {});
  } catch {}
}
if (typeof document !== "undefined") {
  ambientAudio();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden" || !audioCtx) return;
    audioCtx.close().catch(() => {});
    audioCtx = null;
  });
  // Back in the app: the next tap gets the beeps ready again (iPhone only allows it on a tap),
  // so a rest timer still running from before can beep when it ends.
  document.addEventListener("pointerdown", () => { if (audioWanted && !audioCtx) unlockAudio(); }, { capture: true, passive: true });
}
export function beep() {
  try {
    unlockAudio();
    if (!audioCtx) return;
    [0, 0.25].forEach((t) => {
      const o = audioCtx!.createOscillator();
      const g = audioCtx!.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(audioCtx!.destination);
      const at = audioCtx!.currentTime + t;
      g.gain.setValueAtTime(0.3, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
      o.start(at);
      o.stop(at + 0.2);
    });
  } catch {}
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

/** The signed-in lifter's exercise swaps (owner-only table), oldest first. */
export async function fetchSwaps(): Promise<ExerciseSwap[]> {
  const { data, error } = await supabase
    .from("exercise_swaps")
    .select("id, program_exercise_id, exercise_name, start_date, end_date, created_at")
    .eq("user_id", await myId())
    .order("start_date", { ascending: true });
  if (error) throw error;
  return data;
}

/**
 * Exercise names to suggest when swapping: ones the lifter has logged (most recent first), then every
 * exercise in the programs. Deduplicated by key, so "RDL" typed once is reused instead of a new spelling.
 */
export async function fetchExerciseNames(): Promise<string[]> {
  const uid = await myId();
  const [logged, programmed] = await Promise.all([
    supabase
      .from("set_logs")
      .select("exercise_name, created_at")
      .eq("user_id", uid)
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("program_exercises").select("name").is("duration_seconds", null),
  ]);
  if (logged.error) throw logged.error;
  if (programmed.error) throw programmed.error;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of [...logged.data.map((r) => r.exercise_name), ...programmed.data.map((r) => r.name)]) {
    const k = normKey(name);
    if (!k || seen.has(k) || k === "cardio") continue;
    seen.add(k);
    out.push(name.trim());
  }
  return out;
}
