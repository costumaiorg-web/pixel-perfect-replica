CREATE TABLE public.blocks (
  blocker_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT blocks_not_self CHECK (blocker_id <> blocked_id)
);
CREATE INDEX blocks_blocked_idx ON public.blocks (blocked_id);
GRANT SELECT, INSERT, DELETE ON public.blocks TO authenticated;
GRANT ALL ON public.blocks TO service_role;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People see their own blocks" ON public.blocks FOR SELECT TO authenticated USING (blocker_id = (select auth.uid()));
CREATE POLICY "People add their own blocks" ON public.blocks FOR INSERT TO authenticated WITH CHECK (blocker_id = (select auth.uid()) AND blocker_id <> blocked_id);
CREATE POLICY "People remove their own blocks" ON public.blocks FOR DELETE TO authenticated USING (blocker_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_block()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.follows
  WHERE (follower_id = NEW.blocker_id AND following_id = NEW.blocked_id)
     OR (follower_id = NEW.blocked_id AND following_id = NEW.blocker_id);
  DELETE FROM public.notifications WHERE user_id = NEW.blocker_id AND actor_id = NEW.blocked_id;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_block() FROM public, anon, authenticated;
CREATE TRIGGER blocks_cleanup AFTER INSERT ON public.blocks FOR EACH ROW EXECUTE FUNCTION public.handle_block();

-- True when the given person has blocked the caller.
CREATE OR REPLACE FUNCTION public.has_blocked_me(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.blocks WHERE blocker_id = target AND blocked_id = auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.has_blocked_me(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_blocked_me(uuid) TO authenticated, service_role;

DROP POLICY "People follow public creators" ON public.follows;
CREATE POLICY "People follow public creators" ON public.follows FOR INSERT TO authenticated
  WITH CHECK (
    follower_id = (select auth.uid())
    AND follower_id <> following_id
    AND public.is_public_profile(following_id)
    AND NOT public.has_blocked_me(following_id)
    AND following_id NOT IN (SELECT blocked_id FROM public.blocks WHERE blocker_id = (select auth.uid()))
  );