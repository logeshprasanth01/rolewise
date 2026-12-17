-- Migration: 20261217_email_otps.sql
-- Rolewise's own 4-digit email confirmation codes (Supabase's built-in codes are 6+ digits).
-- Only the server (service role) touches this table: RLS on, no policies.

CREATE TABLE IF NOT EXISTS public.email_otps (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sends_in_window INT NOT NULL DEFAULT 1,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.email_otps ENABLE ROW LEVEL SECURITY;

-- Looks up an account by email for the server (id and whether it is confirmed).
CREATE OR REPLACE FUNCTION public.auth_user_by_email(p_email TEXT)
RETURNS TABLE (id UUID, confirmed BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT u.id, u.email_confirmed_at IS NOT NULL
  FROM auth.users u
  WHERE lower(u.email) = lower(p_email)
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.auth_user_by_email(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_user_by_email(TEXT) TO service_role;
