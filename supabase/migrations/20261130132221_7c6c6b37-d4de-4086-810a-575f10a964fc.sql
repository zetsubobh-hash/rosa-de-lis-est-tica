-- lovable-cron-fallback-reviewed: Activation wakes a bounded import queue; retries are armed only while waiting for connection or saving pages and unscheduled after drain, without changing the existing Evolution bot webhook.
CREATE TABLE public.evolution_archive_import_jobs (
 instance text PRIMARY KEY, connected boolean NOT NULL DEFAULT false,
 next_page integer NOT NULL DEFAULT 1 CHECK (next_page > 0), saved_count integer NOT NULL DEFAULT 0,
 status text NOT NULL DEFAULT 'idle' CHECK (status IN ('idle','running','complete')),
 lock_until timestamptz, lock_token uuid, last_error text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.evolution_archive_import_jobs TO service_role;
GRANT SELECT ON public.evolution_archive_import_jobs TO authenticated;
ALTER TABLE public.evolution_archive_import_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Walliston reads archive import progress" ON public.evolution_archive_import_jobs FOR SELECT TO authenticated
 USING (auth.uid()='4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(),'admin'));
CREATE TRIGGER update_archive_import_jobs_updated_at BEFORE UPDATE ON public.evolution_archive_import_jobs
 FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE FUNCTION public.claim_evolution_archive_import(p_instance text,p_connected boolean)
 RETURNS SETOF public.evolution_archive_import_jobs LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE j public.evolution_archive_import_jobs;
BEGIN
 INSERT INTO public.evolution_archive_import_jobs(instance) VALUES(p_instance) ON CONFLICT DO NOTHING;
 SELECT * INTO j FROM public.evolution_archive_import_jobs WHERE instance=p_instance FOR UPDATE;
 IF NOT p_connected THEN
  UPDATE public.evolution_archive_import_jobs SET connected=false,lock_until=NULL,lock_token=NULL WHERE instance=p_instance;
  RETURN;
 END IF;
 IF j.lock_until>now() THEN RETURN; END IF;
 IF j.connected AND j.status='complete' THEN RETURN; END IF;
 RETURN QUERY UPDATE public.evolution_archive_import_jobs SET connected=true,status='running',
  next_page=CASE WHEN j.connected THEN j.next_page ELSE 1 END,
  saved_count=CASE WHEN j.connected THEN j.saved_count ELSE 0 END,
  lock_until=now()+interval '120 seconds',lock_token=gen_random_uuid()
  WHERE instance=p_instance RETURNING *;
END; $$;
REVOKE ALL ON FUNCTION public.claim_evolution_archive_import(text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_evolution_archive_import(text,boolean) TO service_role;
CREATE FUNCTION public.arm_evolution_archive_retry() RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,private AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(97843210);
 PERFORM cron.schedule('evolution-archive-connection-monitor','10 seconds',$job$
  SELECT net.http_post(url:='https://sxzmtnsfsyifujdnqyzr.supabase.co/functions/v1/evolution-archive-worker',
   headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(SELECT token FROM private.cron_secret WHERE id=1)),
   body:='{}'::jsonb,timeout_milliseconds:=1000);
 $job$);
END; $$;
REVOKE ALL ON FUNCTION public.arm_evolution_archive_retry() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.arm_evolution_archive_retry() TO service_role;
CREATE FUNCTION public.stop_evolution_archive_retry_if_drained() RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,private AS $$
DECLARE v_job bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(97843210);
 IF EXISTS(SELECT 1 FROM public.evolution_archive_import_jobs WHERE status<>'complete') THEN RETURN false; END IF;
 SELECT jobid INTO v_job FROM cron.job WHERE jobname='evolution-archive-connection-monitor';
 IF v_job IS NOT NULL THEN PERFORM cron.unschedule(v_job); END IF;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.stop_evolution_archive_retry_if_drained() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.stop_evolution_archive_retry_if_drained() TO service_role;
CREATE FUNCTION private.wake_evolution_archive_import() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,private AS $$
DECLARE v_instance text; v_active boolean; v_base text; v_name text;
BEGIN
 IF TG_TABLE_NAME='evolution_instances' THEN
  v_instance:=rtrim(NEW.api_url,'/')||'|'||NEW.instance_name;
  v_active:=NEW.is_active;
 ELSE
  SELECT value INTO v_base FROM public.payment_settings WHERE key='evolution_api_url';
  SELECT value INTO v_name FROM public.payment_settings WHERE key='evolution_instance_name';
  IF v_base IS NULL OR v_name IS NULL THEN RETURN NEW; END IF;
  v_instance:=rtrim(v_base,'/')||'|'||v_name;
  v_active:=NEW.value='true';
 END IF;
 IF NOT v_active THEN
  UPDATE public.evolution_archive_import_jobs SET connected=false,status='complete',lock_until=NULL,lock_token=NULL WHERE instance=v_instance;
  PERFORM public.stop_evolution_archive_retry_if_drained();
  RETURN NEW;
 END IF;
 INSERT INTO public.evolution_archive_import_jobs(instance,connected,status) VALUES(v_instance,false,'idle')
 ON CONFLICT(instance) DO UPDATE SET connected=false,status='idle',next_page=1,saved_count=0,lock_until=NULL,lock_token=NULL;
 PERFORM public.arm_evolution_archive_retry();
 PERFORM net.http_post(url:='https://sxzmtnsfsyifujdnqyzr.supabase.co/functions/v1/evolution-archive-worker',
 headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(SELECT token FROM private.cron_secret WHERE id=1)),
 body:='{}'::jsonb,timeout_milliseconds:=1000);
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION private.wake_evolution_archive_import() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER wake_archive_on_instance_activation AFTER INSERT OR UPDATE OF is_active ON public.evolution_instances
 FOR EACH ROW EXECUTE FUNCTION private.wake_evolution_archive_import();
CREATE TRIGGER wake_archive_on_main_activation AFTER INSERT OR UPDATE OF value ON public.payment_settings
 FOR EACH ROW WHEN(NEW.key='evolution_enabled') EXECUTE FUNCTION private.wake_evolution_archive_import();