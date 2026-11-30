CREATE POLICY "Master only private WhatsApp API settings" ON public.payment_settings AS RESTRICTIVE FOR ALL TO authenticated
 USING (key NOT IN ('evolution_api_url','evolution_api_key','evolution_instance_name') OR (auth.uid()='4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(),'admin')))
 WITH CHECK (key NOT IN ('evolution_api_url','evolution_api_key','evolution_instance_name') OR (auth.uid()='4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(),'admin')));
DROP POLICY "Admins can manage evolution instances" ON public.evolution_instances;
CREATE POLICY "Master manages evolution instances" ON public.evolution_instances FOR ALL TO authenticated
 USING (auth.uid()='4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(),'admin'))
 WITH CHECK (auth.uid()='4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(),'admin'));
CREATE FUNCTION public.list_whatsapp_instance_labels()
 RETURNS TABLE(id uuid,name text,instance_name text,is_active boolean,sort_order integer,msgs_per_cycle integer)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT i.id,i.name,i.instance_name,i.is_active,i.sort_order,i.msgs_per_cycle FROM public.evolution_instances i
 WHERE public.has_role(auth.uid(),'admin') ORDER BY i.sort_order;
$$;
REVOKE ALL ON FUNCTION public.list_whatsapp_instance_labels() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.list_whatsapp_instance_labels() TO authenticated;
CREATE FUNCTION public.request_evolution_archive_import(p_instance text)
 RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public,private AS $$
 SELECT net.http_post(url:='https://sxzmtnsfsyifujdnqyzr.supabase.co/functions/v1/evolution-archive-worker',
 headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(SELECT token FROM private.cron_secret WHERE id=1)),
 body:=jsonb_build_object('instance',p_instance),timeout_milliseconds:=1000);
$$;
REVOKE ALL ON FUNCTION public.request_evolution_archive_import(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.request_evolution_archive_import(text) TO service_role;