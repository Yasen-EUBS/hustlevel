import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";

/** Asked once after joining a group. Sharing is app-wide, so the wording says so; it is never switched on silently. */
export function SharePrompt({ open, userId, onDone }: { open: boolean; userId: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  async function share() {
    setBusy(true);
    const { error } = await supabase.from("profiles").upsert({ id: userId, share_workouts: true });
    setBusy(false);
    if (error) toast.error(error.message);
    onDone();
  }
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onDone()}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-3xl px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <SheetTitle className="font-display text-2xl font-extrabold uppercase">Share your workouts?</SheetTitle>
        <SheetDescription className="mt-2 text-base text-foreground">
          Sharing shows your lifts and puts you on leaderboards for everyone on HustLevel who can see shared workouts,
          not only this group. You can change it any time in Me.
        </SheetDescription>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="secondary" className="h-12" disabled={busy} onClick={onDone}>Keep private</Button>
          <Button className="h-12" disabled={busy} onClick={share}>Share</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
