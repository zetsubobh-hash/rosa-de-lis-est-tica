REVOKE ALL ON public.app_access_control FROM anon, authenticated;
GRANT SELECT ON public.app_access_control TO anon, authenticated;
GRANT UPDATE(enabled) ON public.app_access_control TO authenticated;
