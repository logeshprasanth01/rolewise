import { NextRequest, NextResponse } from 'next/server';
import { checkEmailFormat } from '@/lib/email-check';
import { checkCode, findUser, OTP_LENGTH } from '@/lib/otp/codes';
import { serviceClient } from '@/lib/rowi/server-clients';
import { clientIp, rateLimited } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REASONS = {
  invalid: 'That code isn’t right. Please check the email and try again.',
  expired: 'That code has expired. Tap Resend code to get a new one.',
  locked: 'Too many wrong tries. Tap Resend code to get a new one.',
} as const;

/**
 * POST { email, code, password? } — confirms the account when the code matches.
 * The optional password is set at the same moment (the code proves the inbox is theirs).
 * The browser then signs in with the password.
 */
export async function POST(req: NextRequest) {
  if (rateLimited(`verify:${clientIp(req.headers)}`, 20, 10 * 60_000)) {
    return NextResponse.json({ ok: false, reason: 'Too many tries. Please wait a few minutes.' }, { status: 429 });
  }
  const admin = serviceClient();
  if (!admin) return NextResponse.json({ ok: false, reason: 'Confirmation is unavailable right now.' }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as { email?: string; code?: string; password?: string };
  const fmt = checkEmailFormat(String(body.email || ''));
  const code = String(body.code || '').replace(/\D/g, '');
  if (!fmt.ok || code.length !== OTP_LENGTH) return NextResponse.json({ ok: false, reason: REASONS.invalid }, { status: 400 });

  try {
    const user = await findUser(admin, fmt.email);
    if (!user) return NextResponse.json({ ok: false, reason: REASONS.expired }, { status: 400 });
    if (user.confirmed) return NextResponse.json({ ok: true, alreadyConfirmed: true });

    const result = await checkCode(admin, fmt.email, code);
    if (!result.ok) return NextResponse.json({ ok: false, reason: REASONS[result.reason] }, { status: 400 });

    const password = String(body.password || '');
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      email_confirm: true,
      ...(password.length >= 6 ? { password } : {}),
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[auth/verify-code]', (e as Error).message);
    return NextResponse.json({ ok: false, reason: 'Could not confirm your email. Please try again.' }, { status: 500 });
  }
}
