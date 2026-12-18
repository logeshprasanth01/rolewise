import type { MetadataRoute } from 'next';

/** Makes Rolewise installable as an app on Windows, Mac, Android and iPhone. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Rolewise',
    short_name: 'Rolewise',
    description: 'Prepare for the role. Not just the interview. Role fit, prep plans, mock interviews and a job tracker.',
    start_url: '/auth?source=app',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'any',
    background_color: '#FAF8F4',
    theme_color: '#FAF8F4',
    categories: ['education', 'productivity', 'business'],
    icons: [
      { src: '/app-icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app-icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/app-icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/app-icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Job Tracker', url: '/jobs', icons: [{ src: '/app-icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Find Jobs', url: '/find-jobs', icons: [{ src: '/app-icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Practice', url: '/roles', icons: [{ src: '/app-icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
