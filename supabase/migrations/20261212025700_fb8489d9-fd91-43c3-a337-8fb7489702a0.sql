CREATE TABLE public.evolution_verified_audio (
 instance text NOT NULL,
 jid text NOT NULL,
 message_id text NOT NULL,
 converted boolean NOT NULL DEFAULT false,
 verified_at timestamptz NOT NULL DEFAULT now(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(instance,jid,message_id),
 FOREIGN KEY(instance,jid,message_id) REFERENCES public.evolution_message_archive(instance,jid,message_id)
);
GRANT SELECT ON public.evolution_verified_audio TO authenticated;
GRANT ALL ON public.evolution_verified_audio TO service_role;
ALTER TABLE public.evolution_verified_audio ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Walliston reads verified audio" ON public.evolution_verified_audio FOR SELECT TO authenticated USING ((select auth.uid()) = '4649913b-f48b-470e-b407-251803756157'::uuid AND (select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER update_verified_audio_timestamp BEFORE UPDATE ON public.evolution_verified_audio FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();