import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Check,
  ChevronDown,
  Clock3,
  FileText,
  History,
  Keyboard,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Logo from '../components/layout/Logo';
import HeraAvatar from '../components/hera/HeraAvatar';
import HeraMarkdown, { markdownToPlainText } from '../components/hera/HeraMarkdown';
import MediaPermissionBanner from '../components/MediaPermissionBanner';
import { useHeraFallbackEngine } from '../hooks/useHeraFallback';
import { useHeraRealtimeEngine } from '../hooks/useHeraRealtime';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import {
  createHeraSession,
  endHeraSession,
  getHeraConfig,
  summarizeHeraSession,
} from '../services/hera-api';
import { STORAGE_KEYS } from '../utils/constants';
import { cn } from '../lib/cn';
import type {
  HeraConfig,
  HeraConnectionState,
  HeraEngine,
  HeraExplanationLevel,
  HeraMessage,
  HeraProfile,
  HeraSavedSession,
  HeraSession,
} from '../types/hera';

interface HeraPrefs {
  voiceReplies: boolean;
  captions: boolean;
  reducedMotion: boolean;
  browserVoice: string;
}

const DEFAULT_PROFILE: HeraProfile = {
  name: '',
  level: '',
  goals: '',
  subjects: [],
  project: '',
  explanation: 'balanced',
};

const DEFAULT_PREFS: HeraPrefs = {
  voiceReplies: true,
  captions: true,
  reducedMotion: false,
  browserVoice: '',
};

const QUICK_PROMPTS = [
  'Explain recursion with a simple example.',
  'Show me Fibonacci in Python with a code block.',
  'Debug this Java error with me.',
  'What should I learn first for placements?',
  'Quiz me on DBMS normalization.',
];

const PROVIDER_LABEL: Record<string, string> = {
  realtime: 'OpenAI Realtime · WebRTC',
  browser: 'Fast browser pipeline',
};

const STATUS: Record<
  HeraConnectionState,
  { label: string; hint: string; tone: string; dot: string; text: string }
> = {
  idle: {
    label: 'Ready',
    hint: 'Start when you are.',
    tone: 'border-white/10 bg-white/[0.04]',
    dot: 'bg-slate-300',
    text: 'text-white/60',
  },
  connecting: {
    label: 'Connecting',
    hint: 'Opening a private conversation…',
    tone: 'border-sky-400/20 bg-sky-400/10',
    dot: 'bg-sky-300',
    text: 'text-sky-200',
  },
  listening: {
    label: 'Listening',
    hint: 'Speak naturally — HERA is listening.',
    tone: 'border-emerald-400/20 bg-emerald-400/10',
    dot: 'bg-emerald-300',
    text: 'text-emerald-200',
  },
  thinking: {
    label: 'Thinking',
    hint: 'Putting that together…',
    tone: 'border-amber-400/20 bg-amber-400/10',
    dot: 'bg-amber-300',
    text: 'text-amber-200',
  },
  speaking: {
    label: 'Speaking',
    hint: 'HERA is answering.',
    tone: 'border-violet-400/25 bg-violet-400/10',
    dot: 'bg-violet-300',
    text: 'text-violet-200',
  },
  interrupted: {
    label: 'Go ahead',
    hint: 'HERA stopped to listen.',
    tone: 'border-rose-400/25 bg-rose-400/10',
    dot: 'bg-rose-300',
    text: 'text-rose-200',
  },
  reconnecting: {
    label: 'Reconnecting',
    hint: 'Holding your place…',
    tone: 'border-sky-400/20 bg-sky-400/10',
    dot: 'bg-sky-300',
    text: 'text-sky-200',
  },
  error: {
    label: 'Connection issue',
    hint: 'End and start a new session, or keep typing.',
    tone: 'border-rose-400/25 bg-rose-400/10',
    dot: 'bg-rose-300',
    text: 'text-rose-200',
  },
  ended: {
    label: 'Ended',
    hint: 'The conversation has ended.',
    tone: 'border-white/10 bg-white/[0.04]',
    dot: 'bg-white/40',
    text: 'text-white/50',
  },
};

function readProfile(): HeraProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HERA_PROFILE);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<HeraProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects.slice(0, 8) : [],
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function readPrefs(): HeraPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HERA_PREFS);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<HeraPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

function readHistory(): HeraSavedSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HERA_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HeraSavedSession[];
    return Array.isArray(parsed) ? parsed.slice(0, 40) : [];
  } catch {
    return [];
  }
}

function persistHistory(history: HeraSavedSession[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.HERA_HISTORY, JSON.stringify(history.slice(0, 40)));
  } catch {
    /* storage can be unavailable */
  }
}

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatVoiceName(value: string): string {
  return value
    .replace(/^Microsoft\s+/i, '')
    .replace(/^Google\s+/i, 'Google ')
    .replace(/\s*-\s*English.*$/i, '')
    .replace(/\s*\(Natural\)/i, '')
    .replace(/^./, (character) => character.toUpperCase());
}

function readSavedResumeProfile(): Partial<HeraProfile> | null {
  try {
    const raw = localStorage.getItem('savedResumes');
    if (!raw) return null;
    const saved = JSON.parse(raw) as Array<{
      name?: string;
      createdAt?: string;
      updatedAt?: string;
      resume?: {
        personal_info?: { full_name?: string; title?: string };
        skills?: string[];
        projects?: Array<{ name?: string; tech_stack?: string }>;
      };
    }>;
    if (!Array.isArray(saved) || saved.length === 0) return null;
    const latest = [...saved].sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
    )[0];
    const resume = latest.resume || {};
    const firstProject = resume.projects?.[0];
    return {
      name: resume.personal_info?.full_name || latest.name || '',
      goals: resume.personal_info?.title ? `Target role: ${resume.personal_info.title}` : '',
      subjects: (resume.skills || []).slice(0, 8),
      project: firstProject
        ? `${firstProject.name || 'Project'}${
            firstProject.tech_stack ? ` · ${firstProject.tech_stack}` : ''
          }`
        : '',
    };
  } catch {
    return null;
  }
}

function levelLabel(level: HeraProfile['level']): string {
  return {
    '': 'Student',
    school: 'School student',
    college: 'College student',
    graduate: 'Graduate',
    professional: 'Working professional',
  }[level];
}

