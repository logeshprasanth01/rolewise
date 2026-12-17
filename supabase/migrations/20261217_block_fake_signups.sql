-- Migration: 20261217_block_fake_signups.sql
-- Server-side guard: email/password sign-ups with throwaway or placeholder domains are rejected
-- before the account is created. Keep the list in sync with src/lib/email-check.ts.
-- Google / LinkedIn sign-ups are not affected (their emails are verified by the provider).

CREATE TABLE IF NOT EXISTS public.blocked_email_domains (domain TEXT PRIMARY KEY);
ALTER TABLE public.blocked_email_domains ENABLE ROW LEVEL SECURITY;  -- no policies: not readable via the API

INSERT INTO public.blocked_email_domains (domain) VALUES
  ('example.com'),
  ('example.org'),
  ('example.net'),
  ('example.in'),
  ('test.com'),
  ('test.in'),
  ('testing.com'),
  ('test.org'),
  ('domain.com'),
  ('email.com.invalid'),
  ('localhost'),
  ('invalid'),
  ('fake.com'),
  ('fakemail.com'),
  ('abc.com'),
  ('xyz.com'),
  ('asdf.com'),
  ('qwerty.com'),
  ('mail.test'),
  ('noemail.com'),
  ('nomail.com'),
  ('mailinator.com'),
  ('mailinator.net'),
  ('guerrillamail.com'),
  ('guerrillamail.net'),
  ('guerrillamail.org'),
  ('guerrillamailblock.com'),
  ('sharklasers.com'),
  ('grr.la'),
  ('pokemail.net'),
  ('spam4.me'),
  ('10minutemail.com'),
  ('10minutemail.net'),
  ('20minutemail.com'),
  ('temp-mail.org'),
  ('temp-mail.io'),
  ('tempmail.com'),
  ('tempmail.net'),
  ('tempmailo.com'),
  ('tempmail.plus'),
  ('tempr.email'),
  ('tempinbox.com'),
  ('throwawaymail.com'),
  ('trashmail.com'),
  ('trashmail.de'),
  ('trashmail.net'),
  ('yopmail.com'),
  ('yopmail.fr'),
  ('yopmail.net'),
  ('getnada.com'),
  ('nada.email'),
  ('maildrop.cc'),
  ('mailnesia.com'),
  ('mintemail.com'),
  ('mohmal.com'),
  ('dispostable.com'),
  ('fakeinbox.com'),
  ('emailondeck.com'),
  ('mailcatch.com'),
  ('mailpoof.com'),
  ('moakt.com'),
  ('spamgourmet.com'),
  ('getairmail.com'),
  ('burnermail.io'),
  ('inboxkitten.com'),
  ('mailsac.com'),
  ('harakirimail.com'),
  ('discard.email'),
  ('emailfake.com'),
  ('fakemailgenerator.com'),
  ('mytemp.email'),
  ('tmpmail.org'),
  ('tmpmail.net'),
  ('tmails.net'),
  ('emltmp.com'),
  ('linshiyouxiang.net'),
  ('mailtemp.net'),
  ('byom.de'),
  ('cs.email'),
  ('luxusmail.org'),
  ('mail.tm'),
  ('tmail.ws'),
  ('vomoto.com'),
  ('zeroe.ml'),
  ('mailforspam.com'),
  ('spambox.us'),
  ('spamfree24.org'),
  ('incognitomail.org'),
  ('anonaddy.me'),
  ('mailbox.in.ua'),
  ('dropmail.me'),
  ('1secmail.com'),
  ('1secmail.net'),
  ('1secmail.org'),
  ('esiix.com'),
  ('wwjmp.com'),
  ('xojxe.com'),
  ('yoggm.com'),
  ('kzccv.com'),
  ('qiott.com'),
  ('rteet.com'),
  ('dpptd.com')
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.reject_fake_email_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d TEXT := lower(split_part(coalesce(NEW.email, ''), '@', 2));
BEGIN
  IF coalesce(NEW.raw_app_meta_data->>'provider', 'email') = 'email' AND (
       d = '' OR d LIKE '%.test' OR d LIKE '%.invalid' OR d LIKE '%.example'
       OR EXISTS (SELECT 1 FROM public.blocked_email_domains b WHERE b.domain = d)
     ) THEN
    RAISE EXCEPTION 'Please use your real email address.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reject_fake_email_signup() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS reject_fake_email_signup ON auth.users;
CREATE TRIGGER reject_fake_email_signup
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.reject_fake_email_signup();
