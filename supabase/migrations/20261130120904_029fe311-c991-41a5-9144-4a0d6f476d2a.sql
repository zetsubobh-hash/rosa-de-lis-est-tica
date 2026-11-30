DROP FUNCTION IF EXISTS public.dismiss_internal_notice(UUID);

DROP POLICY IF EXISTS "Master manages internal notices" ON public.internal_notices;
DROP POLICY IF EXISTS "Recipient reads own active internal notices" ON public.internal_notices;

CREATE POLICY "Read internal notices"
  ON public.internal_notices
  FOR SELECT
  TO authenticated
  USING (
    (
      auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
      AND public.has_role(auth.uid(), 'admin'::public.app_role)
    )
    OR (
      recipient_user_id = auth.uid()
      AND is_active = true
    )
  );

CREATE POLICY "Master inserts internal notices"
  ON public.internal_notices
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  );

CREATE POLICY "Master updates internal notices"
  ON public.internal_notices
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  )
  WITH CHECK (
    auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  );

CREATE POLICY "Master deletes internal notices"
  ON public.internal_notices
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  );

CREATE TABLE public.internal_notice_reads (
  notice_id UUID NOT NULL REFERENCES public.internal_notices(id) ON DELETE CASCADE,
  user_id UUID NOT NULL DEFAULT auth.uid(),
  dismissed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  PRIMARY KEY (notice_id, user_id)
);

GRANT SELECT, INSERT, DELETE ON public.internal_notice_reads TO authenticated;
GRANT ALL ON public.internal_notice_reads TO service_role;

ALTER TABLE public.internal_notice_reads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Read internal notice receipts"
  ON public.internal_notice_reads
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
      AND public.has_role(auth.uid(), 'admin'::public.app_role)
    )
  );

CREATE POLICY "Recipient records own notice receipt"
  ON public.internal_notice_reads
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.internal_notices n
      WHERE n.id = notice_id
        AND n.recipient_user_id = auth.uid()
        AND n.is_active = true
        AND n.frequency = 'once'
    )
  );

CREATE POLICY "Master resets internal notice receipts"
  ON public.internal_notice_reads
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = '4649913b-f48b-470e-b407-251803756157'::uuid
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  );