import { NextRequest, NextResponse } from 'next/server';
import { promises as dns } from 'dns';
import { checkEmailFormat } from '@/lib/email-check';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const cache = new Map<string, { ok: boolean; at: number }>();

/** True when the domain publishes mail servers (MX). A domain without them can't receive email. */
async function domainReceivesMail(domain: string): Promise<boolean | null> {
  const hit = cache.get(domain);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.ok;
  try {
    const mx = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000)),
    ]);
    // A "null MX" (single record with exchange ".") means the domain explicitly accepts no mail.
    const ok = mx.some((r) => r.exchange && r.exchange !== '.');
    cache.set(domain, { ok, at: Date.now() });
    return ok;
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'ENOTFOUND' || code === 'ENODATA') {
      cache.set(domain, { ok: false, at: Date.now() });
      return false;
    }
    return null; // DNS hiccup: don't block a real person; the confirmation code still verifies them
  }
}

/** POST { email } → { ok: true } | { ok: false, reason, suggestion? } */
export async function POST(req: NextRequest) {
  const { email } = (await req.json().catch(() => ({}))) as { email?: string };
  const fmt = checkEmailFormat(String(email || ''));
  if (!fmt.ok) return NextResponse.json(fmt);
  const receives = await domainReceivesMail(fmt.domain);
  if (receives === false) {
    return NextResponse.json({ ok: false, reason: `We couldn’t find a mail server for ${fmt.domain}. Please check your email address.` });
  }
  return NextResponse.json({ ok: true });
}
