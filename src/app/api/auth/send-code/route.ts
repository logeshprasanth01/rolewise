import { NextRequest, NextResponse } from 'next/server';
import { checkEmailFormat } from '@/lib/email-check';
import { findUser, issueCode } from '@/lib/otp/codes';
import { mailConfigured } from '@/lib/otp/mailer';
import { serviceClient } from '@/lib/rowi/server-clients';
import { clientIp, rateLimited } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST { email } — (re)sends a code to an unconfirmed account. Never reveals whether an account exists. */
export async function POST(req: NextRequest) {
  if (rateLimited(`sendcode:${clientIp(req.headers)}`, 10, 10 * 60_000)) {
    return NextResponse.json({ ok: false, reason: 'Too many requests. Please wait a few minutes.' }, { status: 429 });
  }
  const admin = serviceClient();
  if (!admin || !mailConfigured()) return NextResponse.json({ error: 'mail_not_configured' }, { status: 503 });
  const { email } = (await req.json().catch(() => ({}))) as { email?: string };
  const fmt = checkEmailFormat(String(email || ''));
  if (!fmt.ok) return NextResponse.json({ ok: true, retryIn: 45 });
  try {
    const user = await findUser(admin, fmt.email);
    if (!user || user.confirmed) return NextResponse.json({ ok: true, retryIn: 45 });
    const sent = await issueCode(admin, fmt.email);
    if (sent.ok) return NextResponse.json({ ok: true, retryIn: 45 });
    if (sent.reason === 'too_soon') return NextResponse.json({ ok: false, retryIn: sent.retryIn, reason: `Please wait ${sent.retryIn}s before asking for another code.` }, { status: 429 });
    return NextResponse.json({ ok: false, reason: 'Too many codes sent. Please try again in an hour.' }, { status: 429 });
  } catch (e) {
    console.error('[auth/send-code]', (e as Error).message);
    return NextResponse.json({ ok: false, reason: 'We couldn’t send the code just now. Please try again.' }, { status: 500 });
  }
}
