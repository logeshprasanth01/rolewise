"use client";
/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CompanyLogo } from "@/components/jobs/CompanyLogo";
import {
  GlossyIcon,
  type GlossyShape,
  type GlossyTone,
} from "@/components/brand/GlossyIcon";
import {
  type LucideIcon,
  ArrowRight,
  Briefcase,
  Gauge,
  ListChecks,
  ShieldCheck,
  Target,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  FileText,
  Info,
  LayoutDashboard,
  Lock,
  Menu,
  MessageSquare,
  Mic,
  RotateCcw,
  Search,
  Video,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { RolewiseLogo } from "@/components/brand/RolewiseLogo";
import { Mascot } from "@/components/brand/Mascot";
import { CtaIllustration } from "@/components/landing/CtaIllustration";
import { openRowi } from "@/lib/rowi-events";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/* Photos: Unsplash. */
const photo = (id: string, w: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const PHOTOS = {
  hero: "1573497620053-ea5300f94f21",
  videoCall: "1616587894289-86480e533129",
  resume: "1698047681432-006d2449c631",
  practice: "1758521541324-d304c5303fe5",
  interview: "1758520144437-f068ecaf0d83",
};

type TabId = "jobs" | "fit" | "prep" | "interview" | "tracker" | "home";

const NAV: { href: string; label: string; tab?: TabId }[] = [
  { href: "#product", label: "Product", tab: "fit" },
  { href: "#product", label: "Find jobs", tab: "jobs" },
  { href: "#fit", label: "Fit score" },
  { href: "#practice", label: "Practice" },
  { href: "#faq", label: "FAQ" },
];

const TABS: {
  id: TabId;
  label: string;
  icon: string;
  title: string;
  body: string;
  points: string[];
  image: string;
  alt: string;
  tint: string;
}[] = [
  {
    id: "jobs",
    label: "Find jobs",
    icon: "search",
    title: "Real openings in every field, updated hourly",
    body: "Browse live jobs from more than 50 company career boards and Amazon India. Read the full job description inside Rolewise, then check your fit in one tap.",
    points: [
      "Filter by field, experience, location and work type",
      "New badges and an alert for jobs since your last visit",
      "Only Apply leaves Rolewise, for the original posting",
    ],
    image: "/landing/v2-find-jobs.webp",
    alt: "Find jobs page with 2,237 openings, quick filters and new-job alerts",
    tint: "from-[#FFF3C2] to-[#FFE07A]",
  },
  {
    id: "fit",
    label: "Role fit",
    icon: "bullseye",
    title: "See how well you fit, requirement by requirement",
    body: "One score for the role, with every requirement matched to the line in your resume that backs it, or marked as a gap.",
    points: [
      "Strong match, related experience, needs evidence or not shown",
      "Tabs to improve your resume and see similar jobs",
      "How it’s scored is one click away",
    ],
    image: "/landing/v2-role-fit.webp",
    alt: "Role fit page showing a 100% strong fit with every requirement marked Strong match",
    tint: "from-[#E4F1E7] to-[#BFDFC7]",
  },
  {
    id: "prep",
    label: "Prep plan",
    icon: "clipboard",
    title: "Your gaps become a plan you can finish",
    body: "Each requirement turns into a focus area, weakest first. Mark items as prepared and the plan keeps your place.",
    points: [
      "Quotes the job requirement it came from",
      "“Start here” on the next item",
      "Start a mock interview straight from the plan",
    ],
    image: "/landing/v2-prep.webp",
    alt: "Interview prep plan with a progress card, focus areas and a Start mock interview button",
    tint: "from-[#F7EBD3] to-[#EBCB8E]",
  },
  {
    id: "interview",
    label: "Mock interview",
    icon: "speech-balloon",
    title: "Questions written for this job",
    body: "Five questions built from the job description and your resume, each naming the skill it tests. Answer by text, voice or video, and Rowi reviews what you say and how you say it.",
    points: [
      "A mock interview for a job, or quick general drills",
      "Feedback on every answer",
      "Answers are saved as you go",
    ],
    image: "/landing/v2-mock-interview.webp",
    alt: "Mock interview with Rowi showing question 1 of 5 and an answer box",
    tint: "from-[#FBE6E1] to-[#F2C4B9]",
  },
  {
    id: "tracker",
    label: "Job tracker",
    icon: "briefcase",
    title: "Every application, with its prep attached",
    body: "Track each role from Saved to Offer, change its stage in place, and jump from any job straight into its fit and plan.",
    points: [
      "Six stages, from Saved to Closed",
      "Follow-ups due and your response rate",
      "Log jobs you applied to elsewhere",
    ],
    image: "/landing/v2-tracker.webp",
    alt: "Job tracker with application stats, stage filters and saved jobs",
    tint: "from-[#FFF3C2] to-[#FFE07A]",
  },
  {
    id: "home",
    label: "Home",
    icon: "dashboard",
    title: "Your next step, and the market for your role",
    body: "Home shows where you stand today and what the job market looks like for the role you want.",
    points: [
      "Open roles for your target role and how many are new",
      "Where they’re hiring and the experience mix",
      "Rowi suggests one next step",
    ],
    image: "/landing/v2-dashboard.webp",
    alt: "Rolewise home with application stats and open roles for Product Designer",
    tint: "from-[#E4F1E7] to-[#BFDFC7]",
  },
];

type Status = "strong" | "transferable" | "evidence" | "missing";
const STATUS: Record<
  Status,
  { label: string; weight: number; color: string; chip: string }
> = {
  strong: {
    label: "Strong match",
    weight: 1,
    color: "#6FA77F",
    chip: "bg-[#6FA77F]/15 text-[#3F7A50]",
  },
  transferable: {
    label: "Related experience",
    weight: 0.6,
    color: "#D49A35",
    chip: "bg-[#D49A35]/15 text-[#8A5F14]",
  },
  evidence: {
    label: "Needs evidence",
    weight: 0.3,
    color: "#A3A4AA",
    chip: "bg-[#6B6259]/12 text-[#55575C]",
  },
  missing: {
    label: "Not shown",
    weight: 0,
    color: "#D97968",
    chip: "bg-[#D97968]/15 text-[#A2483A]",
  },
};
const STATUS_ORDER: Status[] = [
  "strong",
  "transferable",
  "evidence",
  "missing",
];

const SAMPLE_REQS: { text: string; status: Status }[] = [
  { text: "3+ years in business or data analysis", status: "strong" },
  { text: "Writing clear requirements with stakeholders", status: "strong" },
  { text: "SQL and Excel for reporting", status: "strong" },
  { text: "Working closely with engineering teams", status: "transferable" },
  { text: "Experience in fintech or payments", status: "missing" },
];

const FIRST_TEN = [
  {
    icon: "page-facing-up",
    title: "Have two things ready",
    body: "The job description as text, and your resume as a PDF or DOCX exported from Word, Google Docs or Canva.",
  },
  {
    icon: "bullseye",
    title: "Add the job and your resume",
    body: 'Paste a job or pick one in Find jobs. You will see "Resume read · N words" when it worked, so you know your real experience is being used.',
  },
  {
    icon: "chart-increasing",
    title: "Read your fit",
    body: 'Start with the requirements marked "Not shown". They are the questions most likely to catch you out.',
  },
  {
    icon: "microphone",
    title: "Prepare, then practise",
    body: "Work through your plan in order, then answer one mock question out loud.",
  },
];

const FAQS = [
  {
    q: "Is Rolewise free?",
    a: "Yes. Rolewise is free while it is in early access. Sign up with Google, LinkedIn or email.",
  },
  {
    q: "What do I need to get started?",
    a: "A job description for the role you want and your resume as a PDF or DOCX. If your resume is a scanned image, you can add your experience manually.",
  },
  {
    q: "How is the fit score calculated?",
    a: "Each requirement counts equally. Strong match counts 100%, related experience 60%, needs evidence 30% and not shown 0%. You can try it in the fit score section above.",
  },
  {
    q: "Where do the jobs in Find jobs come from?",
    a: "Real openings from more than 50 company career boards and Amazon India, refreshed every hour. Apply always opens the company’s original posting.",
  },
  {
    q: "What happens to my resume?",
    a: "It is saved to your account and shared with Rowi only to match it against the jobs you add.",
  },
  {
    q: "Which browsers support voice practice?",
    a: "Voice and video practice work in modern browsers. Live, free transcription while you speak works in Chrome and Edge; in other browsers your recording is transcribed on our server after you stop.",
  },
  {
    q: "Can I prepare for more than one job?",
    a: "Yes. Every job gets its own fit analysis, preparation plan and mock interviews, and the job tracker keeps them together.",
  },
];

/* ------------------------------------------------------------------ */

function useCta() {
  const { session } = useAuth();
  return session
    ? { href: "/", label: "Open your dashboard" }
    : { href: "/auth?mode=signup", label: "Start preparing" };
}

function CtaButton({
  variant = "yellow",
  className = "",
}: {
  variant?: "yellow" | "ink";
  className?: string;
}) {
  const cta = useCta();
  const styles =
    variant === "yellow"
      ? "bg-[#FFD84D] text-[#1A1714] hover:bg-[#FFE27A] shadow-[0_10px_30px_-10px_rgba(255,216,77,0.7)] focus-visible:ring-[#1A1714] focus-visible:ring-offset-white"
      : "bg-[#1A1714] text-white hover:bg-black focus-visible:ring-[#1A1714]";
  return (
    <Link
      href={cta.href}
      className={`group inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full px-7 text-[15px] font-semibold transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${styles} ${className}`}
    >
      {cta.label}
      <ArrowRight
        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}

const LINE_ICONS: Record<string, LucideIcon> = {
  bullseye: Target,
  clipboard: ListChecks,
  "speech-balloon": MessageSquare,
  microphone: Mic,
  "video-camera": Video,
  briefcase: Briefcase,
  "page-facing-up": FileText,
  search: Search,
  dashboard: LayoutDashboard,
  "chart-increasing": Gauge,
  shield: ShieldCheck,
};

/** Flat line icon, optionally in a rounded tile. 3D tiles are reserved for the hero. */
function LineIcon({
  name,
  size = 48,
  tone = "ink",
}: {
  name: string;
  size?: number;
  tone?: "ink" | "yellow" | "bare";
}) {
  const Icon = LINE_ICONS[name] ?? CheckCircle2;
  if (tone === "bare")
    return <Icon className="h-[18px] w-[18px]" aria-hidden />;
  const cls =
    tone === "yellow"
      ? "bg-[#FFD84D] text-[#1A1714]"
      : "bg-[#1A1714] text-[#FFD84D]";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[30%] ${cls}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Icon
        style={{ width: size * 0.46, height: size * 0.46 }}
        strokeWidth={2}
      />
    </span>
  );
}

/** Tilts its child toward the pointer in 3D, eased so it feels weighted. Fine pointers only. */
function Tilt({
  children,
  max = 7,
}: {
  children: React.ReactNode;
  max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!el || !host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches)
      return;
    let rx = 0,
      ry = 0,
      tx = 0,
      ty = 0,
      frame = 0;
    const tick = () => {
      rx += (tx - rx) * 0.12;
      ry += (ty - ry) * 0.12;
      el.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      el.style.setProperty("--shine-x", `${50 + ry * 6}%`);
      if (Math.abs(tx - rx) > 0.01 || Math.abs(ty - ry) > 0.01)
        frame = requestAnimationFrame(tick);
      else frame = 0;
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ty = ((e.clientX - r.left) / r.width - 0.5) * 2 * max;
      tx = -((e.clientY - r.top) / r.height - 0.5) * 2 * max;
      kick();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      kick();
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, [max]);
  return (
    <div ref={ref} className="rwl-tilt will-change-transform">
      {children}
    </div>
  );
}

/** Small pill label above a section heading. */
function Eyebrow({
  children,
  dark = false,
}: {
  children: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <span
      data-reveal
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[13px] font-medium ${
        dark
          ? "border-white/15 bg-white/[0.06] text-white/75"
          : "border-[#E6E0D7] bg-white text-[#5E554B]"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#FFD84D]" aria-hidden />
      {children}
    </span>
  );
}

function BrowserFrame({
  src,
  alt,
  eager = false,
}: {
  src: string;
  alt: string;
  eager?: boolean;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-black/10 bg-[#FFFFFF] shadow-[0_40px_80px_-30px_rgba(26,23,20,0.45)]">
      <div
        className="flex items-center gap-1.5 border-b border-[#E6E0D7] bg-[#FFFFFF] px-4 py-2.5"
        aria-hidden
      >
        <span className="h-2.5 w-2.5 rounded-full bg-[#D97968]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#D49A35]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#6FA77F]" />
        <span className="ml-3 h-5 max-w-[240px] flex-1 rounded-full bg-[#EDECE6]" />
      </div>
      <img
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        className="block aspect-[16/10] w-full object-cover object-top"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

/** Yellow glow that follows the pointer across a dark section; rests at (x%, y%) otherwise. */
function CursorGlow({
  x = 78,
  y = 30,
  size = 560,
}: {
  x?: number;
  y?: number;
  size?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const glow = ref.current;
    const host = glow?.parentElement;
    if (!glow || !host) return;
    const rest = () => {
      glow.style.setProperty("--gx", `${x}%`);
      glow.style.setProperty("--gy", `${y}%`);
      glow.dataset.active = "false";
    };
    rest();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = host.getBoundingClientRect();
        glow.style.setProperty(
          "--gx",
          `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`,
        );
        glow.style.setProperty(
          "--gy",
          `${(((e.clientY - r.top) / r.height) * 100).toFixed(2)}%`,
        );
        glow.dataset.active = "true";
      });
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", rest);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", rest);
    };
  }, [x, y]);
  return (
    <div
      ref={ref}
      className="rwl-glow"
      style={{ ["--gsize" as string]: `${size}px` }}
      aria-hidden
    />
  );
}

/** Hero backdrop: soft light that follows the pointer and a faint grid revealed around it. */
function HeroBackdrop() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!el || !host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = host.getBoundingClientRect();
        el.style.setProperty(
          "--hx",
          `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`,
        );
        el.style.setProperty(
          "--hy",
          `${(((e.clientY - r.top) / r.height) * 100).toFixed(2)}%`,
        );
        el.dataset.active = "true";
      });
    };
    const onLeave = () => {
      el.dataset.active = "false";
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return (
    <div ref={ref} className="rwl-hy" aria-hidden>
      <div className="rwl-hy-blob rwl-hy-blob-b" />
      <div className="rwl-hy-grid" />
      <div className="rwl-hy-light" />
    </div>
  );
}

