/**
 * 4-digit email confirmation codes. Server-only; uses the service-role client.
 * Codes are stored hashed, expire after 10 minutes and allow 5 wrong tries.
 * Sending is limited to one email per 45 seconds and 5 per hour per address.
 */
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { sendCodeEmail } from './mailer';

export const OTP_LENGTH = 4;
const TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const RESEND_GAP_MS = 45_000;
const MAX_SENDS_PER_HOUR = 5;

function secret() {
  const s = process.env.OTP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!s) throw new Error('OTP secret is not configured');
  return s;
}

function hashCode(email: string, code: string) {
  return createHmac('sha256', secret()).update(`${email.toLowerCase()}:${code}`).digest('hex');
}

export type SendResult = { ok: true } | { ok: false; reason: 'too_soon'; retryIn: number } | { ok: false; reason: 'too_many' };

export async function issueCode(admin: SupabaseClient, email: string): Promise<SendResult> {
  const now = Date.now();
  const { data: row } = await admin.from('email_otps').select('*').eq('email', email).maybeSingle();

  let sends = 1;
  let windowStart = new Date(now).toISOString();
  if (row) {
    const since = now - new Date(row.last_sent_at).getTime();
    if (since < RESEND_GAP_MS) return { ok: false, reason: 'too_soon', retryIn: Math.ceil((RESEND_GAP_MS - since) / 1000) };
    const inWindow = now - new Date(row.window_started_at).getTime() < 3600_000;
    if (inWindow && row.sends_in_window >= MAX_SENDS_PER_HOUR) return { ok: false, reason: 'too_many' };
    if (inWindow) {
      sends = row.sends_in_window + 1;
      windowStart = row.window_started_at;
    }
  }

  const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
  const { error } = await admin.from('email_otps').upsert({
    email,
    code_hash: hashCode(email, code),
    expires_at: new Date(now + TTL_MS).toISOString(),
    attempts: 0,
    last_sent_at: new Date(now).toISOString(),
    sends_in_window: sends,
    window_started_at: windowStart,
  });
  if (error) throw new Error(`email_otps upsert failed: ${error.message}`);
  await sendCodeEmail(email, code);
  return { ok: true };
}

export type CheckResult = { ok: true } | { ok: false; reason: 'invalid' | 'expired' | 'locked' };

export async function checkCode(admin: SupabaseClient, email: string, code: string): Promise<CheckResult> {
  const { data: row } = await admin.from('email_otps').select('*').eq('email', email).maybeSingle();
  if (!row) return { ok: false, reason: 'expired' };
  if (new Date(row.expires_at).getTime() < Date.now()) return { ok: false, reason: 'expired' };
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: 'locked' };

  const a = Buffer.from(hashCode(email, code));
  const b = Buffer.from(row.code_hash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await admin.from('email_otps').update({ attempts: row.attempts + 1 }).eq('email', email);
    return { ok: false, reason: row.attempts + 1 >= MAX_ATTEMPTS ? 'locked' : 'invalid' };
  }
  await admin.from('email_otps').delete().eq('email', email);
  return { ok: true };
}

export async function findUser(admin: SupabaseClient, email: string): Promise<{ id: string; confirmed: boolean } | null> {
  const { data, error } = await admin.rpc('auth_user_by_email', { p_email: email });
  if (error) throw new Error(`auth_user_by_email failed: ${error.message}`);
  return (data?.[0] as { id: string; confirmed: boolean } | undefined) ?? null;
}
