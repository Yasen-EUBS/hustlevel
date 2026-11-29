import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { isGuest, needsName } from "@/lib/activation";

/** Saves a display name on the caller's own profile. */
export async function saveDisplayName(userId: string, name: string) {
  return supabase.from("profiles").upsert({ id: userId, display_name: name.trim().slice(0, 40) });
}

/** Guests pick a display name before anything other people see (chat messages, invites). */
export function useNameGate(user: { id: string; is_anonymous?: boolean }) {
  const qc = useQueryClient();
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function withName(run: () => void) {
    if (!isGuest(user)) return run();
    const { data } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
    if (!needsName(data?.display_name)) return run();
    setPending(() => run);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (needsName(name)) return;
    setBusy(true);
    const { error } = await saveDisplayName(user.id, name);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["profile"] });
    qc.invalidateQueries({ queryKey: ["conv-names"] });
    const run = pending;
    setPending(null);
    run?.();
  }

  const sheet = (
    <Sheet open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-3xl px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <SheetTitle className="font-display text-2xl font-extrabold uppercase">What should we call you?</SheetTitle>
        <SheetDescription className="mt-1 text-base">Other people in the chat see this name.</SheetDescription>
        <form onSubmit={save} className="mt-4 space-y-3">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="Display name"
            className="h-14 w-full rounded-xl bg-input px-4 text-base outline-none ring-primary focus:ring-2"
          />
          <Button disabled={busy || needsName(name)} className="h-12 w-full rounded-full text-base font-bold">Continue</Button>
        </form>
      </SheetContent>
    </Sheet>
  );
  return { withName, sheet };
}
