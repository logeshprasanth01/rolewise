/**
 * Sends Rolewise's confirmation-code email. Server-only.
 * Uses Brevo (works with a verified Gmail sender, no domain needed) or Resend (needs your own domain).
 *   BREVO_API_KEY + MAIL_FROM_EMAIL (+ MAIL_FROM_NAME)
 *   or RESEND_API_KEY + MAIL_FROM_EMAIL
 */

export class MailNotConfiguredError extends Error {}

function codeEmailHtml(code: string) {
  const digits = code
    .split('')
    .map(
      (d) =>
        `<td style="width:52px;height:60px;border:1px solid #E6E0D7;border-radius:12px;background:#FFFFFF;font-size:28px;font-weight:700;color:#1A1714;text-align:center;font-family:Arial,sans-serif">${d}</td><td style="width:10px"></td>`
    )
    .join('');
  return `<!doctype html><html><body style="margin:0;background:#FAF8F4;font-family:Arial,Helvetica,sans-serif;color:#1A1714">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#FFFFFF;border:1px solid #EFEAE3;border-radius:20px;padding:32px">
<tr><td style="font-size:20px;font-weight:700;padding-bottom:4px">Rolewise</td></tr>
<tr><td style="font-size:22px;font-weight:700;padding:16px 0 8px">Your confirmation code</td></tr>
<tr><td style="font-size:15px;line-height:22px;color:#3B342D;padding-bottom:20px">Enter this code in Rolewise to confirm your email and finish creating your account.</td></tr>
<tr><td><table role="presentation" cellpadding="0" cellspacing="0"><tr>${digits}</tr></table></td></tr>
<tr><td style="font-size:13px;line-height:20px;color:#6B6259;padding-top:20px">The code expires in 10 minutes. If you didn’t try to sign up for Rolewise, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`;
}

export function mailConfigured(): boolean {
  return Boolean((process.env.BREVO_API_KEY || process.env.RESEND_API_KEY) && process.env.MAIL_FROM_EMAIL);
}

export async function sendCodeEmail(to: string, code: string): Promise<void> {
  const fromEmail = process.env.MAIL_FROM_EMAIL?.trim();
  const fromName = process.env.MAIL_FROM_NAME?.trim() || 'Rolewise';
  const subject = `${code} is your Rolewise code`;
  const html = codeEmailHtml(code);
  const text = `Your Rolewise confirmation code is ${code}. It expires in 10 minutes. If you didn't try to sign up, ignore this email.`;

  if (process.env.BREVO_API_KEY && fromEmail) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY.trim() },
      body: JSON.stringify({
        sender: { email: fromEmail, name: fromName },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return;
  }

  if (process.env.RESEND_API_KEY && fromEmail) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}` },
      body: JSON.stringify({ from: `${fromName} <${fromEmail}>`, to: [to], subject, html, text }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return;
  }

  throw new MailNotConfiguredError('No email service configured (BREVO_API_KEY or RESEND_API_KEY, plus MAIL_FROM_EMAIL).');
}
