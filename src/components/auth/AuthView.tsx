'use client';

import React, { useEffect, useRef, useState } from 'react';
/* eslint-disable @next/next/no-img-element */
import {
  FileText,
  ListChecks,
  Mic,
  Target,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  MailCheck,
  Clock,
} from 'lucide-react';
import { authRedirectUrl } from '@/lib/auth-redirect';
import { OtpInput } from './OtpInput';

const OTP_DIGITS = 4;
import { checkEmailFormat } from '@/lib/email-check';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { Provider } from '@supabase/supabase-js';
import { useAuth } from '@/context/AuthContext';
import { playUiSound } from '@/lib/ui-sound';
import Link from 'next/link';
import { RolewiseLogo } from '@/components/brand/RolewiseLogo';
import { GlossyIcon } from '@/components/brand/GlossyIcon';

const RETURNING_KEY = 'rw-has-account';
const rememberReturning = () => {
  try {
    window.localStorage.setItem(RETURNING_KEY, '1');
  } catch {
    // storage unavailable
  }
};

export const AuthView: React.FC = () => {
  const { signIn, startSignUp, verifyEmailCode, resendConfirmation } = useAuth();
  // Set after sign-up (or a sign-in to an unconfirmed account): show the "check your inbox" step.
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [verifyMethod, setVerifyMethod] = useState<'code' | 'link'>('code');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeNotice, setCodeNotice] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = window.setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendIn]);

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const glowHostRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = glowHostRef.current;
    const glow = glowRef.current;
    if (!host || !glow) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = host.getBoundingClientRect();
        glow.style.setProperty('--gx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`);
        glow.style.setProperty('--gy', `${(((e.clientY - r.top) / r.height) * 100).toFixed(2)}%`);
        glow.dataset.active = 'true';
      });
    };
    const onLeave = () => {
      glow.dataset.active = 'false';
    };
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    };
  }, []);
  // Read ?mode=signup after hydration so server and client render the same first frame.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const asked = new URLSearchParams(window.location.search).get('mode');
      if (asked === 'signup' || asked === 'signin') {
        setMode(asked);
        return;
      }
      // First-time visitors start on sign up; people who have signed in on this browser before start on sign in.
      let returning = false;
      try {
        returning = window.localStorage.getItem(RETURNING_KEY) === '1';
      } catch {
        // storage unavailable
      }
      setMode(returning ? 'signin' : 'signup');
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const err = params.get('error');
      const errDesc = params.get('error_description');

      if (err) {
        if (
          err === 'access_denied' ||
          errDesc?.toLowerCase().includes('user denied') ||
          errDesc?.toLowerCase().includes('cancel')
        ) {
          return 'Sign-in was cancelled. Please try again when ready.';
        } else if (err === 'link_expired') {
          return 'That confirmation link has expired or was already used. Sign in to get a new one.';
        } else if (err === 'google_failed') {
          return 'Google sign-in could not be completed. Please try again.';
        } else if (err === 'linkedin_failed') {
          return 'LinkedIn sign-in could not be completed. Please try again.';
        } else {
          return 'Sign-in could not be completed. Please try again.';
        }
      }
    } catch {
      // Ignore URL parsing errors
    }
    return null;
  });
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const fmt = checkEmailFormat(email);
    if (!fmt.ok) {
      setErrorMessage(fmt.reason);
      if (fmt.suggestion) setEmail(fmt.suggestion);
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!password || password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);

    try {
      if (mode === 'signin') {
        const { error } = await signIn(fmt.email, password);
        if (error && /not confirmed/i.test(error.message || '')) {
          // Account exists but was never confirmed: send a fresh code and open the code step.
          const sent = await resendConfirmation(fmt.email);
          openVerify(fmt.email, sent.method ?? 'code', sent.retryIn ?? 45);
          setCodeNotice(sent.error ? null : 'Confirm your email to sign in. We just sent you a new code.');
        } else if (error) {
          setErrorMessage(error.message || 'Invalid login credentials. Please check your email and password.');
        } else {
          rememberReturning();
          setSuccessMessage('Signed in successfully! Entering workspace...');
          playUiSound('success');
        }
      } else {
        const result = await startSignUp(fmt.email, password, fullName.trim());
        if (result.status === 'verify') {
          openVerify(fmt.email, result.method, result.retryIn);
          playUiSound('success');
        } else if (result.status === 'exists') {
          setErrorMessage('An account with this email already exists. Please sign in instead.');
          setMode('signin');
        } else if (result.status === 'signed_in') {
          rememberReturning();
          setSuccessMessage('Account created! Entering workspace...');
          playUiSound('success');
        } else {
          setErrorMessage(result.message);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred during authentication.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  function openVerify(address: string, method: 'code' | 'link', retryIn: number) {
    setVerifyEmail(address);
    setVerifyMethod(method);
    setResendIn(retryIn);
    setCode('');
    setCodeError(null);
    setCodeNotice(null);
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function closeVerify() {
    setVerifyEmail(null);
    setCode('');
    setCodeError(null);
    setCodeNotice(null);
  }

  const submitCode = async (value: string) => {
    if (!verifyEmail || isLoading) return;
    if (value.length < OTP_DIGITS) {
      setCodeError(`Enter all ${OTP_DIGITS} digits from the email.`);
      return;
    }
    setIsLoading(true);
    setCodeError(null);
    const { error } = await verifyEmailCode(verifyEmail, value, password || undefined);
    setIsLoading(false);
    if (error) {
      setCodeError(error.message || 'Could not confirm your email. Please try again.');
      setCode('');
      return;
    }
    rememberReturning();
    setCodeNotice('Email confirmed. Taking you in...');
    playUiSound('success');
  };

  const handleResend = async () => {
    if (!verifyEmail || resendIn > 0) return;
    setCodeError(null);
    const { error, retryIn, method } = await resendConfirmation(verifyEmail);
    if (retryIn) setResendIn(retryIn);
    if (method) setVerifyMethod(method);
    if (error) {
      setCodeError(error.message || 'Could not send a new code.');
      return;
    }
    setCode('');
    setCodeNotice(method === 'link' ? 'New email sent.' : 'New code sent. Check your inbox.');
  };

  const [socialLoading, setSocialLoading] = useState<'Google' | 'LinkedIn' | null>(null);

  const handleSocialAuth = async (provider: 'Google' | 'LinkedIn') => {
    rememberReturning();
    if (socialLoading || isLoading) return;
    setSocialLoading(provider);
    setErrorMessage(null);
    setSuccessMessage(null);

    // Always the public site (never a Vercel-protected URL), so new users don't hit Vercel's login.
    const callbackUrl = authRedirectUrl();

    try {
      const supabase = getSupabaseClient();
      let error: { message: string } | null = null;

      if (provider === 'Google') {
        const res = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: callbackUrl,
          },
        });
        error = res.error;
      } else {
        // LinkedIn OpenID Connect (primary)
        const res = await supabase.auth.signInWithOAuth({
          provider: 'linkedin_oidc',
          options: {
            redirectTo: callbackUrl,
          },
        });
        error = res.error;

        // Fallback to legacy 'linkedin' provider if 'linkedin_oidc' is unconfigured
        if (
          error &&
          (error.message.toLowerCase().includes('not enabled') ||
            error.message.toLowerCase().includes('unsupported provider'))
        ) {
          const fallbackRes = await supabase.auth.signInWithOAuth({
            provider: 'linkedin' as Provider,
            options: {
              redirectTo: callbackUrl,
            },
          });
          if (!fallbackRes.error) {
            error = null;
          } else {
            error = fallbackRes.error;
          }
        }
      }

      if (error) {
        console.error(`[Rolewise] ${provider} OAuth error:`, error.message);
        const isNotEnabled =
          error.message.toLowerCase().includes('not enabled') ||
          error.message.toLowerCase().includes('unsupported provider') ||
          error.message.toLowerCase().includes('invalid provider');

        if (isNotEnabled) {
          setErrorMessage(
            `${provider} sign-in is not enabled in your Supabase project. Please configure ${provider} provider in the Supabase dashboard.`
          );
        } else {
          setErrorMessage(`${provider} sign-in could not be completed. Please try again.`);
        }
        setSocialLoading(null);
      }
    } catch (err: unknown) {
      console.error(`[Rolewise] ${provider} OAuth exception:`, err);
      setErrorMessage(`${provider} sign-in could not be completed. Please try again.`);
      setSocialLoading(null);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#FAF8F4]">
      {/* LEFT VISUAL PANEL: white, with the hero photo and glossy icons; a light yellow glow follows the pointer */}
      <div
        ref={glowHostRef}
        className="relative hidden w-full flex-col overflow-hidden border-r border-[#E6E0D7] bg-white p-10 lg:flex lg:w-[50%] xl:p-14"
      >
        <div ref={glowRef} className="rwa-glow" aria-hidden />

        <Link href="/welcome" aria-label="Rolewise home" className="relative z-10 block w-[150px]">
          <RolewiseLogo />
        </Link>

        <div className="relative z-10 my-auto pt-10">
          <div className="relative mx-auto w-full max-w-[560px]">
            <div className="overflow-hidden rounded-[28px] border border-[#E6E0D7] bg-[#FAF8F4] shadow-[0_30px_60px_-30px_rgba(26,23,20,0.35)]">
              <img
                src="https://images.unsplash.com/photo-1573497620053-ea5300f94f21?auto=format&fit=crop&w=1200&q=80"
                alt=""
                aria-hidden
                className="block aspect-[16/11] w-full object-cover"
              />
            </div>
            <div className="pointer-events-none absolute -left-8 top-[30%] rwl-float" aria-hidden>
              <GlossyIcon icon={FileText} tone="yellow" shape="hex" size={76} className="rw-tilt-l" />
            </div>
            <div className="pointer-events-none absolute -right-6 -top-8 rwl-float rwl-float-b" aria-hidden>
              <GlossyIcon icon={Target} tone="coral" shape="squircle" size={64} className="rw-tilt-r" />
            </div>
            <div className="pointer-events-none absolute -right-8 top-[48%] rwl-float rwl-float-c" aria-hidden>
              <GlossyIcon icon={Mic} tone="ink" shape="hex" size={70} />
            </div>
            <div className="pointer-events-none absolute left-[38%] -top-10 rwl-float rwl-float-c" aria-hidden>
              <GlossyIcon icon={ListChecks} tone="green" shape="squircle" size={56} className="rw-tilt-r" />
            </div>
          </div>

          <p className="mx-auto mt-12 max-w-[560px] text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#1A1714] [text-wrap:balance]">
            Prepare for the role, not just the interview.
          </p>
          <p className="mx-auto mt-2 max-w-[560px] text-[15px] text-[#5E554B]">Free during early access.</p>
        </div>
      </div>

      {/* RIGHT AUTH FORM SURFACE */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-[420px] space-y-7">
          <Link href="/welcome" aria-label="Rolewise home" className="block w-[140px] lg:hidden">
            <RolewiseLogo />
          </Link>
          {!verifyEmail && (
          <>
          {/* Header */}
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1A1714] tracking-tight">
              {mode === 'signin' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="text-sm text-[#6B6259]">
              {mode === 'signin'
                ? 'Sign in to continue preparing.'
                : 'Paste a job description and see what to prepare, then practise the interview out loud. Free during early access.'}
            </p>
          </div>

          {/* Error / Success Banners */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-[#FFF0ED] border border-[#F6D8D1] text-xs sm:text-sm text-[#D97968] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3.5 rounded-xl bg-[#EEF7F0] border border-[#DDEEDF] text-xs sm:text-sm text-[#6FA77F] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          </>
          )}

          {verifyEmail ? (
            <section aria-labelledby="rw-verify-title" className="space-y-7">
              <div className="space-y-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF4CC]">
                  {verifyMethod === 'code' ? (
                    <ShieldCheck className="h-7 w-7 text-[#1A1714]" aria-hidden />
                  ) : (
                    <MailCheck className="h-7 w-7 text-[#1A1714]" aria-hidden />
                  )}
                </div>
                <div className="space-y-2">
                  <h2 id="rw-verify-title" className="text-2xl sm:text-3xl font-bold text-[#1A1714] tracking-tight">
                    {verifyMethod === 'code' ? 'Enter your code' : 'Confirm your email'}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#6B6259]">
                    {verifyMethod === 'code' ? `We sent a ${OTP_DIGITS}-digit code to` : 'We sent a confirmation link to'}
                    <span className="block font-semibold text-[#1A1714] [overflow-wrap:anywhere]">{verifyEmail}</span>
                    <button
                      type="button"
                      onClick={closeVerify}
                      className="font-semibold text-[#1A1714] underline underline-offset-2 hover:text-[#3B342D]"
                    >
                      Change email
                    </button>
                  </p>
                </div>
              </div>

              {verifyMethod === 'code' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitCode(code);
                  }}
                  className="space-y-5"
                >
                  <div className="space-y-2.5">
                    <OtpInput
                      length={OTP_DIGITS}
                      value={code}
                      onChange={(v) => {
                        setCode(v);
                        if (codeError) setCodeError(null);
                      }}
                      onComplete={(v) => void submitCode(v)}
                      error={Boolean(codeError)}
                      disabled={isLoading}
                    />
                    <div aria-live="polite" className="min-h-[20px]">
                      {codeError ? (
                        <p className="flex items-start gap-1.5 text-[13px] text-[#A4493A]">
                          <AlertCircle className="mt-[2px] h-3.5 w-3.5 shrink-0" aria-hidden />
                          {codeError}
                        </p>
                      ) : codeNotice ? (
                        <p className="flex items-start gap-1.5 text-[13px] text-[#3F7A52]">
                          <CheckCircle2 className="mt-[2px] h-3.5 w-3.5 shrink-0" aria-hidden />
                          {codeNotice}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <button
                    data-ui-sound="click"
                    type="submit"
                    disabled={isLoading || code.length < OTP_DIGITS}
                    className="w-full touch-target h-12 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-sm font-semibold transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                        Verifying...
                      </>
                    ) : (
                      'Verify and continue'
                    )}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <ol className="space-y-3 rounded-2xl border border-[#E6E0D7] bg-white p-4 text-sm text-[#3B342D]">
                    {['Open the email from Rolewise', 'Tap “Confirm email address”', 'Come back here and sign in'].map((step, i) => (
                      <li key={step} className="flex items-center gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF4CC] text-xs font-bold text-[#1A1714]">
                          {i + 1}
                        </span>
                        {step}
                      </li>
                    ))}
                  </ol>
                  {codeNotice && (
                    <p className="flex items-start gap-1.5 text-[13px] text-[#3F7A52]" aria-live="polite">
                      <CheckCircle2 className="mt-[2px] h-3.5 w-3.5 shrink-0" aria-hidden />
                      {codeNotice}
                    </p>
                  )}
                  {codeError && (
                    <p className="flex items-start gap-1.5 text-[13px] text-[#A4493A]" aria-live="polite">
                      <AlertCircle className="mt-[2px] h-3.5 w-3.5 shrink-0" aria-hidden />
                      {codeError}
                    </p>
                  )}
                  <button
                    data-ui-sound="click"
                    type="button"
                    onClick={() => {
                      const address = verifyEmail;
                      closeVerify();
                      setEmail(address);
                      setMode('signin');
                      setSuccessMessage('Confirmed your email? Sign in with your password.');
                    }}
                    className="w-full touch-target h-12 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-sm font-semibold transition-all shadow-sm cursor-pointer"
                  >
                    I’ve confirmed, sign me in
                  </button>
                </div>
              )}

              <div className="space-y-3 border-t border-[#E6E0D7] pt-5 text-center">
                <p className="text-sm text-[#6B6259]">
                  Didn’t get it?{' '}
                  {resendIn > 0 ? (
                    <span className="font-medium text-[#9A9086]">
                      Resend in 0:{String(resendIn).padStart(2, '0')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleResend()}
                      className="font-semibold text-[#1A1714] underline underline-offset-2 hover:text-[#3B342D]"
                    >
                      {verifyMethod === 'code' ? 'Resend code' : 'Resend email'}
                    </button>
                  )}
                </p>
                <p className="text-xs leading-relaxed text-[#9A9086]">
                  <Clock className="mr-1 inline-block h-3.5 w-3.5 -translate-y-px align-middle" aria-hidden />
                  {verifyMethod === 'code' ? 'The code expires in 10 minutes. ' : ''}Check spam or promotions too.
                </p>
              </div>
            </section>
          ) : (
          <>
          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1A1714]">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#6B6259] absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" aria-hidden />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Alex Morgan"
                    className="rw-input w-full pl-10 pr-3.5 py-3 rounded-xl border border-[#E6E0D7] text-sm text-[#1A1714] placeholder:text-[#9A9086] focus:outline-none focus:ring-2 focus:ring-[#1A1714]/20 focus:border-[#1A1714] transition-all bg-white"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1A1714]">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6B6259] absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" aria-hidden />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="rw-input w-full pl-10 pr-3.5 py-3 rounded-xl border border-[#E6E0D7] text-sm text-[#1A1714] placeholder:text-[#9A9086] focus:outline-none focus:ring-2 focus:ring-[#1A1714]/20 focus:border-[#1A1714] transition-all bg-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#1A1714]">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B6259] absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" aria-hidden />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="rw-input w-full pl-10 pr-11 py-3 rounded-xl border border-[#E6E0D7] text-sm text-[#1A1714] placeholder:text-[#9A9086] focus:outline-none focus:ring-2 focus:ring-[#1A1714]/20 focus:border-[#1A1714] transition-all bg-white"
                />
                <button data-ui-sound="click"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6B6259] hover:text-[#1A1714] transition-colors p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember me & Forgot Password */}
            {mode === 'signin' && (
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 text-[#6B6259] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rw-input w-4 h-4 rounded text-[#1A1714] border-[#E6E0D7] focus:ring-[#1A1714]"
                  />
                  <span>Remember me</span>
                </label>
                <button data-ui-sound="click"
                  type="button"
                  onClick={() => {
                    setErrorMessage('Password reset instructions will be sent to your email.');
                  }}
                  className="text-[#1A1714] hover:underline font-medium"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {/* Primary Action Button */}
            <div className="pt-2">
              <button data-ui-sound="click"
                type="submit"
                disabled={isLoading}
                className="w-full touch-target h-12 rounded-xl bg-[#FFD84D] hover:bg-[#E7C43E] text-[#1A1714] text-sm font-semibold transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isLoading ? (
                  <span>Processing...</span>
                ) : (
                  <span>{mode === 'signin' ? 'Login' : 'Create Account'}</span>
                )}
              </button>
            </div>
          </form>

          {/* Social Separator */}
          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-[#E6E0D7]" />
            <span className="absolute bg-[#FAF8F4] px-3 text-xs text-[#6B6259]">or</span>
          </div>

          {/* Social Auth Actions */}
          <div className="space-y-2.5">
            <button data-ui-sound="click"
              type="button"
              onClick={() => handleSocialAuth('Google')}
              disabled={isLoading || socialLoading !== null}
              className="w-full touch-target h-11 rounded-xl bg-white border border-[#E6E0D7] hover:bg-[#FFFFFF] text-xs sm:text-sm font-medium text-[#1A1714] transition-all flex items-center justify-center gap-2.5 shadow-2xs disabled:opacity-60 cursor-pointer"
            >
              {socialLoading === 'Google' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#6B6259]" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <button data-ui-sound="click"
              type="button"
              onClick={() => handleSocialAuth('LinkedIn')}
              disabled={isLoading || socialLoading !== null}
              className="w-full touch-target h-11 rounded-xl bg-white border border-[#E6E0D7] hover:bg-[#FFFFFF] text-xs sm:text-sm font-medium text-[#1A1714] transition-all flex items-center justify-center gap-2.5 shadow-2xs disabled:opacity-60 cursor-pointer"
            >
              {socialLoading === 'LinkedIn' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#0A66C2]" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 fill-[#0A66C2]" viewBox="0 0 24 24">
                    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                  </svg>
                  <span>Continue with LinkedIn</span>
                </>
              )}
            </button>
          </div>

          {/* Toggle Sign In / Create Account */}
          <div className="text-center text-xs text-[#6B6259]">
            {mode === 'signin' ? (
              <p>
                Don&apos;t have an account?{' '}
                <button data-ui-sound="click"
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMessage(null);
                  }}
                  className="text-[#1A1714] font-semibold hover:underline"
                >
                  Sign up
                </button>
              </p>
            ) : (
              <p>
                Already have an account?{' '}
                <button data-ui-sound="click"
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMessage(null);
                  }}
                  className="text-[#1A1714] font-semibold hover:underline"
                >
                  Sign in
                </button>
              </p>
            )}
          </div>

          </>
          )}

          {/* Terms Notice */}
          <p className="text-[11px] text-[#9A9086] text-center leading-relaxed">
            By continuing, you agree to our{' '}
            <Link href="/terms" className="underline underline-offset-2 hover:text-[#1A1714]">Terms</Link> and{' '}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-[#1A1714]">Privacy</Link>.
          </p>
        </div>
      </div>
    </div>
  );
};
