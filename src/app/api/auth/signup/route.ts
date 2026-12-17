import { NextRequest, NextResponse } from 'next/server';
import { checkEmailFormat } from '@/lib/email-check';
import { domainReceivesMail } from '@/lib/email-mx';
import { findUser, issueCode } from '@/lib/otp/codes';
import { mailConfigured } from '@/lib/otp/mailer';
import { serviceClient } from '@/lib/rowi/server-clients';
import { clientIp, rateLimited } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST { email, password, fullName }
 * Creates an unconfirmed account and emails a 4-digit code. Nobody can sign in until it's confirmed.
 * → { status: 'verify' } | { status: 'exists' } | { error, reason? }
 */
export async function POST(req: NextRequest) {
  if (rateLimited(`signup:${clientIp(req.headers)}`, 8, 10 * 60_000)) {
    return NextResponse.json({ error: 'rate_limited', reason: 'Too many attempts. Please wait a few minutes.' }, { status: 429 });
  }
  const admin = serviceClient();
  if (!admin || !mailConfigured()) return NextResponse.json({ error: 'mail_not_configured' }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string; fullName?: string };
  const fmt = checkEmailFormat(String(body.email || ''));
  if (!fmt.ok) return NextResponse.json({ error: 'invalid_email', reason: fmt.reason }, { status: 400 });
  const password = String(body.password || '');
  const fullName = String(body.fullName || '').trim().slice(0, 80);
  if (password.length < 6) return NextResponse.json({ error: 'weak_password', reason: 'Password must be at least 6 characters.' }, { status: 400 });
  if (fullName.length < 2) return NextResponse.json({ error: 'name_required', reason: 'Please enter your full name.' }, { status: 400 });
  if ((await domainReceivesMail(fmt.domain)) === false) {
    return NextResponse.json({ error: 'invalid_email', reason: `We couldn’t find a mail server for ${fmt.domain}. Please check your email.` }, { status: 400 });
  }

  try {
    const existing = await findUser(admin, fmt.email);
    if (existing?.confirmed) return NextResponse.json({ status: 'exists' });

    if (!existing) {
      const { error } = await admin.auth.admin.createUser({
        email: fmt.email,
        password,
        email_confirm: false, // stays unconfirmed until the code is entered
        user_metadata: { full_name: fullName },
      });
      if (error) {
        const msg = error.message || '';
        if (/real email|check_violation|database error/i.test(msg)) {
          return NextResponse.json({ error: 'invalid_email', reason: 'Please use your real email address.' }, { status: 400 });
        }
        if (/already/i.test(msg)) return NextResponse.json({ status: 'exists' });
        console.error('[auth/signup] createUser', msg);
        return NextResponse.json({ error: 'failed', reason: 'Could not create your account. Please try again.' }, { status: 500 });
      }
    }
    // New, or signed up before but never confirmed: send a code (the password is set when they confirm).
    const sent = await issueCode(admin, fmt.email);
    if (!sent.ok && sent.reason === 'too_many') {
      return NextResponse.json({ error: 'too_many', reason: 'Too many codes sent. Please try again in an hour.' }, { status: 429 });
    }
    return NextResponse.json({ status: 'verify', retryIn: !sent.ok && sent.reason === 'too_soon' ? sent.retryIn : 45 });
  } catch (e) {
    console.error('[auth/signup]', (e as Error).message);
    return NextResponse.json({ error: 'failed', reason: 'We couldn’t send the code just now. Please try again.' }, { status: 500 });
  }
}
