import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { isGuest, useHasLoggedSet } from "@/lib/activation";

const DISMISS_KEY = "hl_save_prompt_at";
const DAY = 86_400_000;

/** Turns the guest account into a normal one (same account, so every workout stays). */
export function SaveAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.auth.updateUser({ email: email.trim(), password });
    if (error) {
      setBusy(false);
      toast.error(
        /already|registered|exists/i.test(error.message)
          ? "That email already has an account. Use another email, or sign out and log in with it (guest workouts can't be moved over)."
          : error.message,
      );
      return;
    }
    // The new token no longer carries the guest flag.
    await supabase.auth.refreshSession();
    setBusy(false);
    if (data.user?.email) toast.success("Account saved. Log in with this email on any device.");
    else toast.success("Check your email to confirm the address, then you're set.");
    onClose();
  }

  const field = "h-14 w-full rounded-xl bg-input px-4 text-base outline-none ring-primary placeholder:text-muted-foreground focus:ring-2";
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-3xl px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <SheetTitle className="font-display text-2xl font-extrabold uppercase">Save your progress</SheetTitle>
        <SheetDescription className="mt-1 text-base">
          Add an email and password so you keep your workouts on any device. Nothing you logged is lost.
        </SheetDescription>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <input className={field} type="email" autoComplete="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className={field} type="password" autoComplete="new-password" placeholder="Password (6+ characters)" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button disabled={busy} className="h-12 w-full rounded-full text-base font-bold">{busy ? "Saving…" : "Save my account"}</Button>
        </form>
        <p className="mt-3 text-sm text-muted-foreground">
          On iPhone, save first and then add HustLevel to your home screen: the home-screen app can't see a guest account made in Safari.
        </p>
      </SheetContent>
    </Sheet>
  );
}

/** Shown to guests after their first logged set; dismissing hides it for a day. */
export function SaveProgressCard({ user }: { user: { is_anonymous?: boolean } }) {
  const hasSet = useHasLoggedSet();
  const [hidden, setHidden] = useState(true);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      setHidden(Date.now() - Number(localStorage.getItem(DISMISS_KEY) ?? 0) < DAY);
    } catch {
      setHidden(false);
    }
  }, []);
  if (!isGuest(user)) return null;
  const dismiss = () => {
    setHidden(true);
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* storage blocked */ }
  };
  return (
    <>
      {hasSet.data && !hidden && (
        <div className="mx-5 mt-3 flex items-start gap-3 rounded-2xl bg-card p-4 ring-1 ring-primary/40">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="font-bold">Save your progress</div>
            <p className="text-sm text-muted-foreground">Add an email and password so you keep your workouts on any device.</p>
            <button onClick={() => setOpen(true)} className="mt-2 h-10 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground">
              Save my account
            </button>
          </div>
          <button onClick={dismiss} aria-label="Not now" className="shrink-0 rounded-full p-1.5 active:bg-muted">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      )}
      <SaveAccountSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
