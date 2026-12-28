DROP FUNCTION IF EXISTS public.arm_evolution_archive_retry();

CREATE FUNCTION public.arm_evolution_archive_retry(p_fast boolean DEFAULT true)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE v_schedule text := CASE WHEN coalesce(p_fast, true) THEN '10 seconds' ELSE '*/10 * * * *' END; v_current text;
BEGIN
 PERFORM pg_advisory_xact_lock(97843210);
 SELECT schedule INTO v_current FROM cron.job WHERE jobname='evolution-archive-connection-monitor';
 IF v_current IS NOT DISTINCT FROM v_schedule THEN RETURN; END IF;
 PERFORM cron.schedule('evolution-archive-connection-monitor', v_schedule, $job$
  SELECT net.http_post(url:='https://sxzmtnsfsyifujdnqyzr.supabase.co/functions/v1/evolution-archive-worker',
   headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(SELECT token FROM private.cron_secret WHERE id=1)),
   body:='{}'::jsonb,timeout_milliseconds:=1000);
 $job$);
END; $function$;

REVOKE ALL ON FUNCTION public.arm_evolution_archive_retry(boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arm_evolution_archive_retry(boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.system_maintenance()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE c1 int; c2 int; c3 int; c4 int;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 DELETE FROM cron.job_run_details WHERE end_time < now() - interval '2 days'; GET DIAGNOSTICS c1=ROW_COUNT;
 SELECT count(*) INTO c2 FROM net._http_response;
 TRUNCATE net._http_response;
 DELETE FROM public.page_views WHERE created_at < now() - interval '180 days'; GET DIAGNOSTICS c3=ROW_COUNT;
 SELECT public.cleanup_old_audit_logs() INTO c4;
 RETURN jsonb_build_object('cron_logs', c1, 'http_logs', c2, 'page_views', c3, 'audit_logs', c4);
END;
$function$;

SELECT cron.schedule('db-log-cleanup', '30 3 * * *', $$
  DELETE FROM cron.job_run_details WHERE end_time < now() - interval '2 days';
  TRUNCATE net._http_response;
$$);

SELECT public.arm_evolution_archive_retry(false);
TRUNCATE net._http_response;