'use client';

import { useEffect, useRef } from 'react';

export type FitCounts = [strong: number, related: number, evidence: number, missing: number];

/** Same colours as the fit legend: Strong match, Related experience, Needs evidence, Not shown. */
const PALETTE = ['#6FA77F', '#D49A35', '#A3A4AA', '#D97968'];
const POINTS = 2400;

type RingApi = { setCounts: (c: FitCounts) => void; dispose: () => void };

/**
 * A 3D halo of particles that orbits the fit-score card. The ring is split into the four
 * fit levels in the same proportions as the sample requirements, tilts toward the pointer,
 * and re-colours whenever a requirement changes. Desktop only; loads Three.js on demand.
 */
export function FitRing3D({ counts }: { counts: FitCounts }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<RingApi | null>(null);
  const countsRef = useRef(counts);

  useEffect(() => {
    countsRef.current = counts;
    apiRef.current?.setCounts(counts);
  }, [counts]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const ok = window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!ok) return;

    let cancelled = false;
    // Start Three.js only once the section is close to the viewport.
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        import('three').then((THREE) => {
          if (cancelled || !hostRef.current) return;
          apiRef.current = createRing(THREE, hostRef.current, countsRef.current);
        });
      },
      { rootMargin: '300px' },
    );
    io.observe(host);
    return () => {
      cancelled = true;
      io.disconnect();
      apiRef.current?.dispose();
      apiRef.current = null;
    };
  }, []);

  return <div ref={hostRef} className="rwl-ring pointer-events-none absolute -inset-y-[110px] -left-[60px] -right-[110px] hidden lg:block" aria-hidden />;
}

function createRing(THREE: typeof import('three'), host: HTMLDivElement, initial: FitCounts): RingApi {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  // Points spread on a slightly flattened torus so the ring has depth when it tilts.
  const positions = new Float32Array(POINTS * 3);
  const angles = new Float32Array(POINTS);
  const radius = 3.55;
  for (let i = 0; i < POINTS; i++) {
    const a = (i / POINTS) * Math.PI * 2;
    const tube = Math.random() * Math.PI * 2;
    const spread = 0.22 + Math.random() * 0.28;
    const r = radius + Math.cos(tube) * spread;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = Math.sin(a) * r;
    positions[i * 3 + 2] = Math.sin(tube) * spread * 1.6;
    angles[i] = i / POINTS;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const colors = new Float32Array(POINTS * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // Soft round sprite so points read as light, not squares.
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const ctx = sprite.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(sprite);

  const material = new THREE.PointsMaterial({
    size: 0.2,
    map: texture,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.95,
  });
  const ring = new THREE.Points(geometry, material);
  const group = new THREE.Group();
  group.add(ring);
  scene.add(group);

  // Colour targets per point; current colours ease toward them each frame.
  const palette = PALETTE.map((c) => new THREE.Color(c));
  const target = new Float32Array(POINTS * 3);
  const setCounts = (c: FitCounts) => {
    const total = c.reduce((s, n) => s + n, 0) || 1;
    const edges: number[] = [];
    let acc = 0;
    for (const n of c) edges.push((acc += n / total));
    for (let i = 0; i < POINTS; i++) {
      // Start at 12 o'clock and run clockwise, like the bar above the requirements.
      const t = angles[i];
      let seg = edges.findIndex((e) => t < e);
      if (seg < 0) seg = 3;
      const col = palette[seg];
      target[i * 3] = col.r;
      target[i * 3 + 1] = col.g;
      target[i * 3 + 2] = col.b;
    }
  };
  setCounts(initial);
  colors.set(target);
  geometry.attributes.color.needsUpdate = true;
  // Rotate so index 0 sits at the top.
  ring.rotation.z = Math.PI / 2;

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // Pointer tilt, eased so the ring feels weighted rather than glued to the mouse.
  const section = host.closest('section') ?? host;
  let tx = 0;
  let ty = 0;
  const onMove = (e: Event) => {
    const p = e as PointerEvent;
    const r = section.getBoundingClientRect();
    tx = ((p.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((p.clientY - r.top) / r.height - 0.5) * 2;
  };
  const onLeave = () => {
    tx = 0;
    ty = 0;
  };
  section.addEventListener('pointermove', onMove);
  section.addEventListener('pointerleave', onLeave);

  const timer = new THREE.Timer();
  timer.connect(document);
  let spin = 0;
  const loop = () => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    const t = timer.getElapsed();
    spin += dt * 0.12;
    ring.rotation.z = Math.PI / 2 - spin;
    group.rotation.x += (-0.35 + ty * 0.28 - group.rotation.x) * Math.min(1, dt * 3);
    group.rotation.y += (tx * 0.4 - group.rotation.y) * Math.min(1, dt * 3);
    material.size = 0.19 + Math.sin(t * 1.6) * 0.02;

    let moved = false;
    const k = Math.min(1, dt * 6);
    for (let i = 0; i < colors.length; i++) {
      const d = target[i] - colors[i];
      if (Math.abs(d) > 0.002) {
        colors[i] += d * k;
        moved = true;
      }
    }
    if (moved) geometry.attributes.color.needsUpdate = true;
    renderer.render(scene, camera);
  };

  // Only render while on screen.
  const vis = new IntersectionObserver((entries) => {
    renderer.setAnimationLoop(entries.some((e) => e.isIntersecting) ? loop : null);
  });
  vis.observe(host);

  return {
    setCounts,
    dispose: () => {
      vis.disconnect();
      ro.disconnect();
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
      renderer.setAnimationLoop(null);
      timer.dispose();
      geometry.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
