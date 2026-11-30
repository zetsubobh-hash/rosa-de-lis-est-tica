CREATE OR REPLACE FUNCTION private.wake_evolution_archive_import() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,private AS $$
DECLARE v_instance text; v_active boolean; v_base text; v_name text;
BEGIN
 IF TG_TABLE_NAME='evolution_instances' THEN
  IF TG_OP='UPDATE' THEN IF NEW.is_active IS NOT DISTINCT FROM OLD.is_active THEN RETURN NEW; END IF; END IF;
  v_instance:=rtrim(NEW.api_url,'/')||'|'||NEW.instance_name; v_active:=NEW.is_active;
 ELSE
  IF TG_OP='UPDATE' THEN IF NEW.value IS NOT DISTINCT FROM OLD.value THEN RETURN NEW; END IF; END IF;
  SELECT value INTO v_base FROM public.payment_settings WHERE key='evolution_api_url';
  SELECT value INTO v_name FROM public.payment_settings WHERE key='evolution_instance_name';
  IF v_base IS NULL OR v_name IS NULL THEN RETURN NEW; END IF;
  v_instance:=rtrim(v_base,'/')||'|'||v_name; v_active:=NEW.value='true';
 END IF;
 IF NOT v_active THEN
  UPDATE public.evolution_archive_import_jobs SET connected=false,status='complete',lock_until=NULL,lock_token=NULL WHERE instance=v_instance;
  PERFORM public.stop_evolution_archive_retry_if_drained(); RETURN NEW;
 END IF;
 INSERT INTO public.evolution_archive_import_jobs(instance,connected,status) VALUES(v_instance,false,'idle')
 ON CONFLICT(instance) DO UPDATE SET connected=false,status='idle',next_page=1,saved_count=0,lock_until=NULL,lock_token=NULL;
 PERFORM public.arm_evolution_archive_retry();
 PERFORM net.http_post(url:='https://sxzmtnsfsyifujdnqyzr.supabase.co/functions/v1/evolution-archive-worker',headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(SELECT token FROM private.cron_secret WHERE id=1)),body:='{}'::jsonb,timeout_milliseconds:=1000);
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION private.wake_evolution_archive_import() FROM PUBLIC,anon,authenticated;