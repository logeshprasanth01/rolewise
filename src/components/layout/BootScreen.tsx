'use client';

import React from 'react';

/**
 * First-paint screen while the session restores: the Rolewise app icon on a soft,
 * breathing halo. It fades in after a short delay, so fast loads never flash a loader.
 * The status message is for screen readers only.
 */
export function BootScreen({ message }: { message?: string } = {}) {
  return (
    <div
      className="rw-boot fixed inset-0 z-[100] flex items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <div className="rw-boot-content">
        <div className="rw-boot-halo" aria-hidden="true">
          <div className="rw-boot-tile">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/rolewise-mark-light.png"
              alt=""
              width={36}
              height={40}
              className="h-10 w-auto select-none"
              draggable={false}
            />
          </div>
        </div>
      </div>
      <span className="sr-only">{message ?? 'Loading Rolewise'}</span>
    </div>
  );
}
