// First-minute helpers: guest accounts, the shared profile query and "has this lifter logged a set yet".
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { myId } from "@/lib/titan";

/** Guest = anonymous sign-in that has not been saved with an email and password yet. */
export const isGuest = (u: { is_anonymous?: boolean } | null | undefined) => u?.is_anonymous === true;

/** A guest still called "Guest" (or nothing) is asked for a name before chatting or joining a group. */
export const needsName = (name: string | null | undefined) => !name?.trim() || name.trim() === "Guest";

/** The one fetcher for ["profile", userId] (Me, Training). */
export const profileQuery = (userId: string) => ({
  queryKey: ["profile", userId] as const,
  queryFn: async () => (await supabase.from("profiles").select("*").eq("id", userId).maybeSingle()).data,
});

/** True once the signed-in lifter has ticked at least one set. Popups wait for this. */
export function useHasLoggedSet() {
  return useQuery({
    queryKey: ["has-set"],
    staleTime: Infinity,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("set_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", await myId())
        .eq("completed", true);
      if (error) throw error;
      return (count ?? 0) > 0;
    },
  });
}

/** Starts a guest account. The built-in per-network limit on guest sign-ins is the abuse guard. */
export async function startAsGuest(): Promise<boolean> {
  const { error } = await supabase.auth.signInAnonymously();
  if (!error) return true;
  toast.error(
    error.status === 429
      ? "Too many guest accounts were started from this network. Try again later, or sign up."
      : "Couldn't start a guest account. Try again, or sign up.",
  );
  return false;
}
