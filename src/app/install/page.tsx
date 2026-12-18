'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Download, Laptop, Monitor, Smartphone } from 'lucide-react';
import { usePwaInstall, type Platform } from '@/lib/pwa';

const RELEASE = 'https://github.com/logeshprasanth01/rolewise/releases/latest/download';
const DESKTOP_DOWNLOADS = [
  {
    id: 'windows',
    label: 'Download for Windows',
    note: 'Windows 10 and 11',
    href: `${RELEASE}/Rolewise_1.0.0_x64-setup.exe`,
    firstOpen: 'If Windows shows “Windows protected your PC”, click More info, then Run anyway.',
  },
  {
    id: 'mac',
    label: 'Download for Mac',
    note: 'Intel and Apple Silicon',
    href: `${RELEASE}/Rolewise_1.0.0_universal.dmg`,
    firstOpen: 'Open the .dmg and drag Rolewise to Applications. The first time, right-click Rolewise and choose Open.',
  },
];

type Guide = { id: Exclude<Platform, 'other'>; title: string; icon: React.ElementType; steps: string[] };

const GUIDES: Guide[] = [
  {
    id: 'desktop',
    title: 'Windows or Mac (Chrome or Edge)',
    icon: Monitor,
    steps: [
      'Open rolewise-dash.vercel.app in Chrome or Microsoft Edge.',
      'Click the Install icon at the right end of the address bar, or tap Install app on this page.',
      'Click Install. Rolewise opens in its own window and is added to your Start menu, Dock or desktop.',
    ],
  },
  {
    id: 'mac-safari',
    title: 'Mac (Safari)',
    icon: Laptop,
    steps: [
      'Open rolewise-dash.vercel.app in Safari.',
      'In the menu bar, choose File, then Add to Dock.',
      'Click Add. Rolewise appears in your Dock and Launchpad.',
    ],
  },
  {
    id: 'android',
    title: 'Android (Chrome)',
    icon: Smartphone,
    steps: [
      'Open rolewise-dash.vercel.app in Chrome.',
      'Tap the menu (three dots), then Install app or Add to Home screen.',
      'Tap Install. Rolewise appears with your other apps.',
    ],
  },
  {
    id: 'ios',
    title: 'iPhone or iPad (Safari)',
    icon: Smartphone,
    steps: [
      'Open rolewise-dash.vercel.app in Safari.',
      'Tap the Share button, then Add to Home Screen.',
      'Tap Add. Rolewise appears on your Home Screen.',
    ],
  },
];

export default function InstallPage() {
  const { canPrompt, installed, platform, install } = usePwaInstall();
  const [note, setNote] = useState<string | null>(null);
  const ordered = [...GUIDES].sort((a, b) => Number(b.id === platform) - Number(a.id === platform));

  const onInstall = async () => {
    const outcome = await install();
    if (outcome === 'accepted') setNote('Installed. You can now open Rolewise from your apps.');
    else if (outcome === 'dismissed') setNote('No problem. You can install it any time from this page.');
  };

  return (
    <main className="min-h-screen bg-[#FAF8F4] text-[#1A1714]">
      <div className="mx-auto max-w-3xl px-5 py-12 sm:py-20">
        <header className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/app-icons/icon-192.png"
            alt=""
            width={88}
            height={88}
            className="h-[88px] w-[88px] rounded-[22px] shadow-[0_12px_32px_-12px_rgba(26,23,20,0.35)]"
          />
          <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-4xl">Get the Rolewise app</h1>
          <p className="mt-3 max-w-md text-base leading-relaxed text-[#6B6259]">
            Install Rolewise on your computer or phone. It opens in its own window, stays signed in and updates by itself. Free during early access.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3" aria-live="polite">
            {installed ? (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold text-[#3F7A52]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                  Rolewise is installed on this device.
                </p>
                <Link
                  href="/"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#FFD84D] px-6 text-sm font-semibold hover:bg-[#E7C43E]"
                >
                  Open Rolewise
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </>
            ) : canPrompt ? (
              <button
                type="button"
                onClick={() => void onInstall()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#FFD84D] px-6 text-sm font-semibold shadow-sm hover:bg-[#E7C43E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
              >
                <Download className="h-4 w-4" aria-hidden />
                Install app
              </button>
            ) : (
              <p className="text-sm text-[#6B6259]">Follow the steps for your device below.</p>
            )}
            {note && <p className="text-sm text-[#6B6259]">{note}</p>}
          </div>
        </header>

        <section aria-labelledby="desktop-app" className="mt-14">
          <h2 id="desktop-app" className="text-xl font-bold tracking-tight">Desktop app</h2>
          <p className="mt-1 text-sm text-[#6B6259]">A real app for your computer, in its own window. No browser needed.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {DESKTOP_DOWNLOADS.map((d) => (
              <article key={d.id} className="flex flex-col rounded-2xl border border-[#E6E0D7] bg-white p-5">
                <a
                  href={d.href}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1A1714] px-5 text-sm font-semibold text-white hover:bg-[#3B342D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD84D]"
                >
                  <Download className="h-4 w-4" aria-hidden />
                  {d.label}
                </a>
                <p className="mt-3 text-xs font-semibold text-[#3B342D]">{d.note}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#6B6259]">{d.firstOpen}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="install-steps-title" className="mt-14">
          <h2 id="install-steps-title" className="text-xl font-bold tracking-tight">Install from your browser</h2>
          <p className="mt-1 text-sm text-[#6B6259]">Works on any device, including phones.</p>
          <div className="mt-5" />
          <div className="grid gap-4 sm:grid-cols-2">
            {ordered.map((g) => {
              const Icon = g.icon;
              const mine = g.id === platform;
              return (
                <article
                  key={g.id}
                  className={`rounded-2xl border bg-white p-5 ${mine ? 'border-[#1A1714]/40 shadow-sm' : 'border-[#E6E0D7]'}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF4CC]">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <h3 className="min-w-0 flex-1 text-[15px] font-semibold">{g.title}</h3>
                    {mine && (
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-[#FFF4CC] px-2.5 py-1 text-[11px] font-semibold">Your device</span>
                    )}
                  </div>
                  <ol className="mt-4 space-y-3">
                    {g.steps.map((s, i) => (
                      <li key={s} className="flex gap-3 text-sm leading-relaxed text-[#3B342D]">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F3EFE9] text-xs font-bold text-[#1A1714]">
                          {i + 1}
                        </span>
                        {s}
                      </li>
                    ))}
                  </ol>
                </article>
              );
            })}
          </div>
        </section>

        <p className="mt-10 text-center text-sm text-[#6B6259]">
          Prefer the browser?{' '}
          <Link href="/" className="font-semibold text-[#1A1714] underline underline-offset-2">
            Use Rolewise on the web
          </Link>
        </p>
      </div>
    </main>
  );
}
