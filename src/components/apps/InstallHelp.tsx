'use client';

import React, { useRef, useState } from 'react';
import { Info, X } from 'lucide-react';

type Tab = 'windows' | 'mac' | 'phone';

const STEPS: Record<Tab, { label: string; steps: string[] }> = {
  windows: {
    label: 'Windows',
    steps: [
      'Open the downloaded Rolewise setup file.',
      'If Windows says it protected your PC, choose More info, then Run anyway.',
      'Rolewise opens. Sign in and you land on your dashboard.',
    ],
  },
  mac: {
    label: 'Mac',
    steps: [
      'Open the downloaded .dmg and drag Rolewise into Applications.',
      'The first time, right-click Rolewise in Applications and choose Open.',
      'Sign in and you land on your dashboard.',
    ],
  },
  phone: {
    label: 'Phone',
    steps: [
      'Open rolewise-dash.vercel.app on your phone.',
      'iPhone: tap Share, then Add to Home Screen. Android: tap the menu, then Install app.',
      'Open Rolewise from your home screen.',
    ],
  },
};

/** "i" button that opens a short how-to-install pop-up. */
export function InstallHelp({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>('windows');
  const tabs = Object.keys(STEPS) as Tab[];

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-label="How to install Rolewise"
        title="How to install"
        className={`inline-flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-2xl border border-[#E6E0D7] bg-white text-[#1A1714] transition hover:border-[#1A1714]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714] ${className}`}
      >
        <Info className="h-5 w-5" aria-hidden />
      </button>

      <dialog
        ref={ref}
        aria-labelledby="install-help-title"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close(); // click on the backdrop
        }}
        className="m-auto w-[calc(100%-32px)] max-w-[440px] rounded-[24px] border border-[#E6E0D7] bg-white p-0 text-[#1A1714] shadow-[0_32px_80px_-24px_rgba(26,23,20,0.45)] backdrop:bg-[#1A1714]/40 backdrop:backdrop-blur-[2px]"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="install-help-title" className="text-[20px] font-semibold tracking-tight">
              How to install
            </h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Close"
              className="-mr-2 -mt-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-[#5E554B] hover:bg-[#F3EFE9] hover:text-[#1A1714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div role="tablist" aria-label="Device" className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-[#F3EFE9] p-1">
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`install-tab-${t}`}
                aria-selected={tab === t}
                aria-controls="install-panel"
                onClick={() => setTab(t)}
                className={`min-h-[40px] rounded-lg text-[14px] font-semibold transition ${
                  tab === t ? 'bg-white text-[#1A1714] shadow-sm' : 'text-[#5E554B] hover:text-[#1A1714]'
                }`}
              >
                {STEPS[t].label}
              </button>
            ))}
          </div>

          <ol id="install-panel" role="tabpanel" aria-labelledby={`install-tab-${tab}`} className="mt-5 space-y-4">
            {STEPS[tab].steps.map((s, i) => (
              <li key={s} className="flex gap-3 text-[15px] leading-relaxed text-[#3B342D]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFF4CC] text-[13px] font-bold text-[#1A1714]">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </dialog>
    </>
  );
}
