import { API_BASE } from '../utils/constants';
import type { HeraConfig, HeraMessage, HeraProfile, HeraSession } from '../types/hera';

const BASE = `${API_BASE.replace(/\/$/, '')}/api/hera`;

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail = `HERA request failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      /* keep the default */
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export async function getHeraConfig(): Promise<HeraConfig> {
  const response = await fetch(`${BASE}/config`, { cache: 'no-store' });
  return parseJson<HeraConfig>(response);
}

export async function createHeraSession(
  profile: HeraProfile,
  forceBrowser = false
): Promise<HeraSession> {
  const response = await fetch(`${BASE}/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile, force_browser: forceBrowser }),
    cache: 'no-store',
  });
  return parseJson<HeraSession>(response);
}

interface StreamReplyOptions {
  session: HeraSession;
  text: string;
  greet?: boolean;
  signal?: AbortSignal;
  onStart?: () => void;
  onDelta: (text: string) => void;
  onDone?: (text: string, meta: { firstTokenMs: number | null; elapsedMs: number }) => void;
}

export async function streamHeraReply({
  session,
  text,
  greet = false,
  signal,
  onStart,
  onDelta,
  onDone,
}: StreamReplyOptions): Promise<string> {
  const response = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({
      session_id: session.session_id,
      session_token: session.session_token,
      text,
      greet,
    }),
    signal,
    cache: 'no-store',
  });

  if (!response.ok) {
    let detail = `HERA could not reply (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (!response.body) throw new Error('Streaming is not supported by this browser.');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  let firstTokenMs: number | null = null;
  const startedAt = performance.now();

  const handleEvent = (raw: string) => {
    for (const line of raw.split('\n')) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload) continue;
      let event: {
        type?: string;
        text?: string;
        message?: string;
        first_token_ms?: number | null;
        elapsed_ms?: number;
      };
      try {
        event = JSON.parse(payload);
      } catch {
        continue;
      }

      if (event.type === 'start') {
        onStart?.();
      } else if (event.type === 'delta' && event.text) {
        if (firstTokenMs === null) firstTokenMs = Math.round(performance.now() - startedAt);
        full += event.text;
        onDelta(event.text);
      } else if (event.type === 'done') {
        onDone?.(event.text ?? full, {
          firstTokenMs: event.first_token_ms ?? firstTokenMs,
          elapsedMs: event.elapsed_ms ?? Math.round(performance.now() - startedAt),
        });
      } else if (event.type === 'error') {
        throw new Error(event.message || 'HERA could not reply.');
      }
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf('\n\n');
      while (boundary >= 0) {
        const raw = buffer.slice(0, boundary).replace(/\r/g, '');
        buffer = buffer.slice(boundary + 2);
        handleEvent(raw);
        boundary = buffer.indexOf('\n\n');
      }
    }
    if (buffer.trim()) handleEvent(buffer.replace(/\r/g, ''));
  } finally {
    reader.releaseLock();
  }

  return full;
}

export async function synthesizeHeraSpeech(
  session: HeraSession,
  text: string,
  signal?: AbortSignal
): Promise<Blob | null> {
  const response = await fetch(`${BASE}/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: session.session_id,
      session_token: session.session_token,
      text,
    }),
    signal,
    cache: 'no-store',
  });

  if (!response.ok) return null;
  const blob = await response.blob();
  return blob.size > 0 ? blob : null;
}

export interface HeraSummaryPayload {
  title: string;
  summary: string;
  topics: string[];
  next_steps: string[];
}

export async function summarizeHeraSession(
  session: HeraSession,
  messages: HeraMessage[]
): Promise<HeraSummaryPayload> {
  const transcript = messages
    .filter((message) => message.text.trim())
    .map((message) => ({ role: message.role, text: message.text }));

  const response = await fetch(`${BASE}/summary`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: session.session_id,
      session_token: session.session_token,
      transcript,
    }),
    cache: 'no-store',
  });
  return parseJson<HeraSummaryPayload>(response);
}

export async function endHeraSession(session: HeraSession): Promise<void> {
  try {
    await fetch(`${BASE}/end`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: session.session_id,
        session_token: session.session_token,
      }),
      cache: 'no-store',
    });
  } catch {
    /* best effort */
  }
}
