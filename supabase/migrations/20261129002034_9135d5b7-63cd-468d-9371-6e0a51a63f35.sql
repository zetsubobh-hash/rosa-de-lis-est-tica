ALTER TABLE public.app_access_control ADD COLUMN invoice_notice_enabled boolean NOT NULL DEFAULT false;
GRANT UPDATE(invoice_notice_enabled) ON public.app_access_control TO authenticated;
CREATE OR REPLACE FUNCTION public.get_app_access_status() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 SELECT jsonb_build_object('enabled', COALESCE((SELECT enabled FROM public.app_access_control WHERE id = true), true), 'invoice_notice_enabled', COALESCE((SELECT invoice_notice_enabled FROM public.app_access_control WHERE id = true), false), 'can_manage', COALESCE(auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(), 'admin'), false));
$$;
CREATE FUNCTION public.set_app_invoice_notice(p_enabled boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS DISTINCT FROM '4649913b-f48b-470e-b407-251803756157'::uuid OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Somente Walliston master pode alterar o aviso' USING ERRCODE = '42501'; END IF;
 IF p_enabled IS NULL THEN RAISE EXCEPTION 'Estado do aviso obrigatório'; END IF;
 UPDATE public.app_access_control SET invoice_notice_enabled = p_enabled WHERE id = true;
 IF NOT FOUND THEN RAISE EXCEPTION 'Configuração indisponível'; END IF;
 RETURN public.get_app_access_status();
END;
$$;
REVOKE ALL ON FUNCTION public.set_app_invoice_notice(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_app_invoice_notice(boolean) TO authenticated;
