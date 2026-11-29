import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Users } from "lucide-react";
import { HustLevelLogo } from "@/components/HustLevelLogo";
import { saveDisplayName } from "@/components/NameGate";
import { SharePrompt } from "@/components/SharePrompt";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isGuest, needsName, startAsGuest } from "@/lib/activation";
import { rebrandText } from "@/lib/brand";
import { INVITE_CODE } from "@/lib/invites";

// Public page: it shows nothing about the group or the inviter until the visitor has joined.
export const Route = createFileRoute("/join/$code")({
  head: () => ({
    meta: [
      { title: "You're invited — HustLevel" },
      { name: "description", content: "Join your friends on HustLevel: log your lifts and level up together." },
      { property: "og:title", content: "You're invited to HustLevel" },
      { property: "og:description", content: "Join your friends on HustLevel: log your lifts and level up together." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: JoinPage,
});

type Step = "loading" | "signedOut" | "name" | "joining" | "joined" | "invalid";

function JoinPage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [group, setGroup] = useState<{ id: string; name: string } | null>(null);
  const [askShare, setAskShare] = useState(false);
  const started = useRef(false);

  async function redeem(u: User) {
    setStep("joining");
    const { data, error } = await supabase.rpc("redeem_group_invite", { _code: code });
    const row = data?.[0];
    if (error) toast.error(error.message);
    if (error || !row) { setStep("invalid"); return; }
    setGroup({ id: row.conversation_id, name: rebrandText(row.name ?? "the group") });
    const { data: prof } = await supabase.from("profiles").select("share_workouts").eq("id", u.id).maybeSingle();
    setStep("joined");
    setAskShare(!prof?.share_workouts);
  }

  /** Guests still called "Guest" choose a name first, because the group will see it. */
  async function proceed(u: User) {
    setUser(u);
    if (isGuest(u)) {
      const { data } = await supabase.from("profiles").select("display_name").eq("id", u.id).maybeSingle();
      if (needsName(data?.display_name)) { setStep("name"); return; }
    }
    await redeem(u);
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!INVITE_CODE.test(code)) { setStep("invalid"); return; }
    supabase.auth.getSession().then(({ data }) => (data.session?.user ? proceed(data.session.user) : setStep("signedOut")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function guest() {
    setBusy(true);
    const ok = await startAsGuest();
    const { data } = await supabase.auth.getSession();
    setBusy(false);
    if (ok && data.session?.user) await proceed(data.session.user);
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    if (!user || needsName(name)) return;
    setBusy(true);
    const { error } = await saveDisplayName(user.id, name);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await redeem(user);
  }

  const openGroup = () => group && navigate({ to: "/chat/$conversationId", params: { conversationId: group.id }, replace: true });
  const next = `/join/${code}`;

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-lg flex-col justify-center px-6 pt-safe pb-safe">
      <HustLevelLogo className="text-3xl" />
      {step === "loading" || step === "joining" ? (
        <p className="mt-8 text-muted-foreground">{step === "joining" ? "Joining…" : "Loading…"}</p>
      ) : step === "invalid" ? (
        <>
          <h1 className="mt-8 font-display text-3xl font-extrabold uppercase leading-tight">This invite isn't valid any more</h1>
          <p className="mt-2 text-muted-foreground">Ask your friend for a new link.</p>
          <Link to="/training" className="mt-8 flex h-14 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
            Open HustLevel
          </Link>
        </>
      ) : step === "signedOut" ? (
        <>
          <h1 className="mt-8 font-display text-3xl font-extrabold uppercase leading-tight">You're invited</h1>
          <p className="mt-2 text-muted-foreground">A friend wants to train with you on HustLevel. Start now, no sign-up needed.</p>
          <Button onClick={guest} disabled={busy} className="mt-8 h-16 w-full rounded-full bg-primary text-xl font-extrabold text-primary-foreground disabled:opacity-60">
            {busy ? "…" : "Start training now"}
          </Button>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link to="/auth" search={{ mode: "signup", next }} className="flex h-12 items-center justify-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground">Sign up</Link>
            <Link to="/auth" search={{ mode: "login", next }} className="flex h-12 items-center justify-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground">Log in</Link>
          </div>
        </>
      ) : step === "name" ? (
        <>
          <h1 className="mt-8 font-display text-3xl font-extrabold uppercase leading-tight">What should we call you?</h1>
          <p className="mt-2 text-muted-foreground">The group sees this name.</p>
          <form onSubmit={saveName} className="mt-6 space-y-3">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Display name"
              className="h-14 w-full rounded-xl bg-input px-4 text-base outline-none ring-primary focus:ring-2"
            />
            <Button disabled={busy || needsName(name)} className="h-14 w-full rounded-full text-lg font-bold">{busy ? "…" : "Join the group"}</Button>
          </form>
        </>
      ) : (
        <>
          <Users className="mt-8 h-10 w-10 text-primary" />
          <h1 className="mt-3 font-display text-3xl font-extrabold uppercase leading-tight">You're in {group?.name}</h1>
          <Button onClick={openGroup} className="mt-8 h-14 w-full rounded-full text-lg font-bold">Open the group chat</Button>
          <Link to="/training" className="mt-3 flex h-12 items-center justify-center rounded-full text-sm font-bold text-primary">Go to my training</Link>
        </>
      )}
      {user && <SharePrompt open={askShare} userId={user.id} onDone={() => { setAskShare(false); openGroup(); }} />}
    </div>
  );
}
