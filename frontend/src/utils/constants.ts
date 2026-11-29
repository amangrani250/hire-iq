const PRODUCTION_API = 'https://hire-iq-backend-eight.vercel.app';

/** Phones on the same Wi-Fi reach the dev server by LAN IP or *.local. */
const isPrivateHost = (hostname: string): boolean =>
  hostname === 'localhost' ||
  hostname === '127.0.0.1' ||
  hostname === '0.0.0.0' ||
  hostname.endsWith('.local') ||
  /^10\./.test(hostname) ||
  /^192\.168\./.test(hostname) ||
  /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);

export const API_BASE = (() => {
  const configured = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
  const onDeviceLocalhost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  // A configured loopback backend only works on the machine running it. When
  // the same build is opened from a phone, fall through to the logic below.
  if (configured && !(/localhost|127\.0\.0\.1/.test(configured) && !onDeviceLocalhost)) {
    return configured;
  }

  const { hostname } = window.location;
  if (onDeviceLocalhost) {
    return 'http://localhost:8000';
  }
  // LAN dev (phone/tablet): stay same-origin so Vite's /api and /ws proxies
  // keep working, including over HTTPS.
  if (isPrivateHost(hostname)) {
    return '';
  }
  return PRODUCTION_API;
})();

export const WS_BASE = API_BASE
  ? API_BASE.replace(/^http/, 'ws')
  : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;

export const STORAGE_KEYS = {
  THEME: 'theme',
  SAVED_RESUMES: 'savedResumes',
  ROADMAP_PROGRESS: 'hire_iq_roadmap_progress',
  HERA_PROFILE: 'hireiq:hera:profile',
  HERA_PREFS: 'hireiq:hera:prefs',
  HERA_HISTORY: 'hireiq:hera:history',
} as const;

export const APP_CONFIG = {
  MAX_RESUME_CHARS: 3000,
  MAX_FILE_SIZE: 5 * 1024 * 1024,
  SILENCE_MS: 1200,
  AUDIO_SAMPLE_RATE: 16000,
  MAX_HISTORY_LENGTH: 40,
  RECONNECT_ATTEMPTS: 3,
  SUPPORTED_FILE_TYPES: ['.pdf', '.docx'] as const,
} as const;

export const ATS_CATEGORIES: Record<string, { label: string; color: string }> = {
  keyword_optimization: { label: 'Keywords', color: 'var(--color-primary)' },
  formatting: { label: 'Formatting', color: 'var(--color-success)' },
  section_completeness: { label: 'Sections', color: 'var(--color-warning)' },
  impact_metrics: { label: 'Impact Metrics', color: 'var(--color-info)' },
  readability: { label: 'Readability', color: 'var(--color-danger)' },
};

export const EXPERIENCE_LEVELS = [
  { value: 'fresher', label: 'Fresher / Entry Level', desc: '0–2 years, fundamentals focus', icon: '🌱' },
  { value: 'mid', label: 'Mid Level', desc: '2–5 years, practical depth', icon: '🚀' },
  { value: 'senior', label: 'Senior Level', desc: '5+ years, architecture & leadership', icon: '⚡' },
] as const;

export const ROADMAP_DURATIONS = [
  { value: 7, label: '7 Days', desc: 'Quick sprint' },
  { value: 14, label: '14 Days', desc: 'Solid preparation' },
  { value: 30, label: '30 Days', desc: 'Deep mastery' },
] as const;

export const TASK_TYPE_META: Record<string, { icon: string; color: string; bg: string; label: string }> = {
  learn: { icon: '📖', color: '#4f8ef7', bg: '#4f8ef710', label: 'Learn' },
  practice: { icon: '💻', color: '#10b981', bg: '#10b98110', label: 'Practice' },
  revise: { icon: '🔄', color: '#f59e0b', bg: '#f59e0b10', label: 'Revise' },
  mock: { icon: '⚡', color: '#a855f7', bg: '#a855f710', label: 'Mock' },
};

export const POPULAR_LANGUAGES = [
  'JavaScript', 'Python', 'Java', 'TypeScript', 'C++', 'C#', 'Go', 'Rust', 'React', 'Node.js',
] as const;

export const JOB_CATEGORIES = [
  { category: 'Software Engineering', color: '#4f8ef7', jobs: [
    'Frontend Developer', 'Backend Developer', 'Full Stack Developer',
    'React Developer', 'Node.js Developer', 'Java Developer',
    'Python Developer', 'Go Developer', 'Rust Developer',
  ]},
  { category: 'Mobile Development', color: '#a855f7', jobs: [
    'Android Developer', 'iOS Developer', 'React Native Developer', 'Flutter Developer',
  ]},
  { category: 'Data & AI', color: '#10b981', jobs: [
    'Data Scientist', 'Machine Learning Engineer', 'Data Engineer',
    'AI Engineer', 'Data Analyst', 'NLP Engineer',
  ]},
  { category: 'Cloud & DevOps', color: '#f59e0b', jobs: [
    'DevOps Engineer', 'Cloud Engineer (AWS)', 'Cloud Engineer (GCP)',
    'Cloud Engineer (Azure)', 'Site Reliability Engineer', 'Platform Engineer',
  ]},
  { category: 'Database', color: '#ef4444', jobs: [
    'Database Administrator', 'Database Developer', 'MongoDB Developer', 'PostgreSQL Engineer',
  ]},
  { category: 'Security', color: '#8b5cf6', jobs: [
    'Security Engineer', 'Penetration Tester', 'Security Analyst', 'Application Security Engineer',
  ]},
  { category: 'Product & Design', color: '#ec4899', jobs: [
    'Product Manager', 'UI/UX Designer', 'UX Researcher', 'Technical Product Manager',
  ]},
  { category: 'Analytics & Business', color: '#14b8a6', jobs: [
    'Business Analyst', 'Data Analyst', 'Growth Analyst', 'Marketing Analyst',
  ]},
] as const;
