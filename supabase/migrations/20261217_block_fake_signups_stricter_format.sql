-- Migration: 20261217_block_fake_signups_stricter_format.sql
-- Extends reject_fake_email_signup(): no empty "+" tags, no leading/trailing symbols,
-- no ".." and Gmail usernames must be 6-30 letters, numbers or dots. Mirrors src/lib/email-check.ts.
CREATE OR REPLACE FUNCTION public.reject_fake_email_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e TEXT := lower(coalesce(NEW.email, ''));
  loc TEXT := split_part(e, '@', 1);
  d TEXT := split_part(e, '@', 2);
  base TEXT := split_part(split_part(e, '@', 1), '+', 1);
BEGIN
  IF coalesce(NEW.raw_app_meta_data->>'provider', 'email') = 'email' AND (
       d = '' OR d LIKE '%.test' OR d LIKE '%.invalid' OR d LIKE '%.example'
       OR EXISTS (SELECT 1 FROM public.blocked_email_domains b WHERE b.domain = d)
       OR loc ~ '^[.+_-]' OR loc ~ '[.+_-]$' OR loc LIKE '%..%'
       OR (length(loc) - length(replace(loc, '+', ''))) > 1
       OR (d IN ('gmail.com', 'googlemail.com') AND base !~ '^[a-z0-9](\.?[a-z0-9]){5,29}$')
     ) THEN
    RAISE EXCEPTION 'Please use your real email address.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reject_fake_email_signup() FROM PUBLIC, anon, authenticated;
