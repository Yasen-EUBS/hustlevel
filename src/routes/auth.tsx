import { HustLevelLogo } from "@/components/HustLevelLogo";
import { Button } from "@/components/ui/button";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { InstallPrompt } from "@/components/InstallBanner";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { startAsGuest } from "@/lib/activation";

type Mode = "signup" | "login";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { next?: string; mode?: Mode } => ({
    ...(typeof s["next"] === "string" ? { next: s["next"] } : {}),
    ...(s["mode"] === "signup" || s["mode"] === "login" ? { mode: s["mode"] } : {}),
  }),
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Start training — HustLevel" },
      { name: "description", content: "HustLevel — log your lifts, track your progress, level up with your crew." },
      { property: "og:title", content: "Start training — HustLevel" },
      { property: "og:description", content: "HustLevel — log your lifts, track your progress, level up with your crew." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { next: rawNext, mode: wanted } = Route.useSearch();
  const next = rawNext ? oauthReturnPath(rawNext) : null;
  // Connecting an assistant (a ?next= that is not an invite) needs a real account, so it opens on Log in.
  const [view, setView] = useState<"home" | "up" | "in">(
    wanted === "signup" ? "up" : wanted === "login" || (next && next !== "/" && !next.startsWith("/join/")) ? "in" : "home",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  function enter() {
    if (next && next !== "/") { window.location.assign(next); return; }
    navigate({ to: "/training" });
  }

  async function guest() {
    setBusy(true);
    const ok = await startAsGuest();
    setBusy(false);
    if (ok) enter();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (view === "up" && !name.trim()) {
      toast.error("Please enter a display name.");
      return;
    }
    setBusy(true);
    const res =
      view === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: next ? new URL(next, window.location.origin).href : window.location.origin, data: { display_name: name.trim() } },
          });
    setBusy(false);
    if (res.error) { toast.error(res.error.message); return; }
    if (!res.data.session) { toast.success("Check your email to confirm your account."); return; }
    enter();
  }

  const field = "h-14 w-full rounded-xl bg-input px-4 text-base text-foreground placeholder:text-muted-foreground outline-none ring-primary focus:ring-2";

  if (view === "home") {
    return (
      <div className="flex min-h-[100dvh] flex-col justify-center px-6 pt-safe pb-safe">
        <h1><HustLevelLogo className="text-4xl sm:text-5xl" /></h1>
        <p className="mt-2 text-muted-foreground">Log your lifts and level up. No sign-up needed to start.</p>
        <Button onClick={guest} disabled={busy} className="mt-8 h-16 w-full rounded-full bg-primary text-xl font-extrabold text-primary-foreground disabled:opacity-60">
          {busy ? "…" : "Start training now"}
        </Button>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setView("up")} className="h-12 rounded-full text-sm font-bold">Sign up</Button>
          <Button variant="secondary" onClick={() => setView("in")} className="h-12 rounded-full text-sm font-bold">Log in</Button>
        </div>
        <InstallPrompt variant="card" />
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col justify-center px-6 pt-safe pb-safe">
      <h1><HustLevelLogo className="text-4xl sm:text-5xl" /></h1>
      <p className="mt-2 text-muted-foreground">{view === "in" ? "Welcome back. Time to lift." : "Create your account."}</p>
      <form onSubmit={submit} className="mt-8 space-y-3">
        {view === "up" && <input className={field} placeholder="Display name" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />}
        <input className={field} type="email" autoComplete="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={field} type="password" autoComplete={view === "in" ? "current-password" : "new-password"} placeholder="Password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button disabled={busy} className="h-14 w-full rounded-full bg-primary text-lg font-bold text-primary-foreground disabled:opacity-60">
          {busy ? "…" : view === "in" ? "Log in" : "Sign up"}
        </Button>
      </form>
      <Button variant="ghost" onClick={() => setView(view === "in" ? "up" : "in")} className="mt-6 py-3 text-center text-sm text-muted-foreground">
        {view === "in" ? "No account? " : "Have an account? "}
        <span className="font-semibold text-primary">{view === "in" ? "Sign up" : "Log in"}</span>
      </Button>
      <Button variant="ghost" onClick={() => setView("home")} className="py-3 text-center text-sm text-muted-foreground">
        Or <span className="ml-1 font-semibold text-primary">try it without an account</span>
      </Button>
      <InstallPrompt variant="card" />
    </div>
  );
}
