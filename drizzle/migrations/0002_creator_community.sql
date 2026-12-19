-- Profiles: public identity
ALTER TABLE public.profiles
  ADD COLUMN username text,
  ADD COLUMN bio text NOT NULL DEFAULT '',
  ADD COLUMN avatar_path text,
  ADD COLUMN is_public boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT profiles_username_format CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,20}$'),
  ADD CONSTRAINT profiles_public_needs_username CHECK (NOT is_public OR username IS NOT NULL);
CREATE UNIQUE INDEX profiles_username_key ON public.profiles (username);
CREATE INDEX profiles_public_updated_idx ON public.profiles (updated_at DESC, id) WHERE is_public;
COMMENT ON COLUMN public.profiles.settings IS 'DEPRECATED: replaced by user_settings.settings';

-- Private per-user settings live apart from the profile other people can read.
CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  notification_prefs jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated;
GRANT ALL ON public.user_settings TO service_role;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own settings" ON public.user_settings FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add their own settings" ON public.user_settings FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users change their own settings" ON public.user_settings FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users remove their own settings" ON public.user_settings FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- Follows
CREATE TABLE public.follows (
  follower_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CONSTRAINT follows_not_self CHECK (follower_id <> following_id)
);
CREATE INDEX follows_following_idx ON public.follows (following_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;
GRANT ALL ON public.follows TO service_role;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_public_profile(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = target AND is_public);
$$;
REVOKE EXECUTE ON FUNCTION public.is_public_profile(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_public_profile(uuid) TO authenticated, service_role;

CREATE POLICY "People see follows they are part of" ON public.follows FOR SELECT TO authenticated
  USING (follower_id = (select auth.uid()) OR following_id = (select auth.uid()));
CREATE POLICY "People follow public creators" ON public.follows FOR INSERT TO authenticated
  WITH CHECK (follower_id = (select auth.uid()) AND follower_id <> following_id AND public.is_public_profile(following_id));
CREATE POLICY "People end follows they are part of" ON public.follows FOR DELETE TO authenticated
  USING (follower_id = (select auth.uid()) OR following_id = (select auth.uid()));

-- Profiles: who can read what. Private settings are not readable through this table at all.
DROP POLICY "Users manage their own profile" ON public.profiles;
REVOKE SELECT ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, display_name, username, bio, avatar_path, is_public, created_at, updated_at) ON public.profiles TO anon, authenticated;
CREATE POLICY "Anyone sees public profiles" ON public.profiles FOR SELECT TO anon USING (is_public);
CREATE POLICY "People see public profiles, their own and their followers" ON public.profiles FOR SELECT TO authenticated
  USING (
    is_public
    OR id = (select auth.uid())
    OR id IN (SELECT follower_id FROM public.follows WHERE following_id = (select auth.uid()))
  );
CREATE POLICY "Users create their own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users change their own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users delete their own profile" ON public.profiles FOR DELETE TO authenticated USING (id = (select auth.uid()));

-- Creations
CREATE TABLE public.creations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  caption text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  image_path text NOT NULL,
  mime text NOT NULL DEFAULT 'image/jpeg',
  width integer NOT NULL DEFAULT 0,
  height integer NOT NULL DEFAULT 0,
  template_asset_id text,
  template_title text,
  source_name text,
  source_url text,
  attribution text,
  is_public boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX creations_user_created_idx ON public.creations (user_id, created_at DESC, id);
CREATE INDEX creations_public_idx ON public.creations (published_at DESC, id) WHERE is_public;
CREATE INDEX creations_image_path_idx ON public.creations (image_path);
GRANT SELECT ON public.creations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creations TO authenticated;
GRANT ALL ON public.creations TO service_role;
ALTER TABLE public.creations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone sees published creations of public creators" ON public.creations FOR SELECT TO anon
  USING (is_public AND user_id IN (SELECT id FROM public.profiles WHERE is_public));
CREATE POLICY "People see their own and published creations" ON public.creations FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (is_public AND user_id IN (SELECT id FROM public.profiles WHERE is_public)));
CREATE POLICY "Users add their own creations" ON public.creations FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users change their own creations" ON public.creations FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete their own creations" ON public.creations FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('follow', 'new_creation', 'template_use')),
  creation_id uuid REFERENCES public.creations(id) ON DELETE CASCADE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_created_idx ON public.notifications (user_id, created_at DESC, id);
CREATE INDEX notifications_actor_idx ON public.notifications (actor_id);
CREATE INDEX notifications_creation_idx ON public.notifications (creation_id);
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users mark their own notifications" ON public.notifications FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users clear their own notifications" ON public.notifications FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- Someone followed you. At most one notice per follower per day.
CREATE OR REPLACE FUNCTION public.notify_follow()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.notifications (user_id, actor_id, kind)
  SELECT NEW.following_id, NEW.follower_id, 'follow'
  WHERE COALESCE((SELECT (notification_prefs ->> 'follows')::boolean FROM public.user_settings WHERE user_id = NEW.following_id), true)
    AND NOT EXISTS (
      SELECT 1 FROM public.notifications
      WHERE user_id = NEW.following_id AND actor_id = NEW.follower_id AND kind = 'follow' AND created_at > now() - interval '1 day'
    );
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_follow() FROM public, anon, authenticated;
CREATE TRIGGER follows_notify AFTER INSERT ON public.follows FOR EACH ROW EXECUTE FUNCTION public.notify_follow();