function buildLocalSummary(
  messages: HeraMessage[],
  startedAt: number,
  endedAt: number
): HeraSavedSession {
  const userMessages = messages.filter((message) => message.role === 'user' && message.text.trim());
  const title =
    userMessages[0]?.text.trim().slice(0, 64).replace(/[.!?]+$/, '') || 'A HERA study session';
  const minutes = Math.max(1, Math.round((endedAt - startedAt) / 60000));
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `hera-${Date.now()}`,
    title,
    summary:
      userMessages.length > 0
        ? `You spent about ${minutes} minute${minutes === 1 ? '' : 's'} talking with HERA across ${userMessages.length} question${userMessages.length === 1 ? '' : 's'}. Revisit the part that felt least certain and try explaining it in your own words.`
        : 'A quiet session — no questions were asked yet.',
    topics: [],
    nextSteps: ['Explain the hardest idea from this session in your own words.'],
    startedAt,
    endedAt,
    messageCount: messages.length,
  };
}

function useSpeechVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return undefined;
    const update = () => {
      const english = window.speechSynthesis
        .getVoices()
        .filter((voice) => voice.lang.toLowerCase().startsWith('en'));
      setVoices(english);
    };
    update();
    window.speechSynthesis.addEventListener('voiceschanged', update);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);

  return voices;
}

function WaveBars({
  level,
  active,
  tone,
  bars = 20,
}: {
  level: number;
  active: boolean;
  tone: 'violet' | 'emerald';
  bars?: number;
}) {
  return (
    <div className="flex h-8 items-center gap-[3px]" aria-hidden="true">
      {Array.from({ length: bars }).map((_, index) => {
        const wave = 0.2 + ((Math.sin(index * 1.6) + 1) / 2) * 0.8;
        const height = Math.max(3, Math.round(3 + wave * (0.25 + level * 1.8) * 22));
        return (
          <span
            key={index}
            className={cn(
              'w-[3px] rounded-full transition-[height] duration-100',
              tone === 'violet' ? 'bg-violet-300/80' : 'bg-emerald-300/80',
              active && 'hera-wave-bar'
            )}
            style={{
              height,
              animationDelay: `${index * 0.055}s`,
            }}
          />
        );
      })}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'flex w-full items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 text-left transition-colors hover:bg-white/[0.05]',
        disabled && 'cursor-not-allowed opacity-50'
      )}
    >
      <span>
        <span className="block text-[12.5px] font-medium text-white/85">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[11px] leading-relaxed text-white/40">
            {description}
          </span>
        )}
      </span>
      <span
        className={cn(
          'relative h-5 w-9 shrink-0 rounded-full border transition-colors',
          checked ? 'border-violet-400/40 bg-violet-500/70' : 'border-white/15 bg-white/10'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-all',
            checked ? 'left-[18px]' : 'left-0.5'
          )}
        />
      </span>
    </button>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-[11px] font-medium uppercase tracking-[0.1em] text-white/40">
        {label}
      </span>
      <div className="mt-1.5">{children}</div>
      {hint && <span className="mt-1 block text-[10.5px] text-white/30">{hint}</span>}
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2.5 text-[13px] text-white placeholder:text-white/25 focus:border-violet-400/50 focus:outline-none focus:ring-2 focus:ring-violet-500/15';

const selectClass = `${inputClass} appearance-none pr-8`;

function SelectArrow() {
  return (
    <ChevronDown
      size={14}
      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white/35"
    />
  );
}

function MessageBubble({ message }: { message: HeraMessage }) {
  const isUser = message.role === 'user';
  return (
    <div
      className={cn('flex gap-2.5', isUser ? 'justify-end' : 'justify-start')}
      data-role={message.role}
    >
      {!isUser && (
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white shadow-lg shadow-violet-950/40">
          A
        </span>
      )}
      <div className={cn('max-w-[86%] sm:max-w-[78%]', isUser && 'text-right')}>
        <div className="mb-1 flex items-center gap-1.5 text-[9px] font-medium uppercase tracking-[0.12em] text-white/30">
          {isUser ? 'You' : 'HERA'}
          {message.interrupted && (
            <span className="rounded border border-rose-400/20 bg-rose-400/10 px-1 py-0.5 text-[7px] tracking-[0.08em] text-rose-200">
              interrupted
            </span>
          )}
        </div>
        <div
          className={cn(
            'rounded-2xl px-3.5 py-2.5 text-left',
            isUser
              ? 'rounded-tr-sm border border-violet-400/20 bg-violet-500/15 text-white/85'
              : 'rounded-tl-sm border border-white/[0.07] bg-white/[0.04] text-white/80',
            message.interrupted && 'opacity-70'
          )}
        >
          <HeraMarkdown text={message.text} />
        </div>
      </div>
      {isUser && (
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-[10px] font-medium text-white/60">
          You
        </span>
      )}
    </div>
  );
}

