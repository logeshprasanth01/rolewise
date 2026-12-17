import { SITE_URL } from './site';

/**
 * Where Supabase sends people back after Google, LinkedIn or an email link.
 * Production always uses the public address (rolewise-dash.vercel.app), never a team or
 * deployment URL, because those are behind Vercel's login. Local dev and previews keep
 * their own address so they can be tested.
 */
export function authRedirectUrl(path = '/auth/callback'): string {
  if (typeof window === 'undefined') return `${SITE_URL}${path}`;
  const { hostname, origin } = window.location;
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  const isPreview = process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview';
  return `${isLocal || isPreview ? origin : SITE_URL}${path}`;
}
