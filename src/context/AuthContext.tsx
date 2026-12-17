'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase/client';
import { syncUserProfile } from '@/services/api';
import { authRedirectUrl } from '@/lib/auth-redirect';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  userName: string;
  signIn: (email: string, password?: string) => Promise<{ data?: { user?: User | null; session?: Session | null } | null; error: Error | null }>;
  signUp: (email: string, password?: string, fullName?: string) => Promise<{ data?: { user?: User | null; session?: Session | null } | null; error: Error | null }>;
  signOut: () => Promise<void>;
  startSignUp: (email: string, password: string, fullName: string) => Promise<SignUpOutcome>;
  verifyEmailCode: (email: string, code: string, password?: string) => Promise<{ error: Error | null }>;
  resendConfirmation: (email: string) => Promise<{ error: Error | null; retryIn?: number; method?: 'code' | 'link' }>;
  updateProfile: (updates: { fullName?: string; email?: string; avatarUrl?: string | null }) => Promise<{ user?: User | null; error: Error | null }>;
  openAuthModal: (mode?: 'signin' | 'signup' | unknown) => void;
  closeAuthModal: () => void;
  isAuthModalOpen: boolean;
  authModalMode: 'signin' | 'signup';
  setAuthModalMode: (mode: 'signin' | 'signup') => void;
}

