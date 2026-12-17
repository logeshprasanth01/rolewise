'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUp, BookOpen, Briefcase, Check, FileText, Search, Volume2, VolumeX, X } from 'lucide-react';
import { Mascot } from '@/components/brand/Mascot';
import { matchHelp, SUGGESTIONS, type HelpLink } from '@/lib/assistant-kb';
import { isMascotSoundOn, playMascotSound, setMascotSoundOn } from '@/lib/mascot-sound';
import { ROWI_OPEN_EVENT } from '@/lib/rowi-events';
import { useAuth } from '@/context/AuthContext';

type Source = { type: 'help' | 'guide' | 'resume' | 'job'; title: string; link: string | null };
type PendingAction = { tool: string; args: Record<string, string>; summary: string };
type ActionState = 'pending' | 'working' | 'done' | 'cancelled';

type ChatMsg = {
  role: 'user' | 'assistant';
  content: string;
  link?: HelpLink;
  offerTopics?: boolean;
  steps?: string[];
  sources?: Source[];
  action?: PendingAction;
  actionState?: ActionState;
};

const PERSONAL_SUGGESTIONS = [
  'Which job should I prepare for first?',
  'What are my biggest gaps for my latest job?',
  'Help me answer "tell me about yourself" using my resume',
  'Any follow-ups due this week?',
];

const SOURCE_ICON = { help: BookOpen, guide: BookOpen, resume: FileText, job: Briefcase } as const;

const GREETING: ChatMsg = {
  role: 'assistant',
  content: "Hi, I'm Rowi, your Rolewise prep buddy! Ask me anything about using Rolewise or getting ready for an interview.",
};

const FALLBACK =
  "I don't have a good answer for that yet, and I'd rather not guess. Here are things I can help with:";

