GRANT SELECT ON public.app_access_control TO anon;
GRANT UPDATE(enabled) ON public.app_access_control TO authenticated;
CREATE POLICY "Read singleton app availability" ON public.app_access_control FOR SELECT TO anon, authenticated USING (id = true);
CREATE POLICY "Only master changes app availability" ON public.app_access_control FOR UPDATE TO authenticated USING (auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(), 'admin')) WITH CHECK (auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid AND public.has_role(auth.uid(), 'admin'));
ALTER FUNCTION public.get_app_access_status() SECURITY INVOKER;
ALTER FUNCTION public.set_app_access_enabled(boolean) SECURITY INVOKER;
REVOKE EXECUTE ON FUNCTION public.set_app_access_enabled(boolean) FROM anon;