export type SignUpOutcome =
  | { status: 'verify'; retryIn: number; method: 'code' | 'link' }
  | { status: 'exists' }
  | { status: 'signed_in' }
  | { status: 'error'; message: string };

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { res, data };
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');

  useEffect(() => {
    const supabase = getSupabaseClient();

    // 1. Check active Supabase session
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!error && data?.session?.access_token) {
          setSession(data.session);
          setUser(data.session.user);
          if (data.session.user) {
            syncUserProfile(data.session.user).catch((err) => {
              console.warn('[Rolewise] getSession profile sync notice:', err);
            });
          }
          if (typeof window !== 'undefined') {
            localStorage.removeItem('rolewise_demo_user');
          }
        } else {
          setSession(null);
          setUser(null);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.warn('[Rolewise] getSession notice:', err);
        setIsLoading(false);
      });

    // 2. Listen to real Supabase auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (currentSession?.access_token) {
        setSession(currentSession);
        setUser(currentSession.user ?? null);
        if (currentSession.user && (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION')) {
          syncUserProfile(currentSession.user).catch((err) => {
            console.warn('[Rolewise] onAuthStateChange profile sync notice:', err);
          });
        }
        if (typeof window !== 'undefined') {
          localStorage.removeItem('rolewise_demo_user');
        }
      } else {
        setSession(null);
        setUser(null);
      }
      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password?: string) => {
    const supabase = getSupabaseClient();
    try {
      if (password) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        return { data, error };
      } else {
        const { data, error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: authRedirectUrl(),
          },
        });
        return { data, error };
      }
    } catch (err: unknown) {
      return { error: err as Error };
    }
  };

  const signUp = async (email: string, password?: string, fullName?: string) => {
    const supabase = getSupabaseClient();
    // Never fall back to a shared default password.
    if (!password || password.length < 6) {
      return { error: new Error('Password must be at least 6 characters.') };
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: password ?? '',
        options: {
          // The confirmation email links back to the public site, never a protected Vercel URL.
          emailRedirectTo: authRedirectUrl(),
          data: {
            full_name: fullName || 'User',
          },
        },
      });

      // Create the profile only once the email is confirmed and a session exists.
      if (data?.user && data.session) {
        try {
          await syncUserProfile(data.user);
        } catch (profileErr: unknown) {
          console.warn('[Rolewise] Profile sync notice:', profileErr);
        }
      }

      return { data, error };
    } catch (err: unknown) {
      return { error: err as Error };
    }
  };

  const updateProfile = async (updates: { fullName?: string; email?: string; avatarUrl?: string | null }) => {
    const supabase = getSupabaseClient();
    try {
      const currentMetadata = (user?.user_metadata || {}) as Record<string, unknown>;
      const nextMetadata = {
        ...currentMetadata,
        ...(updates.fullName !== undefined ? { full_name: updates.fullName } : {}),
        ...(updates.avatarUrl !== undefined ? { avatar_url: updates.avatarUrl } : {}),
      };

      const authUpdate: { data: { user: User | null }; error: Error | null } = await supabase.auth.updateUser({
        ...(updates.email && updates.email !== user?.email ? { email: updates.email } : {}),
        data: nextMetadata,
      });

      if (authUpdate.error) return { error: authUpdate.error };

      if (authUpdate.data?.user) {
        setUser(authUpdate.data.user);
        setSession((current) => current ? { ...current, user: authUpdate.data.user! } : current);
        await syncUserProfile(authUpdate.data.user).catch(() => undefined);
      }

      return { user: authUpdate.data?.user || null, error: null };
    } catch (err) {
      return { error: err instanceof Error ? err : new Error('Could not update profile.') };
    }
  };

  /**
   * Sign-up with Rolewise's own 4-digit email code. Falls back to Supabase's own confirmation email
   * when the email service isn't set up yet.
   */
  const startSignUp = async (email: string, password: string, fullName: string): Promise<SignUpOutcome> => {
    try {
      const { res, data } = await postJson('/api/auth/signup', { email, password, fullName });
      if (res.status === 503 && data.error === 'mail_not_configured') {
        const { data: sb, error } = await signUp(email, password, fullName);
        if (error) return { status: 'error', message: error.message || 'Could not create account.' };
        if (sb?.user && sb.user.identities?.length === 0) return { status: 'exists' };
        if (sb?.session) return { status: 'signed_in' };
        return { status: 'verify', retryIn: 45, method: 'link' };
      }
      if (data.status === 'verify') return { status: 'verify', retryIn: Number(data.retryIn) || 45, method: 'code' };
      if (data.status === 'exists') return { status: 'exists' };
      return { status: 'error', message: String(data.reason || 'Could not create account. Please try again.') };
    } catch {
      return { status: 'error', message: 'Network error. Please check your connection and try again.' };
    }
  };

  /** Confirms the account with the emailed code, then signs in with the password. */
  const verifyEmailCode = async (email: string, code: string, password?: string) => {
    const supabase = getSupabaseClient();
    try {
      const { res, data } = await postJson('/api/auth/verify-code', { email, code, password });
      if (!res.ok || !data.ok) return { error: new Error(String(data.reason || 'Could not confirm your email.')) };
      if (password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return { error };
      }
      return { error: null };
    } catch {
      return { error: new Error('Network error. Please try again.') };
    }
  };

  const resendConfirmation = async (email: string) => {
    try {
      const { res, data } = await postJson('/api/auth/send-code', { email });
      if (res.status === 503 && data.error === 'mail_not_configured') {
        const { error } = await getSupabaseClient().auth.resend({
          type: 'signup',
          email,
          options: { emailRedirectTo: authRedirectUrl() },
        });
        return { error: error ?? null, retryIn: 60, method: 'link' as const };
      }
      if (!res.ok || data.ok === false) {
        return { error: new Error(String(data.reason || 'Could not send the code.')), retryIn: Number(data.retryIn) || undefined };
      }
      return { error: null, retryIn: Number(data.retryIn) || 45, method: 'code' as const };
    } catch {
      return { error: new Error('Network error. Please try again.') };
    }
  };

  const signOut = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('rolewise_demo_user');
    }
    const supabase = getSupabaseClient();
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
    setUser(null);
    setSession(null);
  };

  // Determine user display name
  const userName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    '';

  const openAuthModal = (mode?: 'signin' | 'signup' | unknown) => {
    if (mode === 'signup' || mode === 'signin') {
      setAuthModalMode(mode);
    } else {
      setAuthModalMode('signin');
    }
    setIsAuthModalOpen(true);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        userName,
        signIn,
        signUp,
        signOut,
        startSignUp,
        verifyEmailCode,
        resendConfirmation,
        updateProfile,
        openAuthModal,
        closeAuthModal: () => setIsAuthModalOpen(false),
        isAuthModalOpen,
        authModalMode,
        setAuthModalMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
