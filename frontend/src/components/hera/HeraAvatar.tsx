import { useId } from 'react';
import { cn } from '../../lib/cn';
import type { HeraConnectionState } from '../../types/hera';

const TONES: Record<string, string> = {
  idle: '#a78bfa',
  connecting: '#a78bfa',
  listening: '#34d399',
  thinking: '#fbbf24',
  speaking: '#c4b5fd',
  interrupted: '#fb7185',
  reconnecting: '#38bdf8',
  error: '#f87171',
  ended: '#94a3b8',
};

export default function HeraAvatar({
  state,
  outputLevel,
  reducedMotion = false,
  className,
}: {
  state: HeraConnectionState;
  outputLevel: number;
  reducedMotion?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const tone = TONES[state] || TONES.idle;
  const speaking = state === 'speaking';
  const thinking = state === 'thinking';
  const interrupted = state === 'interrupted';
  const mouthRy = speaking ? 2.4 + Math.min(1, outputLevel) * 10 : interrupted ? 1.6 : 2.6;
  const pupilsShift = thinking ? 2.6 : state === 'listening' ? 0.6 : 0;

  return (
    <div
      className={cn('relative flex items-center justify-center', className)}
      role="img"
      aria-label={`HERA, your AI study companion. Status: ${state}.`}
    >
      <div
        aria-hidden="true"
        className={cn('absolute inset-[8%] rounded-full blur-3xl', !reducedMotion && 'hera-glow')}
        style={{
          background: `radial-gradient(circle at 50% 45%, ${tone}44, transparent 68%)`,
        }}
      />

      <div
        aria-hidden="true"
        className="absolute inset-[4%] rounded-full border"
        style={{ borderColor: `${tone}22` }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-[11%] rounded-full border"
        style={{ borderColor: `${tone}18` }}
      />
      <div
        aria-hidden="true"
        className={cn(
          'absolute inset-[16%] rounded-full border border-dashed',
          !reducedMotion && 'hera-orbit'
        )}
        style={{ borderColor: `${tone}2e` }}
      />

      {speaking && !reducedMotion && (
        <>
          <span
            aria-hidden="true"
            className="hera-ring-pulse absolute inset-[13%] rounded-full border"
            style={{ borderColor: `${tone}55` }}
          />
          <span
            aria-hidden="true"
            className="hera-ring-pulse absolute inset-[13%] rounded-full border"
            style={{ borderColor: `${tone}33`, animationDelay: '1.1s' }}
          />
        </>
      )}

      {/* floating particles */}
      <span
        aria-hidden="true"
        className="absolute left-[12%] top-[24%] h-1.5 w-1.5 rounded-full bg-violet-300/60 blur-[0.5px]"
      />
      <span
        aria-hidden="true"
        className="absolute right-[14%] top-[36%] h-1 w-1 rounded-full bg-indigo-200/50"
      />
      <span
        aria-hidden="true"
        className="absolute bottom-[26%] left-[20%] h-1 w-1 rounded-full bg-fuchsia-200/40"
      />
      <span
        aria-hidden="true"
        className="absolute bottom-[18%] right-[22%] h-1.5 w-1.5 rounded-full bg-violet-200/40"
      />

      <div
        className={cn(
          'relative z-10 h-[86%] w-[86%] overflow-hidden rounded-[44%] border border-white/10',
          'bg-[radial-gradient(circle_at_50%_28%,rgba(139,92,246,0.22),rgba(8,12,24,0.2)_62%)]',
          !reducedMotion && 'hera-float'
        )}
        style={{ boxShadow: `inset 0 0 60px ${tone}18, 0 24px 80px -32px ${tone}55` }}
      >
        <div aria-hidden="true" className="absolute inset-0 hera-stage-grid opacity-40" />

        <svg viewBox="0 0 260 300" className="relative h-full w-full">
          <defs>
            <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0.25" y2="1">
              <stop offset="0%" stopColor="#f5f3ff" />
              <stop offset="42%" stopColor="#c4b5fd" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
            <linearGradient id={`${uid}-hair`} x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#3b2a6b" />
              <stop offset="55%" stopColor="#1a1038" />
              <stop offset="100%" stopColor="#090614" />
            </linearGradient>
            <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b1d75" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#0b1020" stopOpacity="0.95" />
            </linearGradient>
            <radialGradient id={`${uid}-halo`} cx="50%" cy="18%" r="70%">
              <stop offset="0%" stopColor="#f5f3ff" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#f5f3ff" stopOpacity="0" />
            </radialGradient>
          </defs>

          <ellipse cx="130" cy="90" rx="110" ry="100" fill={`url(#${uid}-halo)`} />

          {/* shoulders + blazer */}
          <path
            d="M14 300c10-62 56-98 116-98s106 36 116 98Z"
            fill={`url(#${uid}-body)`}
          />
          <path
            d="M14 300c10-62 56-98 116-98s106 36 116 98"
            fill="none"
            stroke={tone}
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />

          {/* bun + back hair */}
          <circle cx="191" cy="88" r="23" fill={`url(#${uid}-hair)`} />
          <circle
            cx="191"
            cy="88"
            r="23"
            fill="none"
            stroke="#a78bfa"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <path
            d="M66 134c-2-60 24-94 64-94s66 34 64 94c-4 24-11 45-21 62l-10-34 7-38c-11 8-24 12-40 12s-29-4-40-12l7 38-10 34c-10-17-17-38-21-62Z"
            fill={`url(#${uid}-hair)`}
            opacity="0.88"
          />

          {/* neck */}
          <path d="M112 166h36v30c0 13-36 13-36 0Z" fill={`url(#${uid}-skin)`} />
          <path d="M112 190c10 7 26 7 36 0v8c0 13-36 13-36 0Z" fill="#3b1d6e" opacity="0.3" />

          {/* head */}
          <path
            d="M76 120c0-44 22-68 54-68s54 24 54 68c0 36-24 68-54 70-30-2-54-34-54-70Z"
            fill={`url(#${uid}-skin)`}
          />
          <path
            d="M76 120c0-44 22-68 54-68s54 24 54 68c0 36-24 68-54 70-30-2-54-34-54-70Z"
            fill="none"
            stroke="#f5f3ff"
            strokeOpacity="0.18"
          />
          <ellipse cx="102" cy="146" rx="15" ry="9" fill="#f5f3ff" opacity="0.08" />
          <ellipse cx="158" cy="146" rx="15" ry="9" fill="#f5f3ff" opacity="0.05" />

          {/* ears */}
          <ellipse cx="76" cy="132" rx="6.5" ry="10" fill={`url(#${uid}-skin)`} />
          <ellipse cx="184" cy="132" rx="6.5" ry="10" fill={`url(#${uid}-skin)`} />
          <circle cx="76" cy="141" r="1.6" fill="#f0abfc" opacity="0.55" />

          {/* pulled-back hair */}
          <path
            d="M77 121c0-42 24-67 53-67s53 25 53 67c-6-19-18-33-33-40-7 10-20 16-35 16-13 0-25-4-33-12-2 11-4 23-5 36Z"
            fill={`url(#${uid}-hair)`}
          />
          <path
            d="M75 120c-3 20 0 39 7 55-9-10-12-35-7-55Z"
            fill={`url(#${uid}-hair)`}
          />
          <path
            d="M185 120c3 20 0 39-7 55 9-10 12-35 7-55Z"
            fill={`url(#${uid}-hair)`}
          />
          <path
            d="M88 82c12-9 27-14 42-14 16 0 31 6 42 16"
            stroke="#a78bfa"
            strokeOpacity="0.25"
            strokeWidth="1.4"
            fill="none"
          />
          <path
            d="M102 90c10-4 23-5 34-2"
            stroke="#c4b5fd"
            strokeOpacity="0.2"
            strokeWidth="1.2"
            fill="none"
            strokeLinecap="round"
          />

          {/* soft hologram contour lines */}
          <path d="M88 152c24 11 60 11 84 0" stroke="#ede9fe" strokeOpacity="0.06" strokeWidth="1" fill="none" />
          <path d="M94 166c20 8 52 8 72 0" stroke="#ede9fe" strokeOpacity="0.05" strokeWidth="1" fill="none" />

          {/* brows */}
          <path
            d="M97 106c7-4 15-4 21-1"
            stroke="#2e1065"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />
          <path
            d="M142 105c6-3 14-3 21 1"
            stroke="#2e1065"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />

          {/* eyes */}
          <g
            className={cn(!reducedMotion && 'hera-blink')}
            style={{ transform: `translateX(${pupilsShift}px)` }}
          >
            <path d="M95 122c6-6 16-6 22 0-6 6-16 6-22 0Z" fill="#fdf4ff" />
            <path d="M143 122c6-6 16-6 22 0-6 6-16 6-22 0Z" fill="#fdf4ff" />
            <circle cx="106" cy="122" r="3.7" fill="#2e1065" />
            <circle cx="154" cy="122" r="3.7" fill="#2e1065" />
            <circle cx="107.3" cy="120.8" r="1.1" fill="#ffffff" />
            <circle cx="155.3" cy="120.8" r="1.1" fill="#ffffff" />
            <path
              d="M95 122c6-6 16-6 22 0"
              stroke="#3b1d6e"
              strokeWidth="1.2"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M143 122c6-6 16-6 22 0"
              stroke="#3b1d6e"
              strokeWidth="1.2"
              fill="none"
              strokeLinecap="round"
            />
          </g>

          {/* nose */}
          <path
            d="M130 128c-2 8-5 13-3 17 2 2 5 2 7 0"
            stroke="#4c1d95"
            strokeOpacity="0.32"
            strokeWidth="1.5"
            fill="none"
            strokeLinecap="round"
          />

          {/* lips + speech-driven mouth */}
          <ellipse
            cx="130"
            cy="159"
            rx="12.5"
            ry={Math.max(1.5, mouthRy)}
            fill="#2a1146"
            opacity="0.78"
          />
          <path
            d="M116 155c9 4 19 4 28 0"
            stroke="#f0abfc"
            strokeOpacity="0.65"
            strokeWidth="1.3"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M117 161c8 4 18 4 26 0"
            stroke="#be185d"
            strokeOpacity="0.45"
            strokeWidth="1"
            fill="none"
            strokeLinecap="round"
          />
          {interrupted && (
            <path
              d="M116 147c3-2 6-2 9 0M135 147c3-2 6-2 9 0"
              stroke="#fecdd3"
              strokeOpacity="0.65"
              strokeWidth="1.4"
              fill="none"
              strokeLinecap="round"
            />
          )}

          {/* blazer collar */}
          <path
            d="M108 208c8 11 36 11 44 0l-3 15c-11 8-27 8-38 0Z"
            fill="#0b1020"
            opacity="0.85"
          />
          <path d="M108 210l23 27-14 63h-26Z" fill="#221040" opacity="0.72" />
          <path d="M152 210l-23 27 14 63h26Z" fill="#221040" opacity="0.72" />
          <path d="M130 237v63" stroke="#7c3aed" strokeOpacity="0.28" strokeWidth="1" />
          <path d="M108 210l23 27" stroke="#a78bfa" strokeOpacity="0.25" strokeWidth="1.1" />
          <path d="M152 210l-23 27" stroke="#a78bfa" strokeOpacity="0.25" strokeWidth="1.1" />

          {/* holographic rim */}
          <path
            d="M82 142c4 35 20 58 44 66"
            stroke={tone}
            strokeOpacity="0.32"
            strokeWidth="1.4"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M178 142c-4 35-20 58-44 66"
            stroke="#818cf8"
            strokeOpacity="0.18"
            strokeWidth="1.2"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M96 72c14-5 28-7 40-5"
            stroke="#e9d5ff"
            strokeOpacity="0.16"
            strokeWidth="1"
            fill="none"
            strokeLinecap="round"
          />
        </svg>

        {!reducedMotion && (
          <div
            aria-hidden="true"
            className="hera-scan pointer-events-none absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-violet-300/10 to-transparent"
          />
        )}
      </div>

      <span
        aria-hidden="true"
        className="absolute bottom-[13%] h-2 w-2 rounded-full"
        style={{ backgroundColor: tone, boxShadow: `0 0 18px ${tone}` }}
      />
    </div>
  );
}
