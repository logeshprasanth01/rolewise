import { NextRequest, NextResponse } from 'next/server';
import { checkEmailFormat } from '@/lib/email-check';
import { domainReceivesMail } from '@/lib/email-mx';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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
