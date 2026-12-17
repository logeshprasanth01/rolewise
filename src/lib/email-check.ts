/**
 * Email checks for sign-up. Runs in the browser for instant feedback and on the server
 * (/api/auth/check-email), where the domain's mail (MX) records are also checked.
 * The confirmation code then proves the person really owns the inbox.
 */

/** Throwaway inboxes and reserved / placeholder domains that can never receive real mail. */
export const BLOCKED_DOMAINS = new Set([
  // reserved and placeholder
  'example.com', 'example.org', 'example.net', 'example.in', 'test.com', 'test.in', 'testing.com',
  'test.org', 'domain.com', 'email.com.invalid', 'localhost', 'invalid', 'fake.com', 'fakemail.com',
  'abc.com', 'xyz.com', 'asdf.com', 'qwerty.com', 'mail.test', 'noemail.com', 'nomail.com',
  // disposable inbox services
  'mailinator.com', 'mailinator.net', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org',
  'guerrillamailblock.com', 'sharklasers.com', 'grr.la', 'pokemail.net', 'spam4.me', '10minutemail.com',
  '10minutemail.net', '20minutemail.com', 'temp-mail.org', 'temp-mail.io', 'tempmail.com', 'tempmail.net',
  'tempmailo.com', 'tempmail.plus', 'tempr.email', 'tempinbox.com', 'throwawaymail.com', 'trashmail.com',
  'trashmail.de', 'trashmail.net', 'yopmail.com', 'yopmail.fr', 'yopmail.net', 'getnada.com', 'nada.email',
  'maildrop.cc', 'mailnesia.com', 'mintemail.com', 'mohmal.com', 'dispostable.com', 'fakeinbox.com',
  'emailondeck.com', 'mailcatch.com', 'mailpoof.com', 'moakt.com', 'spamgourmet.com', 'getairmail.com',
  'burnermail.io', 'inboxkitten.com', 'mailsac.com', 'harakirimail.com', 'discard.email', 'emailfake.com',
  'fakemailgenerator.com', 'mytemp.email', 'tmpmail.org', 'tmpmail.net', 'tmails.net', 'emltmp.com',
  'linshiyouxiang.net', 'mailtemp.net', 'byom.de', 'cs.email', 'luxusmail.org', 'mail.tm', 'tmail.ws',
  'vomoto.com', 'zeroe.ml', 'mailforspam.com', 'spambox.us', 'spamfree24.org', 'incognitomail.org',
  'anonaddy.me', 'mailbox.in.ua', 'dropmail.me', '1secmail.com', '1secmail.net', '1secmail.org',
  'esiix.com', 'wwjmp.com', 'xojxe.com', 'yoggm.com', 'kzccv.com', 'qiott.com', 'rteet.com', 'dpptd.com',
]);

/** Common typos in big providers, so we can suggest the fix instead of failing silently. */
const TYPO_FIXES: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmaill.com': 'gmail.com',
  'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com', 'gmail.in': 'gmail.com', 'gmali.com': 'gmail.com', 'gmeil.com': 'gmail.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'yhaoo.com': 'yahoo.com',
  'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outloo.com': 'outlook.com', 'outlook.con': 'outlook.com',
  'iclod.com': 'icloud.com', 'icloud.con': 'icloud.com', 'rediffmai.com': 'rediffmail.com',
};

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+)$/i;

export type EmailCheck =
  | { ok: true; email: string; domain: string }
  | { ok: false; reason: string; suggestion?: string };

export function checkEmailFormat(raw: string): EmailCheck {
  const email = raw.trim().toLowerCase();
  const m = email.match(EMAIL_RE);
  if (!m || email.length > 254 || email.split('@')[0].length > 64 || email.includes('..')) {
    return { ok: false, reason: 'Enter a valid email address, like name@gmail.com.' };
  }
  const domain = m[1];
  const tld = domain.split('.').pop() || '';
  if (tld.length < 2 || /\d/.test(tld)) return { ok: false, reason: 'That email domain doesn’t look right.' };

  const local = email.split('@')[0];
  const [base, ...tagParts] = local.split('+');
  // No empty "+" tags (name+@…), and no address that starts or ends with a symbol.
  if (/^[.+_-]|[.+_-]$/.test(local) || (tagParts.length > 0 && !tagParts.join('+')) || tagParts.length > 1) {
    return { ok: false, reason: 'That email address isn’t valid. Please check it and try again.' };
  }
  // Gmail usernames: 6 to 30 letters, numbers or dots, starting and ending with a letter or number.
  if ((domain === 'gmail.com' || domain === 'googlemail.com') && !/^[a-z0-9](?:\.?[a-z0-9]){5,29}$/.test(base)) {
    return { ok: false, reason: 'That isn’t a valid Gmail address. Please check it and try again.' };
  }

  if (TYPO_FIXES[domain]) {
    const fixed = `${email.split('@')[0]}@${TYPO_FIXES[domain]}`;
    return { ok: false, reason: `Did you mean ${fixed}?`, suggestion: fixed };
  }
  if (BLOCKED_DOMAINS.has(domain) || domain.endsWith('.test') || domain.endsWith('.invalid') || domain.endsWith('.example')) {
    return { ok: false, reason: 'Please use your real email address. Temporary or placeholder emails can’t be used.' };
  }
  return { ok: true, email, domain };
}
