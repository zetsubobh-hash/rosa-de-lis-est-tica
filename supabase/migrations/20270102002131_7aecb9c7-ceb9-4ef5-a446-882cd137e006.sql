CREATE TABLE public.evolution_conversation_labels (
  instance text NOT NULL,
  jid text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  display_phone text NOT NULL DEFAULT '',
  incoming_name text NOT NULL DEFAULT '',
  outgoing_name text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT evolution_conversation_labels_pkey PRIMARY KEY (instance, jid)
);

GRANT ALL ON public.evolution_conversation_labels TO service_role;

ALTER TABLE public.evolution_conversation_labels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Walliston manages conversation labels" ON public.evolution_conversation_labels
  FOR ALL TO authenticated
  USING ((select auth.uid()) = '4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role((select auth.uid()), 'admin'))
  WITH CHECK ((select auth.uid()) = '4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role((select auth.uid()), 'admin'));

CREATE TRIGGER evolution_conversation_labels_updated BEFORE UPDATE ON public.evolution_conversation_labels
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();