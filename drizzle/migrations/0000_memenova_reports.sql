CREATE TABLE public.takedown_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id text NOT NULL,
  image_url text NOT NULL,
  source_name text NOT NULL,
  source_url text NOT NULL,
  reason text NOT NULL,
  details text NOT NULL DEFAULT '',
  contact_email text,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX takedown_reports_asset_id_idx ON public.takedown_reports (asset_id);
CREATE INDEX takedown_reports_status_created_idx ON public.takedown_reports (status, created_at DESC);
GRANT ALL ON public.takedown_reports TO service_role;
ALTER TABLE public.takedown_reports ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.report_rate_limits (
  ip_hash text NOT NULL,
  window_start timestamptz NOT NULL,
  count integer NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_hash, window_start)
);
GRANT ALL ON public.report_rate_limits TO service_role;
ALTER TABLE public.report_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.blocked_assets (
  asset_id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.blocked_assets TO anon, authenticated;
GRANT ALL ON public.blocked_assets TO service_role;
ALTER TABLE public.blocked_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read the removed asset list" ON public.blocked_assets FOR SELECT TO anon, authenticated USING (true);