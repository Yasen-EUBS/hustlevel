import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronRight } from "lucide-react";
import { HustLevelLogo } from "@/components/HustLevelLogo";
import { supabase } from "@/integrations/supabase/client";
import { rebrandText } from "@/lib/brand";
import { setFlag } from "@/lib/food";
import { isRestDay, nextWorkoutDay } from "@/lib/schedule";
import { blockFor, fetchProgramTimeline, isoWeekday, toISO } from "@/lib/titan";

export const onboardedKey = (userId: string) => `hl_onboarded_${userId}`;

type Choice = { id: string; name: string; block_name: string; is_active: boolean; days: number };

/** The default program plus the featured ones; other lifters' imports are never offered here. */
async function fetchChoices(): Promise<Choice[]> {
  const { data, error } = await supabase
    .from("programs")
    .select("id, name, block_name, is_active, created_at, program_days(weekday, title, program_exercises(id))")
    .or("is_featured.eq.true,and(is_active.eq.true,created_by.is.null)")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data
    .map((p) => ({ id: p.id, name: p.name, block_name: p.block_name, is_active: p.is_active, days: p.program_days.filter((d) => !isRestDay(d)).length }))
    .sort((a, b) => Number(b.is_active) - Number(a.is_active));
}

/** Shown once to a lifter with no program choice and no sessions: one tap picks a program and opens its next workout. */
export function FirstRun({ userId, onDone }: { userId: string; onDone: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const choices = useQuery({ queryKey: ["first-run-programs"], queryFn: fetchChoices });
  const [busy, setBusy] = useState<string | null>(null);

  async function pick(p: Choice) {
    setBusy(p.id);
    // NULL follows the built-in default (and its future blocks); anything else is pinned by id.
    const { error } = await supabase.from("profiles").upsert({ id: userId, program_id: p.is_active ? null : p.id });
    if (error) {
      setBusy(null);
      toast.error(error.message);
      return;
    }
    setFlag(onboardedKey(userId));
    qc.invalidateQueries({ queryKey: ["program"] });
    qc.invalidateQueries({ queryKey: ["profile"] });
    const timeline = await qc.fetchQuery({ queryKey: ["program-timeline"], queryFn: fetchProgramTimeline, staleTime: 0 }).catch(() => undefined);
    const today = new Date();
    const day = nextWorkoutDay(blockFor(timeline, today)?.program_days, isoWeekday(today), true);
    onDone();
    if (day) navigate({ to: "/session/$dayId", params: { dayId: day.id }, search: { date: toISO(today) } });
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-lg flex-col px-5 pb-safe pt-safe">
      <HustLevelLogo className="mt-6 text-2xl" />
      <h1 className="mt-8 font-display text-3xl font-extrabold uppercase leading-tight">Pick your program</h1>
      <p className="mt-2 text-muted-foreground">One tap and you're in your first workout. You can switch any time.</p>
      <ul className="mt-6 space-y-3">
        {choices.isLoading && <li className="text-muted-foreground">Loading…</li>}
        {choices.isError && <li className="text-muted-foreground">Couldn't load the programs. Check your connection and reopen the app.</li>}
        {choices.data?.map((p) => (
          <li key={p.id}>
            <button
              onClick={() => pick(p)}
              disabled={busy !== null}
              className="flex w-full items-center gap-3 rounded-2xl bg-card p-5 text-left ring-primary active:ring-2 disabled:opacity-60"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-bold">{rebrandText(p.name)}</span>
                <span className="block text-sm text-muted-foreground">
                  {p.block_name} · {p.days} {p.days === 1 ? "day" : "days"} a week
                </span>
              </span>
              <span className="shrink-0 text-sm font-bold text-primary">{busy === p.id ? "…" : "Start"}</span>
              <ChevronRight className="h-5 w-5 shrink-0 text-primary" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
