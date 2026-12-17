import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://dktjtnjkrmrxvksjizwn.supabase.co';
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

/**
 * A Supabase client that acts as the caller. With a valid token, RLS lets it see only that
 * user's rows (plus shared knowledge); without one it is anonymous.
 */
export async function clientForRequest(authHeader: string | null): Promise<{ supabase: SupabaseClient; userId: string | null }> {
  const token = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  const supabase = createClient(URL_, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: token ? { Authorization: `Bearer ${token}` } : {} },
  });
  if (!token) return { supabase, userId: null };
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return { supabase: createClient(URL_, ANON, { auth: { persistSession: false } }), userId: null };
  return { supabase, userId: data.user.id };
}

/** Service-role client, used only to write the shared knowledge base. */
export function serviceClient(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (!key) return null;
  return createClient(URL_, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
