ALTER TABLE public.evolution_chat_archive ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false;
CREATE OR REPLACE VIEW public.evolution_active_conversations WITH (security_invoker = true) AS
SELECT c.instance, c.jid, c.name,
 CASE WHEN c.jid ~ '^[0-9]{7,15}(:[0-9]+)?@s\.whatsapp\.net$' THEN split_part(split_part(c.jid, '@', 1), ':', 1)
 WHEN c.phone_verified THEN c.phone ELSE NULL END AS phone,
 c.unread, c.avatar_url, m.content AS last_message, m.message_timestamp AS last_timestamp, c.phone_verified
FROM public.evolution_chat_archive c
JOIN LATERAL (
 SELECT a.content, a.message_timestamp FROM public.evolution_message_archive a
 WHERE a.instance = c.instance AND a.jid = c.jid AND a.deleted_at IS NULL
 ORDER BY a.message_timestamp DESC, a.message_id LIMIT 1
) m ON true;
REVOKE ALL ON public.evolution_active_conversations FROM anon, authenticated;
GRANT SELECT ON public.evolution_active_conversations TO service_role;