-- A creator you follow published. Only for published creations of public profiles.
CREATE OR REPLACE FUNCTION public.notify_creation_published()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  notice_kind text;
  pref_key text;
BEGIN
  IF NEW.is_public AND (TG_OP = 'INSERT' OR NOT OLD.is_public) THEN
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.user_id AND is_public) THEN
      RETURN NEW;
    END IF;
    notice_kind := CASE WHEN NEW.template_asset_id IS NOT NULL THEN 'template_use' ELSE 'new_creation' END;
    pref_key := CASE WHEN NEW.template_asset_id IS NOT NULL THEN 'templates' ELSE 'creations' END;
    INSERT INTO public.notifications (user_id, actor_id, kind, creation_id)
    SELECT f.follower_id, NEW.user_id, notice_kind, NEW.id
    FROM public.follows f
    LEFT JOIN public.user_settings s ON s.user_id = f.follower_id
    WHERE f.following_id = NEW.user_id
      AND COALESCE((s.notification_prefs ->> pref_key)::boolean, true)
      AND NOT EXISTS (SELECT 1 FROM public.notifications n WHERE n.user_id = f.follower_id AND n.creation_id = NEW.id);
  ELSIF TG_OP = 'UPDATE' AND OLD.is_public AND NOT NEW.is_public THEN
    DELETE FROM public.notifications WHERE creation_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_creation_published() FROM public, anon, authenticated;
CREATE TRIGGER creations_notify AFTER INSERT OR UPDATE OF is_public ON public.creations
  FOR EACH ROW EXECUTE FUNCTION public.notify_creation_published();

-- A profile that goes private stops being followed by strangers' notices.
CREATE OR REPLACE FUNCTION public.profile_went_private()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.is_public AND NOT NEW.is_public THEN
    DELETE FROM public.notifications WHERE actor_id = NEW.id AND kind IN ('new_creation', 'template_use');
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.profile_went_private() FROM public, anon, authenticated;
CREATE TRIGGER profiles_went_private AFTER UPDATE OF is_public ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profile_went_private();

-- Counts for a profile the caller may see (public, or their own).
CREATE OR REPLACE FUNCTION public.profile_stats(target uuid)
RETURNS TABLE (creations integer, followers integer, following integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    (SELECT count(*) FROM public.creations c WHERE c.user_id = target AND (c.is_public OR target = auth.uid()))::integer,
    (SELECT count(*) FROM public.follows f WHERE f.following_id = target)::integer,
    (SELECT count(*) FROM public.follows f WHERE f.follower_id = target)::integer
  WHERE EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = target AND (p.is_public OR p.id = auth.uid()));
$$;
REVOKE EXECUTE ON FUNCTION public.profile_stats(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.profile_stats(uuid) TO anon, authenticated, service_role;

-- Followers or following of a profile the caller may see; only public people are listed (and the caller).
CREATE OR REPLACE FUNCTION public.list_follow_profiles(target uuid, direction text, page_size integer, page_offset integer)
RETURNS TABLE (id uuid, display_name text, username text, bio text, avatar_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.display_name, p.username, p.bio, p.avatar_path
  FROM public.follows f
  JOIN public.profiles p ON p.id = CASE WHEN direction = 'followers' THEN f.follower_id ELSE f.following_id END
  WHERE (CASE WHEN direction = 'followers' THEN f.following_id ELSE f.follower_id END) = target
    AND EXISTS (SELECT 1 FROM public.profiles t WHERE t.id = target AND (t.is_public OR t.id = auth.uid()))
    AND (p.is_public OR p.id = auth.uid() OR target = auth.uid())
  ORDER BY f.created_at DESC, p.id
  LIMIT LEAST(GREATEST(page_size, 1), 50) OFFSET GREATEST(page_offset, 0);
$$;
REVOKE EXECUTE ON FUNCTION public.list_follow_profiles(uuid, text, integer, integer) FROM public;
GRANT EXECUTE ON FUNCTION public.list_follow_profiles(uuid, text, integer, integer) TO anon, authenticated, service_role;

-- Stored pictures: each person writes only inside their own folder.
CREATE POLICY "Owners manage their avatar files" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Avatars of visible profiles can be opened" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'avatars' AND name IN (SELECT avatar_path FROM public.profiles WHERE avatar_path IS NOT NULL));
CREATE POLICY "Owners manage their creation files" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'creations' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'creations' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Pictures of visible creations can be opened" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'creations' AND name IN (SELECT image_path FROM public.creations));