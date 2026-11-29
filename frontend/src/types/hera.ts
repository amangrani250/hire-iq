export type HeraProvider = 'realtime' | 'browser';

export type HeraConnectionState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'interrupted'
  | 'reconnecting'
  | 'error'
  | 'ended';

export type HeraExplanationLevel = 'simple' | 'balanced' | 'deep';

export interface HeraProfile {
  name: string;
  level: '' | 'school' | 'college' | 'graduate' | 'professional';
  goals: string;
  subjects: string[];
  project: string;
  explanation: HeraExplanationLevel;
}

export interface HeraMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  ts: number;
  source?: 'voice' | 'text';
  interrupted?: boolean;
}

export interface HeraConfig {
  available: boolean;
  provider: HeraProvider;
  realtime_available: boolean;
  realtime: {
    model: string;
    voices: string[];
  };
  tts: {
    provider: 'elevenlabs' | 'browser';
    voice: string;
  };
  stt: string;
  limits: {
    message_chars: number;
    tts_chars: number;
    turns: number;
  };
  privacy: Record<string, string | boolean>;
}

export interface HeraRealtimeSession {
  client_secret: string;
  expires_at?: string | number;
  model: string;
  voice: string;
  instructions?: string;
}

export interface HeraSession {
  session_id: string;
  session_token: string;
  provider: HeraProvider;
  tts: {
    provider: 'elevenlabs' | 'browser';
    voice: string;
  };
  realtime: HeraRealtimeSession | null;
  notice?: string;
}

export interface HeraEngineOptions {
  voiceReplies: boolean;
  muted: boolean;
  voiceInput: boolean;
  ttsProvider: 'elevenlabs' | 'browser';
  browserVoice?: string;
  realtimeVoice?: string;
}

export interface HeraEngine {
  state: HeraConnectionState;
  messages: HeraMessage[];
  draft: string;
  partialUser: string;
  inputLevel: number;
  outputLevel: number;
  latencyMs: number | null;
  error: string | null;
  connect: (session: HeraSession, options: HeraEngineOptions) => Promise<void>;
  disconnect: () => Promise<void>;
  greet: () => void;
  sendText: (text: string) => void;
  setMuted: (muted: boolean) => void;
  interrupt: () => void;
  setVoice: (voice: string) => void;
  setVoiceReplies: (enabled: boolean) => void;
}

export interface HeraSavedSession {
  id: string;
  title: string;
  summary: string;
  topics: string[];
  nextSteps: string[];
  startedAt: number;
  endedAt: number;
  messageCount: number;
}
