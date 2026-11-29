ALTER TABLE public.evolution_chat_archive ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE public.evolution_message_archive ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE OR REPLACE VIEW public.evolution_active_conversations WITH (security_invoker = true) AS
SELECT c.instance, c.jid, c.name, c.phone, c.unread, c.avatar_url,
 m.content AS last_message, m.message_timestamp AS last_timestamp
FROM public.evolution_chat_archive c
JOIN LATERAL (
 SELECT a.content, a.message_timestamp FROM public.evolution_message_archive a
 WHERE a.instance = c.instance AND a.jid = c.jid AND a.deleted_at IS NULL
 ORDER BY a.message_timestamp DESC, a.message_id LIMIT 1
) m ON true;
REVOKE ALL ON public.evolution_active_conversations FROM anon, authenticated;
GRANT SELECT ON public.evolution_active_conversations TO service_role;
CREATE OR REPLACE FUNCTION public.list_evolution_archive_instances()
RETURNS TABLE(instance text) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 SELECT DISTINCT a.instance FROM public.evolution_message_archive a;
$$;
REVOKE ALL ON FUNCTION public.list_evolution_archive_instances() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_evolution_archive_instances() TO service_role;
CREATE INDEX IF NOT EXISTS evolution_active_message_lookup ON public.evolution_message_archive(instance, jid, message_timestamp DESC, message_id) WHERE deleted_at IS NULL;