const HEADLINE = [
  "Prepare",
  "for",
  "the",
  "role,",
  "not",
  "just",
  "the",
  "interview.",
];

// Fastest-growing roles: LinkedIn Jobs on the Rise 2026 and WEF Future of Jobs 2025.
const HERO_ROLES = [
  "AI engineer",
  "AI consultant",
  "Machine learning engineer",
  "Data engineer",
  "FinTech engineer",
  "Cybersecurity analyst",
  "Site reliability engineer",
  "Renewable energy engineer",
  "Sales executive",
];
const HERO_CHIPS: { label: string; q: string }[] = [
  { label: "AI engineer", q: "AI engineer" },
  { label: "ML engineer", q: "Machine learning engineer" },
  { label: "Data engineer", q: "Data engineer" },
  { label: "AI consultant", q: "AI consultant" },
  { label: "Cybersecurity", q: "Cybersecurity analyst" },
];

/** 3D icons that sit in the empty space beside the hero text and drift up at different speeds as you scroll. */
const HERO_ICONS: {
  icon: LucideIcon;
  tone: GlossyTone;
  shape: GlossyShape;
  size: number;
  pos: string;
  drift: number;
  spin: number;
  float: string;
  tilt: string;
}[] = [
  {
    icon: Briefcase,
    tone: "green",
    shape: "squircle",
    size: 62,
    pos: "left-[7%] top-[150px] hidden lg:block",
    drift: -160,
    spin: -14,
    float: "",
    tilt: "rw-tilt-r",
  },
  {
    icon: Video,
    tone: "orange",
    shape: "squircle",
    size: 60,
    pos: "right-[7%] top-[175px] hidden lg:block",
    drift: -200,
    spin: 16,
    float: "rwl-float-b",
    tilt: "rw-tilt-l",
  },
  {
    icon: Target,
    tone: "coral",
    shape: "squircle",
    size: 52,
    pos: "left-[15%] top-[400px] hidden xl:block",
    drift: -110,
    spin: 18,
    float: "rwl-float-c",
    tilt: "rw-tilt-l",
  },
  {
    icon: Mic,
    tone: "ink",
    shape: "hex",
    size: 58,
    pos: "right-[15%] top-[420px] hidden xl:block",
    drift: -130,
    spin: -16,
    float: "",
    tilt: "",
  },
  {
    icon: ListChecks,
    tone: "green",
    shape: "squircle",
    size: 48,
    pos: "left-[4%] top-[640px] hidden 2xl:block",
    drift: -240,
    spin: 12,
    float: "rwl-float-b",
    tilt: "rw-tilt-r",
  },
  {
    icon: MessageSquare,
    tone: "ink",
    shape: "hex",
    size: 50,
    pos: "right-[22%] top-[104px] hidden 2xl:block",
    drift: -260,
    spin: -12,
    float: "rwl-float-c",
    tilt: "rw-tilt-l",
  },
];

