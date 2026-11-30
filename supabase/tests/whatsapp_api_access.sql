BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','bf3d1422-298f-421e-a0e7-55a63e18c6ce',true);
DO $$
DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.payment_settings WHERE key IN('evolution_api_url','evolution_api_key','evolution_instance_name');
 IF n<>0 THEN RAISE EXCEPTION 'Jaqueline cannot read API configuration'; END IF;
 SELECT count(*) INTO n FROM public.evolution_instances;
 IF n<>0 THEN RAISE EXCEPTION 'Jaqueline cannot read instance credentials'; END IF;
 IF has_function_privilege('authenticated','public.request_evolution_archive_import(text)','EXECUTE') THEN RAISE EXCEPTION 'Users cannot invoke the internal import callback'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','4649913b-f48b-470e-b407-251803756157',true);
DO $$
DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.payment_settings WHERE key IN('evolution_api_url','evolution_api_key','evolution_instance_name');
 IF n<>3 THEN RAISE EXCEPTION 'Walliston must retain access to the three API configuration fields'; END IF;
END $$;
ROLLBACK;