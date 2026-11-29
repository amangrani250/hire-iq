import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BrainCircuit,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clock,
  Code2,
  Compass,
  Cpu,
  FileCode,
  FileText,
  Gauge,
  LayoutDashboard,
  ListChecks,
  Map,
  MessageSquare,
  Mic,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Terminal,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import MarketingHeader from './layout/MarketingHeader';
import Button from './ui/Button';
import { cn } from '../lib/cn';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

const EASE = [0.22, 1, 0.36, 1] as const;

const TRUST_STATS = [
  { value: '3', label: 'ways to practise', detail: 'Resume, technical, code' },
  { value: '10+', label: 'coding languages', detail: 'Across technical rounds' },
  { value: '7–30', label: 'day roadmaps', detail: 'Built around your gaps' },
  { value: '0', label: 'sign-ups required', detail: 'Start in one click' },
];

const FEATURES = [
  {
    icon: BrainCircuit,
    title: 'AI Resume Analyzer',
    tag: 'Resume intelligence',
    body: 'Upload a PDF or DOCX and get a structured read on your strengths, gaps, and how your experience maps to the role.',
    to: '/upload',
  },
  {
    icon: Gauge,
    title: 'ATS Score Checker',
    tag: 'Readiness',
    body: 'A 0–100 score across keywords, formatting, sections, impact, and readability — with the specific fixes that move it.',
    to: '/builder',
  },
  {
    icon: Mic,
    title: 'AI Interview Preparation',
    tag: 'Voice-native',
    body: 'A realistic conversation with Aira that follows up on your answers, listens for silence, and responds like a real interviewer.',
    to: '/upload',
  },
  {
    icon: Briefcase,
    title: 'Job Recommendation',
    tag: 'Role matching',
    body: 'Target a role and see how your profile lines up before you apply — then practise the expectations that role actually has.',
    to: '/job-prep',
  },
  {
    icon: Compass,
    title: 'Career Guidance',
    tag: 'Direction',
    body: 'Turn a goal into a day-by-day plan that mixes study, practice, revision, and mock rounds at a pace you can keep.',
    to: '/job-prep',
  },
  {
    icon: Target,
    title: 'Skill Gap Analysis',
    tag: 'Signal',
    body: 'See which skills the role expects, which ones you can already prove, and what to close first to change the outcome.',
    to: '/upload',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Bring your resume',
    description:
      'Upload a PDF or DOCX, or build one in the studio. HireIQ extracts your role, skills, and projects to shape the session.',
    tag: 'PDF · DOCX · Studio',
    icon: FileText,
  },
  {
    number: '02',
    title: 'Rehearse with Aira',
    description:
      'Run a resume-aware voice interview, a configured technical screen, or a timed coding round — and answer by voice or text.',
    tag: 'Voice · Technical · Code',
    icon: Mic,
  },
  {
    number: '03',
    title: 'Act on the signal',
    description:
      'Read the transcript, review the scorecard, and get a short list of what to fix before the next real conversation.',
    tag: 'Report · Gaps · Roadmap',
    icon: BarChart3,
  },
];

const PILLARS = [
  {
    icon: Zap,
    title: 'Intelligent automation',
    copy: 'Resume parsing, question generation, follow-ups, and scoring run in one loop — no tab-hopping, no setup calls.',
  },
  {
    icon: Target,
    title: 'Personalized recommendations',
    copy: 'Questions come from your experience. The roadmap comes from the gaps we find. Nothing is sourced from a generic question bank.',
  },
  {
    icon: BrainCircuit,
    title: 'Career-focused coaching',
    copy: 'Feedback reads like a coach: what landed, what wobbled, and the single next thing worth rehearsing.',
  },
];

const COMPARISON = [
  ['Question banks', 'Questions from your resume'],
  ['A score with no context', 'Transcript, strengths, and next steps'],
  ['Guesswork between rounds', 'Skill gaps and a day-by-day plan'],
];

const TESTIMONIALS = [
  {
    quote:
      'The follow-up questions were the part that got me. Aira caught the gap in my answer and pushed on it — exactly like the real interview did.',
    name: 'Aarav Mehta',
    role: 'Frontend Engineer',
    detail: 'Senior · React',
    initials: 'AM',
    tone: 'from-indigo-500 to-violet-600',
  },
  {
    quote:
      'I had been rewriting my resume for weeks. The ATS breakdown told me what to cut and what to prove in about ten minutes.',
    name: 'Sofia Ramirez',
    role: 'Product Analyst',
    detail: 'Career switch',
    initials: 'SR',
    tone: 'from-violet-500 to-fuchsia-600',
  },
  {
    quote:
      'The 14-day roadmap gave me a structure when I felt overwhelmed. Study, practise, revise — in that order, every day.',
    name: 'Daniel Okafor',
    role: 'New Grad · CS',
    detail: 'Backend track',
    initials: 'DO',
    tone: 'from-sky-500 to-indigo-600',
  },
];

interface RevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

function Reveal({ children, delay = 0, className }: RevealProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: EASE }}
      viewport={{ once: true, margin: '-60px' }}
    >
      {children}
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   Shared visual primitives
   ──────────────────────────────────────────────────────────────────────────── */

function GaugeRing({
  value,
  display,
  caption,
  size = 84,
  strokeWidth = 7,
  trackColor = 'hsl(var(--border))',
  strokeColor = 'hsl(var(--primary))',
  valueClassName = 'text-foreground',
  captionClassName = 'text-muted-foreground',
}: {
  value: number;
  display?: string;
  caption?: string;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  strokeColor?: string;
  valueClassName?: string;
  captionClassName?: string;
}) {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1, Math.max(0, value / 100));

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          stroke={trackColor}
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          stroke={strokeColor}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cn('font-display font-semibold leading-none tracking-[-0.04em]', valueClassName)}
          style={{ fontSize: size * 0.255 }}
        >
          {display ?? value}
        </span>
        {caption && (
          <span
            className={cn(
              'mt-1 font-mono text-[7.5px] uppercase tracking-[0.1em]',
              captionClassName
            )}
          >
            {caption}
          </span>
        )}
      </span>
    </div>
  );
}

function AreaChart({
  id,
  className,
  stroke = '#a78bfa',
}: {
  id: string;
  className?: string;
  stroke?: string;
}) {
  const line =
    'M0 70 L36 61 L72 65 L108 45 L144 51 L180 35 L216 41 L252 22 L288 28 L320 13';

  return (
    <svg
      viewBox="0 0 320 88"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.32" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L320 88 L0 88 Z`} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Waveform({
  heights = [7, 12, 5, 15, 9, 16, 6, 11],
  className,
  barClassName = 'bg-indigo-300/80',
}: {
  heights?: number[];
  className?: string;
  barClassName?: string;
}) {
  return (
    <span className={cn('flex items-center gap-[3px]', className)} aria-hidden="true">
      {heights.map((height, index) => (
        <span
          key={index}
          className={cn(
            'w-[3px] rounded-full motion-safe:animate-[wave_1.1s_ease-in-out_infinite]',
            barClassName
          )}
          style={{ height, animationDelay: `${index * 0.08}s` }}
        />
      ))}
    </span>
  );
}

