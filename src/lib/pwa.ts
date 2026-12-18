'use client';

import { useSyncExternalStore } from 'react';

/**
 * App-install state shared across the app. Chrome and Edge fire `beforeinstallprompt`
 * once per page load; we keep it so an "Install app" button can show the real
 * install dialog later. Safari has no such event, so those users get instructions.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const APP_FLAG = 'rolewise-installed-app';

/**
 * True when Rolewise runs as an installed app: the browser-installed app (standalone window)
 * or the Windows/Mac desktop app, which opens /auth?app=desktop the first time.
 */
export function isInstalledApp(): boolean {
  if (typeof window === 'undefined') return false;
  if (isStandalone()) return true;
  try {
    return window.localStorage.getItem(APP_FLAG) === '1';
  } catch {
    return false;
  }
}

let started = false;
export function startPwa() {
  if (started || typeof window === 'undefined') return;
  started = true;
  try {
    if (new URLSearchParams(window.location.search).get('app') === 'desktop') {
      window.localStorage.setItem(APP_FLAG, '1');
    }
  } catch {
    // storage unavailable: standalone detection still works
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep it for our own button instead of the mini bar
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installedNow = true;
    emit();
  });
  if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  }
}

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export type Platform = 'ios' | 'android' | 'mac-safari' | 'desktop' | 'other';
function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (isIos) return 'ios';
  if (/Android/.test(ua)) return 'android';
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua);
  if (/Macintosh/.test(ua) && isSafari) return 'mac-safari';
  return 'desktop';
}

type Snapshot = { canPrompt: boolean; installed: boolean; platform: Platform };
let snap: Snapshot = { canPrompt: false, installed: false, platform: 'other' };
function getSnapshot(): Snapshot {
  const next = { canPrompt: Boolean(deferred), installed: installedNow || isStandalone(), platform: detectPlatform() };
  if (next.canPrompt !== snap.canPrompt || next.installed !== snap.installed || next.platform !== snap.platform) snap = next;
  return snap;
}
const serverSnap: Snapshot = { canPrompt: false, installed: false, platform: 'other' };

export function usePwaInstall() {
  const state = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getSnapshot,
    () => serverSnap
  );
  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferred) return 'unavailable';
    const ev = deferred;
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    deferred = null; // the event can only be used once
    emit();
    return outcome;
  };
  return { ...state, install };
}