function HeroIcons() {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const hero = root?.closest("section");
    if (!root || !hero) return;
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add(
      "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
      () => {
        gsap.utils
          .toArray<HTMLElement>("[data-hero-icon]", root)
          .forEach((el) => {
            gsap.to(el, {
              y: Number(el.dataset.drift),
              rotation: Number(el.dataset.spin),
              ease: "none",
              scrollTrigger: {
                trigger: hero,
                start: "top top",
                end: "bottom top",
                scrub: 0.8,
              },
            });
          });
      },
    );
    return () => mm.revert();
  }, []);

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 z-0"
      aria-hidden
    >
      {HERO_ICONS.map((f, i) => (
        <div
          key={i}
          data-hero-icon
          data-drift={f.drift}
          data-spin={f.spin}
          className={`absolute ${f.pos}`}
        >
          <div className={`rwl-float ${f.float}`}>
            <GlossyIcon
              icon={f.icon}
              tone={f.tone}
              shape={f.shape}
              size={f.size}
              className={f.tilt}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

type HeroJob = {
  id: string;
  title: string;
  company: string;
  logo: string | null;
  location: string;
  isNew?: boolean;
};

/** Cycles role names in the search placeholder with a typing effect. */
function useTypedPlaceholder(words: string[], paused: boolean) {
  const [text, setText] = useState(words[0]);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    let w = 0;
    let i = words[0].length;
    let deleting = true;
    let id = 0;
    const step = () => {
      if (deleting) {
        i -= 1;
        if (i <= 0) {
          deleting = false;
          w = (w + 1) % words.length;
        }
      } else {
        i += 1;
      }
      const current = words[w];
      setText(current.slice(0, Math.max(0, i)));
      let delay = deleting ? 38 : 72;
      if (!deleting && i >= current.length) {
        deleting = true;
        delay = 1700;
      }
      id = window.setTimeout(step, delay);
    };
    id = window.setTimeout(step, 1700);
    return () => window.clearTimeout(id);
  }, [words, paused]);
  return text;
}

function HeroSearch() {
  const { session } = useAuth();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{
    status: "idle" | "loading" | "done" | "error";
    total?: number;
    companies?: number;
    jobs?: HeroJob[];
    relaxedDomain?: string | null;
  }>({ status: "idle" });
  const typed = useTypedPlaceholder(HERO_ROLES, focused || q.length > 0);
  const query = q.trim();

  useEffect(() => {
    if (query.length < 2) {
      const id = requestAnimationFrame(() => setState({ status: "idle" }));
      return () => cancelAnimationFrame(id);
    }
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      setState((s) => ({ ...s, status: "loading" }));
      fetch(`/api/jobs?q=${encodeURIComponent(query)}&page=1`, {
        signal: ctrl.signal,
      })
        .then((r) =>
          r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
        )
        .then(
          (d: {
            total: number;
            companies: number;
            jobs: HeroJob[];
            relaxed?: boolean;
            relaxedDomain?: string | null;
          }) =>
            setState({
              status: "done",
              total: d.total,
              companies: d.companies,
              jobs: (d.jobs || []).slice(0, 3),
              relaxedDomain: d.relaxed ? d.relaxedDomain : null,
            }),
        )
        .catch((e) => {
          if ((e as Error).name !== "AbortError") setState({ status: "error" });
        });
    }, 320);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  const target = session
    ? `/find-jobs?q=${encodeURIComponent(query)}`
    : "/auth?mode=signup";
  const ctaLabel = session
    ? "See all in Find jobs"
    : "Sign up free to see all and check your fit";
  const open = query.length >= 2 && state.status !== "idle" && !dismissed;

  // Close the results on Escape or a click outside; typing opens them again.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node))
        setDismissed(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDismissed(true);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={boxRef}
      className="relative z-20 mx-auto mt-7 w-full max-w-[640px] text-left"
    >
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.length >= 2) router.push(target);
        }}
        className="rwl-enter flex items-center gap-2 rounded-full border border-[#1A1714]/10 bg-white p-2 pl-5 shadow-[0_24px_60px_-24px_rgba(120,80,0,0.55)] transition focus-within:shadow-[0_24px_60px_-20px_rgba(120,80,0,0.7)] focus-within:ring-2 focus-within:ring-[#1A1714]/80 [animation-delay:520ms]"
      >
        <Search className="h-5 w-5 shrink-0 text-[#5E554B]" aria-hidden />
        <label htmlFor="hero-q" className="sr-only">
          Search real jobs by role, skill or company
        </label>
        <input
          id="hero-q"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setDismissed(false);
          }}
          onFocus={() => {
            setFocused(true);
            setDismissed(false);
          }}
          onBlur={() => setFocused(false)}
          autoComplete="off"
          placeholder={focused ? "Role, skill or company" : `Try “${typed}”`}
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] text-[#1A1714] placeholder:text-[#8A8178] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-full bg-[#1A1714] px-5 text-[15px] font-semibold text-white transition hover:bg-black active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD84D]"
        >
          <span className="hidden sm:inline">Search jobs</span>
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </form>

      <div className="relative left-1/2 w-[min(760px,calc(100vw-40px))] -translate-x-1/2">
        <ul
          className="rwl-enter mt-4 flex flex-wrap items-center justify-center gap-2 [animation-delay:600ms]"
          aria-label="Fastest-growing roles"
        >
          <li className="mr-1 text-[13px] font-medium text-[#4A3F12]">
            Hiring fastest:
          </li>
          {HERO_CHIPS.map((c) => (
            <li key={c.q}>
              <button
                type="button"
                onClick={() => {
                  setQ(c.q);
                  setDismissed(false);
                }}
                className="min-h-[36px] rounded-full border border-[#1A1714]/10 bg-white/55 px-3.5 text-[13px] font-medium text-[#1A1714] backdrop-blur transition hover:bg-white active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
              >
                {c.label}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div
        aria-live="polite"
        className={`rwl-results absolute inset-x-0 top-[72px] z-30 overflow-hidden rounded-3xl border border-black/5 bg-white/95 text-[#1A1714] shadow-[0_40px_80px_-30px_rgba(26,23,20,0.55)] backdrop-blur ${open ? "rwl-results-open" : ""}`}
      >
        {open && (
          <div className="p-4 sm:p-5">
            {state.status === "loading" && (
              <div className="space-y-3" aria-label="Searching">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="h-10 w-10 animate-pulse rounded-xl bg-[#F1EEE7]" />
                    <span className="h-4 flex-1 animate-pulse rounded bg-[#F1EEE7]" />
                  </div>
                ))}
              </div>
            )}
            {state.status === "error" && (
              <p className="text-[14px] text-[#5E554B]">
                Couldn’t load jobs just now. Try again in a moment.
              </p>
            )}
            {state.status === "done" && (
              <>
                <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-[#5E554B]">
                  <span className="relative flex h-2 w-2" aria-hidden>
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#6FA77F] opacity-60 motion-reduce:hidden" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#6FA77F]" />
                  </span>
                  {state.total ? (
                    <>
                      <b className="text-[#1A1714] tabular-nums">
                        {state.total.toLocaleString("en-IN")}
                      </b>
                      {state.relaxedDomain
                        ? ` open roles in ${state.relaxedDomain}`
                        : ` open roles for “${query}”`}
                      {state.companies
                        ? ` at ${state.companies.toLocaleString("en-IN")} companies`
                        : ""}
                    </>
                  ) : (
                    <>
                      No openings for “{query}” right now. Try a broader role.
                    </>
                  )}
                </p>
                {!!state.jobs?.length && (
                  <ul className="mt-3 divide-y divide-[#EFEBE4]">
                    {state.jobs.map((j) => (
                      <li key={j.id} className="flex items-center gap-3 py-2.5">
                        <CompanyLogo
                          company={j.company}
                          logo={j.logo}
                          className="h-10 w-10 shrink-0 rounded-xl text-[14px]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold">
                            {j.title}
                          </span>
                          <span className="block truncate text-[13px] text-[#5E554B]">
                            {j.company} · {j.location}
                          </span>
                        </span>
                        {j.isNew && (
                          <span className="shrink-0 rounded-md bg-[#FFE58A] px-2 py-0.5 text-[11px] font-bold text-[#5C4A00]">
                            NEW
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {!!state.total && (
                  <Link
                    href={target}
                    className="mt-3 flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#FFD84D] px-4 text-[15px] font-semibold text-[#1A1714] transition hover:bg-[#FFE27A] active:scale-[0.98]"
                  >
                    {ctaLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** The home dashboard in a glass frame; it tilts back and settles flat as you scroll. */
function HeroShowcase() {
  const frameRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        frame,
        { rotationX: 20, scale: 0.9, y: 30, transformOrigin: "50% 0%" },
        {
          rotationX: 0,
          scale: 1,
          y: 0,
          ease: "none",
          scrollTrigger: {
            trigger: frame,
            start: "top 95%",
            end: "top 25%",
            scrub: 0.6,
          },
        },
      );
    });
    return () => mm.revert();
  }, []);

  return (
    <div className="relative mx-auto mt-8 max-w-[1120px] px-5 [perspective:1800px] md:px-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-[10%] top-[8%] -z-0 h-[70%] rounded-full bg-white/50 blur-[90px]"
      />
      <div
        ref={frameRef}
        className="rwl-glass-frame relative rounded-[30px] border border-white/70 bg-white/25 p-2 shadow-[0_50px_100px_-40px_rgba(80,50,0,0.65),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-xl backdrop-saturate-150 sm:p-3"
      >
        <img
          src="/landing/v2-dashboard.webp"
          alt="Rolewise home dashboard with today's prep, saved roles, fit scores and new jobs"
          width={1440}
          height={900}
          loading="eager"
          fetchPriority="high"
          className="block w-full rounded-[22px] border border-black/[0.06] bg-white"
        />
      </div>
    </div>
  );
}

function Hero({ onFindJobs }: { onFindJobs: () => void }) {
  return (
    <section className="rwl-hero-yellow relative overflow-hidden pt-[72px] text-[#1A1714]">
      <HeroBackdrop />
      <HeroIcons />
      <div className="relative z-20 mx-auto max-w-[1240px] px-5 pt-8 text-center md:px-8 lg:pt-9">
        <a
          href="#product"
          onClick={onFindJobs}
          className="rwl-enter group inline-flex min-h-[40px] items-center gap-2.5 rounded-full border border-[#1A1714]/10 bg-white/70 py-1.5 pl-1.5 pr-4 text-[14px] font-medium text-[#1A1714] shadow-[0_6px_20px_-12px_rgba(26,23,20,0.4)] backdrop-blur transition hover:bg-white active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
        >
          <span className="rounded-full bg-[#1A1714] px-2.5 py-1 text-[12px] font-semibold text-[#FFD84D]">
            New
          </span>
          Find jobs: real openings in every field
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </a>

        <h1 className="mx-auto mt-5 max-w-[860px] text-[40px] font-semibold leading-[1.03] tracking-[-0.035em] [text-wrap:balance] sm:text-[54px] lg:text-[64px]">
          {HEADLINE.map((w, i) => (
            <React.Fragment key={i}>
              <span className="rwl-word">
                <span style={{ animationDelay: `${80 + i * 70}ms` }}>
                  {w === "role," ? (
                    <>
                      <span className="rwl-serif relative inline-block pr-[0.06em]">
                        role
                        <svg
                          className="rwl-underline"
                          viewBox="0 0 200 24"
                          preserveAspectRatio="none"
                          aria-hidden
                        >
                          <path d="M4 16 C 50 6, 110 4, 196 12" />
                        </svg>
                      </span>
                      ,
                    </>
                  ) : (
                    w
                  )}
                </span>
              </span>
              {i < HEADLINE.length - 1 ? " " : ""}
            </React.Fragment>
          ))}
        </h1>
        <p className="rwl-enter mx-auto mt-4 max-w-[560px] text-[17px] leading-relaxed text-[#3F3A2E] [animation-delay:420ms] [text-wrap:pretty]">
          Search real jobs in every field, see how well you fit each
          requirement, and practise for that exact role.
        </p>

        <HeroSearch />
      </div>

      <div className="rwl-enter relative z-10 [animation-delay:700ms]">
        <HeroShowcase />
      </div>

      <a
        href="#product"
        className="rwl-scroll-cue relative mx-auto mb-10 mt-10 flex w-fit flex-col items-center gap-2 text-[13px] font-medium text-[#4A3F12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
      >
        See how it works
        <span
          className="flex h-9 w-6 items-start justify-center rounded-full border-2 border-[#1A1714]/50 p-1"
          aria-hidden
        >
          <span className="rwl-scroll-dot h-2 w-1 rounded-full bg-[#1A1714]" />
        </span>
      </a>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Live numbers                                                        */
/* ------------------------------------------------------------------ */

function LiveStats() {
  const [jobs, setJobs] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/jobs?page=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { total?: number } | null) => {
        if (alive && d && typeof d.total === "number" && d.total > 0)
          setJobs(d.total);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const stats = [
    {
      value: jobs ?? 2000,
      suffix: jobs ? "" : "+",
      label: "real openings right now",
      live: true,
    },
    { value: 50, suffix: "+", label: "company career boards, synced hourly" },
    {
      value: 4,
      suffix: "",
      label: "fit levels, each with the resume line behind it",
    },
    { value: 3, suffix: "", label: "ways to practise: text, voice and video" },
  ];

  // Count up once the strip scrolls into view.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const nums = Array.from(root.querySelectorAll<HTMLElement>("[data-count]"));
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const fmt = (n: number) => Math.round(n).toLocaleString("en-IN");
    if (reduce) {
      nums.forEach((el) => (el.textContent = fmt(Number(el.dataset.count))));
      return;
    }
    const tweens: gsap.core.Tween[] = [];
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        nums.forEach((el, i) => {
          const obj = { v: 0 };
          tweens.push(
            gsap.to(obj, {
              v: Number(el.dataset.count),
              duration: 1.6,
              delay: i * 0.08,
              ease: "power3.out",
              onUpdate: () => {
                el.textContent = fmt(obj.v);
              },
            }),
          );
        });
      },
      { threshold: 0.4 },
    );
    io.observe(root);
    return () => {
      io.disconnect();
      tweens.forEach((t) => t.kill());
    };
  }, [jobs]);

  return (
    <section
      ref={ref}
      aria-label="Rolewise in numbers"
      className="border-b border-[#E6E0D7] bg-white"
    >
      <dl className="mx-auto grid max-w-[1240px] grid-cols-2 gap-y-8 px-5 py-10 md:px-8 lg:grid-cols-4 lg:py-12">
        {stats.map((s) => (
          <div
            key={s.label}
            data-reveal
            className="border-l border-[#E6E0D7] pl-5 first:border-l-0 first:pl-0 max-lg:[&:nth-child(3)]:border-l-0 max-lg:[&:nth-child(3)]:pl-0"
          >
            <dt className="sr-only">{s.label}</dt>
            <dd>
              <span className="flex items-center gap-2 text-[40px] font-semibold leading-none tracking-[-0.03em] tabular-nums sm:text-[48px]">
                <span>
                  <span key={s.value} data-count={s.value}>
                    {Math.round(s.value).toLocaleString("en-IN")}
                  </span>
                  {s.suffix}
                </span>
                {s.live && (
                  <span className="relative ml-1 flex h-2.5 w-2.5" title="Live">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#6FA77F] opacity-60 motion-reduce:hidden" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#6FA77F]" />
                  </span>
                )}
              </span>
              <span
                className="mt-2 block max-w-[220px] text-[14px] leading-snug text-[#5E554B]"
                aria-hidden
              >
                {s.label}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Product tabs                                                        */
/* ------------------------------------------------------------------ */

const TAB_MS = 6500;

function ProductTabs({
  active,
  setActive,
}: {
  active: TabId;
  setActive: (t: TabId) => void;
}) {
  const tab = TABS.find((t) => t.id === active) ?? TABS[0];
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  // Tabs play through on their own until someone picks one; hover, focus or scrolling away pauses them.
  const [auto, setAuto] = useState(true);
  const [hold, setHold] = useState(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setAuto(false));
      return () => cancelAnimationFrame(id);
    }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), {
      threshold: 0.35,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const playing = auto && inView && !hold;
  const advance = () => {
    const i = TABS.findIndex((t) => t.id === active);
    setActive(TABS[(i + 1) % TABS.length].id);
  };
  const pick = (id: TabId) => {
    setAuto(false);
    setActive(id);
  };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next =
      (i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
    pick(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section
      ref={sectionRef}
      id="product"
      className="mx-auto max-w-[1240px] scroll-mt-20 px-5 py-24 md:px-8 lg:py-28"
    >
      <Eyebrow>Product</Eyebrow>
      <h2
        data-reveal
        className="mt-5 max-w-[760px] text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] [text-wrap:balance] sm:text-[52px]"
      >
        Everything for your next <span className="rwl-serif">job move</span>
      </h2>
      <p
        data-reveal
        className="mt-4 max-w-[560px] text-[17px] leading-relaxed text-[#5E554B]"
      >
        From finding the role to your final answer, in one workspace.
      </p>

      <div
        data-reveal
        role="tablist"
        aria-label="Rolewise features"
        onPointerEnter={() => setHold(true)}
        onPointerLeave={() => setHold(false)}
        onFocusCapture={() => setHold(true)}
        onBlurCapture={() => setHold(false)}
        className="mt-10 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]"
      >
        {TABS.map((t, i) => {
          const on = t.id === active;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={on}
              aria-controls={`panel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => pick(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={`relative flex min-h-[48px] shrink-0 items-center gap-2.5 overflow-hidden rounded-full border px-4 pr-5 text-[15px] font-medium transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714] focus-visible:ring-offset-2 ${
                on
                  ? "border-[#1A1714] bg-[#1A1714] text-white"
                  : "border-[#E6E0D7] bg-[#FFFFFF] text-[#3B342D] hover:border-[#1A1714]/40"
              }`}
            >
              <LineIcon name={t.icon} tone="bare" />
              {t.label}
              {on && auto && (
                <span
                  key={t.id}
                  className="rwl-progress"
                  style={{
                    animationDuration: `${TAB_MS}ms`,
                    animationPlayState: playing ? "running" : "paused",
                  }}
                  onAnimationEnd={advance}
                  aria-hidden
                />
              )}
            </button>
          );
        })}
      </div>

      <div
        key={tab.id}
        role="tabpanel"
        id={`panel-${tab.id}`}
        aria-labelledby={`tab-${tab.id}`}
        className={`rwl-swap mt-6 grid items-center gap-10 overflow-hidden rounded-[32px] bg-gradient-to-br ${tab.tint} p-6 sm:p-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14 lg:p-14`}
      >
        <div>
          <LineIcon name={tab.icon} size={52} />
          <h3 className="mt-6 text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#1A1714] [text-wrap:balance] sm:text-[34px]">
            {tab.title}
          </h3>
          <p className="mt-4 text-[17px] leading-relaxed text-[#3F3A2E]">
            {tab.body}
          </p>
          <ul className="mt-6 space-y-3">
            {tab.points.map((p) => (
              <li
                key={p}
                className="flex items-start gap-3 text-[15px] font-medium text-[#1A1714]"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <Tilt>
          <BrowserFrame src={tab.image} alt={tab.alt} />
        </Tilt>
      </div>
      {/* Preload the other screens so switching tabs never flashes. */}
      <div className="hidden" aria-hidden>
        {TABS.filter((t) => t.id !== tab.id).map((t) => (
          <img key={t.id} src={t.image} alt="" loading="lazy" />
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Interactive fit score                                               */
/* ------------------------------------------------------------------ */

function useAnimatedNumber(target: number) {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const start = current.current;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let id = 0;
    if (reduce || start === target) {
      id = requestAnimationFrame(() => {
        current.current = target;
        setValue(target);
      });
      return () => cancelAnimationFrame(id);
    }
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 600);
      const v = Math.round(start + (target - start) * (1 - Math.pow(1 - p, 4)));
      current.current = v;
      setValue(v);
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [target]);
  return value;
}

function bandFor(score: number) {
  if (score >= 80)
    return { label: "Strong fit", cls: "bg-[#6FA77F]/15 text-[#3F7A50]" };
  if (score >= 60)
    return { label: "Good fit", cls: "bg-[#6FA77F]/12 text-[#3F7A50]" };
  if (score >= 40)
    return { label: "Partial fit", cls: "bg-[#D49A35]/15 text-[#8A5F14]" };
  return { label: "Stretch role", cls: "bg-[#D97968]/15 text-[#A2483A]" };
}

const GLOW: Record<string, string> = {
  "Strong fit": "#6FA77F",
  "Good fit": "#FFD84D",
  "Partial fit": "#D49A35",
  "Stretch role": "#D97968",
};

function FitSimulator() {
  const [reqs, setReqs] = useState(SAMPLE_REQS);
  const score = useMemo(
    () =>
      Math.round(
        (reqs.reduce((s, r) => s + STATUS[r.status].weight, 0) / reqs.length) *
          100,
      ),
    [reqs],
  );
  const shown = useAnimatedNumber(score);
  const band = bandFor(score);
  const counts = STATUS_ORDER.map(
    (s) => reqs.filter((r) => r.status === s).length,
  );
  const gaps = reqs.filter(
    (r) => r.status === "missing" || r.status === "evidence",
  );

  const cycle = (i: number) =>
    setReqs((prev) =>
      prev.map((r, j) =>
        j === i
          ? {
              ...r,
              status: STATUS_ORDER[(STATUS_ORDER.indexOf(r.status) + 1) % 4],
            }
          : r,
      ),
    );

  return (
    <section
      id="fit"
      className="relative scroll-mt-20 overflow-hidden bg-[#1A1714] py-24 text-white lg:py-28"
    >
      <div
        className="rwl-dots pointer-events-none absolute inset-0"
        aria-hidden
      />
      <CursorGlow x={22} y={18} size={520} />
      <div className="relative mx-auto grid max-w-[1240px] gap-12 px-5 md:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div className="relative z-10 lg:sticky lg:top-28 lg:self-start">
          <Eyebrow dark>Fit score</Eyebrow>
          <h2
            data-reveal
            className="mt-5 text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] [text-wrap:balance] sm:text-[52px]"
          >
            A score you can{" "}
            <span className="rwl-serif text-[#FFD84D]">check yourself</span>
          </h2>
          <p className="mt-5 max-w-[440px] text-[17px] leading-relaxed text-white/70">
            Tap a requirement to change how well your resume backs it, and watch
            the score follow. This is the formula Rolewise uses, so your own
            score will never be a mystery.
          </p>
          <dl className="mt-8 grid max-w-[480px] grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            {STATUS_ORDER.map((s) => (
              <div
                key={s}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ background: STATUS[s].color }}
                  aria-hidden
                />
                <dt className="whitespace-nowrap text-[14px] text-white/80">
                  {STATUS[s].label}
                </dt>
                <dd className="ml-auto text-[14px] font-semibold tabular-nums">
                  {Math.round(STATUS[s].weight * 100)}%
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative">
          {/* Soft glow behind the card; its colour follows the fit band. */}
          <div
            className="rwl-fit-glow pointer-events-none absolute -inset-10 rounded-[48px]"
            style={{ backgroundColor: GLOW[band.label] ?? "#FFD84D" }}
            aria-hidden
          />
          <div className="rwl-beam relative z-10 rounded-[28px] bg-[#FFFFFF] p-6 text-[#1A1714] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)] sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[14px] font-medium text-[#5E554B]">
                  Sample role: Business Analyst
                </p>
                <div className="mt-1 flex items-end gap-3">
                  <span
                    className="text-[64px] font-semibold leading-none tracking-[-0.04em] tabular-nums"
                    aria-hidden
                  >
                    {shown}%
                  </span>
                  <span
                    className={`mb-2 rounded-full px-2.5 py-1 text-[13px] font-semibold ${band.cls}`}
                  >
                    {band.label}
                  </span>
                </div>
                <p className="sr-only" aria-live="polite">
                  Fit score {score} percent, {band.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReqs(SAMPLE_REQS)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#E6E0D7] px-4 text-[14px] font-medium text-[#3B342D] hover:border-[#1A1714]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden /> Reset
              </button>
            </div>

            <div
              className="mt-5 flex h-3 gap-[3px] overflow-hidden rounded-full"
              aria-hidden
            >
              {STATUS_ORDER.map((s, i) => (
                <span
                  key={s}
                  className="rwl-seg"
                  style={{
                    flexGrow: counts[i],
                    flexBasis: 0,
                    background: STATUS[s].color,
                  }}
                />
              ))}
            </div>

            <ul className="mt-6 space-y-2.5">
              {reqs.map((r, i) => (
                <li key={r.text}>
                  <button
                    type="button"
                    onClick={() => cycle(i)}
                    aria-label={`${r.text}: ${STATUS[r.status].label}. Activate to change.`}
                    className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl border border-[#E6E0D7] bg-white px-4 py-3 text-left transition hover:border-[#1A1714]/30 hover:shadow-[0_8px_20px_-12px_rgba(26,23,20,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: STATUS[r.status].color }}
                      aria-hidden
                    />
                    <span className="flex-1 text-[15px] font-medium">
                      {r.text}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${STATUS[r.status].chip}`}
                    >
                      {STATUS[r.status].label}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-2xl bg-[#FFF6D1] p-4">
              <p className="flex items-start gap-2.5 text-[14px] leading-relaxed text-[#4A3F12]">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {gaps.length === 0
                  ? "Every requirement is backed. Your prep plan would focus on sharpening your strongest stories."
                  : `Your prep plan would start with: ${gaps.map((g) => g.text.toLowerCase()).join("; ")}.`}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Practice modes, with a live browser check                          */
/* ------------------------------------------------------------------ */

type Mode = "text" | "voice" | "video";
const MODES: { id: Mode; label: string; icon: typeof Mic; body: string }[] = [
  {
    id: "text",
    label: "Text",
    icon: MessageSquare,
    body: "Type your answer and shape it before you say it out loud. Best for a first draft of a story.",
  },
  {
    id: "voice",
    label: "Voice",
    icon: Mic,
    body: "Say your answer out loud. Rolewise writes down what you say and reviews it against the role.",
  },
  {
    id: "video",
    label: "Video",
    icon: Video,
    body: "Record yourself on camera to see how you come across, then get the same answer feedback.",
  },
];

function useSpeechSupport() {
  const [support, setSupport] = useState<"unknown" | "live" | "server">(
    "unknown",
  );
  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    const id = requestAnimationFrame(() =>
      setSupport(
        w.SpeechRecognition || w.webkitSpeechRecognition ? "live" : "server",
      ),
    );
    return () => cancelAnimationFrame(id);
  }, []);
  return support;
}

function Practice() {
  const [mode, setMode] = useState<Mode>("voice");
  const support = useSpeechSupport();
  const m = MODES.find((x) => x.id === mode) ?? MODES[1];

  return (
    <section
      id="practice"
      className="mx-auto max-w-[1240px] scroll-mt-20 px-5 py-24 md:px-8 lg:py-28"
    >
      <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="relative">
          <img
            src={photo(PHOTOS.videoCall, 1000)}
            alt="A man practising an interview answer on a video call"
            loading="lazy"
            className="aspect-[4/3] w-full rounded-[28px] bg-[#E9E7DF] object-cover"
          />
          <div className="absolute bottom-5 left-5 right-5 flex items-center gap-3 rounded-2xl border border-white/20 bg-[#1A1714]/85 px-4 py-3 text-white backdrop-blur sm:right-auto">
            <span className="relative flex h-3 w-3" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D97968] opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-[#D97968]" />
            </span>
            <p className="text-[14px]">
              {mode === "text" ? "Drafting" : "Recording"}:{" "}
              <span className="text-white/70">
                {mode === "text"
                  ? "take as long as you need"
                  : "your answer is kept even if feedback fails"}
              </span>
            </p>
          </div>
        </div>

        <div>
          <Eyebrow>Practice</Eyebrow>
          <h2
            data-reveal
            className="mt-5 text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] [text-wrap:balance] sm:text-[52px]"
          >
            Rehearse the way you will{" "}
            <span className="rwl-serif">actually answer</span>
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-[#5E554B]">
            Knowing an answer and saying it are different skills. Practise for a
            specific job or run quick drills, in the format that feels hardest.
          </p>

          <div
            role="radiogroup"
            aria-label="Practice mode"
            className="mt-8 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#E9E7DF] p-1.5"
          >
            {MODES.map((x) => {
              const on = x.id === mode;
              return (
                <button
                  key={x.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setMode(x.id)}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl text-[15px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714] ${
                    on
                      ? "bg-[#FFFFFF] text-[#1A1714] shadow-[0_4px_14px_-6px_rgba(26,23,20,0.35)]"
                      : "text-[#5E554B] hover:text-[#1A1714]"
                  }`}
                >
                  <x.icon className="h-4 w-4" aria-hidden />
                  {x.label}
                </button>
              );
            })}
          </div>

          <div
            key={mode}
            className="rwl-fade mt-5 rounded-2xl border border-[#E6E0D7] bg-[#FFFFFF] p-6"
            aria-live="polite"
          >
            <p className="text-[16px] leading-relaxed text-[#3B342D]">
              {m.body}
            </p>
            {mode !== "text" && support !== "unknown" && (
              <p
                className={`mt-4 flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-[14px] leading-relaxed ${
                  support === "live"
                    ? "bg-[#6FA77F]/12 text-[#2F5E3D]"
                    : "bg-[#D49A35]/12 text-[#6E4A0E]"
                }`}
              >
                {support === "live" ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden
                  />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                )}
                {support === "live"
                  ? "Good news: this browser writes down your answer live, for free, while you speak."
                  : "This browser cannot transcribe live, so your recording is transcribed after you stop. For live transcription, use Chrome or Edge."}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* First ten minutes, moments, trust, FAQ                              */
/* ------------------------------------------------------------------ */

function FirstTen() {
  return (
    <section id="start" className="scroll-mt-20 bg-[#FFFFFF] py-24 lg:py-28">
      <div className="mx-auto max-w-[1240px] px-5 md:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <Eyebrow>Getting started</Eyebrow>
            <h2
              data-reveal
              className="mt-5 max-w-[640px] text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] [text-wrap:balance] sm:text-[52px]"
            >
              Your first <span className="rwl-serif">ten minutes</span>, so
              nothing trips you up
            </h2>
          </div>
          <p className="max-w-[420px] text-[16px] leading-relaxed text-[#5E554B]">
            The places people usually get stuck, answered before you get there.
          </p>
        </div>
        <ul className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {FIRST_TEN.map((s) => (
            <li
              key={s.title}
              data-reveal
              className="flex flex-col rounded-[24px] border border-[#E6E0D7] bg-white p-6"
            >
              <LineIcon name={s.icon} size={48} />
              <h3 className="mt-5 text-[19px] font-semibold leading-snug">
                {s.title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#5E554B]">
                {s.body}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const FIELDS = [
  "Sales",
  "Engineering",
  "Operations",
  "Data & AI",
  "Marketing",
  "Customer Success",
  "Finance & Legal",
  "Product",
  "People & HR",
  "Design",
];

function Moments() {
  return (
    <section className="mx-auto max-w-[1240px] px-5 py-24 md:px-8 lg:py-28">
      <Eyebrow>Why Rolewise</Eyebrow>
      <h2
        data-reveal
        className="mt-5 max-w-[720px] text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] [text-wrap:balance] sm:text-[52px]"
      >
        Built for the moments that{" "}
        <span className="rwl-serif">decide an interview</span>
      </h2>

      <div className="mt-14 grid auto-rows-[minmax(220px,auto)] gap-5 md:grid-cols-2 lg:grid-cols-4">
        {/* Large photo tile */}
        <figure
          data-reveal
          className="rwl-bento group relative overflow-hidden rounded-[28px] bg-[#E9E7DF] md:row-span-2 lg:col-span-2"
        >
          <img
            src={photo(PHOTOS.practice, 1100)}
            alt="A woman practising an interview answer on a video call at home"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#1A1714]/85 via-[#1A1714]/20 to-transparent"
            aria-hidden
          />
          <figcaption className="absolute inset-x-0 bottom-0 p-7 text-white">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] backdrop-blur">
              <Mic className="h-3.5 w-3.5" aria-hidden /> Text, voice or video
            </span>
            <h3 className="mt-3 text-[28px] font-semibold leading-tight">
              Practice that <span className="rwl-serif">feels real</span>
            </h3>
            <p className="mt-1.5 max-w-[380px] text-[15px] leading-relaxed text-white/75">
              Say it out loud until the answer sounds like you.
            </p>
          </figcaption>
        </figure>

        {/* Find jobs tile */}
        <div
          data-reveal
          className="rwl-bento relative overflow-hidden rounded-[28px] bg-[#FFD84D] p-7 lg:col-span-2"
        >
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/35 blur-3xl"
            aria-hidden
          />
          <span className="relative inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1A1714] text-[#FFD84D]">
            <Search className="h-5 w-5" aria-hidden />
          </span>
          <h3 className="relative mt-5 text-[24px] font-semibold leading-tight text-[#1A1714]">
            Real jobs in <span className="rwl-serif">every field</span>,
            refreshed hourly
          </h3>
          <ul
            className="relative mt-5 flex flex-wrap gap-2"
            aria-label="Job fields"
          >
            {FIELDS.map((f) => (
              <li
                key={f}
                className="rounded-full bg-white/70 px-3 py-1.5 text-[13px] font-medium text-[#1A1714]"
              >
                {f}
              </li>
            ))}
          </ul>
        </div>

        {/* Resume tile */}
        <figure
          data-reveal
          className="rwl-bento group overflow-hidden rounded-[28px] bg-[#E4F1E7]"
        >
          <img
            src={photo(PHOTOS.resume, 700)}
            alt="A recruiter reading a resume"
            loading="lazy"
            className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
          <figcaption className="p-6">
            <h3 className="text-[19px] font-semibold">
              Your resume, read properly
            </h3>
            <p className="mt-1 text-[14px] leading-relaxed text-[#4D453C]">
              One requirement at a time, like a recruiter.
            </p>
          </figcaption>
        </figure>

        {/* Rowi tile */}
        <div
          data-reveal
          className="rwl-bento relative flex flex-col justify-between overflow-hidden rounded-[28px] bg-[#1A1714] p-6 text-white"
        >
          <div
            className="pointer-events-none absolute -bottom-10 -right-10 h-40 w-40 rounded-full bg-[#FFD84D]/25 blur-3xl"
            aria-hidden
          />
          <div className="relative">
            <h3 className="text-[19px] font-semibold">
              Rowi <span className="rwl-serif text-[#FFD84D]">explains</span>,
              never guesses
            </h3>
            <p className="mt-1 text-[14px] leading-relaxed text-white/65">
              Answers come from Rolewise&rsquo;s own help.
            </p>
          </div>
          <div className="relative mt-4 flex items-end justify-between">
            <button
              type="button"
              onClick={() => openRowi()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#FFD84D] px-4 text-[13px] font-semibold text-[#1A1714] transition hover:bg-[#FFE27A] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Ask Rowi <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
            <Mascot size={84} title="Rowi, the Rolewise prep buddy" />
          </div>
        </div>

        {/* Wide closing tile */}
        <figure
          data-reveal
          className="rwl-bento group relative min-h-[260px] overflow-hidden rounded-[28px] bg-[#FBE6E1] md:col-span-2 lg:col-span-4"
        >
          <img
            src={photo(PHOTOS.interview, 1600)}
            alt="A candidate in an interview with a hiring manager"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover object-[50%_35%] transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#1A1714]/85 via-[#1A1714]/45 to-transparent"
            aria-hidden
          />
          <figcaption className="relative flex h-full max-w-[520px] flex-col justify-center p-8 text-white sm:p-10">
            <h3 className="text-[32px] font-semibold leading-tight">
              Walk in <span className="rwl-serif text-[#FFD84D]">ready</span>
            </h3>
            <p className="mt-2 text-[16px] leading-relaxed text-white/80">
              Know your strongest stories and the gaps you have already prepared
              for.
            </p>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function Trust() {
  const items = [
    {
      icon: Lock,
      title: "Your resume stays yours",
      body: "Saved to your account and used only to match the jobs you add.",
    },
    {
      icon: FileText,
      title: "No guessed resume text",
      body: "If a file cannot be read, Rolewise says so and offers a manual option.",
    },
    {
      icon: CheckCircle2,
      title: "Answers are never lost",
      body: "Every answer is saved as you go. If Rowi can't give feedback right away, your recording is kept.",
    },
  ];
  return (
    <section className="rwl-hero-bg relative overflow-hidden py-24 text-white lg:py-28">
      <CursorGlow x={18} y={70} size={560} />
      <div
        className="rwl-grid-lines pointer-events-none absolute inset-0"
        aria-hidden
      />
      <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-5 md:px-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <Eyebrow dark>Trust</Eyebrow>
          <h2
            data-reveal
            className="mt-5 text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] [text-wrap:balance] sm:text-[52px]"
          >
            Rowi, a prep buddy{" "}
            <span className="rwl-serif text-[#FFD84D]">you can trust</span>
          </h2>
          <p className="mt-4 max-w-[400px] text-[17px] leading-relaxed text-white/70">
            Preparation only helps if what it tells you is true. These rules are
            built into the product.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
          {items.map((p) => (
            <div
              key={p.title}
              data-reveal
              className="flex gap-4 rounded-3xl border border-white/15 bg-white/[0.07] p-6 backdrop-blur-sm"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFD84D] text-[#1A1714]">
                <p.icon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-[18px] font-semibold">{p.title}</h3>
                <p className="mt-1 text-[15px] leading-relaxed text-white/70">
                  {p.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section
      id="faq"
      className="mx-auto grid max-w-[1240px] scroll-mt-20 gap-12 px-5 py-24 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:py-28"
    >
      <div className="lg:sticky lg:top-28 lg:self-start">
        <Eyebrow>FAQ</Eyebrow>
        <h2
          data-reveal
          className="mt-5 text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[52px]"
        >
          Questions, <span className="rwl-serif">answered</span>
        </h2>
        <p className="mt-4 max-w-[380px] text-[16px] leading-relaxed text-[#5E554B]">
          The things people ask most before they start. Anything else, Rowi is
          around.
        </p>

        <div className="relative mt-10 max-w-[400px] overflow-hidden rounded-[28px] bg-[#1A1714] p-6 pr-36 text-white">
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-[#FFD84D]/25 blur-3xl"
            aria-hidden
          />
          <p className="relative text-[19px] font-semibold leading-snug">
            Still have a question?
          </p>
          <p className="relative mt-1.5 text-[14px] leading-relaxed text-white/70">
            Ask Rowi, your prep buddy. Answers in seconds.
          </p>
          <button
            type="button"
            onClick={() => openRowi()}
            className="relative mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FFD84D] px-5 text-[14px] font-semibold text-[#1A1714] transition hover:bg-[#FFE27A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1714]"
          >
            Ask Rowi
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
          <div className="absolute -bottom-3 right-3">
            <Mascot size={118} title="Rowi, the Rolewise prep buddy" />
          </div>
        </div>

        <ul
          className="mt-6 flex flex-wrap gap-2"
          aria-label="Quick questions for Rowi"
        >
          {[
            "How does voice practice work?",
            "What should I prepare first?",
          ].map((q) => (
            <li key={q}>
              <button
                type="button"
                onClick={() => openRowi(q)}
                className="min-h-[40px] rounded-full border border-[#E6E0D7] bg-[#FFFFFF] px-4 text-[14px] font-medium text-[#3B342D] transition hover:border-[#1A1714]/40 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
              >
                {q}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="divide-y divide-[#E6E0D7] border-y border-[#E6E0D7]">
        {FAQS.map((item, i) => {
          const isOpen = open === i;
          return (
            <div key={item.q}>
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-6 py-5 text-left text-[18px] font-semibold text-[#1A1714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
                >
                  {item.q}
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#6B6259] transition-transform ${isOpen ? "rotate-180" : ""}`}
                    aria-hidden
                  />
                </button>
              </h3>
              <div
                id={`faq-${i}`}
                hidden={!isOpen}
                className="pb-6 pr-10 text-[16px] leading-relaxed text-[#5E554B]"
              >
                {item.a}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [tab, setTab] = useState<TabId>("jobs");
  const { session } = useAuth();

  // Scroll reveals: content rises into place as it enters the viewport.
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const els = gsap.utils.toArray<HTMLElement>(".rwl [data-reveal]");
      gsap.set(els, { autoAlpha: 0, y: 28 });
      ScrollTrigger.batch(els, {
        start: "top 90%",
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            autoAlpha: 1,
            y: 0,
            duration: 0.8,
            ease: "power3.out",
            stagger: 0.07,
            overwrite: true,
            clearProps: "transform",
          }),
      });
    });
    return () => mm.revert();
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="rwl min-h-screen w-full bg-[#FAF8F4] text-[#1A1714] [scroll-behavior:smooth]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-[#FFD84D] focus:px-4 focus:py-2 focus:text-[#1A1714]"
      >
        Skip to content
      </a>

      <header
        className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ${
          scrolled && !menuOpen
            ? "border-white/50 bg-white/95 supports-[backdrop-filter]:bg-white/65 shadow-[0_8px_24px_-18px_rgba(26,23,20,0.35)] backdrop-blur-md backdrop-saturate-150"
            : "border-[#E6E0D7] bg-white"
        }`}
      >
        <div className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between px-5 md:px-8">
          <Link
            href="/welcome"
            aria-label="Rolewise home"
            className="block w-[150px]"
          >
            <RolewiseLogo />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
            {NAV.map((n) => (
              <a
                key={n.label}
                href={n.href}
                onClick={() => n.tab && setTab(n.tab)}
                className="inline-flex min-h-[44px] items-center rounded-md px-1 text-[15px] font-medium text-[#4D453C] transition-colors hover:text-[#1A1714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714] focus-visible:ring-offset-2"
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            {!session && (
              <Link
                href="/auth"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#1A1714]/80 px-5 text-[14px] font-medium text-[#1A1714] transition hover:bg-[#1A1714] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714] focus-visible:ring-offset-2"
              >
                Sign in
              </Link>
            )}
            <CtaButton className="min-h-[44px] px-5 text-[14px] shadow-none" />
          </div>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E6E0D7] text-[#1A1714] lg:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
        {menuOpen && (
          <div className="border-t border-[#E6E0D7] px-5 pb-6 pt-2 lg:hidden">
            {NAV.map((n) => (
              <a
                key={n.label}
                href={n.href}
                onClick={() => {
                  if (n.tab) setTab(n.tab);
                  setMenuOpen(false);
                }}
                className="block border-b border-[#E6E0D7] py-4 text-[17px] font-medium"
              >
                {n.label}
              </a>
            ))}
            <div className="mt-5 flex flex-col gap-3">
              {!session && (
                <Link
                  href="/auth"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#1A1714] font-medium"
                >
                  Sign in
                </Link>
              )}
              <CtaButton variant="ink" />
            </div>
          </div>
        )}
      </header>

      <main id="main">
        <Hero onFindJobs={() => setTab("jobs")} />
        <LiveStats />

        <ProductTabs active={tab} setActive={setTab} />
        <FitSimulator />
        <Practice />
        <FirstTen />
        <Moments />
        <Trust />
        <Faq />

        <section className="px-5 pb-12 md:px-8">
          <div
            data-reveal
            className="rwl-cta-bg relative mx-auto max-w-[1240px] overflow-hidden rounded-[36px] px-8 py-14 sm:px-14 lg:px-20 lg:py-20"
          >
            <div
              className="pointer-events-none absolute -right-10 -top-10 h-72 w-72 rounded-full bg-white/30 blur-3xl"
              aria-hidden
            />
            <div className="relative grid items-center gap-10 lg:grid-cols-[1.3fr_0.7fr]">
              <div>
                <h2 className="max-w-[620px] text-[38px] font-semibold leading-[1.04] tracking-[-0.035em] text-[#1A1714] [text-wrap:balance] sm:text-[56px]">
                  Your next interview is for one role.{" "}
                  <span className="rwl-serif">Prepare for that one.</span>
                </h2>
                <p className="mt-5 max-w-[460px] text-[17px] leading-relaxed text-[#4A3F12]">
                  Add the job, add your resume, and see where you stand in about
                  ten minutes.
                </p>
                <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                  <CtaButton variant="ink" />
                  <a
                    href="#start"
                    className="inline-flex min-h-[50px] items-center justify-center rounded-full border border-[#1A1714]/30 px-7 text-[15px] font-medium text-[#1A1714] hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]"
                  >
                    What you need first
                  </a>
                </div>
              </div>
              <div className="relative mx-auto hidden w-full max-w-[380px] lg:block">
                <CtaIllustration />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-[1240px] px-5 pb-10 pt-6 md:px-8">
        <div className="flex flex-col justify-between gap-8 border-t border-[#E6E0D7] pt-10 md:flex-row md:items-start">
          <div className="max-w-[300px]">
            <div className="w-[140px]">
              <RolewiseLogo />
            </div>
            <p className="mt-4 text-[14px] leading-relaxed text-[#5E554B]">
              Prepare for the role, not just the interview.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 text-[14px] sm:grid-cols-3">
            <div>
              <p className="font-semibold">Product</p>
              <ul className="mt-2 space-y-0.5 text-[#5E554B]">
                <li>
                  <a
                    href="#product"
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    Features
                  </a>
                </li>
                <li>
                  <a
                    href="#product"
                    onClick={() => setTab("jobs")}
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    Find jobs
                  </a>
                </li>
                <li>
                  <a
                    href="#fit"
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    Fit score
                  </a>
                </li>
                <li>
                  <a
                    href="#practice"
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    Practice
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-semibold">Account</p>
              <ul className="mt-2 space-y-0.5 text-[#5E554B]">
                <li>
                  <Link
                    href="/auth"
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link
                    href="/auth?mode=signup"
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    Create account
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-semibold">Help</p>
              <ul className="mt-2 space-y-0.5 text-[#5E554B]">
                <li>
                  <a
                    href="#start"
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    Getting started
                  </a>
                </li>
                <li>
                  <a
                    href="#faq"
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    FAQ
                  </a>
                </li>
                <li>
                  <Link
                    href="/privacy"
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link
                    href="/terms"
                    className="inline-flex min-h-[32px] items-center hover:text-[#1A1714]"
                  >
                    Terms
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-2 text-[13px] text-[#5E554B] sm:flex-row">
          <p>© {new Date().getFullYear()} Rolewise</p>
          <p>
            Photos from{" "}
            <a
              href="https://unsplash.com"
              className="inline-flex items-center gap-0.5 underline-offset-2 hover:underline"
              rel="noreferrer"
              target="_blank"
            >
              Unsplash <ArrowUpRight className="h-3 w-3" aria-hidden />
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