export default function HeraPage() {
  useDocumentMeta(
    'HERA · AI study companion',
    'Talk naturally with HERA, HireIQ’s real-time AI study companion for programming, DSA, projects, and placements.'
  );

  const reduceMotion = useReducedMotion();
  const realtimeEngine = useHeraRealtimeEngine();
  const fallbackEngine = useHeraFallbackEngine();
  const speechVoices = useSpeechVoices();

  const [config, setConfig] = useState<HeraConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [profile, setProfile] = useState<HeraProfile>(readProfile);
  const [prefs, setPrefs] = useState<HeraPrefs>(readPrefs);
  const [history, setHistory] = useState<HeraSavedSession[]>(readHistory);

  const [view, setView] = useState<'lobby' | 'active'>('lobby');
  const [session, setSession] = useState<HeraSession | null>(null);
  const [activeProvider, setActiveProvider] = useState<'realtime' | 'browser' | null>(null);
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [textOnly, setTextOnly] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [input, setInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [realtimeVoice, setRealtimeVoice] = useState('shimmer');

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summary, setSummary] = useState<HeraSavedSession | null>(null);

  const [draftProfile, setDraftProfile] = useState<HeraProfile>(profile);
  const [draftSubjects, setDraftSubjects] = useState('');
  const [draftBrowserVoice, setDraftBrowserVoice] = useState(prefs.browserVoice);

  const startedAtRef = useRef(0);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const summarySavedRef = useRef(false);

  const engine: HeraEngine = activeProvider === 'realtime' ? realtimeEngine : fallbackEngine;
  const status = useMemo(() => {
    if (textOnly && engine.state === 'listening') {
      return {
        label: 'Text session',
        hint: 'Type below — HERA replies out loud.',
        tone: 'border-violet-400/20 bg-violet-400/10',
        dot: 'bg-violet-300',
        text: 'text-violet-200',
      };
    }
    if (micMuted && engine.state === 'listening') {
      return {
        label: 'Mic muted',
        hint: 'Type below or unmute to speak.',
        tone: 'border-white/10 bg-white/[0.04]',
        dot: 'bg-white/40',
        text: 'text-white/55',
      };
    }
    return STATUS[engine.state] || STATUS.idle;
  }, [engine.state, micMuted, textOnly]);

  const realtimeVoiceOptions = config?.realtime.voices?.length
    ? config.realtime.voices
    : ['shimmer', 'coral', 'nova', 'sage', 'alloy'];
  const useRealtimeVoice = activeProvider === 'realtime' || (!session && !!config?.realtime_available);
  const elevenLabsVoice =
    (session?.tts.provider ?? config?.tts.provider) === 'elevenlabs';

  useEffect(() => {
    let cancelled = false;
    getHeraConfig()
      .then((result) => {
        if (cancelled) return;
        setConfig(result);
        setRealtimeVoice(result.realtime.voices[0] || 'shimmer');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setConfigError(err instanceof Error ? err.message : 'Could not reach HERA.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HERA_PREFS, JSON.stringify(prefs));
    } catch {
      /* storage can be unavailable */
    }
  }, [prefs]);

  useEffect(() => {
    if (prefs.browserVoice || speechVoices.length === 0) return;
    const preferred =
      speechVoices.find((voice) =>
        /(aria|jenny|samantha|zira|natural|google us english)/i.test(voice.name)
      ) || speechVoices.find((voice) => voice.lang === 'en-US') || speechVoices[0];
    if (preferred) {
      setPrefs((current) => ({ ...current, browserVoice: preferred.name }));
    }
  }, [prefs.browserVoice, speechVoices]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [engine.messages, engine.draft, engine.partialUser, engine.state]);

  useEffect(() => {
    if (view !== 'active') return undefined;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [view]);

  useEffect(() => {
    if (!settingsOpen && !historyOpen && !summaryOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setSettingsOpen(false);
      setHistoryOpen(false);
      setSummaryOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, historyOpen, summaryOpen]);

  const openSettings = () => {
    setDraftProfile({ ...profile, subjects: [...profile.subjects] });
    setDraftSubjects(profile.subjects.join(', '));
    setDraftBrowserVoice(prefs.browserVoice);
    setSettingsOpen(true);
  };

  const saveProfile = () => {
    const subjects = draftSubjects
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 8);
    const next: HeraProfile = {
      ...draftProfile,
      name: draftProfile.name.trim(),
      goals: draftProfile.goals.trim(),
      project: draftProfile.project.trim(),
      subjects,
    };
    setProfile(next);
    try {
      localStorage.setItem(STORAGE_KEYS.HERA_PROFILE, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    setPrefs((current) => ({ ...current, browserVoice: draftBrowserVoice }));
    if (session && activeProvider === 'browser') engine.setVoice(draftBrowserVoice);
    setSettingsOpen(false);
    toast.success('Study profile saved');
  };

  const updatePrefs = (next: Partial<HeraPrefs>) => {
    setPrefs((current) => ({ ...current, ...next }));
    if (next.voiceReplies !== undefined && session) {
      engine.setVoiceReplies(next.voiceReplies);
    }
    if (next.browserVoice !== undefined) {
      setDraftBrowserVoice(next.browserVoice);
      if (session && activeProvider === 'browser') engine.setVoice(next.browserVoice);
    }
  };

  const changeRealtimeVoice = (voice: string) => {
    setRealtimeVoice(voice);
    if (session && activeProvider === 'realtime') engine.setVoice(voice);
  };

  const startConversation = useCallback(
    async (mode: 'voice' | 'text') => {
      if (starting) return;
      setStarting(true);
      setError(null);
      setNotice(null);
      summarySavedRef.current = false;

      try {
        let currentSession = await createHeraSession(profile);
        let provider: 'realtime' | 'browser' = currentSession.provider;
        let chosen = provider === 'realtime' ? realtimeEngine : fallbackEngine;

        const options = {
          voiceReplies: prefs.voiceReplies,
          muted: false,
          voiceInput: mode === 'voice',
          ttsProvider: currentSession.tts.provider,
          browserVoice: prefs.browserVoice,
          realtimeVoice,
        };

        if (currentSession.notice) setNotice(currentSession.notice);
        setSession(currentSession);
        setActiveProvider(provider);
        setTextOnly(mode === 'text');
        setMicMuted(mode === 'text');
        setElapsed(0);
        setInput('');
        setView('active');
        startedAtRef.current = Date.now();

        try {
          await chosen.connect(currentSession, options);
        } catch (connectionError) {
          if (provider !== 'realtime') throw connectionError;
          await chosen.disconnect();
          currentSession = await createHeraSession(profile, true);
          provider = 'browser';
          chosen = fallbackEngine;
          setSession(currentSession);
          setActiveProvider('browser');
          setNotice(
            'Native realtime voice could not connect, so HERA switched to the fast browser pipeline.'
          );
          await chosen.connect(currentSession, {
            ...options,
            ttsProvider: currentSession.tts.provider,
          });
        }

        chosen.greet();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'HERA could not start the conversation. Please try again.'
        );
        setView('lobby');
        setSession(null);
        setActiveProvider(null);
      } finally {
        setStarting(false);
      }
    },
    [fallbackEngine, prefs, profile, realtimeEngine, realtimeVoice, starting]
  );

  const endConversation = useCallback(async () => {
    if (!session || ending) return;
    setEnding(true);
    const finalMessages = [...engine.messages];
    const currentSession = session;
    const startedAt = startedAtRef.current || Date.now();
    const endedAt = Date.now();

    await engine.disconnect();
    setView('lobby');
    setSession(null);
    setActiveProvider(null);
    setElapsed(0);
    setMicMuted(false);
    setTextOnly(false);

    if (finalMessages.length === 0) {
      setEnding(false);
      void endHeraSession(currentSession);
      return;
    }

    let saved: HeraSavedSession;
    try {
      const result = await summarizeHeraSession(currentSession, finalMessages);
      saved = {
        id:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `hera-${Date.now()}`,
        title: result.title || 'HERA study session',
        summary: result.summary,
        topics: result.topics || [],
        nextSteps: result.next_steps || [],
        startedAt,
        endedAt,
        messageCount: finalMessages.length,
      };
    } catch {
      saved = buildLocalSummary(finalMessages, startedAt, endedAt);
    }

    await endHeraSession(currentSession);
    setSummary(saved);
    setSummaryOpen(true);
    if (!summarySavedRef.current) {
      summarySavedRef.current = true;
      setHistory((current) => {
        const next = [saved, ...current].slice(0, 40);
        persistHistory(next);
        return next;
      });
    }
    setEnding(false);
  }, [ending, engine, session]);

  const toggleMic = () => {
    if (textOnly) {
      toast('Start a new voice conversation to use the microphone.', { icon: '🎙️' });
      return;
    }
    const next = !micMuted;
    setMicMuted(next);
    engine.setMuted(next);
  };

  const sendMessage = () => {
    const text = input.trim();
    if (!text || view !== 'active') return;
    engine.sendText(text);
    setInput('');
  };

  const applyQuickPrompt = (prompt: string) => {
    if (view !== 'active') return;
    engine.sendText(prompt);
  };

  const deleteSaved = (id: string) => {
    setHistory((current) => {
      const next = current.filter((item) => item.id !== id);
      persistHistory(next);
      return next;
    });
  };

  const clearHistory = () => {
    if (!window.confirm('Delete all saved HERA sessions from this browser?')) return;
    setHistory([]);
    persistHistory([]);
  };

  const openHistory = () => setHistoryOpen(true);

  const lastAssistantMessage = [...engine.messages]
    .reverse()
    .find((message) => message.role === 'assistant' && message.text.trim());

  const stageReducedMotion = (reduceMotion ?? false) || prefs.reducedMotion;
  const providerLabel = activeProvider ? PROVIDER_LABEL[activeProvider] : null;
  const privacyNote = config?.realtime_available
    ? 'Realtime audio is routed directly between your browser and OpenAI. HireIQ never stores it.'
    : 'Speech recognition and voice synthesis stay in your browser. HireIQ only receives text.';

  return (
    <div
      className={cn(
        'relative flex min-h-[100dvh] flex-col overflow-x-hidden bg-[#050914] text-white',
        view === 'active' && 'h-[100dvh] overflow-hidden'
      )}
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(52rem 40rem at 8% -10%, rgba(124,58,237,0.28), transparent 62%), radial-gradient(44rem 36rem at 96% 4%, rgba(56,89,248,0.18), transparent 60%), radial-gradient(40rem 30rem at 50% 110%, rgba(76,29,149,0.22), transparent 65%)',
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-[560px] opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(ellipse 70% 65% at 50% 0%, black 8%, transparent 74%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 70% 65% at 50% 0%, black 8%, transparent 74%)',
          }}
        />
      </div>

      <header className="no-print z-40 shrink-0 border-b border-white/[0.07] bg-[#060a16]/85 backdrop-blur-xl">
        <div className="container-page flex h-16 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {view === 'active' ? (
              <button
                type="button"
                onClick={() => void endConversation()}
                aria-label="End conversation and go back"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/60 transition-colors hover:bg-white/[0.07] hover:text-white"
              >
                <ArrowLeft size={16} />
              </button>
            ) : (
              <Link
                to="/"
                aria-label="Back to HireIQ"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/60 transition-colors hover:bg-white/[0.07] hover:text-white"
              >
                <ArrowLeft size={16} />
              </Link>
            )}
            <Logo inverted showWordmark={false} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-[15px] font-semibold tracking-[-0.03em] text-white">
                  HERA
                </span>
                <span className="hidden rounded-full border border-violet-400/25 bg-violet-500/10 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-violet-200 sm:inline-flex">
                  Study companion
                </span>
              </div>
              <p className="hidden text-[10px] text-white/30 sm:block">
                {providerLabel || 'Your real-time study partner'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {view === 'active' && (
              <span
                className={cn(
                  'hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium sm:inline-flex',
                  status.tone,
                  status.text
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', status.dot)} />
                {status.label}
              </span>
            )}
            {view === 'active' && (
              <span className="hidden items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 font-mono text-[10px] tabular-nums text-white/45 sm:inline-flex">
                <Clock3 size={11} />
                {formatElapsed(elapsed)}
              </span>
            )}
            <button
              type="button"
              onClick={openHistory}
              aria-label="Conversation history"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/50 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <History size={15} />
            </button>
            <button
              type="button"
              onClick={openSettings}
              aria-label="HERA settings"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/50 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <Settings2 size={15} />
            </button>
            {view === 'active' && (
              <button
                type="button"
                onClick={() => void endConversation()}
                disabled={ending}
                className="ml-0.5 inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-400/25 bg-rose-500/10 px-2.5 text-[11.5px] font-medium text-rose-200 transition-colors hover:bg-rose-500/20 disabled:opacity-50 sm:px-3"
              >
                {ending ? <Loader2 size={13} className="animate-spin" /> : <PhoneOff size={13} />}
                <span className="hidden sm:inline">End</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {view === 'lobby' ? (
        <main className="container-page flex-1 py-10 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_430px] lg:items-center lg:gap-14">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-violet-300">
                <Sparkles size={11} />
                Meet HERA
              </p>
              <h1 className="display mt-4 max-w-2xl text-[clamp(2.7rem,5.4vw,4.3rem)] text-white">
                A study partner
                <br />
                <span className="bg-gradient-to-r from-violet-300 via-indigo-300 to-violet-400 bg-clip-text text-transparent">
                  who keeps up.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/55 sm:text-[16px]">
                Talk out loud about Java, DSA, DBMS, your project, or placements. HERA listens,
                interrupts herself when you have something to say, and explains the next step the
                way a patient senior student would.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px]',
                    config?.realtime_available
                      ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200'
                      : 'border-violet-400/20 bg-violet-400/10 text-violet-200'
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      config?.realtime_available ? 'bg-emerald-300' : 'bg-violet-300'
                    )}
                  />
                  {config
                    ? config.realtime_available
                      ? 'Native speech-to-speech available'
                      : 'Fast browser voice pipeline'
                    : 'Checking voice services…'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10.5px] text-white/45">
                  <ShieldCheck size={11} className="text-emerald-300" />
                  Audio is never stored
                </span>
              </div>

              {!config?.realtime_available && config && (
                <p className="mt-3 max-w-lg text-[11px] leading-relaxed text-white/35">
                  Native Realtime needs a valid OpenAI key with Realtime access. HERA is currently
                  using the low-latency browser pipeline and your system’s natural voice.
                </p>
              )}

              {(configError || error) && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-[11.5px] text-rose-100">
                  <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-300" />
                  {configError || error}
                </div>
              )}

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => void startConversation('voice')}
                  disabled={starting}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 px-5 text-[14px] font-semibold text-white shadow-[0_18px_40px_-18px_rgba(124,58,237,0.8)] transition-all hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-60"
                >
                  {starting ? <Loader2 size={17} className="animate-spin" /> : <Mic size={17} />}
                  Start voice conversation
                </button>
                <button
                  type="button"
                  onClick={() => void startConversation('text')}
                  disabled={starting}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 text-[13px] font-medium text-white/75 transition-colors hover:bg-white/[0.08] disabled:opacity-60"
                >
                  <Keyboard size={15} />
                  Type instead
                </button>
              </div>
              <p className="mt-3 text-[10.5px] text-white/30">
                The microphone is requested only when you start. You can end the conversation at
                any time.
              </p>

              <button
                type="button"
                onClick={openSettings}
                className="mt-8 flex w-full max-w-lg items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 text-left transition-colors hover:bg-white/[0.05]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-500/10 text-violet-200">
                  <BrainCircuit size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-medium uppercase tracking-[0.1em] text-white/35">
                    Your study profile
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] text-white/80">
                    {profile.name || 'Add your name, level, and goals'}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-white/35">
                    {profile.subjects.length
                      ? profile.subjects.join(' · ')
                      : 'Personalise the explanations HERA gives you'}
                  </span>
                </span>
                <span className="text-[10px] font-medium text-violet-300">Edit</span>
              </button>

              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {[
                  {
                    icon: Zap,
                    title: 'Voice-first',
                    copy: 'No push-to-talk. Speak, pause, and interrupt naturally.',
                  },
                  {
                    icon: MessageSquareText,
                    title: 'Remembers the thread',
                    copy: '“Explain that again” or “what about the second one?” just works.',
                  },
                  {
                    icon: BookOpen,
                    title: 'Teaches, not lectures',
                    copy: 'Simple idea, real example, then a check that it landed.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5"
                    >
                      <Icon size={15} className="text-violet-300" />
                      <p className="mt-2 text-[11.5px] font-medium text-white/80">{item.title}</p>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-white/35">{item.copy}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="relative">
              <div className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-white/[0.025] p-5 shadow-[0_40px_120px_-50px_rgba(124,58,237,0.7)]">
                <div className="absolute inset-0 hera-stage-grid opacity-50" aria-hidden="true" />
                <div className="relative flex flex-col items-center py-4">
                  <HeraAvatar
                    state="idle"
                    outputLevel={0}
                    reducedMotion={stageReducedMotion}
                    className="h-64 w-64"
                  />
                  <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.18em] text-white/30">
                    HERA
                  </p>
                  <p className="mt-1 font-display text-[19px] font-semibold text-white">
                    Ready when you are.
                  </p>
                  <p className="mt-1 text-center text-[11px] text-white/35">
                    Listening · thinking · speaking · interrupting
                  </p>

                  <div className="mt-5 w-full rounded-xl border border-white/[0.07] bg-black/20 p-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[10px] text-white/45">
                        <Volume2 size={11} className="text-violet-300" />
                        Voice
                      </span>
                      <span className="text-[10.5px] text-white/70">
                        {useRealtimeVoice
                          ? formatVoiceName(realtimeVoice)
                          : elevenLabsVoice
                            ? 'HERA · natural'
                            : prefs.browserVoice
                              ? formatVoiceName(prefs.browserVoice)
                              : 'System default'}
                      </span>
                    </div>
                    <div className="mt-2 h-px bg-white/[0.06]" />
                    <div className="mt-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[10px] text-white/45">
                        <ShieldCheck size={11} className="text-emerald-300" />
                        Privacy
                      </span>
                      <span className="text-[10px] text-white/45">No audio storage</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={openSettings}
                    className="mt-3 inline-flex items-center gap-1 text-[10.5px] text-violet-300 hover:text-violet-200"
                  >
                    Adjust voice & accessibility
                    <ArrowRight size={11} />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
                <span className="inline-flex items-center gap-2 text-[10.5px] text-white/40">
                  <Check size={12} className="text-emerald-300" />
                  {config?.privacy ? privacyNote : 'Private by default.'}
                </span>
              </div>
            </div>
          </div>
        </main>
      ) : (
        <main className="min-h-0 flex-1">
          <div className="container-page flex h-full min-h-0 flex-col gap-3 py-3 sm:py-4">
            <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3 lg:hidden">
              <HeraAvatar
                state={engine.state}
                outputLevel={engine.outputLevel}
                reducedMotion={stageReducedMotion}
                className="h-16 w-16 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-white/85">{status.label}</p>
                <p className="truncate text-[10.5px] text-white/35">{status.hint}</p>
                <div className="mt-1 flex items-center gap-3 text-[9px] text-white/30">
                  <span className="inline-flex items-center gap-1">
                    <span className={cn('h-1.5 w-1.5 rounded-full', status.dot)} />
                    {providerLabel || 'HERA'}
                  </span>
                  {engine.latencyMs !== null && <span>{engine.latencyMs} ms first audio</span>}
                </div>
              </div>
              <button
                type="button"
                onClick={toggleMic}
                aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={cn(
                  'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border',
                  micMuted
                    ? 'border-white/10 bg-white/[0.04] text-white/40'
                    : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
                )}
              >
                {micMuted ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            </div>

            <div className="grid min-h-0 flex-1 gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
              <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02]">
                {notice && (
                  <div className="flex shrink-0 items-start gap-2 border-b border-amber-400/15 bg-amber-400/[0.06] px-4 py-2 text-[10px] leading-relaxed text-amber-100/70">
                    <Sparkles size={11} className="mt-0.5 shrink-0 text-amber-300" />
                    {notice}
                  </div>
                )}
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <MessageSquareText size={14} className="text-violet-300" />
                    <p className="text-[12px] font-medium text-white/75">Live conversation</p>
                    <span className="rounded-full border border-white/[0.08] px-1.5 py-0.5 font-mono text-[8.5px] text-white/30">
                      {engine.messages.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updatePrefs({ captions: !prefs.captions })}
                      aria-pressed={prefs.captions}
                      className={cn(
                        'rounded-lg border px-2 py-1 text-[9.5px] font-medium transition-colors',
                        prefs.captions
                          ? 'border-violet-400/25 bg-violet-500/10 text-violet-200'
                          : 'border-white/[0.08] text-white/35'
                      )}
                    >
                      Captions
                    </button>
                  </div>
                </div>

                <div
                  role="log"
                  aria-live="polite"
                  aria-label="Conversation transcript"
                  className="hera-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-5"
                >
                  {engine.messages.length === 0 && !engine.draft && engine.state !== 'thinking' && (
                    <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-violet-400/20 bg-violet-500/10 text-violet-200">
                        <Sparkles size={16} />
                      </span>
                      <p className="mt-3 text-[13px] font-medium text-white/70">
                        HERA is ready.
                      </p>
                      <p className="mt-1 max-w-xs text-[11.5px] leading-relaxed text-white/35">
                        Ask about a concept, paste an error, or say what you are working on.
                      </p>
                    </div>
                  )}

                  {engine.messages.map((message) => (
                    <MessageBubble key={message.id} message={message} />
                  ))}

                  {engine.partialUser && (
                    <div className="flex justify-end gap-2.5">
                      <div className="max-w-[80%] rounded-2xl rounded-tr-sm border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5 text-[12.5px] italic text-white/35">
                        {engine.partialUser}
                      </div>
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/10 text-emerald-200">
                        <Mic size={11} />
                      </span>
                    </div>
                  )}

                  {engine.draft && (
                    <div className="flex gap-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                        A
                      </span>
                      <div className="max-w-[86%] rounded-2xl rounded-tl-sm border border-white/[0.07] bg-white/[0.04] px-3.5 py-2.5">
                        <HeraMarkdown text={engine.draft} streaming />
                        <span className="hera-caret ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 bg-violet-300" />
                      </div>
                    </div>
                  )}

                  {engine.state === 'thinking' && !engine.draft && (
                    <div className="flex gap-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-semibold text-white">
                        A
                      </span>
                      <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-white/[0.07] bg-white/[0.04] px-3.5 py-3">
                        {[0, 1, 2].map((index) => (
                          <span
                            key={index}
                            className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-300/70"
                            style={{ animationDelay: `${index * 0.18}s` }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <div ref={transcriptEndRef} />
                </div>

                {(engine.error || error) && (
                  <div className="mx-3 mb-2 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-[10.5px] leading-relaxed text-rose-100 sm:mx-5">
                    <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-300" />
                    <span className="flex-1">{engine.error || error}</span>
                    <button
                      type="button"
                      onClick={() => setError(null)}
                      aria-label="Dismiss error"
                      className="text-rose-200/60 hover:text-rose-100"
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}

                {(engine.error || error) && /microphone|camera|secure|https/i.test(engine.error || error || '') && (
                  <MediaPermissionBanner
                    message={engine.error || error}
                    className="mx-3 mb-2 sm:mx-5"
                  />
                )}

                <div className="shrink-0 border-t border-white/[0.06] bg-[#070b18]/60 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  <div className="flex items-end gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] p-1.5 focus-within:border-violet-400/40 focus-within:ring-2 focus-within:ring-violet-500/10">
                    <button
                      type="button"
                      onClick={toggleMic}
                      aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                      title={
                        textOnly
                          ? 'Text session — start a voice conversation to use the mic'
                          : micMuted
                            ? 'Unmute microphone'
                            : 'Mute microphone'
                      }
                      className={cn(
                        'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors',
                        micMuted || textOnly
                          ? 'border-white/[0.08] bg-white/[0.03] text-white/30'
                          : 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/15'
                      )}
                    >
                      {!micMuted && !textOnly && (
                        <span className="hera-mic-ring absolute inset-0 rounded-lg border border-emerald-300/30" />
                      )}
                      {micMuted || textOnly ? <MicOff size={15} /> : <Mic size={15} />}
                    </button>
                    <input
                      value={input}
                      onChange={(event) => setInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          sendMessage();
                        }
                      }}
                      placeholder="Ask HERA anything…"
                      aria-label="Message HERA"
                      maxLength={2000}
                      className="h-9 min-w-0 flex-1 bg-transparent px-1 text-[13px] text-white placeholder:text-white/25 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={sendMessage}
                      disabled={!input.trim()}
                      aria-label="Send message"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-950/30 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Send size={14} />
                    </button>
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[9.5px] text-white/25">
                    <span>
                      {micMuted
                        ? 'Microphone muted.'
                        : textOnly
                          ? 'Text-only input.'
                          : 'Speak naturally — no submit button.'}
                    </span>
                    <span className="hidden sm:inline">Enter to send · Esc to close panels</span>
                  </p>
                </div>
              </section>

              <aside className="hera-scroll hidden min-h-0 flex-col gap-3 overflow-y-auto lg:flex">
                <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
                  <div className="absolute inset-0 hera-stage-grid opacity-40" aria-hidden="true" />
                  <div className="relative flex flex-col items-center">
                    <HeraAvatar
                      state={engine.state}
                      outputLevel={engine.outputLevel}
                      reducedMotion={stageReducedMotion}
                      className="h-48 w-48"
                    />
                    <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.18em] text-white/25">
                      HERA
                    </p>
                    <p className="mt-0.5 font-display text-[17px] font-semibold text-white">
                      {status.label}
                    </p>
                    <p className="mt-1 text-center text-[10.5px] text-white/35">{status.hint}</p>

                    <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-white/[0.07] bg-black/20 p-2.5">
                        <div className="flex items-center justify-between text-[8.5px] uppercase tracking-[0.1em] text-white/30">
                          <span>You</span>
                          <span className={!micMuted && !textOnly ? 'text-emerald-300' : ''}>
                            {!micMuted && !textOnly ? 'live' : 'off'}
                          </span>
                        </div>
                        <WaveBars
                          level={engine.inputLevel}
                          active={!micMuted && !textOnly && engine.state === 'listening'}
                          tone="emerald"
                          bars={16}
                        />
                      </div>
                      <div className="rounded-xl border border-white/[0.07] bg-black/20 p-2.5">
                        <div className="flex items-center justify-between text-[8.5px] uppercase tracking-[0.1em] text-white/30">
                          <span>HERA</span>
                          <span className={engine.state === 'speaking' ? 'text-violet-300' : ''}>
                            {engine.state === 'speaking' ? 'live' : 'idle'}
                          </span>
                        </div>
                        <WaveBars
                          level={engine.outputLevel}
                          active={engine.state === 'speaking'}
                          tone="violet"
                          bars={16}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex w-full items-center justify-between border-t border-white/[0.06] pt-2.5 text-[9px] text-white/30">
                      <span className="inline-flex items-center gap-1">
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            engine.latencyMs !== null ? 'bg-emerald-300' : 'bg-white/20'
                          )}
                        />
                        {!prefs.voiceReplies
                          ? 'Voice replies off'
                          : engine.latencyMs !== null
                            ? `${engine.latencyMs} ms first audio`
                            : 'Waiting for first audio'}
                      </span>
                      <span className="truncate">{providerLabel || 'Browser'}</span>
                    </div>

                    {prefs.captions && (
                      <div className="mt-3 min-h-[38px] w-full rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2 text-[10.5px] leading-relaxed text-white/50">
                        {engine.draft
                          ? markdownToPlainText(engine.draft)
                          : lastAssistantMessage
                            ? markdownToPlainText(lastAssistantMessage.text)
                            : 'HERA’s captions will appear here as she speaks.'}
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-white/30">
                    Try asking
                  </p>
                  <div className="mt-2 flex flex-col gap-1.5">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => applyQuickPrompt(prompt)}
                        className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-left text-[10px] leading-relaxed text-white/45 transition-colors hover:border-violet-400/20 hover:bg-violet-500/10 hover:text-white/80"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-medium text-white/60">Voice replies</span>
                    <button
                      type="button"
                      onClick={() => updatePrefs({ voiceReplies: !prefs.voiceReplies })}
                      aria-pressed={prefs.voiceReplies}
                      className={cn(
                        'inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-[9.5px] font-medium transition-colors',
                        prefs.voiceReplies
                          ? 'border-violet-400/25 bg-violet-500/10 text-violet-200'
                          : 'border-white/[0.08] text-white/35'
                      )}
                    >
                      {prefs.voiceReplies ? <Volume2 size={11} /> : <VolumeX size={11} />}
                      {prefs.voiceReplies ? 'On' : 'Off'}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[10.5px] font-medium text-white/60">Microphone</span>
                    <button
                      type="button"
                      onClick={toggleMic}
                      aria-pressed={!micMuted}
                      className={cn(
                        'inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-[9.5px] font-medium transition-colors',
                        !micMuted && !textOnly
                          ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
                          : 'border-white/[0.08] text-white/35'
                      )}
                    >
                      {micMuted || textOnly ? <MicOff size={11} /> : <Mic size={11} />}
                      {micMuted ? 'Muted' : textOnly ? 'Text mode' : 'Live'}
                    </button>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-3">
                    <span className="inline-flex items-center gap-1.5 text-[9px] text-white/30">
                      <ShieldCheck size={10} className="text-emerald-300" />
                      Audio not stored
                    </span>
                    <button
                      type="button"
                      onClick={openSettings}
                      className="inline-flex items-center gap-1 text-[9.5px] text-violet-300 hover:text-violet-200"
                    >
                      Settings
                      <ArrowRight size={10} />
                    </button>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </main>
      )}

      <Sheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="HERA settings"
        subtitle="Make her sound and teach the way you like."
        footer={
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9.5px] text-white/25">
              {profile.name
                ? `Hi, ${profile.name.split(' ')[0]}.`
                : 'This stays on your device.'}
            </span>
            <button
              type="button"
              onClick={saveProfile}
              className="rounded-lg bg-gradient-to-r from-violet-500 to-indigo-500 px-3.5 py-2 text-[11.5px] font-semibold text-white shadow-lg shadow-violet-950/30 hover:brightness-110"
            >
              Save profile
            </button>
          </div>
        }
      >        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/30">
                Study profile
              </p>
              <button
                type="button"
                onClick={() => {
                  const imported = readSavedResumeProfile();
                  if (!imported) {
                    toast.error('No saved resume found. Save one in the Resume Studio first.');
                    return;
                  }
                  setDraftProfile((current) => ({
                    ...current,
                    ...imported,
                    subjects: imported.subjects?.length ? imported.subjects : current.subjects,
                  }));
                  if (imported.subjects?.length) {
                    setDraftSubjects(imported.subjects.join(', '));
                  }
                  toast.success('Imported from your latest saved resume');
                }}
                className="inline-flex items-center gap-1 text-[9.5px] text-violet-300 hover:text-violet-200"
              >
                <FileText size={10} />
                Import from saved resume
              </button>
            </div>
            <div className="mt-2 space-y-3">
              <Field label="Your name">
                <input
                  className={inputClass}
                  value={draftProfile.name}
                  onChange={(event) =>
                    setDraftProfile((current) => ({ ...current, name: event.target.value }))
                  }
                  placeholder="e.g. Aman"
                  maxLength={60}
                />
              </Field>
              <Field label="Current level">
                <div className="relative">
                  <select
                    className={selectClass}
                    value={draftProfile.level}
                    onChange={(event) =>
                      setDraftProfile((current) => ({
                        ...current,
                        level: event.target.value as HeraProfile['level'],
                      }))
                    }
                  >
                    <option value="">Student</option>
                    <option value="school">School student</option>
                    <option value="college">College student</option>
                    <option value="graduate">Graduate</option>
                    <option value="professional">Working professional</option>
                  </select>
                  <SelectArrow />
                </div>
              </Field>
              <Field label="Goals" hint="Placements, a project, an exam, a career switch…">
                <input
                  className={inputClass}
                  value={draftProfile.goals}
                  onChange={(event) =>
                    setDraftProfile((current) => ({ ...current, goals: event.target.value }))
                  }
                  placeholder="Campus placement in 3 months"
                  maxLength={240}
                />
              </Field>
              <Field label="Subjects" hint="Comma separated — up to 8">
                <input
                  className={inputClass}
                  value={draftSubjects}
                  onChange={(event) => setDraftSubjects(event.target.value)}
                  placeholder="DSA, Java, DBMS"
                  maxLength={240}
                />
              </Field>
              <Field label="Current project">
                <input
                  className={inputClass}
                  value={draftProfile.project}
                  onChange={(event) =>
                    setDraftProfile((current) => ({ ...current, project: event.target.value }))
                  }
                  placeholder="A study planner app"
                  maxLength={240}
                />
              </Field>
              <Field label="Explanation depth">
                <div className="relative">
                  <select
                    className={selectClass}
                    value={draftProfile.explanation}
                    onChange={(event) =>
                      setDraftProfile((current) => ({
                        ...current,
                        explanation: event.target.value as HeraExplanationLevel,
                      }))
                    }
                  >
                    <option value="simple">Simple and concrete</option>
                    <option value="balanced">Balanced</option>
                    <option value="deep">Go deeper</option>
                  </select>
                  <SelectArrow />
                </div>
              </Field>
            </div>
          </div>

          <div className="border-t border-white/[0.07] pt-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/30">
              Voice & audio
            </p>
            <div className="mt-2 space-y-3">
              {useRealtimeVoice ? (
                <Field label="HERA’s voice" hint="OpenAI Realtime voices">
                  <div className="relative">
                    <select
                      className={selectClass}
                      value={realtimeVoice}
                      onChange={(event) => changeRealtimeVoice(event.target.value)}
                    >
                      {realtimeVoiceOptions.map((voice) => (
                        <option key={voice} value={voice}>
                          {formatVoiceName(voice)}
                        </option>
                      ))}
                    </select>
                    <SelectArrow />
                  </div>
                </Field>
              ) : elevenLabsVoice ? (
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3">
                  <p className="text-[12px] font-medium text-white/80">HERA · natural voice</p>
                  <p className="mt-0.5 text-[10.5px] text-white/35">
                    Your ElevenLabs voice is served from the backend.
                  </p>
                </div>
              ) : (
                <Field label="System voice" hint="Add ELEVENLABS_API_KEY for HERA’s studio voice.">
                  <div className="relative">
                    <select
                      className={selectClass}
                      value={draftBrowserVoice}
                      onChange={(event) => updatePrefs({ browserVoice: event.target.value })}
                    >
                      <option value="">System default</option>
                      {speechVoices.map((voice) => (
                        <option key={voice.name} value={voice.name}>
                          {voice.name} ({voice.lang})
                        </option>
                      ))}
                    </select>
                    <SelectArrow />
                  </div>
                </Field>
              )}

              <Toggle
                checked={prefs.voiceReplies}
                onChange={(value) => updatePrefs({ voiceReplies: value })}
                label="Speak replies"
                description="HEAR HERA out loud. Turn off for captions only."
              />
              <Toggle
                checked={prefs.captions}
                onChange={(value) => updatePrefs({ captions: value })}
                label="Live captions"
                description="Show the current sentence under HERA’s avatar."
              />
              <Toggle
                checked={prefs.reducedMotion}
                onChange={(value) => updatePrefs({ reducedMotion: value })}
                label="Reduce motion"
                description="Pause orbits, blinking, and floating animation."
              />
            </div>
          </div>

          <div className="border-t border-white/[0.07] pt-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/30">
              Privacy
            </p>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-white/35">
              {privacyNote} Conversation summaries are stored only in this browser. You can delete
              them from the history panel.
            </p>
            <button
              type="button"
              onClick={clearHistory}
              className="mt-2 inline-flex items-center gap-1 text-[10px] text-rose-300/80 hover:text-rose-200"
            >
              <Trash2 size={11} />
              Clear saved sessions
            </button>
          </div>
        </div>
      </Sheet>

      <Sheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Study history"
        subtitle="Warm-up summaries saved in this browser."
      >
        {history.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
            <History size={20} className="text-white/25" />
            <p className="mt-3 text-[12px] text-white/55">No saved sessions yet.</p>
            <p className="mt-1 max-w-[220px] text-[10.5px] leading-relaxed text-white/30">
              End a conversation with HERA and a short summary will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-white/80">{item.title}</p>
                    <p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-white/25">
                      {formatDate(item.endedAt)} · {item.messageCount} messages
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteSaved(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="shrink-0 rounded p-1 text-white/25 hover:bg-white/[0.06] hover:text-rose-300"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-white/40">{item.summary}</p>
                {item.topics.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.topics.map((topic) => (
                      <span
                        key={topic}
                        className="rounded border border-violet-400/20 bg-violet-500/10 px-1.5 py-0.5 text-[8px] text-violet-200"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={clearHistory}
              className="mt-2 inline-flex items-center gap-1 text-[10px] text-rose-300/70 hover:text-rose-200"
            >
              <Trash2 size={11} />
              Clear all
            </button>
          </div>
        )}
      </Sheet>

      <AnimatePresence>
        {summaryOpen && summary && (
          <motion.div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <button
              type="button"
              aria-label="Close summary"
              className="absolute inset-0 bg-[#02040a]/75 backdrop-blur-md"
              onClick={() => {
                setSummaryOpen(false);
                setSummary(null);
              }}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="hera-summary-title"
              className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0a0f1f] p-5 shadow-2xl"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.22 }}
            >
              <div className="flex items-center gap-3">
                <HeraAvatar state="idle" outputLevel={0} className="h-14 w-14" reducedMotion />
                <div>
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-violet-300">
                    Session wrap-up
                  </p>
                  <h2 id="hera-summary-title" className="mt-0.5 text-[16px] font-semibold text-white">
                    {summary.title}
                  </h2>
                </div>
              </div>

              <p className="mt-4 text-[12.5px] leading-relaxed text-white/60">{summary.summary}</p>

              {summary.topics.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {summary.topics.map((topic) => (
                    <span
                      key={topic}
                      className="rounded-full border border-violet-400/20 bg-violet-500/10 px-2 py-0.5 text-[9px] text-violet-200"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              )}

              {summary.nextSteps.length > 0 && (
                <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-white/30">
                    Next steps
                  </p>
                  <ul className="mt-1.5 space-y-1.5">
                    {summary.nextSteps.map((step) => (
                      <li key={step} className="flex items-start gap-1.5 text-[11px] text-white/55">
                        <Check size={11} className="mt-0.5 shrink-0 text-emerald-300" />
                        {step}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="mt-3 flex items-center gap-1.5 text-[9.5px] text-white/25">
                <ShieldCheck size={10} className="text-emerald-300" />
                Saved only in this browser.
              </p>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setSummaryOpen(false);
                    setSummary(null);
                  }}
                  className="flex-1 rounded-lg bg-gradient-to-r from-violet-500 to-indigo-500 py-2.5 text-[12px] font-semibold text-white hover:brightness-110"
                >
                  Save & close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSummaryOpen(false);
                    setSummary(null);
                    void startConversation('voice');
                  }}
                  className="flex-1 rounded-lg border border-white/[0.1] bg-white/[0.03] py-2.5 text-[12px] font-medium text-white/65 hover:bg-white/[0.06]"
                >
                  New conversation
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {starting && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-[90] -translate-x-1/2 rounded-full border border-white/[0.1] bg-[#0a0f1f]/95 px-3.5 py-2 text-[11px] text-white/60 shadow-2xl backdrop-blur">
          <span className="inline-flex items-center gap-2">
            <Loader2 size={12} className="animate-spin text-violet-300" />
            Opening your HERA room…
          </span>
        </div>
      )}
    </div>
  );
}

function Sheet({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label={`Close ${title}`}
            onClick={onClose}
            className="absolute inset-0 bg-[#02040a]/70 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="absolute right-0 top-0 flex h-full w-full max-w-[430px] flex-col border-l border-white/[0.1] bg-[#080d1c] shadow-2xl"
            initial={{ x: 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 60, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-white">{title}</h2>
                <p className="mt-0.5 text-[10.5px] text-white/35">{subtitle}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/40 hover:bg-white/[0.07] hover:text-white"
              >
                <X size={15} />
              </button>
            </div>
            <div className="hera-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer && (
              <div className="shrink-0 border-t border-white/[0.07] px-5 py-3.5">{footer}</div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
