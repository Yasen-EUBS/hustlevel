import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const INVITE_CODE = /^[A-Za-z0-9_-]{22}$/;

/** Built from the address the app is open on, so a custom domain keeps working. */
export const inviteUrl = (code: string) => `${window.location.origin}/join/${code}`;

/**
 * Creates (or reuses) the caller's invite link and opens the share sheet, falling back to copying it.
 * Without a conversation it invites to the caller's own crew, creating that group the first time.
 */
export async function shareInvite(conversationId?: string) {
  const { data, error } = await supabase.rpc("create_group_invite", conversationId ? { _conversation_id: conversationId } : {});
  const row = data?.[0];
  if (error || !row) {
    toast.error(error?.message ?? "Couldn't create the invite link.");
    return null;
  }
  const url = inviteUrl(row.code);
  try {
    if (navigator.share) {
      await navigator.share({ title: "HustLevel", text: "Train with me on HustLevel", url });
      return row;
    }
  } catch (err) {
    if ((err as Error).name === "AbortError") return row;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Invite link copied");
  } catch {
    toast.message("Your invite link", { description: url, duration: 15000 });
  }
  return row;
}
