CREATE TABLE public.app_access_control (
 id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
 enabled boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.app_access_control TO authenticated;
GRANT ALL ON public.app_access_control TO service_role;
ALTER TABLE public.app_access_control ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Master can read app control" ON public.app_access_control FOR SELECT TO authenticated USING (auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(), 'admin'));
INSERT INTO public.app_access_control(id, enabled) VALUES (true, true);
CREATE TRIGGER app_access_control_updated BEFORE UPDATE ON public.app_access_control FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE FUNCTION public.get_app_access_status() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT jsonb_build_object('enabled', COALESCE((SELECT enabled FROM public.app_access_control WHERE id = true), true), 'can_manage', COALESCE(auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(), 'admin'), false));
$$;
REVOKE ALL ON FUNCTION public.get_app_access_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_app_access_status() TO anon, authenticated, service_role;
CREATE FUNCTION public.set_app_access_enabled(p_enabled boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS DISTINCT FROM '4649913b-f48b-470e-b407-251803756157'::uuid OR NOT public.has_role(auth.uid(), 'admin') THEN
  RAISE EXCEPTION 'Somente Walliston master pode alterar o acesso ao app' USING ERRCODE = '42501';
 END IF;
 IF p_enabled IS NULL THEN RAISE EXCEPTION 'Estado de acesso obrigatório'; END IF;
 UPDATE public.app_access_control SET enabled = p_enabled WHERE id = true;
 IF NOT FOUND THEN RAISE EXCEPTION 'Configuração de acesso indisponível'; END IF;
 RETURN public.get_app_access_status();
END;
$$;
REVOKE ALL ON FUNCTION public.set_app_access_enabled(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_app_access_enabled(boolean) TO authenticated;