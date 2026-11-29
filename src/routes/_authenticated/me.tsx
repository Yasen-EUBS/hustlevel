import { fetchActiveProgram } from "@/lib/titan";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BookOpen, ChevronRight, ShieldCheck, UserPlus } from "lucide-react";
import { useNameGate } from "@/components/NameGate";
import { SaveAccountSheet } from "@/components/SaveAccount";
import { isGuest, profileQuery } from "@/lib/activation";
import { shareInvite } from "@/lib/invites";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, TabShell } from "@/components/TabShell";
import { Switch } from "@/components/ui/switch";
import { setTipsEnabled, useTipsEnabled } from "@/lib/prefs";

export const Route = createFileRoute("/_authenticated/me")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Me — HustLevel" },
      { name: "description", content: "HustLevel — log your lifts, track your progress, level up with your crew." },
      { property: "og:title", content: "Me — HustLevel" },
      { property: "og:description", content: "HustLevel — log your lifts, track your progress, level up with your crew." },
    ],
  }),
  component: MePage,
});

function MePage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const profile = useQuery(profileQuery(user.id));
  const guest = isGuest(user);
  const [saveOpen, setSaveOpen] = useState(false);
  const gate = useNameGate(user);
  // The caller's own active invite links (RLS: creator only).
  const invites = useQuery({
    queryKey: ["my-invites"],
    queryFn: async () => (await supabase.from("group_invites").select("code").eq("created_by", user.id).is("revoked_at", null)).data ?? [],
  });
  async function invite() {
    await shareInvite();
    qc.invalidateQueries({ queryKey: ["my-invites"] });
    qc.invalidateQueries({ queryKey: ["conversations"] });
  }
  async function revokeInvites() {
    if (!window.confirm("Turn off your invite links? Anyone who already joined stays in the group.")) return;
    const { error } = await supabase.from("group_invites").update({ revoked_at: new Date().toISOString() }).eq("created_by", user.id).is("revoked_at", null);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["my-invites"] });
    toast.success("Invite links turned off");
  }
  function signOut() {
    if (guest && !window.confirm("This is a guest account. Signing out deletes your access to its workouts for good. Save your account first to keep them. Sign out anyway?")) return;
    supabase.auth.signOut();
  }
  // Same key and fetcher as Training/session: sharing ["program"] with a partial
  // select overwrote the cached program and crashed Training (no program_days).
  const program = useQuery({ queryKey: ["program"], queryFn: fetchActiveProgram });
  const tipsOn = useTipsEnabled();
  const [name, setName] = useState("");
  useEffect(() => {
    setName(profile.data?.display_name ?? "");
  }, [profile.data]);

  async function save() {
    const { error } = await supabase.from("profiles").upsert({ id: user.id, display_name: name.trim() || null });
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["profile"] });
    toast.success("Saved");
  }

  return (
    <TabShell>
      <PageTitle>Me</PageTitle>
      <div className="space-y-3 px-5">
        {guest && (
          <button onClick={() => setSaveOpen(true)} className="flex w-full items-center gap-3 rounded-2xl bg-card p-4 text-left ring-1 ring-primary/40">
            <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Guest account, tap to save</span>
              <span className="block text-sm text-muted-foreground">Add an email and password to keep your workouts on any device.</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        )}
        {profile.isSuccess && !profile.data?.display_name && (
          <div className="rounded-2xl bg-accent p-4 text-sm">
            <b>Add a display name</b> so friends can see you on leaderboards. Until then you show up as "Athlete".
          </div>
        )}
        <div className="rounded-2xl bg-card p-4">
          <label className="text-[11px] font-bold tracking-widest text-muted-foreground">DISPLAY NAME</label>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={save} placeholder="Athlete" maxLength={40} className="mt-1 w-full bg-transparent text-lg font-semibold outline-none placeholder:text-muted-foreground" />
        </div>
        {!guest && (
          <div className="rounded-2xl bg-card p-4">
            <div className="text-[11px] font-bold tracking-widest text-muted-foreground">EMAIL</div>
            <div className="mt-1 text-lg font-semibold">{user.email}</div>
          </div>
        )}
        <div className="rounded-2xl bg-card p-4">
          <button onClick={() => gate.withName(invite)} className="flex w-full items-center gap-3 text-left">
            <UserPlus className="h-5 w-5 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Invite friends</span>
              <span className="block text-sm text-muted-foreground">Share a link to your own private crew chat.</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
          {(invites.data?.length ?? 0) > 0 && (
            <button onClick={revokeInvites} className="mt-3 text-sm font-semibold text-destructive">
              Turn off my invite links
            </button>
          )}
        </div>
        <Link to="/program" className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4">
          <span className="min-w-0">
            <span className="block text-[11px] font-bold tracking-widest text-muted-foreground">PROGRAM</span>
            <span className="mt-1 block truncate text-lg font-semibold">{program.data?.name ?? "—"}</span>
            <span className="block truncate text-sm text-muted-foreground">
              {program.data?.block_name ? `${program.data.block_name} · ` : ""}Switch to a previous block, or import one
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
        <label className="flex items-center justify-between gap-4 rounded-2xl bg-card p-4">
          <span>
            <span className="block font-semibold">Progression tips</span>
            <span className="text-sm text-muted-foreground">Suggests when to go heavier or lighter, based on your rep range.</span>
          </span>
          <Switch checked={tipsOn} onCheckedChange={setTipsEnabled} />
        </label>
        <label className="flex items-center justify-between gap-4 rounded-2xl bg-card p-4">
          <span>
            <span className="block font-semibold">Share my workouts</span>
            <span className="text-sm text-muted-foreground">
              Everyone on HustLevel sees your lifts on leaderboards, and finished workouts post to your group chat.
              When off, your training is private to you.
            </span>
          </span>
          <Switch
            checked={profile.data?.share_workouts ?? false}
            onCheckedChange={async (v) => {
              const { error } = await supabase.from("profiles").upsert({ id: user.id, share_workouts: v });
              if (error) toast.error(error.message);
              qc.invalidateQueries({ queryKey: ["profile"] });
              qc.invalidateQueries({ queryKey: ["board"] });
            }}
          />
        </label>
        <div className="rounded-2xl bg-card p-4">
          <div className="text-[11px] font-bold tracking-widest text-muted-foreground">UNITS</div>
          <div className="mt-1 text-lg font-semibold">Kilograms (kg)</div>
          <p className="text-sm text-muted-foreground">All weights are logged and shown in kg.</p>
        </div>
        {program.data?.guide_url && (
          <Link to="/guide/read" className="flex h-14 items-center justify-between gap-3 rounded-2xl bg-card px-4">
            <span className="flex items-center gap-3">
              <BookOpen className="h-5 w-5 text-primary" />
              <span className="font-semibold">Training guide</span>
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        )}
        <button onClick={signOut} className="mt-4 h-14 w-full rounded-full border border-destructive font-bold text-destructive">
          Sign out
        </button>
      </div>
      {gate.sheet}
      <SaveAccountSheet open={saveOpen} onClose={() => setSaveOpen(false)} />
    </TabShell>
  );
}
