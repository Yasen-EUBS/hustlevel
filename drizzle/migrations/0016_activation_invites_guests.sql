-- First-run picker: built-in default plus featured programs.
ALTER TABLE public.programs ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;
UPDATE public.programs SET is_featured = true
 WHERE id IN ('c6d261af-44a1-4a61-87b0-5e099a67909b', 'e7125158-e9ed-4a77-a775-6615f0e8ffa2');

ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS created_by uuid;

-- New accounts: profile only. Guests are named "Guest"; nobody is auto-added to a group chat any more.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, CASE WHEN coalesce(NEW.is_anonymous, false) THEN 'Guest'
                       ELSE NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), '') END);
  RETURN NEW;
END $function$;

-- Invite links: unguessable code, revocable, readable only by their creator.
CREATE TABLE IF NOT EXISTS public.group_invites (
  code text PRIMARY KEY DEFAULT substr(translate(encode(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()), 'base64'), '+/=', '-_'), 1, 22),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS group_invites_creator_idx ON public.group_invites (created_by, conversation_id);
REVOKE ALL ON public.group_invites FROM anon, authenticated;
GRANT SELECT ON public.group_invites TO authenticated;
GRANT UPDATE (revoked_at) ON public.group_invites TO authenticated;
GRANT ALL ON public.group_invites TO service_role;
ALTER TABLE public.group_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invites own select" ON public.group_invites FOR SELECT TO authenticated USING (auth.uid() = created_by);
CREATE POLICY "invites own revoke" ON public.group_invites FOR UPDATE TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);

-- Redeem attempts, for the per-user rate limit. Not reachable from the client.
CREATE TABLE IF NOT EXISTS public.invite_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invite_attempts_user_time ON public.invite_attempts (user_id, created_at);
REVOKE ALL ON public.invite_attempts FROM anon, authenticated;
GRANT ALL ON public.invite_attempts TO service_role;
ALTER TABLE public.invite_attempts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.create_group_invite(_conversation_id uuid DEFAULT NULL)
RETURNS TABLE (code text, conversation_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  cid uuid := _conversation_id;
  c text;
  nm text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF cid IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('crew:' || uid::text));
    SELECT cv.id INTO cid FROM conversations cv
     WHERE cv.type = 'group' AND cv.created_by = uid
       AND EXISTS (SELECT 1 FROM conversation_members m WHERE m.conversation_id = cv.id AND m.user_id = uid)
     ORDER BY cv.created_at LIMIT 1;
    IF cid IS NULL THEN
      SELECT nullif(trim(p.display_name), '') INTO nm FROM profiles p WHERE p.id = uid;
      INSERT INTO conversations (type, name, created_by)
      VALUES ('group', left(coalesce(nm, 'Athlete'), 40) || '''s crew', uid)
      RETURNING id INTO cid;
      INSERT INTO conversation_members (conversation_id, user_id) VALUES (cid, uid);
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM conversations cv JOIN conversation_members m ON m.conversation_id = cv.id
     WHERE cv.id = cid AND cv.type = 'group' AND m.user_id = uid
  ) THEN
    RAISE EXCEPTION 'You are not a member of this group';
  END IF;
  SELECT gi.code INTO c FROM group_invites gi
   WHERE gi.conversation_id = cid AND gi.created_by = uid AND gi.revoked_at IS NULL
   ORDER BY gi.created_at DESC LIMIT 1;
  IF c IS NULL THEN
    INSERT INTO group_invites (conversation_id, created_by) VALUES (cid, uid) RETURNING code INTO c;
  END IF;
  RETURN QUERY SELECT c, cid;
END
$$;
REVOKE ALL ON FUNCTION public.create_group_invite(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_group_invite(uuid) TO authenticated;

-- Unknown and revoked codes both return no row, so nothing can be learned before joining.
CREATE OR REPLACE FUNCTION public.redeem_group_invite(_code text)
RETURNS TABLE (conversation_id uuid, name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  cid uuid;
  nm text;
  n int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT count(*) INTO n FROM invite_attempts a WHERE a.user_id = uid AND a.created_at > now() - interval '1 hour';
  IF n >= 20 THEN RAISE EXCEPTION 'Too many tries. Try again later.'; END IF;
  INSERT INTO invite_attempts (user_id) VALUES (uid);
  SELECT gi.conversation_id, cv.name INTO cid, nm
    FROM group_invites gi JOIN conversations cv ON cv.id = gi.conversation_id
   WHERE gi.code = _code AND gi.revoked_at IS NULL AND cv.type = 'group';
  IF cid IS NULL THEN RETURN; END IF;
  INSERT INTO conversation_members (conversation_id, user_id) VALUES (cid, uid) ON CONFLICT DO NOTHING;
  RETURN QUERY SELECT cid, nm;
END
$$;
REVOKE ALL ON FUNCTION public.redeem_group_invite(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.redeem_group_invite(text) TO authenticated;