export function MascotAssistant() {
  const pathname = usePathname() || '/';
  const { session } = useAuth();
  const token = session?.access_token;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>([GREETING]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [hint, setHint] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  // Public pages have no bottom nav; inside the app on small screens, sit above it.
  const isPublic = ['/welcome', '/auth', '/privacy', '/terms'].some((p) => pathname.startsWith(p));
  const offset = isPublic ? 'bottom-5' : 'bottom-[80px] lg:bottom-6';
  // Inside the app on phones, Rowi lives in the top bar (see AppShell) so the floating
  // launcher never covers buttons or fields; the chat panel still opens from here.
  const appMobileHidden = isPublic ? '' : 'max-lg:hidden';

  useEffect(() => {
    const id = requestAnimationFrame(() => setSoundOn(isMascotSoundOn()));
    let seen = false;
    try {
      seen = window.localStorage.getItem('rolewise-helper-hint') === '1';
    } catch {
      /* ignore */
    }
    // Show the greeting once per browser, and let it fade away on its own after a few seconds.
    let hideTimer: number | undefined;
    const t = seen
      ? undefined
      : window.setTimeout(() => {
          setHint(true);
          try {
            window.localStorage.setItem('rolewise-helper-hint', '1');
          } catch {
            /* ignore */
          }
          hideTimer = window.setTimeout(() => setHint(false), 9000);
        }, 4000);
    return () => {
      cancelAnimationFrame(id);
      if (t) window.clearTimeout(t);
      if (hideTimer) window.clearTimeout(hideTimer);
    };
  }, []);

  // Other parts of the page can open the chat (and ask a question) via openRowi().
  const askRef = useRef<(q: string) => void>(() => {});
  useEffect(() => {
    const onOpen = (e: Event) => {
      const q = (e as CustomEvent<{ question?: string }>).detail?.question;
      setHint(false);
      playMascotSound('open');
      setOpen(true);
      if (q) window.setTimeout(() => askRef.current(q), 250);
    };
    window.addEventListener(ROWI_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(ROWI_OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, busy]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const dismissHint = () => {
    setHint(false);
    try {
      window.localStorage.setItem('rolewise-helper-hint', '1');
    } catch {
      /* ignore */
    }
  };

  const toggle = () => {
    dismissHint();
    playMascotSound(open ? 'close' : 'open');
    setOpen(!open);
  };

  function close() {
    playMascotSound('close');
    setOpen(false);
    launcherRef.current?.focus();
  }

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setMascotSoundOn(next);
    if (next) playMascotSound('boop');
  };

  async function ask(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const history = [...msgs, { role: 'user' as const, content: q }];
    setMsgs(history);
    setInput('');
    setBusy(true);
    playMascotSound('send');

    const local = matchHelp(q);
    const turns = history.filter((m) => m !== GREETING).map(({ role, content }) => ({ role, content }));
    let reply: ChatMsg | null = null;

    // 1. Rowi agent: searches guides, the user's resume and jobs, and can propose tracker changes.
    try {
      const res = await fetch('/api/rowi/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ messages: turns, page: pathname }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          reply?: string;
          steps?: string[];
          sources?: Source[];
          pendingAction?: PendingAction | null;
        };
        if (data.reply) {
          reply = {
            role: 'assistant',
            content: data.reply,
            steps: data.steps,
            sources: data.sources,
            action: data.pendingAction ?? undefined,
            actionState: data.pendingAction ? 'pending' : undefined,
          };
        }
      }
    } catch {
      // fall through to the simple assistant
    }

    // 2. Simple assistant (no tools), if the agent is unavailable.
    if (!reply) {
      try {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: turns }),
        });
        if (res.ok) {
          const data = (await res.json()) as { reply?: string };
          if (data.reply) reply = { role: 'assistant', content: data.reply, link: local?.link };
        }
      } catch {
        // fall back to built-in help below
      }
    }
    if (!reply) {
      await new Promise((r) => setTimeout(r, 450)); // a beat so the reply doesn't feel abrupt
      reply = local
        ? { role: 'assistant', content: local.answer, link: local.link }
        : { role: 'assistant', content: FALLBACK, offerTopics: true };
    }
    setMsgs((m) => [...m, reply!]);
    setBusy(false);
    playMascotSound('reply');
  }

  const setActionState = (index: number, actionState: ActionState) =>
    setMsgs((m) => m.map((x, i) => (i === index ? { ...x, actionState } : x)));

  async function confirmAction(index: number) {
    const action = msgs[index]?.action;
    if (!action || busy) return;
    setActionState(index, 'working');
    setBusy(true);
    let reply: ChatMsg = { role: 'assistant', content: "That change couldn't be saved. Please try again." };
    let ok = false;
    try {
      const res = await fetch('/api/rowi/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ confirm: { tool: action.tool, args: action.args } }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; link?: string };
      ok = res.ok;
      if (data.reply) {
        reply = {
          role: 'assistant',
          content: data.reply,
          link: ok && data.link ? { label: 'Take a look', href: data.link } : undefined,
        };
      }
    } catch {
      // keep the default message
    }
    setActionState(index, ok ? 'done' : 'pending');
    setMsgs((m) => [...m, reply]);
    setBusy(false);
    playMascotSound('reply');
  }

  function cancelAction(index: number) {
    setActionState(index, 'cancelled');
    setMsgs((m) => [...m, { role: 'assistant', content: 'No problem, I left it as it is.' }]);
  }

  useEffect(() => {
    askRef.current = (q: string) => void ask(q);
  });

  const showSuggestions = !busy && (msgs.length === 1 || Boolean(msgs[msgs.length - 1]?.offerTopics));
  const suggestions = token ? [...PERSONAL_SUGGESTIONS, ...SUGGESTIONS.slice(0, 2)] : SUGGESTIONS;

  return (
    <div className={`fixed right-4 z-[70] sm:right-6 ${offset}`}>
      {open && (
        <section
          role="dialog"
          aria-label="Chat with Rowi"
          className={`rw-assistant-panel absolute right-0 ${isPublic ? 'bottom-[84px]' : 'bottom-0 lg:bottom-[84px]'} flex h-[min(560px,calc(100dvh-140px))] w-[min(380px,calc(100vw-32px))] flex-col overflow-hidden rounded-[24px] border border-[#E6E0D7] bg-[#FFFFFF] text-[#1A1714] shadow-[0_30px_80px_-20px_rgba(26,23,20,0.45)]`}
        >
          <header className="flex items-center gap-3 bg-[#1A1714] px-4 py-3 text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10">
              <Mascot size={34} track={false} animated={false} interactive={false} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold">Rowi</p>
              <p className="text-[12px] text-white/60">Your Rolewise prep buddy</p>
            </div>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label={soundOn ? 'Mute sounds' : 'Turn sounds on'}
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD84D]"
            >
              {soundOn ? <Volume2 className="h-[18px] w-[18px]" /> : <VolumeX className="h-[18px] w-[18px]" />}
            </button>
            <button
              type="button"
              onClick={close}
              aria-label="Close chat with Rowi"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD84D]"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {msgs.map((m, i) =>
              m.role === 'assistant' ? (
                <div key={i} className="flex items-end gap-2">
                  <span className="mb-0.5 shrink-0">
                    <Mascot size={26} track={false} animated={false} interactive={false} />
                  </span>
                  <div className="max-w-[82%] rounded-2xl rounded-bl-md border border-[#E6E0D7] bg-white px-3.5 py-2.5 text-[14px] leading-relaxed">
                    {m.steps && m.steps.length > 0 && (
                      <p className="mb-1.5 flex items-start gap-1.5 text-[12px] leading-snug text-[#6B6259]">
                        <Search className="mt-[2px] h-3 w-3 shrink-0" aria-hidden />
                        <span>{m.steps.join(', ')}</span>
                      </p>
                    )}
                    <p className="whitespace-pre-wrap">{m.content}</p>
                    {m.action && (
                      <div className="mt-2.5 rounded-xl border border-[#E6E0D7] bg-[#FAF8F4] p-2.5">
                        <p className="text-[13px] font-medium text-[#1A1714]">{m.action.summary}</p>
                        {m.actionState === 'pending' || m.actionState === 'working' ? (
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              onClick={() => void confirmAction(i)}
                              disabled={busy}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#1A1714] px-3 text-[13px] font-semibold text-white hover:bg-[#3B342D] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD84D]"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden />
                              {m.actionState === 'working' ? 'Saving…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => cancelAction(i)}
                              disabled={busy}
                              className="inline-flex min-h-[32px] items-center rounded-full border border-[#E6E0D7] bg-white px-3 text-[13px] font-medium text-[#3B342D] hover:border-[#1A1714]/40 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <p className="mt-1 text-[12px] text-[#6B6259]">
                            {m.actionState === 'done' ? 'Confirmed' : 'Cancelled'}
                          </p>
                        )}
                      </div>
                    )}
                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Sources Rowi used">
                        {m.sources.map((s) => {
                          const Icon = SOURCE_ICON[s.type] ?? BookOpen;
                          const chip = (
                            <>
                              <Icon className="h-3 w-3 shrink-0" aria-hidden />
                              <span className="truncate">{s.title}</span>
                            </>
                          );
                          const cls =
                            'inline-flex max-w-full min-h-[26px] items-center gap-1 rounded-full border border-[#E6E0D7] bg-[#FAF8F4] px-2.5 text-[12px] text-[#3B342D]';
                          return s.link ? (
                            <Link key={s.title} href={s.link} onClick={() => setOpen(false)} className={`${cls} hover:border-[#1A1714]/40`}>
                              {chip}
                            </Link>
                          ) : (
                            <span key={s.title} className={cls}>
                              {chip}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {m.link && (
                      <Link
                        href={m.link.href}
                        onClick={() => setOpen(false)}
                        className="mt-2 inline-flex min-h-[32px] items-center rounded-full bg-[#FFD84D] px-3 text-[13px] font-semibold text-[#1A1714] hover:bg-[#FFE27A]"
                      >
                        {m.link.label}
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[82%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-[#1A1714] px-3.5 py-2.5 text-[14px] leading-relaxed text-white">
                    {m.content}
                  </p>
                </div>
              )
            )}
            {busy && (
              <div className="flex items-end gap-2" aria-label="Rowi is typing">
                <Mascot size={26} track={false} animated={false} interactive={false} />
                <div className="flex gap-1 rounded-2xl rounded-bl-md border border-[#E6E0D7] bg-white px-3.5 py-3">
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="rw-typing-dot h-2 w-2 rounded-full bg-[#D49A35]" style={{ animationDelay: `${d * 150}ms` }} />
                  ))}
                </div>
              </div>
            )}
            {showSuggestions && (
              <div className="flex flex-wrap gap-2 pt-1">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="min-h-[36px] rounded-full border border-[#E6E0D7] bg-white px-3 text-[13px] font-medium text-[#3B342D] hover:border-[#1A1714]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
            className="flex items-center gap-2 border-t border-[#E6E0D7] bg-white p-3"
          >
            <label htmlFor="rw-assistant-input" className="sr-only">
              Ask Rowi
            </label>
            <input
              id="rw-assistant-input"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={600}
              placeholder="Ask Rowi anything…"
              autoComplete="off"
              className="h-11 min-w-0 flex-1 rounded-full border border-[#E6E0D7] bg-[#FFFFFF] px-4 text-[14px] outline-none placeholder:text-[#8A8C91] focus:border-[#1A1714]/50 focus:ring-2 focus:ring-[#FFD84D]/40"
            />
            <button
              type="submit"
              disabled={!input.trim() || busy}
              aria-label="Send"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFD84D] text-[#1A1714] transition hover:bg-[#FFE27A] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
          </form>
        </section>
      )}

      {hint && !open && (
        <div className={`rw-assistant-hint absolute bottom-[78px] ${appMobileHidden} right-0 flex w-max max-w-[240px] items-start gap-1 rounded-2xl rounded-br-md border border-[#E6E0D7] bg-white py-1 pl-1 pr-1 shadow-[0_14px_30px_-14px_rgba(26,23,20,0.4)]`}>
          <button
            type="button"
            onClick={toggle}
            className="rounded-xl px-2.5 py-1.5 text-left text-[13px] font-medium text-[#1A1714] hover:bg-[#FAF8F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
          >
            Hi, I&apos;m Rowi! Need a hand?
          </button>
          <button
            type="button"
            onClick={dismissHint}
            aria-label="Dismiss"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#6B6259] hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      )}

      {/* Launcher: fixed in place; the mascot reacts but the button never moves. */}
      <button
        ref={launcherRef}
        type="button"
        onClick={toggle}
        onPointerEnter={() => {
          if (!open) playMascotSound('hello');
        }}
        aria-expanded={open}
        aria-label={open ? 'Close chat with Rowi' : 'Chat with Rowi'}
        className={`relative flex h-[68px] w-[68px] ${appMobileHidden} items-center justify-center rounded-full border border-[#E6E0D7] bg-white shadow-[0_14px_34px_-12px_rgba(26,23,20,0.45)] transition-shadow hover:shadow-[0_18px_40px_-12px_rgba(26,23,20,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714] focus-visible:ring-offset-2`}
      >
        <Mascot size={52} animated={false} sound={false} />
      </button>
    </div>
  );
}
