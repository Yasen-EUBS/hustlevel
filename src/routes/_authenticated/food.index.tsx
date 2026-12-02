import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { addDays, format } from "date-fns";
import { Camera, ChevronLeft, ChevronRight, Image as ImageIcon, Loader2, PencilLine, Plus, Settings2, Sparkles, Type, Utensils } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, TabShell } from "@/components/TabShell";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { blockFor, fetchProgramTimeline, fetchSessions, fromISO, isoWeekday, toISO } from "@/lib/titan";
import { applyRails, calorieBounds } from "@/lib/nutrition";
import { GOALS, PACES, fetchMeals, fetchNutritionProfile, photoToDataUrl, postAi, setFlag, type Meal, type NutritionProfile } from "@/lib/food";

export const Route = createFileRoute("/_authenticated/food/")({
  head: () => ({
    meta: [
      { title: "Food — HustLevel" },
      { name: "description", content: "Track your calories and macros from a photo of your meal." },
      { property: "og:title", content: "Food — HustLevel" },
      { property: "og:description", content: "Track your calories and macros from a photo of your meal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FoodPage,
});

type Estimate = {
  name: string; items: { name: string; grams: number; calories?: number }[];
  calories: number; protein_g: number; carbs_g: number; fat_g: number;
  confidence: "low" | "medium" | "high"; note: string | null;
};
type Draft = { name: string; calories: string; protein_g: string; carbs_g: string; fat_g: string };
type Idea = { name: string; items: { name: string; grams: number }[]; calories: number; protein_g: number; carbs_g: number; fat_g: number; why: string };
type Suggestions = { meals: Idea[]; note: string | null };
type Item = { name: string; grams: number; calories?: number };
type Adjustment = {
  name: string; changes: { name: string; calories: number }[]; items: Item[] | null;
  calories: number; protein_g: number; carbs_g: number; fat_g: number; note: string | null;
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const toDraft = (m: { name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number }): Draft => ({
  name: m.name, calories: String(m.calories), protein_g: String(r1(m.protein_g)), carbs_g: String(r1(m.carbs_g)), fat_g: String(r1(m.fat_g)),
});
function parseDraft(d: Draft) {
  const n = (s: string, hi: number) => { const x = Number(s); return Number.isFinite(x) && x >= 0 && x <= hi ? x : null; };
  const calories = n(d.calories, 10000), protein_g = n(d.protein_g, 1000), carbs_g = n(d.carbs_g, 1000), fat_g = n(d.fat_g, 1000);
  if (!d.name.trim() || calories == null || protein_g == null || carbs_g == null || fat_g == null) return null;
  return { name: d.name.trim().slice(0, 80), calories: Math.round(calories), protein_g, carbs_g, fat_g };
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{children}</div>;
}

function Bar({ label, eaten, target, unit }: { label: string; eaten: number; target: number; unit: string }) {
  const pct = target > 0 ? Math.min(100, (eaten / target) * 100) : 0;
  const over = eaten - target;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-muted-foreground">{Math.round(eaten)} / {target}{unit}{over > 0 && <> · {Math.round(over)}{unit} over</>}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-secondary/40">
        <div className={`h-full rounded-full ${over > 0 ? "bg-muted-foreground" : "bg-primary"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function MacroFields({ d, set, withName = true }: { d: Draft; set: (d: Draft) => void; withName?: boolean }) {
  const f = (k: keyof Draft, label: string) => (
    <label key={k}><Label>{label}</Label>
      <input aria-label={label} type="number" inputMode="decimal" value={d[k]} onChange={(e) => set({ ...d, [k]: e.target.value })}
        className="h-12 w-full rounded-xl border bg-card px-3 text-base" /></label>
  );
  return (
    <div className="space-y-3">
      {withName && (
        <label className="block"><Label>Meal</Label>
          <input aria-label="Meal name" value={d.name} maxLength={80} onChange={(e) => set({ ...d, name: e.target.value })}
            className="h-12 w-full rounded-xl border bg-card px-3 text-base" /></label>
      )}
      <div className="grid grid-cols-2 gap-2">{f("calories", "Calories")}{f("protein_g", "Protein (g)")}{f("carbs_g", "Carbs (g)")}{f("fat_g", "Fat (g)")}</div>
    </div>
  );
}

function FoodPage() {
  const today = toISO(new Date());
  const [date, setDate] = useState(today);
  const profile = useQuery({ queryKey: ["nutrition-profile"], queryFn: fetchNutritionProfile });
  const meals = useQuery({ queryKey: ["meals", date], queryFn: () => fetchMeals(date), enabled: !!profile.data });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Meal | null>(null);
  const [settings, setSettings] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [preset, setPreset] = useState<Idea | null>(null);
  // Today's training, so suggestions can lean on carbs around a workout.
  const timeline = useQuery({ queryKey: ["program-timeline"], queryFn: fetchProgramTimeline });
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: fetchSessions });

  useEffect(() => setFlag("hl_food_seen"), []);

  const p = profile.data;
  const list = meals.data ?? [];
  const sum = (k: "calories" | "protein_g" | "carbs_g" | "fat_g") => list.reduce((a, m) => a + Number(m[k]), 0);
  const eaten = sum("calories");
  const target = p?.calories ?? 0;
  const left = target - eaten;
  const macroLeft = ([["P", "protein_g", p?.protein_g], ["C", "carbs_g", p?.carbs_g], ["F", "fat_g", p?.fat_g]] as const).map(
    ([l, k, t]) => ({ l, v: Math.round((t ?? 0) - sum(k)) }),
  );

  function trainingToday() {
    const d = fromISO(today);
    const day = blockFor(timeline.data, d)?.program_days?.find((x) => x.weekday === isoWeekday(d));
    // Rest days only hold cardio (a duration); any lift makes it a training day.
    if (!day?.program_exercises.some((e) => !e.duration_seconds)) return { training: "rest" as const, workout: null };
    const done = sessions.data?.some((s) => s.session_date === today && s.completed_at);
    return { training: done ? ("done" as const) : ("later" as const), workout: day.title };
  }

  return (
    <TabShell>
      <div className="flex items-start justify-between pr-5">
        <PageTitle>Food</PageTitle>
        {p && (
          <Button variant="secondary" size="icon" className="mt-14 h-10 w-10 rounded-full" aria-label="Plan settings" onClick={() => setSettings(true)}>
            <Settings2 className="h-5 w-5" />
          </Button>
        )}
      </div>
      <div className="space-y-4 px-5">
        {profile.isLoading ? (
          <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-muted-foreground" />
        ) : !p ? (
          <div className="rounded-2xl border bg-card p-6 text-center">
            <Utensils className="mx-auto h-10 w-10 text-primary" />
            <h2 className="mt-3 text-xl font-extrabold">Track your calories from a photo</h2>
            <p className="mt-2 text-sm text-muted-foreground">Snap your meal and the AI estimates calories and macros. First, set your daily target — it takes a minute.</p>
            <Button asChild className="mt-5 h-12 w-full text-base"><Link to="/food/setup">Set up my plan</Link></Button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="icon" aria-label="Previous day" onClick={() => setDate(toISO(addDays(fromISO(date), -1)))}><ChevronLeft /></Button>
              <div className="text-center font-semibold">{date === today ? "Today" : format(fromISO(date), "EEE d MMM")}</div>
              <Button variant="ghost" size="icon" aria-label="Next day" disabled={date >= today} onClick={() => setDate(toISO(addDays(fromISO(date), 1)))}><ChevronRight /></Button>
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-5xl font-extrabold">{Math.abs(left)}</div>
                  <div className="text-sm text-muted-foreground">{left >= 0 ? "calories left" : "calories over"}</div>
                </div>
                <button onClick={() => setSettings(true)} aria-label="Change goal"
                  className="mt-1 flex max-w-[50%] items-center gap-1 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold active:bg-secondary/60">
                  <span className="truncate">{p.goal && p.goal.length <= 18 ? p.goal : "Goal"}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
              <div className="mt-4"><Bar label="Calories" eaten={eaten} target={target} unit="" /></div>
              <div className="mt-4 space-y-3">
                <Bar label="Protein" eaten={sum("protein_g")} target={p.protein_g ?? 0} unit="g" />
                <Bar label="Carbs" eaten={sum("carbs_g")} target={p.carbs_g ?? 0} unit="g" />
                <Bar label="Fat" eaten={sum("fat_g")} target={p.fat_g ?? 0} unit="g" />
              </div>
              <div className="mt-4 rounded-xl bg-background px-3 py-2.5 text-sm" aria-label="Left today">
                <span className="font-semibold">Left:</span>{" "}
                {left >= 0 ? <>{left} kcal</> : <span className="text-muted-foreground">{-left} kcal over</span>}
                {macroLeft.map(({ l, v }) => (
                  <span key={l}> · {v >= 0 ? <>{l} {v}g</> : <span className="text-muted-foreground">{l} {-v}g over</span>}</span>
                ))}
              </div>
            </div>
            <Button className="h-14 w-full text-base" onClick={() => setAdding(true)}><Plus /> Add meal</Button>
            {date === today && (
              <Button variant="secondary" className="h-12 w-full text-base" onClick={() => setSuggesting(true)}>
                <Sparkles className="text-primary" /> What should I eat?
              </Button>
            )}
            <div className="space-y-2">
              {list.length === 0 && !meals.isLoading && <p className="py-4 text-center text-sm text-muted-foreground">No meals logged for this day.</p>}
              {list.map((m) => (
                <button key={m.id} onClick={() => setEditing(m)} className="flex w-full items-center justify-between rounded-xl border bg-card px-4 py-3 text-left active:bg-secondary/40">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{m.name}</div>
                    <div className="text-xs text-muted-foreground">P {r1(Number(m.protein_g))} · C {r1(Number(m.carbs_g))} · F {r1(Number(m.fat_g))}</div>
                  </div>
                  <div className="ml-3 flex shrink-0 items-center gap-2 font-bold">
                    {m.calories} kcal
                    <PencilLine className="h-4 w-4 text-muted-foreground" aria-hidden />
                    <span className="sr-only">Edit</span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
        <p className="pb-4 pt-2 text-center text-xs text-muted-foreground">Photo estimates are rough. This is not medical advice.</p>
      </div>
      {p && <AddMealSheet open={adding || !!preset} onClose={() => { setAdding(false); setPreset(null); }} date={date} preset={preset} />}
      {p && (
        <SuggestSheet
          open={suggesting}
          onClose={() => setSuggesting(false)}
          date={today}
          context={trainingToday}
          onCustomise={(idea) => { setSuggesting(false); setPreset(idea); }}
        />
      )}
      <EditMealSheet meal={editing} onClose={() => setEditing(null)} />
      {p && <SettingsSheet open={settings} onClose={() => setSettings(false)} profile={p} />}
    </TabShell>
  );
}

function BottomSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[90dvh] max-w-lg overflow-y-auto rounded-t-3xl px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <SheetTitle className="pr-10 font-display text-xl font-extrabold uppercase">{title}</SheetTitle>
        <SheetDescription className="sr-only">{title}</SheetDescription>
        <div className="mt-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

function AddMealSheet({ open, onClose, date, preset }: { open: boolean; onClose: () => void; date: string; preset?: Idea | null }) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<"pick" | "photo" | "text" | "manual" | "review">("pick");
  const [photo, setPhoto] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [est, setEst] = useState<Estimate | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [draft, setDraft] = useState<Draft>({ name: "", calories: "", protein_g: "0", carbs_g: "0", fat_g: "0" });
  const [source, setSource] = useState<"photo" | "text" | "manual" | "suggestion">("manual");
  const [back, setBack] = useState<"photo" | "text">("text");
  const camRef = useRef<HTMLInputElement>(null);
  const libRef = useRef<HTMLInputElement>(null);

  function reset() {
    setMode("pick"); setPhoto(null); setText(""); setEst(null); setBusy(false);
    setDraft({ name: "", calories: "", protein_g: "0", carbs_g: "0", fat_g: "0" });
  }
  function close() { onClose(); setTimeout(reset, 300); }

  // A suggested meal opens straight in the review step, so its numbers can be changed before saving.
  useEffect(() => {
    if (!open || !preset) return;
    setEst({ name: preset.name, items: preset.items, calories: preset.calories, protein_g: preset.protein_g, carbs_g: preset.carbs_g, fat_g: preset.fat_g, confidence: "medium", note: preset.why || null });
    setDraft(toDraft(preset)); setSource("suggestion"); setMode("review");
  }, [open, preset]);

  async function onFile(f: File | undefined) {
    if (!f) return;
    try { setPhoto(await photoToDataUrl(f)); setMode("photo"); } catch { toast.error("Couldn't open that photo."); }
  }

  async function estimate(kind: "photo" | "text") {
    setBusy(true);
    try {
      const e = await postAi<Estimate>("/api/meal-estimate", { ...(kind === "photo" && photo ? { image: photo } : {}), ...(text.trim() ? { text: text.trim() } : {}) });
      setEst(e); setDraft(toDraft(e)); setSource(kind); setBack(kind); setMode("review");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setBusy(false); }
  }

  async function save() {
    const m = parseDraft(draft);
    if (!m) { toast.error("Check the numbers: calories 0–10000, macros 0–1000 g."); return; }
    setBusy(true);
    const { error } = await supabase.from("meals").insert({ ...m, eaten_on: date, source, note: source === "suggestion" ? null : (est?.note ?? null) });
    setBusy(false);
    if (error) { toast.error("Couldn't save the meal. Try again."); return; }
    qc.invalidateQueries({ queryKey: ["meals", date] });
    toast.success("Meal saved");
    close();
  }

  return (
    <BottomSheet open={open} onClose={close} title={mode === "review" ? (source === "suggestion" ? "Customise meal" : "Check the estimate") : mode === "manual" ? "Enter manually" : "Add meal"}>
      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={libRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      {mode === "pick" && (
        <div className="grid grid-cols-2 gap-2">
          {([[Camera, "Take a photo", () => camRef.current?.click()], [ImageIcon, "Choose a photo", () => libRef.current?.click()],
            [Type, "Describe it", () => setMode("text")], [PencilLine, "Enter manually", () => { setSource("manual"); setMode("manual"); }]] as const).map(([Icon, l, fn]) => (
            <button key={l} onClick={fn} className="flex h-24 flex-col items-center justify-center gap-2 rounded-2xl border bg-card font-semibold active:bg-secondary/40">
              <Icon className="h-6 w-6 text-primary" />{l}
            </button>
          ))}
        </div>
      )}
      {(mode === "photo" || mode === "text") && (
        <div className="space-y-3">
          {mode === "photo" && photo && <img src={photo} alt="Your meal" className="max-h-64 w-full rounded-2xl object-cover" />}
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3} aria-label="Meal description"
            placeholder={mode === "photo" ? "Optional note: cooked in olive oil, large portion" : "e.g. 2 eggs, 2 slices of toast with butter, a latte"}
            className="w-full rounded-xl border bg-card px-3 py-3 text-base" />
          <Button className="h-12 w-full text-base" disabled={busy || (mode === "text" && !text.trim())} onClick={() => estimate(mode)}>
            {busy ? <><Loader2 className="animate-spin" /> Estimating…</> : "Estimate"}
          </Button>
          <Button variant="ghost" className="w-full" onClick={reset} disabled={busy}>Back</Button>
        </div>
      )}
      {mode === "review" && est && (
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-3 text-sm" aria-label="Ingredients">
            {est.items.map((i, n) => (
              <div key={n} className="flex justify-between py-0.5"><span>{i.name} <span className="text-muted-foreground">· {i.grams} g</span></span>{i.calories != null && <span>{i.calories} kcal</span>}</div>
            ))}
            {source === "suggestion" ? (
              <div className="mt-2 text-xs text-muted-foreground">Suggested meal. Change anything before you save it.</div>
            ) : (
              <div className="mt-2 text-xs text-muted-foreground">Confidence: <b className="capitalize text-foreground">{est.confidence}</b>{est.note && <> · {est.note}</>}</div>
            )}
          </div>
          <ChangeBox d={draft} setD={setDraft} items={est.items} setItems={(items) => setEst({ ...est, items })} disabled={busy} onBusy={setAdjusting} />
          <div>
            <div className="mb-3 text-sm text-muted-foreground">Or change the numbers by hand:</div>
            <MacroFields d={draft} set={setDraft} />
          </div>
          <Button className="h-12 w-full text-base" onClick={save} disabled={busy || adjusting}>Save</Button>
          {source === "suggestion" ? (
            <Button variant="ghost" className="w-full" onClick={close} disabled={busy}>Cancel</Button>
          ) : (
            <Button variant="secondary" className="h-12 w-full" onClick={() => setMode(back)} disabled={busy}>Try again</Button>
          )}
        </div>
      )}
      {mode === "manual" && (
        <div className="space-y-4">
          <MacroFields d={draft} set={setDraft} />
          <Button className="h-12 w-full text-base" onClick={save} disabled={busy}>Save</Button>
          <Button variant="ghost" className="w-full" onClick={reset} disabled={busy}>Back</Button>
        </div>
      )}
    </BottomSheet>
  );
}

/** "What should I eat?": two meal ideas that fit what's left today, each one tap away from the log. */
function SuggestSheet({ open, onClose, date, context, onCustomise }: {
  open: boolean; onClose: () => void; date: string;
  context: () => { training: "rest" | "later" | "done"; workout: string | null };
  onCustomise: (idea: Idea) => void;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [logging, setLogging] = useState<number | null>(null);
  const [res, setRes] = useState<Suggestions | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    setBusy(true); setErr(null); setRes(null);
    try {
      setRes(await postAi<Suggestions>("/api/meal-suggest", { date, hour: new Date().getHours(), ...context() }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setBusy(false); }
  }
  /** "Log this": saves the idea as it is, with Undo in the toast. "Customise" goes through the review step instead. */
  async function logNow(m: Idea, i: number) {
    setLogging(i);
    const { data, error } = await supabase.from("meals")
      .insert({ name: m.name.slice(0, 80), calories: Math.round(m.calories), protein_g: m.protein_g, carbs_g: m.carbs_g, fat_g: m.fat_g, eaten_on: date, source: "suggestion", note: null })
      .select("id").single();
    setLogging(null);
    if (error || !data) { toast.error("Couldn't save the meal. Try again."); return; }
    qc.invalidateQueries({ queryKey: ["meals", date] });
    toast.success(`Logged: ${m.name}`, {
      action: {
        label: "Undo",
        onClick: async () => {
          const { error: e } = await supabase.from("meals").delete().eq("id", data.id);
          if (e) { toast.error("Couldn't undo. Tap the meal in the list to delete it."); return; }
          qc.invalidateQueries({ queryKey: ["meals", date] });
          toast("Meal removed");
        },
      },
    });
    onClose();
  }
  // Runs only when opened (each run is one AI call).
  useEffect(() => { if (open) load(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <BottomSheet open={open} onClose={onClose} title="What should I eat?">
      {busy ? (
        <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Finding meals that fit…</div>
      ) : err ? (
        <div className="space-y-3 py-4 text-center">
          <p className="text-sm text-muted-foreground">{err}</p>
          <Button variant="secondary" className="h-12 w-full" onClick={load}>Try again</Button>
        </div>
      ) : res && res.meals.length === 0 ? (
        <p className="py-6 text-center text-sm">{res.note}</p>
      ) : res ? (
        <div className="space-y-3">
          {res.meals.map((m, i) => (
            <div key={i} className="rounded-2xl border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="font-semibold">{m.name}</div>
                <div className="shrink-0 font-bold">{m.calories} kcal</div>
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">P {r1(m.protein_g)} · C {r1(m.carbs_g)} · F {r1(m.fat_g)}</div>
              <ul className="mt-2 space-y-0.5 text-sm">
                {m.items.map((it, n) => <li key={n}>{it.name} <span className="text-muted-foreground">· {it.grams} g</span></li>)}
              </ul>
              {m.why && <p className="mt-2 text-sm text-muted-foreground">{m.why}</p>}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="secondary" className="h-11" disabled={logging !== null} onClick={() => onCustomise(m)}><PencilLine /> Customise</Button>
                <Button className="h-11" disabled={logging !== null} onClick={() => logNow(m, i)}>
                  {logging === i ? <Loader2 className="animate-spin" /> : <Plus />} Log this
                </Button>
              </div>
            </div>
          ))}
          <Button variant="ghost" className="w-full" onClick={load}><Sparkles className="text-primary" /> Other ideas</Button>
          <p className="text-center text-xs text-muted-foreground">Ideas from AI, sized to what's left today. Not medical advice.</p>
        </div>
      ) : null}
    </BottomSheet>
  );
}

/** "What changed?": the AI applies a described change to the numbers (and to the ingredient list, when there is one).
 *  Nothing is saved here; the new numbers fill the form, with Undo, and the sheet's own Save button saves them. */
function ChangeBox({ d, setD, items, setItems, disabled, onBusy }: {
  d: Draft; setD: (d: Draft) => void;
  items?: Item[]; setItems?: (items: Item[]) => void;
  disabled?: boolean; onBusy?: (busy: boolean) => void;
}) {
  const [change, setChange] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [applied, setApplied] = useState<{ prev: Draft; prevItems?: Item[] | undefined; changes: Adjustment["changes"]; note: string | null } | null>(null);
  async function adjust() {
    const cur = parseDraft(d);
    if (!cur) { toast.error("Check the numbers: calories 0–10000, macros 0–1000 g."); return; }
    setAdjusting(true); onBusy?.(true);
    try {
      const r = await postAi<Adjustment>("/api/meal-adjust", {
        meal: cur, change: change.trim(), ...(items?.length ? { items: items.map(({ name, grams }) => ({ name, grams })) } : {}),
      });
      setApplied({ prev: d, prevItems: items, changes: r.changes, note: r.note });
      setD(toDraft(r));
      if (r.items && setItems) setItems(r.items);
      setChange("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setAdjusting(false); onBusy?.(false); }
  }
  function undo() {
    if (!applied) return;
    setD(applied.prev);
    if (applied.prevItems && setItems) setItems(applied.prevItems);
    setApplied(null);
  }
  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4">
      <label className="block"><Label>What changed?</Label>
        <textarea value={change} onChange={(e) => setChange(e.target.value)} maxLength={300} rows={2} aria-label="What changed"
          placeholder="e.g. + 1 tbsp olive oil, no bread, rice was 300 g"
          className="w-full rounded-xl border bg-background px-3 py-3 text-base" /></label>
      <Button variant="secondary" className="h-12 w-full text-base" disabled={adjusting || disabled || !change.trim()} onClick={adjust}>
        {adjusting ? <><Loader2 className="animate-spin" /> Updating…</> : <><Sparkles className="text-primary" /> Update with AI</>}
      </Button>
      {applied && (
        <div className="rounded-xl bg-background p-3 text-sm" aria-label="AI changes">
          {applied.changes.map((c, n) => (
            <div key={n} className="flex justify-between gap-3 py-0.5">
              <span>{c.calories < 0 ? "−" : "+"} {c.name}</span>
              <span className="shrink-0 text-muted-foreground">{c.calories < 0 ? "−" : "+"}{Math.abs(c.calories)} kcal</span>
            </div>
          ))}
          <div className="mt-2 text-xs text-muted-foreground">The numbers below are updated. Check them, then save.{applied.note && <> {applied.note}</>}</div>
          <button className="mt-2 text-xs font-semibold text-primary" onClick={undo}>Undo</button>
        </div>
      )}
    </div>
  );
}

function EditMealSheet({ meal, onClose }: { meal: Meal | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [d, setD] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  useEffect(() => {
    if (meal) setD(toDraft({ ...meal, protein_g: Number(meal.protein_g), carbs_g: Number(meal.carbs_g), fat_g: Number(meal.fat_g) }));
  }, [meal]);
  async function run(fn: () => PromiseLike<{ error: unknown }>, msg: string) {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) { toast.error("Something went wrong. Try again."); return; }
    qc.invalidateQueries({ queryKey: ["meals", meal!.eaten_on] });
    toast.success(msg);
    onClose();
  }
  return (
    <BottomSheet open={!!meal} onClose={onClose} title="Edit meal">
      {meal && d && (
        <div className="space-y-4">
          <ChangeBox key={meal.id} d={d} setD={setD} disabled={busy} onBusy={setAdjusting} />
          <div>
            <div className="mb-3 text-sm text-muted-foreground">Or change the numbers by hand:</div>
            <MacroFields d={d} set={setD} />
          </div>
          <Button className="h-12 w-full text-base" disabled={busy || adjusting} onClick={() => {
            const m = parseDraft(d);
            if (!m) { toast.error("Check the numbers: calories 0–10000, macros 0–1000 g."); return; }
            run(() => supabase.from("meals").update(m).eq("id", meal.id), "Meal updated");
          }}>Save changes</Button>
          <Button variant="destructive" className="h-12 w-full" disabled={busy} onClick={() => run(() => supabase.from("meals").delete().eq("id", meal.id), "Meal deleted")}>Delete meal</Button>
        </div>
      )}
    </BottomSheet>
  );
}

type Plan = { calories: number; protein_g: number; carbs_g: number; fat_g: number; summary: string };

function SettingsSheet({ open, onClose, profile: p }: { open: boolean; onClose: () => void; profile: NutritionProfile }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  // Quick goal switch: same answers as the setup, new goal (and pace), new targets from the plan AI after a preview.
  const [goal, setGoal] = useState(p.goal ?? "");
  const [pace, setPace] = useState(p.pace && PACES.includes(p.pace) ? p.pace : "Steady");
  const [next, setNext] = useState<Plan | null>(null);
  const [planning, setPlanning] = useState(false);
  const needsPace = goal === "Lose fat" || goal === "Build muscle";
  const goalChanged = goal !== (p.goal ?? "") || (needsPace && pace !== (p.pace ?? ""));
  const canReplan = !!(p.sex && p.age && p.height_cm && p.weight_kg && p.activity && p.training_days != null);
  useEffect(() => {
    if (!open) return;
    setGoal(p.goal ?? ""); setPace(p.pace && PACES.includes(p.pace) ? p.pace : "Steady"); setNext(null);
  }, [open, p.goal, p.pace]);

  async function replan() {
    setPlanning(true);
    try {
      setNext(await postAi<Plan>("/api/nutrition-plan", {
        sex: p.sex, age: Number(p.age), height_cm: Number(p.height_cm), weight_kg: Number(p.weight_kg),
        activity: p.activity, training_days: Number(p.training_days), goal, pace: needsPace ? pace : "", notes: p.notes ?? "",
      }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setPlanning(false); }
  }
  async function useNext() {
    if (!next) return;
    setBusy(true);
    const { error } = await supabase.from("nutrition_profiles").update({
      goal, pace: needsPace ? pace : null,
      calories: next.calories, protein_g: next.protein_g, carbs_g: next.carbs_g, fat_g: next.fat_g,
      plan_summary: next.summary, plan_generated_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }).eq("user_id", p.user_id);
    setBusy(false);
    if (error) { toast.error("Couldn't save. Try again."); return; }
    toast.success(`New goal: ${goal}. ${next.calories} kcal a day.`);
    await qc.invalidateQueries({ queryKey: ["nutrition-profile"] });
    setNext(null);
  }
  const [d, setD] = useState<Draft>(toDraft({ name: "", calories: p.calories ?? 0, protein_g: p.protein_g ?? 0, carbs_g: p.carbs_g ?? 0, fat_g: p.fat_g ?? 0 }));
  const [busy, setBusy] = useState(false);
  const stats = p.sex && p.age && p.height_cm && p.weight_kg ? { sex: p.sex, age: p.age, height_cm: Number(p.height_cm), weight_kg: Number(p.weight_kg) } : null;

  async function save() {
    if (!stats) return;
    const r = applyRails(stats, { calories: Number(d.calories), protein_g: Number(d.protein_g), carbs_g: 0, fat_g: Number(d.fat_g) });
    setBusy(true);
    const { error } = await supabase.from("nutrition_profiles").update({
      calories: r.calories, protein_g: r.protein_g, carbs_g: r.carbs_g, fat_g: r.fat_g, updated_at: new Date().toISOString(),
    }).eq("user_id", p.user_id);
    setBusy(false);
    if (error) { toast.error("Couldn't save. Try again."); return; }
    const { min, max } = calorieBounds(stats);
    if (r.clamped === "min") toast(`Calories raised to ${r.calories}, the safe minimum for your size (${min}).`);
    else if (r.clamped === "max") toast(`Calories lowered to ${r.calories}, the safe maximum for your size (${max}).`);
    else toast.success("Targets updated. Carbs fill the remaining calories.");
    await qc.invalidateQueries({ queryKey: ["nutrition-profile"] });
    setEditing(false);
  }

  return (
    <BottomSheet open={open} onClose={() => { setEditing(false); onClose(); }} title="Your plan">
      {editing ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Set calories, protein and fat. Carbs fill the rest. Values stay inside safe limits for your size: protein 1.2–2.6 g and fat at least 0.6 g per kg.</p>
          <div className="grid grid-cols-3 gap-2">
            {(["calories", "protein_g", "fat_g"] as const).map((k) => (
              <label key={k}><Label>{k === "calories" ? "Calories" : k === "protein_g" ? "Protein (g)" : "Fat (g)"}</Label>
                <input aria-label={k} type="number" inputMode="numeric" value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })}
                  className="h-12 w-full rounded-xl border bg-card px-3 text-base" /></label>
            ))}
          </div>
          <Button className="h-12 w-full text-base" onClick={save} disabled={busy || !stats}>Save numbers</Button>
          <Button variant="ghost" className="w-full" onClick={() => setEditing(false)}>Cancel</Button>
        </div>
      ) : next ? (
        <div className="space-y-4" aria-label="New plan">
          <div className="text-sm text-muted-foreground">Your new targets for <b className="text-foreground">{goal}</b>{needsPace && <> · {pace}</>}:</div>
          <div className="rounded-2xl border bg-card p-4">
            <div className="text-3xl font-extrabold text-primary">{next.calories} kcal</div>
            <div className="mt-1 text-sm text-muted-foreground">Protein {next.protein_g}g · Carbs {next.carbs_g}g · Fat {next.fat_g}g</div>
            <div className="mt-1 text-xs text-muted-foreground">Now: {p.calories} kcal · P {p.protein_g}g · C {p.carbs_g}g · F {p.fat_g}g</div>
            {next.summary && <p className="mt-3 text-sm leading-relaxed">{next.summary}</p>}
          </div>
          <Button className="h-12 w-full text-base" onClick={useNext} disabled={busy}>Use these targets</Button>
          <Button variant="ghost" className="w-full" onClick={() => { setNext(null); setGoal(p.goal ?? ""); }} disabled={busy}>Keep my current plan</Button>
        </div>
      ) : (
        <div className="space-y-4">
          {canReplan && (
            <div className="space-y-3">
              <div>
                <Label>Goal</Label>
                <div className="grid grid-cols-3 gap-2">
                  {GOALS.map((g) => (
                    <button key={g} aria-pressed={goal === g} onClick={() => setGoal(g)}
                      className={`min-h-11 rounded-xl border px-2 py-2 text-sm font-semibold ${goal === g ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{g}</button>
                  ))}
                </div>
              </div>
              {needsPace && (
                <div>
                  <Label>Pace</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {PACES.map((x) => (
                      <button key={x} aria-pressed={pace === x} onClick={() => setPace(x)}
                        className={`min-h-11 rounded-xl border px-2 py-2 text-sm font-semibold ${pace === x ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{x}</button>
                    ))}
                  </div>
                </div>
              )}
              {goalChanged && (
                <Button className="h-12 w-full text-base" onClick={replan} disabled={planning || !GOALS.includes(goal)}>
                  {planning ? <><Loader2 className="animate-spin" /> Working out new targets…</> : "Update my targets"}
                </Button>
              )}
            </div>
          )}
          <div className="rounded-2xl border bg-card p-4">
            <div className="text-3xl font-extrabold text-primary">{p.calories} kcal</div>
            <div className="mt-1 text-sm text-muted-foreground">Protein {p.protein_g}g · Carbs {p.carbs_g}g · Fat {p.fat_g}g</div>
            {p.plan_summary && <p className="mt-3 text-sm leading-relaxed">{p.plan_summary}</p>}
          </div>
          <Button variant="secondary" className="h-12 w-full" onClick={() => { setD(toDraft({ name: "", calories: p.calories ?? 0, protein_g: p.protein_g ?? 0, carbs_g: p.carbs_g ?? 0, fat_g: p.fat_g ?? 0 })); setEditing(true); }}>Edit numbers</Button>
          <Button asChild variant="secondary" className="h-12 w-full"><Link to="/food/setup">Redo my plan</Link></Button>
        </div>
      )}
    </BottomSheet>
  );
}
