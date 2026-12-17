/** Server-only: does this domain publish mail servers (MX)? */
import { promises as dns } from 'dns';

const cache = new Map<string, { ok: boolean; at: number }>();

/** True when the domain publishes mail servers (MX). A domain without them can't receive email. */
export async function domainReceivesMail(domain: string): Promise<boolean | null> {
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

