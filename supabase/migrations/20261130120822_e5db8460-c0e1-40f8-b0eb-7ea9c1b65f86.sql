CREATE TABLE public.internal_notices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  recipient_user_id UUID NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  frequency TEXT NOT NULL DEFAULT 'once',
  dismissed_at TIMESTAMP WITH TIME ZONE,
  created_by UUID NOT NULL DEFAULT auth.uid(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_internal_notices_recipient_active
  ON public.internal_notices (recipient_user_id, is_active);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.internal_notices TO authenticated;
GRANT ALL ON public.internal_notices TO service_role;

ALTER TABLE public.internal_notices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Master manages internal notices"
  ON public.internal_notices
  FOR ALL
  TO authenticated
  USING (
    auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  )
  WITH CHECK (
    auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  );

CREATE POLICY "Recipient reads own active internal notices"
  ON public.internal_notices
  FOR SELECT
  TO authenticated
  USING (
    recipient_user_id = auth.uid()
    AND is_active = true
    AND (frequency = 'every_login' OR dismissed_at IS NULL)
  );

CREATE OR REPLACE FUNCTION public.validate_internal_notice()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.title := btrim(COALESCE(NEW.title, ''));
  NEW.message := btrim(COALESCE(NEW.message, ''));

  IF char_length(NEW.title) < 1 OR char_length(NEW.title) > 120 THEN
    RAISE EXCEPTION 'O título do aviso deve ter entre 1 e 120 caracteres.';
  END IF;

  IF char_length(NEW.message) < 1 OR char_length(NEW.message) > 2000 THEN
    RAISE EXCEPTION 'A mensagem do aviso deve ter entre 1 e 2000 caracteres.';
  END IF;

  IF NEW.frequency NOT IN ('once', 'every_login') THEN
    RAISE EXCEPTION 'Frequência inválida para aviso interno.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_internal_notice
  BEFORE INSERT OR UPDATE ON public.internal_notices
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_internal_notice();

CREATE TRIGGER update_internal_notices_updated_at
  BEFORE UPDATE ON public.internal_notices
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.dismiss_internal_notice(p_notice_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.internal_notices
  SET dismissed_at = now()
  WHERE id = p_notice_id
    AND recipient_user_id = auth.uid()
    AND frequency = 'once'
    AND is_active = true
    AND dismissed_at IS NULL;

  v_updated := FOUND;
  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.dismiss_internal_notice(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dismiss_internal_notice(UUID) TO authenticated;