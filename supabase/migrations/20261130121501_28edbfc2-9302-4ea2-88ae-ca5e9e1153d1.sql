CREATE OR REPLACE FUNCTION public.protect_evolution_enabled_setting()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_key TEXT;
  v_is_master BOOLEAN;
BEGIN
  v_key := CASE WHEN TG_OP = 'DELETE' THEN OLD.key ELSE NEW.key END;

  IF v_key <> 'evolution_enabled' THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.value IS NOT DISTINCT FROM OLD.value THEN
    RETURN NEW;
  END IF;

  IF current_setting('role', true) = 'service_role' THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  v_is_master := (
    auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  );

  IF NOT v_is_master THEN
    RAISE EXCEPTION 'Somente o administrador master Walliston pode alterar a chave de integração do WhatsApp.';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_evolution_enabled_setting ON public.payment_settings;

CREATE TRIGGER trg_protect_evolution_enabled_setting
  BEFORE INSERT OR UPDATE OR DELETE ON public.payment_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_evolution_enabled_setting();