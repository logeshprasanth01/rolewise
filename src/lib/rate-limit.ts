/** Small per-instance rate limiter: at most `max` hits per `windowMs` for a key. */
const buckets = new Map<string, number[]>();
export function rateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  buckets.set(key, list);
  return list.length > max;
}
export const clientIp = (h: Headers) => h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