function Stars() {
  return (
    <div className="flex items-center gap-0.5" aria-label="Rated 5 out of 5">
      {Array.from({ length: 5 }).map((_, index) => (
        <Star key={index} size={13} className="fill-primary text-primary" />
      ))}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   Dashboard previews
   ──────────────────────────────────────────────────────────────────────────── */

function HeroDashboard() {
  const reduceMotion = useReducedMotion();

  return (
    <div
      className="relative mx-auto w-full max-w-[610px]"
      role="img"
      aria-label="HireIQ dashboard preview: 92 ATS score, 8.4 interview performance, and recommended next steps."
    >
      <div
        aria-hidden="true"
        className="absolute -inset-12 -z-10 rounded-[48px] blur-3xl"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 60% 60% at 55% 45%, rgba(124,58,237,0.4), transparent 70%)',
        }}
      />

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 26 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.75, delay: 0.15, ease: EASE }}
        className="relative"
      >
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-1.5 shadow-[0_50px_120px_-40px_rgba(76,29,149,0.9)] backdrop-blur">
          <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#080d1c]">
            <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2">
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
              </span>
              <span className="mx-auto flex items-center gap-1.5 truncate rounded-md border border-white/[0.06] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[8.5px] text-white/35">
                app.hireiq.com/dashboard
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[8px] font-medium text-emerald-300">
                <span className="h-1 w-1 rounded-full bg-emerald-400" />
                Aira online
              </span>
            </div>

            <div className="p-3 sm:p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[7.5px] uppercase tracking-[0.16em] text-white/30">
                    Career overview
                  </p>
                  <p className="mt-1 text-[13px] font-medium text-white">Good morning, Aryan</p>
                </div>
                <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[8px] text-white/40">
                  Last 30 days
                </span>
              </div>

              <div className="mt-3 grid gap-2.5 min-[1200px]:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)]">
                <div className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[8px] uppercase tracking-[0.12em] text-white/35">
                      ATS score
                    </p>
                    <span className="inline-flex items-center gap-0.5 text-[8px] font-medium text-emerald-300">
                      <TrendingUp size={9} />
                      +6
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <GaugeRing
                      value={92}
                      display="92"
                      size={62}
                      strokeWidth={6}
                      trackColor="rgba(255,255,255,0.09)"
                      strokeColor="#a78bfa"
                      valueClassName="text-white"
                    />
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-medium text-white/80">Strong match</p>
                      <p className="mt-0.5 text-[8.5px] text-white/35">Frontend · Senior</p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        <span className="rounded border border-white/[0.08] px-1 py-0.5 text-[7.5px] text-white/45">
                          Keywords
                        </span>
                        <span className="rounded border border-white/[0.08] px-1 py-0.5 text-[7.5px] text-white/45">
                          Impact
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[8px] uppercase tracking-[0.12em] text-white/35">
                      Interview performance
                    </p>
                    <span className="font-display text-[11px] font-semibold text-white">
                      8.4<span className="text-[7px] font-normal text-white/30">/10</span>
                    </span>
                  </div>
                  <AreaChart id="hero-perf" className="mt-1 h-[52px] w-full" />
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-center">
                    {[
                      ['Clarity', '86'],
                      ['Structure', '78'],
                      ['Depth', '72'],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded border border-white/[0.05] bg-white/[0.02] py-1"
                      >
                        <p className="font-mono text-[6.5px] uppercase tracking-[0.08em] text-white/30">
                          {label}
                        </p>
                        <p className="mt-0.5 text-[9px] font-medium text-white/70">{value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 rounded-lg border border-white/[0.07] bg-white/[0.03] p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[8px] uppercase tracking-[0.12em] text-white/35">
                    Recommended next steps
                  </p>
                  <span className="text-[8px] font-medium text-violet-300">View plan</span>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {[
                    'Add 2 impact metrics to your latest role',
                    'Rehearse the React render-loop answer',
                  ].map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-1.5 text-[9px] text-white/55"
                    >
                      <span className="flex h-3 w-3 shrink-0 items-center justify-center rounded-full border border-white/15 text-white/40">
                        <Check size={7} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

const DASH_NAV = [
  { label: 'Overview', icon: LayoutDashboard, active: true },
  { label: 'Resume', icon: FileText },
  { label: 'Interviews', icon: Mic },
  { label: 'Skills', icon: BarChart3 },
  { label: 'Roadmap', icon: Map },
  { label: 'Settings', icon: Settings2 },
];

const DASH_KPIS = [
  { label: 'Resume score', value: '92', unit: '/100', change: '+6 this week', icon: FileText },
  { label: 'Interview score', value: '8.4', unit: '/10', change: '+0.7 this week', icon: Mic },
  { label: 'Skills tracked', value: '14', unit: '', change: '3 gaps open', icon: BarChart3 },
  { label: 'Roadmap', value: '7', unit: ' days', change: 'On track', icon: Map },
];

function DashboardMock() {
  return (
    <div
      className="relative mx-auto max-w-[1120px]"
      role="img"
      aria-label="HireIQ dashboard showing resume score 92, interview score 8.4, skill analysis, recommended roles, and next actions."
    >
      <div
        aria-hidden="true"
        className="absolute -inset-x-4 -inset-y-12 -z-10 rounded-[56px] blur-3xl"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 55% 55% at 50% 40%, hsl(var(--primary) / 0.28), transparent 72%)',
        }}
      />

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-1.5 shadow-[0_60px_140px_-50px_rgba(76,29,149,0.85)]">
        <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#080d1c]">
          <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2.5">
            <span className="flex gap-1.5" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-white/15" />
              <span className="h-2 w-2 rounded-full bg-white/15" />
              <span className="h-2 w-2 rounded-full bg-white/15" />
            </span>
            <span className="mx-auto flex items-center gap-1.5 truncate rounded-md border border-white/[0.06] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[8.5px] text-white/35">
              <ShieldCheck size={9} className="text-emerald-300" />
              app.hireiq.com/dashboard
            </span>
            <span className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[8px] text-white/40 sm:inline-flex">
              Demo workspace
            </span>
          </div>

          <div className="flex">
            <aside className="hidden w-[172px] shrink-0 flex-col border-r border-white/[0.06] bg-white/[0.015] p-3 md:flex">
              <div className="flex items-center gap-2 px-1">
                <span className="flex h-6 w-6 items-center justify-center gap-[2px] rounded-md bg-gradient-to-br from-indigo-500 to-violet-600">
                  <span className="h-2 w-[2px] rounded-full bg-white/80" />
                  <span className="h-3 w-[2px] rounded-full bg-white" />
                  <span className="h-2.5 w-[2px] rounded-full bg-white/90" />
                </span>
                <span className="text-[11px] font-semibold text-white">HireIQ</span>
                <span className="ml-auto rounded border border-white/10 px-1 py-0.5 font-mono text-[6.5px] tracking-[0.08em] text-white/35">
                  PRO
                </span>
              </div>

              <nav className="mt-4 space-y-0.5">
                {DASH_NAV.map((item) => {
                  const Icon = item.icon;
                  return (
                    <span
                      key={item.label}
                      className={cn(
                        'flex items-center gap-2 rounded-md px-2 py-1.5 text-[9px]',
                        item.active
                          ? 'bg-violet-500/15 font-medium text-violet-200'
                          : 'text-white/40'
                      )}
                    >
                      <Icon size={11} />
                      {item.label}
                      {item.active && (
                        <span className="ml-auto h-1 w-1 rounded-full bg-violet-300" />
                      )}
                    </span>
                  );
                })}
              </nav>

              <div className="mt-auto rounded-lg border border-white/[0.07] bg-white/[0.03] p-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <p className="text-[9px] font-medium text-white/70">Aira is online</p>
                </div>
                <p className="mt-1 text-[8px] leading-relaxed text-white/35">
                  Ask about your gaps or next round.
                </p>
                <span className="mt-2 block rounded border border-violet-400/20 bg-violet-500/10 px-2 py-1 text-center text-[8px] font-medium text-violet-200">
                  Ask Aira
                </span>
              </div>
            </aside>

            <div className="min-w-0 flex-1 p-3 sm:p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-white">Career overview</p>
                  <p className="mt-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-white/30">
                    Updated after your last session
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="hidden items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[8px] text-white/35 sm:flex">
                    <Search size={9} />
                    Search
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.07] text-white/40">
                    <Bell size={10} />
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-[7.5px] font-medium text-white/70">
                    AM
                  </span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
                {DASH_KPIS.map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <div
                      key={kpi.label}
                      className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="flex h-5 w-5 items-center justify-center rounded border border-white/[0.06] bg-white/[0.03] text-violet-300">
                          <Icon size={10} />
                        </span>
                        <span className="text-right text-[6.5px] font-medium text-emerald-300">
                          {kpi.change}
                        </span>
                      </div>
                      <p className="mt-2 text-[8px] text-white/35">{kpi.label}</p>
                      <p className="mt-0.5 font-display text-[15px] font-semibold leading-none tracking-[-0.03em] text-white">
                        {kpi.value}
                        <span className="ml-0.5 text-[8px] font-normal tracking-normal text-white/30">
                          {kpi.unit}
                        </span>
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 grid gap-2 lg:grid-cols-12">
                <div className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-3 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <p className="text-[8px] uppercase tracking-[0.12em] text-white/35">
                      Skill analysis
                    </p>
                    <span className="rounded border border-amber-400/20 bg-amber-400/10 px-1.5 py-0.5 text-[6.5px] font-medium text-amber-300">
                      3 gaps
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {[
                      ['React', 88, 'bg-emerald-400'],
                      ['System design', 74, 'bg-amber-400'],
                      ['Communication', 81, 'bg-violet-400'],
                      ['Python', 92, 'bg-emerald-400'],
                    ].map(([label, value, tone]) => (
                      <div key={label as string}>
                        <div className="flex items-center justify-between text-[7.5px]">
                          <span className="text-white/45">{label as string}</span>
                          <span className="font-mono text-white/60">{value as number}</span>
                        </div>
                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className={cn('h-full rounded-full', tone as string)}
                            style={{ width: `${value}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-3 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <p className="text-[8px] uppercase tracking-[0.12em] text-white/35">
                      Interview performance
                    </p>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded border border-violet-400/20 bg-violet-500/10 px-1.5 py-0.5 text-[6.5px] font-medium text-violet-200">
                        Last 5 rounds
                      </span>
                      <span className="font-display text-[11px] font-semibold text-white">
                        8.4
                      </span>
                    </div>
                  </div>
                  <AreaChart id="dash-perf" className="mt-2 h-[74px] w-full" />
                  <div className="mt-2 flex items-center justify-between font-mono text-[6.5px] uppercase tracking-[0.08em] text-white/30">
                    <span>Clarity 86</span>
                    <span>Structure 78</span>
                    <span>Depth 72</span>
                    <span>Pace 84</span>
                  </div>
                </div>
              </div>

              <div className="mt-2 grid gap-2 lg:grid-cols-12">
                <div className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-3 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <p className="text-[8px] uppercase tracking-[0.12em] text-white/35">
                      Recommended roles
                    </p>
                    <span className="text-[7.5px] font-medium text-violet-300">View all</span>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {[
                      ['Frontend Engineer', 92],
                      ['Full-stack Engineer', 86],
                      ['Product Engineer', 81],
                    ].map(([role, match]) => (
                      <div key={role as string} className="flex items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/[0.06] bg-white/[0.03] text-white/35">
                          <Briefcase size={9} />
                        </span>
                        <span className="flex-1 truncate text-[8.5px] text-white/60">
                          {role as string}
                        </span>
                        <div className="h-1 w-14 overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-violet-400"
                            style={{ width: `${match}%` }}
                          />
                        </div>
                        <span className="w-6 text-right font-mono text-[7.5px] text-white/45">
                          {match as number}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-3 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <p className="text-[8px] uppercase tracking-[0.12em] text-white/35">
                      Next actions
                    </p>
                    <span className="text-[7px] text-white/30">2 of 3</span>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {[
                      ['Add impact metrics', true],
                      ['Rehearse system design', true],
                      ['Update ATS keywords', false],
                    ].map(([label, done]) => (
                      <li key={label as string} className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'flex h-3 w-3 shrink-0 items-center justify-center rounded-full border',
                            done
                              ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                              : 'border-white/15 text-white/25'
                          )}
                        >
                          <Check size={7} />
                        </span>
                        <span
                          className={cn(
                            'text-[8.5px]',
                            done ? 'text-white/55' : 'text-white/30'
                          )}
                        >
                          {label as string}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   Code lab showcase
   ──────────────────────────────────────────────────────────────────────────── */

const CODE_TABS: Array<{
  id: 'tests' | 'output' | 'review';
  label: string;
  icon: typeof ListChecks;
  badge?: string;
}> = [
  { id: 'tests', label: 'Test results', icon: ListChecks, badge: '6/6' },
  { id: 'output', label: 'Output', icon: Terminal },
  { id: 'review', label: 'Aira review', icon: Sparkles },
];

type CodeTabId = (typeof CODE_TABS)[number]['id'];

const CHALLENGE_TONES: Record<string, string> = {
  Easy: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
  Medium: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  Hard: 'border-rose-400/25 bg-rose-400/10 text-rose-300',
};

const PY_CODE: ReactNode[] = [
  <>
    <span className="text-indigo-300">import</span> sys
  </>,
  <> </>,
  <>
    <span className="text-indigo-300">def</span>{' '}
    <span className="text-sky-300">solve</span>() -&gt;{' '}
    <span className="text-violet-300">None</span>:
  </>,
  <>{'    '}data = sys.stdin.read().split()</>,
  <>{'    '}n = <span className="text-sky-300">int</span>(data[0])</>,
  <> </>,
  <>{'    '}a, b = 0, 1</>,
  <>{'    '}series = []</>,
  <>
    {'    '}<span className="text-indigo-300">for</span> _ <span className="text-indigo-300">in</span>{' '}
    <span className="text-sky-300">range</span>(n):
  </>,
  <>{'        '}series.<span className="text-sky-300">append</span>(<span className="text-sky-300">str</span>(a))</>,
  <>{'        '}a, b = b, a + b</>,
  <> </>,
  <>{'    '}<span className="text-sky-300">print</span>(<span className="text-emerald-300">&quot; &quot;</span>.join(series))</>,
  <> </>,
  <>
    <span className="text-indigo-300">if</span> __name__ =={' '}
    <span className="text-emerald-300">&quot;__main__&quot;</span>:
  </>,
  <>
    {'    '}<span className="text-sky-300">solve</span>()
  </>,
];

function CodeLabMock() {
  const [tab, setTab] = useState<CodeTabId>('tests');

  return (
    <div className="relative mx-auto max-w-[1120px]">
      <div
        aria-hidden="true"
        className="absolute -inset-x-6 -inset-y-12 -z-10 rounded-[56px] blur-3xl"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 55% 60% at 50% 45%, rgba(124,58,237,0.42), transparent 72%)',
        }}
      />

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-1.5 shadow-[0_60px_140px_-50px_rgba(76,29,149,0.9)]">
        <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#080d1c]">
          {/* Window chrome */}
          <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2.5">
            <span className="flex gap-1.5" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-white/15" />
              <span className="h-2 w-2 rounded-full bg-white/15" />
              <span className="h-2 w-2 rounded-full bg-white/15" />
            </span>
            <span className="mx-auto flex items-center gap-1.5 truncate rounded-md border border-white/[0.06] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[8.5px] text-white/35">
              <ShieldCheck size={9} className="text-emerald-300" />
              app.hireiq.com/coding-lab
            </span>
            <span className="hidden shrink-0 items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.1em] text-emerald-300 sm:inline-flex">
              <CircleDot size={8} />
              Runtimes ready
            </span>
          </div>

          {/* Workspace header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/[0.07] bg-white/[0.03] text-violet-300">
                <FileCode size={13} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[11px] font-medium text-white">Fibonacci Series</p>
                  <span className="rounded border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 text-[6.5px] font-medium text-emerald-300">
                    Easy
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-white/30">
                  Python · O(n) time · 15 min
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded border border-white/[0.06] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[7px] tabular-nums text-white/35">
                <Clock size={8} />
                14:32
              </span>
              <span className="hidden items-center gap-1 rounded border border-white/[0.06] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[7px] text-white/30 md:inline-flex">
                <Cpu size={8} />
                Python · JS · TS · Java
              </span>
              <span className="rounded border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 text-[8px] font-medium text-white/70">
                Run
              </span>
              <span className="rounded bg-gradient-to-r from-indigo-500 to-violet-600 px-2 py-0.5 text-[8px] font-medium text-white shadow-sm">
                Submit
              </span>
            </div>
          </div>

          {/* Workspace body */}
          <div className="grid lg:grid-cols-[268px_minmax(0,1fr)]">
            {/* Aira brief */}
            <aside className="hidden flex-col border-r border-white/[0.06] p-3 lg:flex">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-violet-600 text-[10px] font-semibold text-white">
                  A
                </span>
                <div className="min-w-0">
                  <p className="text-[9.5px] font-medium text-white/80">Aira</p>
                  <p className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-white/30">
                    Live interviewer
                  </p>
                </div>
                <span className="ml-auto inline-flex items-center gap-1 text-[6.5px] font-medium text-emerald-300">
                  <span className="h-1 w-1 rounded-full bg-emerald-400" />
                  online
                </span>
              </div>

              <div className="mt-3 flex rounded-md border border-white/[0.06] bg-white/[0.02] p-0.5">
                {['Warm-up', 'Problem', 'Hints'].map((label, index) => (
                  <span
                    key={label}
                    className={cn(
                      'flex-1 rounded px-1 py-1 text-center text-[7px]',
                      index === 0
                        ? 'bg-white/[0.07] font-medium text-white'
                        : 'text-white/30'
                    )}
                  >
                    {label}
                  </span>
                ))}
              </div>

              <p className="mt-3 font-mono text-[6.5px] uppercase tracking-[0.12em] text-white/25">
                Warm-up 01
              </p>
              <p className="mt-1.5 text-[9px] leading-relaxed text-white/60">
                “Before we touch the editor: how do you restate this problem and its constraints?”
              </p>
              <div className="mt-2 rounded-md border border-white/[0.07] bg-white/[0.03] p-2">
                <p className="text-[8px] leading-relaxed text-white/45">
                  “Print the first n Fibonacci numbers, starting with 0 and 1. I’d check n = 1
                  first.”
                </p>
              </div>

              <p className="mt-3 font-mono text-[6.5px] uppercase tracking-[0.12em] text-white/25">
                Warm-up 02
              </p>
              <p className="mt-1.5 text-[9px] leading-relaxed text-white/60">
                “Which edge cases would you test by hand before running the judge?”
              </p>

              <div className="mt-3 rounded-md border border-white/[0.06] bg-white/[0.02] p-2">
                <p className="font-mono text-[6px] uppercase tracking-[0.12em] text-white/25">
                  Target complexity
                </p>
                <p className="mt-1 font-mono text-[8px] text-violet-200">O(n) time · O(n) space</p>
              </div>

              <div className="mt-auto grid grid-cols-2 gap-1.5 pt-3">
                <div className="rounded border border-white/[0.06] bg-white/[0.02] p-1.5">
                  <p className="font-mono text-[5.5px] uppercase tracking-[0.1em] text-white/25">
                    Tests
                  </p>
                  <p className="mt-0.5 font-display text-[11px] font-semibold leading-none text-emerald-300">
                    6/6
                  </p>
                </div>
                <div className="rounded border border-white/[0.06] bg-white/[0.02] p-1.5">
                  <p className="font-mono text-[5.5px] uppercase tracking-[0.1em] text-white/25">
                    Runtime
                  </p>
                  <p className="mt-0.5 font-display text-[11px] font-semibold leading-none text-white/70">
                    42 ms
                  </p>
                </div>
              </div>

              <span className="mt-1.5 block rounded border border-violet-400/20 bg-violet-500/10 px-2 py-1.5 text-center text-[8px] font-medium text-violet-200">
                Ask Aira
              </span>
            </aside>

            {/* Editor + results */}
            <div className="min-w-0">
              <div className="border-b border-white/[0.06]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-1.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[8.5px] text-white/50">
                    <FileCode size={10} />
                    solution.py
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="rounded border border-violet-400/25 bg-violet-500/10 px-1.5 py-0.5 font-mono text-[6.5px] text-violet-200">
                      Python
                    </span>
                    {['JS', 'TS', 'Java'].map((language) => (
                      <span
                        key={language}
                        className="rounded border border-white/[0.06] px-1.5 py-0.5 font-mono text-[6.5px] text-white/25"
                      >
                        {language}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex overflow-x-auto bg-[#0b1120] px-3 py-2.5">
                  <div className="whitespace-pre font-mono text-[9px] leading-[1.75]">
                    {PY_CODE.map((line, index) => (
                      <div key={index} className="flex gap-4">
                        <span className="w-4 shrink-0 select-none text-right text-white/15">
                          {index + 1}
                        </span>
                        <span className="text-slate-300">{line}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-3 py-1.5 font-mono text-[7px] uppercase tracking-[0.08em] text-white/25">
                  <span className="inline-flex items-center gap-1">
                    <CircleDot size={8} className="text-violet-300" />
                    Draft autosaved locally
                  </span>
                  <span className="hidden sm:inline">Ctrl/⌘ + Enter to run · Shift adds hidden tests</span>
                </div>
              </div>

              {/* Results panel */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-2 py-1.5">
                  <div className="flex flex-wrap gap-0.5">
                    {CODE_TABS.map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setTab(item.id)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[7.5px] font-medium transition-colors',
                            active
                              ? 'bg-white/[0.07] text-white'
                              : 'text-white/35 hover:bg-white/[0.03] hover:text-white/60'
                          )}
                        >
                          <Icon size={9} />
                          {item.label}
                          {item.badge && (
                            <span
                              className={cn(
                                'rounded-full px-1 py-0.5 font-mono text-[6.5px]',
                                active
                                  ? 'bg-emerald-400/15 text-emerald-300'
                                  : 'bg-white/[0.06] text-white/35'
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <span className="hidden items-center gap-1 font-mono text-[6.5px] text-white/25 sm:flex">
                    <CheckCircle2 size={8} className="text-emerald-300" />
                    42 ms
                  </span>
                </div>

                <div className="min-h-[188px] p-3" aria-live="polite">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={tab}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                    >
                      {tab === 'tests' && (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[7.5px] font-medium text-emerald-300">
                              <CheckCircle2 size={9} />
                              6 of 6 tests passed
                            </span>
                            <span className="font-mono text-[6.5px] uppercase tracking-[0.08em] text-white/25">
                              6 tests · 42 ms
                            </span>
                          </div>
                          <div className="mt-2 overflow-hidden rounded-md border border-white/[0.06]">
                            {[
                              ['sample 1', 'n = 5', '4.2'],
                              ['sample 2', 'n = 8', '4.8'],
                              ['one term', 'n = 1', '3.1'],
                              ['two terms', 'n = 2', '3.6'],
                              ['ten terms', 'n = 10', '5.2'],
                              ['forty terms', 'n = 40', '6.7'],
                            ].map(([name, input, ms], index) => (
                              <div
                                key={name}
                                className={cn(
                                  'flex items-center gap-2 px-2.5 py-1.5',
                                  index > 0 && 'border-t border-white/[0.05]'
                                )}
                              >
                                <Check size={9} className="shrink-0 text-emerald-300" />
                                <span className="w-[84px] shrink-0 text-[8px] text-white/60">
                                  {name}
                                </span>
                                <span className="hidden flex-1 truncate font-mono text-[7px] text-white/20 sm:block">
                                  {input}
                                </span>
                                <span className="ml-auto font-mono text-[6.5px] text-white/25">
                                  {ms} ms
                                </span>
                                <span className="rounded bg-emerald-400/10 px-1 py-0.5 text-[6px] font-medium text-emerald-300">
                                  passed
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}

                      {tab === 'output' && (
                        <>
                          <div className="rounded-md border border-white/[0.06] bg-[#050810] p-2.5 font-mono text-[8.5px] leading-[1.75]">
                            <p className="text-white/30">$ python solution.py &lt; sample-1.txt</p>
                            <p className="text-emerald-300">0 1 1 2 3</p>
                            <p className="mt-2 text-white/30">$ submit --hidden</p>
                            <p className="text-emerald-300">✓ all hidden tests passed</p>
                            <p className="text-white/35">runtime 42 ms · memory 9.2 MB · exit 0</p>
                          </div>
                          <p className="mt-2 flex items-center gap-1.5 text-[7px] text-white/25">
                            <ShieldCheck size={9} className="text-emerald-300" />
                            Executed in an isolated runtime, not a mock.
                          </p>
                        </>
                      )}

                      {tab === 'review' && (
                        <>
                          <div className="flex gap-2">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-violet-600 text-[8px] font-semibold text-white">
                              A
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-[8.5px] font-medium text-white/80">Aira</p>
                                <span className="rounded border border-emerald-400/25 bg-emerald-400/10 px-1 py-0.5 text-[6px] font-medium text-emerald-300">
                                  Correct
                                </span>
                              </div>
                              <p className="mt-1 text-[8.5px] leading-relaxed text-white/55">
                                “Clean iterative solution. Seed values and update order are
                                correct, and the join keeps the output on one line.”
                              </p>
                            </div>
                          </div>
                          <div className="mt-2 grid grid-cols-2 gap-2">
                            <div className="rounded border border-white/[0.06] bg-white/[0.02] p-2">
                              <p className="font-mono text-[6px] uppercase tracking-[0.1em] text-white/25">
                                Complexity
                              </p>
                              <p className="mt-0.5 font-mono text-[7.5px] text-violet-200">
                                O(n) time · O(n) space
                              </p>
                            </div>
                            <div className="rounded border border-white/[0.06] bg-white/[0.02] p-2">
                              <p className="font-mono text-[6px] uppercase tracking-[0.1em] text-white/25">
                                Next step
                              </p>
                              <p className="mt-0.5 text-[7.5px] text-white/50">
                                Try the two-variable version for O(1) extra space.
                              </p>
                            </div>
                          </div>
                          <p className="mt-2 flex items-center gap-1 text-[6.5px] text-white/25">
                            <Sparkles size={8} className="text-violet-300" />
                            Read with your warm-up answers and test run.
                          </p>
                        </>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   Feature card shell
   ──────────────────────────────────────────────────────────────────────────── */

function FeatureCard({
  icon: Icon,
  title,
  tag,
  body,
  to,
  delay = 0,
  children,
}: {
  icon: typeof FileText;
  title: string;
  tag: string;
  body: string;
  to: string;
  delay?: number;
  children?: ReactNode;
}) {
  return (
    <Reveal delay={delay} className="h-full">
      <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-lg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-32 w-32 rounded-full bg-primary/[0.06] blur-2xl transition-colors duration-300 group-hover:bg-primary/[0.13]"
        />
        <div className="flex items-start justify-between gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/15 bg-primary/[0.07] text-primary transition-colors group-hover:bg-primary/[0.12]">
            <Icon size={19} />
          </span>
          <span className="font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-muted-foreground/80">
            {tag}
          </span>
        </div>

        <h3 className="mt-5 text-[16px] font-semibold tracking-[-0.02em] text-foreground">
          {title}
        </h3>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{body}</p>
        {children && <div className="mt-5">{children}</div>}

        <div className="mt-auto flex items-center gap-1 pt-5 text-[12px] font-medium text-primary">
          Explore
          <ArrowUpRight
            size={13}
            className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          />
        </div>

        <Link to={to} className="absolute inset-0" aria-label={`${title} — open`} />
      </div>
    </Reveal>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   Page
   ──────────────────────────────────────────────────────────────────────────── */

export default function LandingPage() {
  useDocumentMeta(
    'Your Career. Powered by Intelligence.',
    'HireIQ is an AI career platform: analyze your resume, check your ATS score, rehearse realistic voice interviews, and get a personalized roadmap to your next role.'
  );

  return (
    <div className="bg-background">
      <MarketingHeader />

      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden bg-[#050914] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(58rem 42rem at 10% -14%, rgba(124,58,237,0.34), transparent 62%), radial-gradient(46rem 36rem at 92% -4%, rgba(56,89,248,0.24), transparent 60%), radial-gradient(40rem 30rem at 55% 115%, rgba(76,29,149,0.28), transparent 65%)',
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-[620px] opacity-[0.16]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.55) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
              maskImage: 'radial-gradient(ellipse 70% 62% at 50% 0%, black 8%, transparent 74%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 70% 62% at 50% 0%, black 8%, transparent 74%)',
            }}
          />
        </div>

        <div className="container-page grid grid-cols-1 items-center gap-14 pb-20 pt-14 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-12 lg:pb-28 lg:pt-20">
          <div className="min-w-0">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.04] py-1 pl-2.5 pr-3.5 text-[11.5px] text-white/70 backdrop-blur"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-500/20 text-violet-200">
                <Sparkles size={11} />
              </span>
              AI career intelligence
              <span className="h-1 w-1 rounded-full bg-white/20" />
              <span className="text-white/45">Voice-native interviews</span>
            </motion.div>

            <motion.h1
              className="display mt-6 text-[clamp(2.8rem,5.6vw,4.6rem)] text-white"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.06, ease: EASE }}
            >
              Your Career.
              <br />
              <span className="bg-gradient-to-r from-violet-300 via-indigo-300 to-violet-400 bg-clip-text text-transparent">
                Powered by Intelligence.
              </span>
            </motion.h1>

            <motion.p
              className="mt-6 max-w-[52ch] text-[15.5px] leading-[1.7] text-white/60 sm:text-[16.5px]"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.14, ease: EASE }}
            >
              HireIQ uses AI to read your resume, check your ATS readiness, run realistic mock
              interviews, and turn every answer into a clear next step — for recruitment,
              preparation, and long-term career growth.
            </motion.p>

            <motion.div
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.22, ease: EASE }}
            >
              <Button as={Link} to="/upload" size="lg" className="w-full sm:w-auto">
                Get Started Free
                <ArrowRight size={16} />
              </Button>
              <Button
                as="a"
                href="#features"
                variant="outline"
                size="lg"
                className="w-full border-white/20 bg-white/[0.04] text-white backdrop-blur hover:border-white/30 hover:bg-white/[0.09] hover:text-white sm:w-auto"
              >
                Explore Features
                <ArrowUpRight size={16} />
              </Button>
            </motion.div>

            <motion.div
              className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] text-white/45"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.34 }}
            >
              {['No account needed', 'Resume-aware', 'About 12 minutes'].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check size={12} className="text-emerald-300/90" />
                  {item}
                </span>
              ))}
            </motion.div>
          </div>

          <div className="min-w-0">
            <HeroDashboard />
          </div>
        </div>
      </section>

      {/* ── Trust band ──────────────────────────────────────────────────── */}
      <section id="trust" className="border-b border-white/[0.07] bg-[#050914]">
        <div className="container-page grid grid-cols-2 gap-y-8 py-10 md:grid-cols-4 md:gap-0">
          {TRUST_STATS.map((stat, index) => (
            <div
              key={stat.label}
              className={cn(
                'px-1 md:px-8',
                index > 0 && 'md:border-l md:border-white/[0.07]'
              )}
            >
              <p className="font-display text-[30px] font-semibold leading-none tracking-[-0.04em] text-white">
                {stat.value}
              </p>
              <p className="mt-2 text-[12.5px] font-medium text-white/70">{stat.label}</p>
              <p className="mt-0.5 text-[11px] text-white/35">{stat.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ────────────────────────────────────────────────────── */}
      <section className="container-page py-20 lg:py-28" id="features">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="eyebrow justify-center">Platform</p>
          <h2 className="mt-4 text-[clamp(2rem,3.4vw,2.9rem)] font-semibold tracking-[-0.035em] text-foreground">
            Everything you need to go from applicant to offer.
          </h2>
          <p className="mt-4 text-[14.5px] leading-relaxed text-muted-foreground">
            Six connected tools working from the same signal — your experience, your answers, and
            the role you are actually targeting.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard
            icon={FEATURES[0].icon}
            title={FEATURES[0].title}
            tag={FEATURES[0].tag}
            body={FEATURES[0].body}
            to={FEATURES[0].to}
          >
            <div className="flex items-center gap-3 rounded-lg border border-border bg-subtle p-2.5">
              <GaugeRing value={92} display="92" size={50} strokeWidth={5} />
              <div className="min-w-0 flex-1 space-y-1.5">
                {[
                  ['Keywords', '88%'],
                  ['Impact', '76%'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <div className="flex items-center justify-between text-[8.5px]">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-mono text-foreground">{value}</span>
                    </div>
                    <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-muted">
                      <div className="meter-fill h-full" style={{ width: value }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </FeatureCard>

          <FeatureCard
            icon={FEATURES[1].icon}
            title={FEATURES[1].title}
            tag={FEATURES[1].tag}
            body={FEATURES[1].body}
            to={FEATURES[1].to}
            delay={0.05}
          >
            <div className="rounded-lg border border-border bg-subtle p-2.5">
              <div className="flex items-center justify-between text-[8.5px]">
                <span className="text-muted-foreground">Overall ATS score</span>
                <span className="font-display text-[13px] font-semibold text-foreground">
                  92<span className="text-[8px] font-normal text-muted-foreground">/100</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="meter-fill h-full" style={{ width: '92%' }} />
              </div>
              <div className="mt-2 flex items-center justify-between text-[7.5px] text-muted-foreground">
                <span>Keywords 88</span>
                <span>Format 94</span>
                <span>Impact 76</span>
              </div>
            </div>
          </FeatureCard>

          <FeatureCard
            icon={FEATURES[2].icon}
            title={FEATURES[2].title}
            tag={FEATURES[2].tag}
            body={FEATURES[2].body}
            to={FEATURES[2].to}
            delay={0.1}
          >
            <div className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#0a0f1f] px-3 py-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-violet-600 text-[9px] font-semibold text-white">
                A
              </span>
              <Waveform
                heights={[7, 12, 5, 14, 9, 15, 6, 11, 8, 13]}
                className="h-5 flex-1 justify-center"
              />
              <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-white/40">
                Listening
              </span>
            </div>
          </FeatureCard>

          <FeatureCard
            icon={FEATURES[3].icon}
            title={FEATURES[3].title}
            tag={FEATURES[3].tag}
            body={FEATURES[3].body}
            to={FEATURES[3].to}
          >
            <div className="space-y-1.5 rounded-lg border border-border bg-subtle p-2.5">
              {[
                ['Frontend Engineer', 92],
                ['Product Engineer', 81],
              ].map(([role, match]) => (
                <div key={role as string} className="flex items-center gap-2">
                  <span className="flex-1 truncate text-[8.5px] text-foreground">
                    {role as string}
                  </span>
                  <div className="h-1 w-16 overflow-hidden rounded-full bg-muted">
                    <div className="meter-fill h-full" style={{ width: `${match}%` }} />
                  </div>
                  <span className="w-6 text-right font-mono text-[8px] text-muted-foreground">
                    {match as number}%
                  </span>
                </div>
              ))}
            </div>
          </FeatureCard>

          <FeatureCard
            icon={FEATURES[4].icon}
            title={FEATURES[4].title}
            tag={FEATURES[4].tag}
            body={FEATURES[4].body}
            to={FEATURES[4].to}
            delay={0.05}
          >
            <div className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-subtle p-2.5">
              {['Day 1 · Learn', 'Day 2 · Practice', 'Day 3 · Mock'].map((day, index) => (
                <span
                  key={day}
                  className={cn(
                    'rounded-md border px-2 py-1 text-[8px] font-medium',
                    index === 0
                      ? 'border-primary/25 bg-primary/10 text-primary'
                      : 'border-border bg-card text-muted-foreground'
                  )}
                >
                  {day}
                </span>
              ))}
            </div>
          </FeatureCard>

          <FeatureCard
            icon={FEATURES[5].icon}
            title={FEATURES[5].title}
            tag={FEATURES[5].tag}
            body={FEATURES[5].body}
            to={FEATURES[5].to}
            delay={0.1}
          >
            <div className="space-y-1.5 rounded-lg border border-border bg-subtle p-2.5">
              {[
                ['React', 88, 'success'],
                ['System design', 74, 'warning'],
                ['Communication', 61, 'danger'],
              ].map(([label, value, tone]) => (
                <div key={label as string} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 truncate text-[8px] text-muted-foreground">
                    {label as string}
                  </span>
                  <div className="meter h-1 flex-1">
                    <div
                      className="meter-fill"
                      data-tone={tone as string}
                      style={{ width: `${value}%` }}
                    />
                  </div>
                  <span className="w-5 text-right font-mono text-[8px] text-foreground">
                    {value as number}
                  </span>
                </div>
              ))}
            </div>
          </FeatureCard>
        </div>
      </section>

      {/* ── How it works ────────────────────────────────────────────────── */}
      <section
        id="how-it-works"
        className="border-y border-border bg-accent/40 py-20 lg:py-28"
      >
        <div className="container-page">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="eyebrow justify-center">How it works</p>
            <h2 className="mt-4 text-[clamp(2rem,3.4vw,2.9rem)] font-semibold tracking-[-0.035em] text-foreground">
              Three steps. One honest rehearsal.
            </h2>
            <p className="mt-4 text-[14.5px] leading-relaxed text-muted-foreground">
              No setup calls, no scheduling, no waiting for a recruiter to call back. Open a room
              and start talking.
            </p>
          </Reveal>

          <div className="relative mt-12">
            <div
              aria-hidden="true"
              className="absolute inset-x-16 top-[58px] hidden h-px border-t border-dashed border-primary/20 lg:block"
            />

            <div className="grid gap-5 lg:grid-cols-3">
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <Reveal key={step.number} delay={index * 0.07}>
                    <div className="group relative h-full rounded-2xl border border-border bg-card p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-md">
                      <span
                        aria-hidden="true"
                        className="absolute right-5 top-4 font-display text-[40px] font-semibold leading-none tracking-[-0.06em] text-primary/10"
                      >
                        {step.number}
                      </span>
                      <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-xl border border-primary/15 bg-primary/[0.07] text-primary">
                        <Icon size={20} />
                      </span>
                      <h3 className="mt-5 text-[16px] font-semibold text-foreground">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                      <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.12em] text-primary/80">
                        {step.tag}
                      </p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>

          <Reveal className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button as={Link} to="/upload" size="lg">
              Start your first round
              <ArrowRight size={16} />
            </Button>
            <Button as="a" href="#code-lab" variant="outline" size="lg">
              See the code lab
            </Button>
          </Reveal>
        </div>
      </section>

      {/* ── Code lab highlight ──────────────────────────────────────────── */}
      <section
        id="code-lab"
        className="relative isolate overflow-hidden bg-[#050914] text-white"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(52rem 38rem at 8% -10%, rgba(124,58,237,0.3), transparent 62%), radial-gradient(40rem 30rem at 94% 0%, rgba(56,89,248,0.18), transparent 58%)',
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-[420px] opacity-[0.13]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.55) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
              maskImage: 'radial-gradient(ellipse 70% 70% at 50% 0%, black 8%, transparent 74%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 70% 70% at 50% 0%, black 8%, transparent 74%)',
            }}
          />
        </div>

        <div className="container-page py-20 lg:py-28">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.68fr)] lg:items-end lg:gap-12">
            <Reveal>
              <p className="inline-flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-violet-300">
                <Sparkles size={11} />
                Integrated coding lab
              </p>
              <h2 className="mt-4 text-[clamp(2.2rem,4.4vw,3.5rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-white">
                Write it. Run it.
                <br />
                <span className="bg-gradient-to-r from-violet-300 via-indigo-300 to-violet-400 bg-clip-text text-transparent">
                  Defend it.
                </span>
              </h2>
              <p className="mt-5 max-w-xl text-[14.5px] leading-relaxed text-white/55">
                Pick a language and a challenge. Aira opens with the questions a real interviewer
                asks, then hands you a real editor, a real judge, and a senior-level review of how
                you solved it.
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                {[
                  { icon: ShieldCheck, label: 'Real judge' },
                  { icon: Cpu, label: 'Detected runtimes' },
                  { icon: Sparkles, label: 'Aira code review' },
                ].map(({ icon: Icon, label }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-white/55"
                  >
                    <Icon size={11} className="text-violet-300" />
                    {label}
                  </span>
                ))}
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button as={Link} to="/coding-lab" size="lg" className="w-full sm:w-auto">
                  Open the code lab
                  <ArrowRight size={16} />
                </Button>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-white/35">
                  <Clock size={12} />
                  About 15 minutes per challenge
                </span>
              </div>
            </Reveal>

            <Reveal delay={0.08}>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-white/35">
                    Challenge library
                  </p>
                  <span className="rounded-full border border-white/[0.08] px-1.5 py-0.5 font-mono text-[7px] text-white/30">
                    3 curated
                  </span>
                </div>

                <div className="mt-3 space-y-1.5">
                  {[
                    { title: 'Fibonacci Series', level: 'Easy', topic: 'Iteration' },
                    { title: 'Balanced Brackets', level: 'Medium', topic: 'Stack' },
                    { title: 'Merge Intervals', level: 'Hard', topic: 'Sorting' },
                  ].map((challenge) => (
                    <div
                      key={challenge.title}
                      className="flex items-center gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 transition-colors hover:border-white/[0.12] hover:bg-white/[0.04]"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-white/[0.06] bg-white/[0.03] text-white/30">
                        <Code2 size={10} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[9.5px] font-medium text-white/75">
                          {challenge.title}
                        </p>
                        <p className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-white/25">
                          {challenge.topic}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'rounded border px-1.5 py-0.5 text-[6.5px] font-medium',
                          CHALLENGE_TONES[challenge.level]
                        )}
                      >
                        {challenge.level}
                      </span>
                      <ChevronRight size={10} className="shrink-0 text-white/20" />
                    </div>
                  ))}
                </div>

                <div className="mt-3 border-t border-white/[0.06] pt-3">
                  <p className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-white/25">
                    Runtimes
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {['Python', 'JavaScript', 'TypeScript', 'Java'].map((language, index) => (
                      <span
                        key={language}
                        className={cn(
                          'rounded border px-1.5 py-0.5 font-mono text-[7px]',
                          index === 0
                            ? 'border-violet-400/25 bg-violet-500/10 text-violet-200'
                            : 'border-white/[0.06] text-white/30'
                        )}
                      >
                        {language}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.06} className="mt-12 lg:mt-16">
            <CodeLabMock />
          </Reveal>

          <div className="mt-10 grid gap-3 sm:grid-cols-3">
            {[
              {
                icon: MessageSquare,
                title: 'Warm-up before code',
                copy: 'Aira asks how you would restate the problem, test edge cases, and debug a hidden failure.',
              },
              {
                icon: ListChecks,
                title: 'Visible, then hidden tests',
                copy: 'Run the samples, then submit against the hidden suite. Every case shows pass/fail and runtime.',
              },
              {
                icon: Sparkles,
                title: 'Reviewed like a senior',
                copy: 'Aira reads your code, results, and warm-up answers — then returns strengths, issues, and next steps.',
              },
            ].map((item, index) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={index * 0.05}>
                  <div className="flex h-full items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-violet-400/20 bg-violet-500/10 text-violet-200">
                      <Icon size={13} />
                    </span>
                    <div>
                      <p className="text-[12px] font-semibold text-white">{item.title}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-white/45">{item.copy}</p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>

          <Reveal className="mt-10 flex flex-col items-center justify-center gap-3 text-center sm:flex-row">
            <Button as={Link} to="/coding-lab" size="lg">
              Start with Fibonacci
              <ArrowRight size={16} />
            </Button>
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/30">
              Easy · autosaved draft · Python, JS, TS, or Java
            </span>
          </Reveal>
        </div>
      </section>

      {/* ── Dashboard preview ───────────────────────────────────────────── */}
      <section className="container-page py-20 lg:py-28" id="product">
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow eyebrow-dot">The product</p>
            <h2 className="mt-4 text-[clamp(2rem,3.4vw,2.9rem)] font-semibold tracking-[-0.035em] text-foreground">
              Your career, in one dashboard.
            </h2>
            <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-muted-foreground">
              Resume score, skill analysis, interview performance, and career recommendations —
              updated after every session, so progress is something you can see.
            </p>
          </div>
          <Button as={Link} to="/builder" variant="outline" className="shrink-0">
            Open the resume studio
            <ArrowUpRight size={14} />
          </Button>
        </Reveal>

        <Reveal delay={0.08} className="mt-14">
          <DashboardMock />
        </Reveal>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[
            ['Resume score', 'An ATS-ready score with the specific fixes behind it.'],
            ['Skill analysis', 'What you can prove, what the role expects, what to close.'],
            ['Interview performance', 'Clarity, structure, depth, and pace across rounds.'],
          ].map(([title, copy], index) => (
            <Reveal key={title} delay={index * 0.05}>
              <div className="flex h-full items-start gap-3 rounded-xl border border-border bg-card p-4">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success/10 text-success">
                  <CheckCircle2 size={13} />
                </span>
                <div>
                  <p className="text-[12.5px] font-semibold text-foreground">{title}</p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{copy}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Why HireIQ ──────────────────────────────────────────────────── */}
      <section
        id="about"
        className="border-y border-border bg-accent/40 py-20 lg:py-28"
      >
        <div className="container-page grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] lg:items-center lg:gap-16">
          <Reveal>
            <p className="eyebrow eyebrow-dot">Why HireIQ</p>
            <h2 className="mt-4 text-[clamp(2rem,3.4vw,2.9rem)] font-semibold tracking-[-0.035em] text-foreground">
              Built to make the next step obvious.
            </h2>
            <p className="mt-4 max-w-xl text-[14.5px] leading-relaxed text-muted-foreground">
              Most prep tools give you more content. HireIQ gives you a signal — where you stand,
              what is missing, and what to do about it this week.
            </p>

            <ul className="mt-8 space-y-5">
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <li key={pillar.title} className="flex gap-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/15 bg-card text-primary shadow-xs">
                      <Icon size={16} />
                    </span>
                    <div>
                      <p className="text-[13.5px] font-semibold text-foreground">
                        {pillar.title}
                      </p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                        {pillar.copy}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="rounded-2xl border border-border bg-card p-2 shadow-lg">
              <div className="grid grid-cols-2 gap-2 px-3 py-3">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/70">
                  Generic prep
                </span>
                <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-primary">
                  <Sparkles size={10} />
                  HireIQ
                </span>
              </div>

              <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-subtle">
                {COMPARISON.map(([generic, hireiq]) => (
                  <div
                    key={generic}
                    className="grid grid-cols-2 gap-3 px-3 py-3.5"
                  >
                    <span className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                      <X size={11} className="mt-0.5 shrink-0 text-muted-foreground/45" />
                      {generic}
                    </span>
                    <span className="flex items-start gap-1.5 text-[11px] font-medium leading-relaxed text-foreground">
                      <Check size={11} className="mt-0.5 shrink-0 text-success" />
                      {hireiq}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2.5 px-4 py-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                  A
                </span>
                <p className="text-[10.5px] leading-relaxed text-muted-foreground">
                  Aira adapts every session to what you actually said — not to a script.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Testimonials ────────────────────────────────────────────────── */}
      <section className="container-page py-20 lg:py-28">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="eyebrow justify-center">Testimonials</p>
          <h2 className="mt-4 text-[clamp(2rem,3.4vw,2.9rem)] font-semibold tracking-[-0.035em] text-foreground">
            Built for the people who rehearse.
          </h2>
          <p className="mt-4 text-[14.5px] leading-relaxed text-muted-foreground">
            Different starting points, the same outcome: walking into the room knowing what to say.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {TESTIMONIALS.map((testimonial, index) => (
            <Reveal key={testimonial.name} delay={index * 0.06} className="h-full">
              <figure className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/20 hover:shadow-md">
                <Stars />
                <blockquote className="mt-4 flex-1 text-[13px] leading-relaxed text-foreground/85">
                  “{testimonial.quote}”
                </blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-5">
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[11px] font-semibold text-white',
                      testimonial.tone
                    )}
                  >
                    {testimonial.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-foreground">
                      {testimonial.name}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {testimonial.role} · {testimonial.detail}
                    </p>
                  </div>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Final CTA ───────────────────────────────────────────────────── */}
      <section className="container-page pb-20 lg:pb-28">
        <Reveal>
          <div
            className="relative overflow-hidden rounded-3xl px-6 py-14 text-white sm:px-12 sm:py-16 lg:px-16"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 70% 120% at 12% 0%, rgba(124,58,237,0.65), transparent 62%), radial-gradient(ellipse 60% 90% at 96% 100%, rgba(99,102,241,0.45), transparent 60%), linear-gradient(135deg, #120d33 0%, #191147 48%, #221a5e 100%)',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.14]"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.5) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
                maskImage: 'radial-gradient(ellipse 70% 80% at 50% 0%, black 10%, transparent 70%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 70% 80% at 50% 0%, black 10%, transparent 70%)',
              }}
            />

            <div className="relative grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-center">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
                  Your next opportunity
                </p>
                <h2 className="display mt-4 max-w-xl text-[clamp(2.2rem,4.6vw,3.4rem)] text-white">
                  Your Next Opportunity Starts Here.
                </h2>
                <p className="mt-5 max-w-lg text-[14px] leading-relaxed text-white/65">
                  Start with a resume or a single question. Aira takes it from there — and you
                  leave with a scorecard, a transcript, and a plan.
                </p>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Button
                    as={Link}
                    to="/upload"
                    size="lg"
                    className="w-full bg-none bg-white text-[#191147] shadow-lg shadow-black/20 hover:bg-white/90 sm:w-auto"
                  >
                    Get Started
                    <ArrowRight size={16} />
                  </Button>
                  <Button
                    as="a"
                    href="#features"
                    variant="outline"
                    size="lg"
                    className="w-full border-white/25 bg-transparent text-white hover:border-white/40 hover:bg-white/10 hover:text-white sm:w-auto"
                  >
                    Explore Features
                  </Button>
                </div>

                <p className="mt-5 text-[11.5px] text-white/40">
                  No account needed · Camera optional · About 12 minutes
                </p>
              </div>

              <ul className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
                {[
                  'Resume analysis and ATS score',
                  'Resume-aware voice interviews',
                  'Coding rounds with a live judge',
                  'Skill gaps and a day-by-day roadmap',
                  'Transcript, scorecard, and next steps',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-[12.5px] text-white/75">
                    <CheckCircle2 size={14} className="shrink-0 text-indigo-300" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
