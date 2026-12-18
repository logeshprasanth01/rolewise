'use client';

import { useEffect } from 'react';
import { startPwa } from '@/lib/pwa';

// Start listening as soon as this module loads in the browser: Chrome can offer
// the install prompt very early, before effects run.
if (typeof window !== 'undefined') startPwa();

/** Registers the service worker and keeps the install prompt for the "Install app" buttons. */
export function PwaRegister() {
  useEffect(() => {
    startPwa();
  }, []);
  return null;
}
