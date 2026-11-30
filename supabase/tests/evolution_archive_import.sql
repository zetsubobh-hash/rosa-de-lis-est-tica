BEGIN;
SET LOCAL ROLE service_role;
DO $$
DECLARE first_job public.evolution_archive_import_jobs; resumed public.evolution_archive_import_jobs; n integer;
BEGIN
 SELECT * INTO first_job FROM public.claim_evolution_archive_import('test-only|archive-import',true);
 IF first_job.next_page<>1 OR first_job.lock_token IS NULL THEN RAISE EXCEPTION 'First connection must claim page 1'; END IF;
 SELECT count(*) INTO n FROM public.claim_evolution_archive_import('test-only|archive-import',true);
 IF n<>0 THEN RAISE EXCEPTION 'Concurrent import must not receive the same lease'; END IF;
 UPDATE public.evolution_archive_import_jobs SET next_page=8, saved_count=1400, lock_until=NULL,lock_token=NULL WHERE instance='test-only|archive-import';
 SELECT * INTO resumed FROM public.claim_evolution_archive_import('test-only|archive-import',true);
 IF resumed.next_page<>8 OR resumed.saved_count<>1400 THEN RAISE EXCEPTION 'Interrupted import must resume saved page'; END IF;
 UPDATE public.evolution_archive_import_jobs SET status='complete',lock_until=NULL,lock_token=NULL WHERE instance='test-only|archive-import';
 SELECT count(*) INTO n FROM public.claim_evolution_archive_import('test-only|archive-import',true);
 IF n<>0 THEN RAISE EXCEPTION 'Completed connected instance must not reimport'; END IF;
 PERFORM public.claim_evolution_archive_import('test-only|archive-import',false);
 SELECT * INTO resumed FROM public.claim_evolution_archive_import('test-only|archive-import',true);
 IF resumed.next_page<>1 THEN RAISE EXCEPTION 'Reconnection must begin a new snapshot'; END IF;
 IF has_function_privilege('authenticated','public.claim_evolution_archive_import(text,boolean)','EXECUTE') OR has_function_privilege('anon','public.claim_evolution_archive_import(text,boolean)','EXECUTE') THEN RAISE EXCEPTION 'Clients cannot claim archive imports'; END IF;
END $$;
ROLLBACK;