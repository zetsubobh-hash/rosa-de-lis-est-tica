CREATE TABLE public.evolution_audio_checks (
  instance text NOT NULL,
  jid text NOT NULL,
  message_id text NOT NULL,
  status text NOT NULL DEFAULT 'unavailable' CHECK (status = 'unavailable'),
  checked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (instance, jid, message_id),
  FOREIGN KEY (instance, jid, message_id) REFERENCES public.evolution_message_archive(instance, jid, message_id) ON DELETE CASCADE
);
GRANT ALL ON public.evolution_audio_checks TO service_role;
ALTER TABLE public.evolution_audio_checks ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS evolution_audio_candidates ON public.evolution_message_archive (instance, message_timestamp DESC, jid DESC, message_id DESC)
  WHERE deleted_at IS NULL AND (content->>'kind') = 'audio';

CREATE OR REPLACE FUNCTION public.pending_audio_candidates(_instance text, _before_ts bigint DEFAULT NULL, _before_jid text DEFAULT NULL, _before_id text DEFAULT NULL, _limit int DEFAULT 24)
RETURNS TABLE (jid text, message_id text, message_timestamp bigint, content jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.jid, m.message_id, m.message_timestamp, m.content
  FROM public.evolution_message_archive m
  WHERE m.instance = _instance AND m.deleted_at IS NULL AND (m.content->>'kind') = 'audio'
    AND (_before_ts IS NULL OR (m.message_timestamp, m.jid, m.message_id) < (_before_ts, _before_jid, _before_id))
    AND NOT EXISTS (SELECT 1 FROM public.evolution_verified_audio v WHERE v.instance = m.instance AND v.jid = m.jid AND v.message_id = m.message_id)
    AND NOT EXISTS (SELECT 1 FROM public.evolution_audio_checks c WHERE c.instance = m.instance AND c.jid = m.jid AND c.message_id = m.message_id)
  ORDER BY m.message_timestamp DESC, m.jid DESC, m.message_id DESC
  LIMIT LEAST(GREATEST(_limit, 1), 100);
$$;

CREATE OR REPLACE FUNCTION public.audio_scan_status(_instance text)
RETURNS TABLE (total bigint, verified bigint, unavailable bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    (SELECT count(*) FROM public.evolution_message_archive m WHERE m.instance = _instance AND m.deleted_at IS NULL AND (m.content->>'kind') = 'audio'),
    (SELECT count(*) FROM public.evolution_verified_audio v JOIN public.evolution_message_archive m USING (instance, jid, message_id) WHERE v.instance = _instance AND m.deleted_at IS NULL),
    (SELECT count(*) FROM public.evolution_audio_checks c JOIN public.evolution_message_archive m USING (instance, jid, message_id) WHERE c.instance = _instance AND m.deleted_at IS NULL);
$$;

REVOKE ALL ON FUNCTION public.pending_audio_candidates(text, bigint, text, text, int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.audio_scan_status(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pending_audio_candidates(text, bigint, text, text, int) TO service_role;
GRANT EXECUTE ON FUNCTION public.audio_scan_status(text) TO service_role;