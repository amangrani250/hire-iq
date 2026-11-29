import { useCallback, useEffect, useRef, useState } from 'react';
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';
import type {
  HeraConnectionState,
  HeraEngine,
  HeraEngineOptions,
  HeraMessage,
  HeraSession,
} from '../types/hera';
import { streamHeraReply, synthesizeHeraSpeech } from '../services/hera-api';
import { requestUserMedia } from '../utils/media-permissions';

let messageSeq = 0;

function makeMessage(
  role: 'user' | 'assistant',
  text: string,
  source?: 'voice' | 'text',
  interrupted?: boolean
): HeraMessage {
  messageSeq += 1;
  return {
    id: `hera-${Date.now()}-${messageSeq}`,
    role,
    text,
    ts: Date.now(),
    source,
    interrupted,
  };
}

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function meaningful(text: string): boolean {
  const parts = words(text);
  return parts.length >= 2 && text.replace(/[^a-zA-Z0-9]/g, '').length >= 3;
}

function stripForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-+*]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_~#>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const INTERRUPT_DELAY_MS = 240;
const INTERRUPT_MIN_WORDS = 3;
const INTERRUPT_MIN_CHARS = 12;
const RESTART_DELAY_MS = 450;

interface SpeechItem {
  text: string;
  blobPromise?: Promise<Blob | null>;
}

export function useHeraFallbackEngine(): HeraEngine {
  const [state, setState] = useState<HeraConnectionState>('idle');
  const [messages, setMessages] = useState<HeraMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [partialUser, setPartialUser] = useState('');
  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const {
    interimTranscript,
    finalTranscript,
    listening,
    browserSupportsSpeechRecognition,
    resetTranscript,
  } = useSpeechRecognition();

  const stateRef = useRef<HeraConnectionState>('idle');
  const connectedRef = useRef(false);
  const sessionRef = useRef<HeraSession | null>(null);
  const optionsRef = useRef<HeraEngineOptions>({
    voiceReplies: true,
    muted: false,
    voiceInput: true,
    ttsProvider: 'browser',
    browserVoice: '',
  });
  const mutedRef = useRef(false);
  const greetedRef = useRef(false);
  const listeningRef = useRef(false);

  const streamAbortRef = useRef<AbortController | null>(null);
  const turnIdRef = useRef(0);
  const partialAssistantRef = useRef('');
  const streamDoneRef = useRef(true);
  const firstAudioRef = useRef(false);
  const turnStartedRef = useRef(0);

  const speechQueueRef = useRef<SpeechItem[]>([]);
  const isPlayingRef = useRef(false);
  const speechEpochRef = useRef(0);
  const speechStartedAtRef = useRef(0);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputRafRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speechWatchdogRef = useRef<number | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micContextRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number | null>(null);

  const interruptTimerRef = useRef<number | null>(null);
  const interruptedResetRef = useRef<number | null>(null);

  const updateState = useCallback((next: HeraConnectionState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const appendMessage = useCallback((message: HeraMessage) => {
    setMessages((current) => [...current, message]);
  }, []);

  const stopMicMeter = useCallback(() => {
    if (micRafRef.current !== null) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    if (micContextRef.current) {
      void micContextRef.current.close().catch(() => undefined);
      micContextRef.current = null;
    }
    setInputLevel(0);
  }, []);

  const stopOutputMeter = useCallback(() => {
    if (outputRafRef.current !== null) {
      cancelAnimationFrame(outputRafRef.current);
      outputRafRef.current = null;
    }
    if (pulseTimerRef.current !== null) {
      window.clearInterval(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    outputAnalyserRef.current = null;
    setOutputLevel(0);
  }, []);

  const stopSpeech = useCallback(() => {
    speechEpochRef.current += 1;
    speechQueueRef.current = [];
    if (currentAudioRef.current) {
      try {
        currentAudioRef.current.pause();
        currentAudioRef.current.src = '';
      } catch {
        /* ignore */
      }
      currentAudioRef.current = null;
    }
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current = [];
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (speechWatchdogRef.current !== null) {
      window.clearTimeout(speechWatchdogRef.current);
      speechWatchdogRef.current = null;
    }
    utteranceRef.current = null;
    isPlayingRef.current = false;
    stopOutputMeter();
  }, [stopOutputMeter]);

  const settleIfIdle = useCallback(() => {
    if (!streamDoneRef.current) return;
    if (isPlayingRef.current) return;
    if (speechQueueRef.current.length > 0) return;
    if (stateRef.current === 'interrupted' || stateRef.current === 'error') return;
    updateState('listening');
  }, [updateState]);

  const markAudioStart = useCallback(() => {
    speechStartedAtRef.current = performance.now();
    if (!firstAudioRef.current) {
      firstAudioRef.current = true;
      setLatencyMs(Math.max(120, Math.round(performance.now() - turnStartedRef.current)));
    }
    updateState('speaking');
  }, [updateState]);

  const pulseMouth = useCallback(() => {
    setOutputLevel((level) => Math.max(level, 0.72));
    if (pulseTimerRef.current === null) {
      pulseTimerRef.current = window.setInterval(() => {
        setOutputLevel((level) => {
          const next = level * 0.72;
          return next < 0.04 ? 0 : next;
        });
      }, 90);
    }
  }, []);

  const startOutputAnalyser = useCallback((analyser: AnalyserNode) => {
    outputAnalyserRef.current = analyser;
    const data = new Uint8Array(analyser.fftSize);
    let last = 0;
    const tick = (now: number) => {
      if (!outputAnalyserRef.current) return;
      if (now - last > 55) {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const value = (data[i] - 128) / 128;
          sum += value * value;
        }
        const rms = Math.sqrt(sum / data.length);
        setOutputLevel(Math.min(1, rms * 3.4));
        last = now;
      }
      outputRafRef.current = requestAnimationFrame(tick);
    };
    outputRafRef.current = requestAnimationFrame(tick);
  }, []);

  const speakWithBrowser = useCallback(
    (text: string) => {
      const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
      if (!synth) {
        isPlayingRef.current = false;
        settleIfIdle();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 1.03;
      utterance.pitch = 1.04;
      utterance.volume = 1;

      const voices = synth.getVoices();
      if (voices.length === 0) {
        // Some headless/browser environments expose no voices. Keep the text
        // reply moving rather than waiting forever for audio.
        isPlayingRef.current = false;
        settleIfIdle();
        return;
      }
      const preferred = optionsRef.current.browserVoice;
      const chosen =
        (preferred && voices.find((voice) => voice.name === preferred)) ||
        voices.find(
          (voice) =>
            /en/i.test(voice.lang) &&
            /(aria|jenny|samantha|female|zira|google us english|google uk english female)/i.test(
              voice.name
            )
        ) ||
        voices.find((voice) => /en-US/i.test(voice.lang)) ||
        voices[0];
      if (chosen) utterance.voice = chosen;

      let started = false;
      const clearWatchdog = () => {
        if (speechWatchdogRef.current !== null) {
          window.clearTimeout(speechWatchdogRef.current);
          speechWatchdogRef.current = null;
        }
      };
      utterance.onstart = () => {
        started = true;
        markAudioStart();
        pulseMouth();
      };
      utterance.onboundary = () => pulseMouth();
      utterance.onend = () => {
        clearWatchdog();
        if (utteranceRef.current === utterance) utteranceRef.current = null;
        isPlayingRef.current = false;
        voiceAdvanceRef.current();
      };
      utterance.onerror = () => {
        clearWatchdog();
        if (utteranceRef.current === utterance) utteranceRef.current = null;
        isPlayingRef.current = false;
        if (!started) {
          // The browser blocked or could not speak this sentence; keep the
          // conversation going rather than stalling the queue.
        }
        voiceAdvanceRef.current();
      };

      speechWatchdogRef.current = window.setTimeout(() => {
        if (utteranceRef.current !== utterance) return;
        clearWatchdog();
        try {
          synth.cancel();
        } catch {
          /* ignore */
        }
        utteranceRef.current = null;
        isPlayingRef.current = false;
        voiceAdvanceRef.current();
      }, Math.min(30000, 5000 + text.length * 70));

      utteranceRef.current = utterance;
      isPlayingRef.current = true;
      try {
        if (synth.paused) synth.resume();
        synth.speak(utterance);
      } catch {
        clearWatchdog();
        isPlayingRef.current = false;
        settleIfIdle();
      }
    },
    [markAudioStart, pulseMouth, settleIfIdle]
  );

  // Stable indirection so speech callbacks never capture a stale playNext.
  const voiceAdvanceRef = useRef<() => void>(() => undefined);

  const playBlob = useCallback(
    (blob: Blob, text: string) => {
      const url = URL.createObjectURL(blob);
      objectUrlsRef.current.push(url);
      const audio = new Audio(url);
      currentAudioRef.current = audio;

      const context = audioContextRef.current;
      if (context && context.state === 'running') {
        try {
          const source = context.createMediaElementSource(audio);
          const analyser = context.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          analyser.connect(context.destination);
          startOutputAnalyser(analyser);
        } catch {
          /* fall back to the element's own output */
        }
      }

      audio.onplay = () => {
        markAudioStart();
      };
      audio.onended = () => {
        if (currentAudioRef.current === audio) currentAudioRef.current = null;
        isPlayingRef.current = false;
        voiceAdvanceRef.current();
      };
      audio.onerror = () => {
        if (currentAudioRef.current === audio) currentAudioRef.current = null;
        isPlayingRef.current = false;
        voiceAdvanceRef.current();
      };

      void audio.play().catch(() => {
        // Autoplay was blocked (or audio failed). Use the system voice so the
        // student still hears the actual answer.
        isPlayingRef.current = false;
        speakWithBrowser(text);
      });
    },
    [markAudioStart, speakWithBrowser, startOutputAnalyser]
  );

  const playNext = useCallback(() => {
    if (isPlayingRef.current) return;
    const item = speechQueueRef.current.shift();
    if (!item) {
      stopOutputMeter();
      settleIfIdle();
      return;
    }
    isPlayingRef.current = true;
    const epoch = speechEpochRef.current;
    if (item.blobPromise) {
      item.blobPromise
        .then((blob) => {
          if (epoch !== speechEpochRef.current) return;
          if (blob) playBlob(blob, item.text);
          else {
            isPlayingRef.current = false;
            speakWithBrowser(item.text);
          }
        })
        .catch(() => {
          if (epoch !== speechEpochRef.current) return;
          isPlayingRef.current = false;
          speakWithBrowser(item.text);
        });
      return;
    }
    speakWithBrowser(item.text);
  }, [playBlob, settleIfIdle, speakWithBrowser, stopOutputMeter]);

  voiceAdvanceRef.current = playNext;

  const enqueueSpeech = useCallback(
    (raw: string) => {
      if (!optionsRef.current.voiceReplies) return;
      const text = stripForSpeech(raw);
      if (!text) return;

      const session = sessionRef.current;
      if (optionsRef.current.ttsProvider === 'elevenlabs' && session) {
        const blobPromise = synthesizeHeraSpeech(session, text).catch(() => null);
        speechQueueRef.current.push({ text, blobPromise });
      } else {
        speechQueueRef.current.push({ text });
      }
      if (!isPlayingRef.current) playNext();
    },
    [playNext]
  );

  const stopForInterrupt = useCallback(() => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    turnIdRef.current += 1;
    stopSpeech();
    const partial = partialAssistantRef.current.trim();
    if (partial) {
      appendMessage(makeMessage('assistant', partial, 'voice', true));
    }
    partialAssistantRef.current = '';
    setDraft('');
    streamDoneRef.current = true;
  }, [appendMessage, stopSpeech]);

  const interrupt = useCallback(() => {
    if (!connectedRef.current) return;
    stopForInterrupt();
    updateState('interrupted');
    if (interruptedResetRef.current !== null) {
      window.clearTimeout(interruptedResetRef.current);
    }
    interruptedResetRef.current = window.setTimeout(() => {
      if (connectedRef.current && stateRef.current === 'interrupted') {
        updateState('listening');
      }
    }, 650);
  }, [stopForInterrupt, updateState]);

  const runStream = useCallback(
    async (text: string, greet: boolean, source: 'voice' | 'text' = 'voice') => {
      const session = sessionRef.current;
      if (!session) return;

      const turn = turnIdRef.current + 1;
      turnIdRef.current = turn;
      streamAbortRef.current?.abort();
      const controller = new AbortController();
      streamAbortRef.current = controller;

      streamDoneRef.current = false;
      firstAudioRef.current = false;
      partialAssistantRef.current = '';
      setDraft('');
      setError(null);
      updateState('thinking');
      turnStartedRef.current = performance.now();

      if (!greet) {
        const clean = text.trim();
        if (!clean) return;
        appendMessage(makeMessage('user', clean, source));
      }

      let sentenceBuffer = '';
      const flushSentences = (final: boolean) => {
        while (true) {
          const match = sentenceBuffer.match(/^([\s\S]*?[.!?])(\s+|$)/);
          if (!match) break;
          const sentence = match[1].trim();
          sentenceBuffer = sentenceBuffer.slice(match[0].length);
          if (sentence) enqueueSpeech(sentence);
        }
        if (final) {
          if (sentenceBuffer.trim()) enqueueSpeech(sentenceBuffer);
          sentenceBuffer = '';
          return;
        }
        if (sentenceBuffer.length > 180) {
          const split = sentenceBuffer.lastIndexOf(' ');
          if (split > 60) {
            enqueueSpeech(sentenceBuffer.slice(0, split));
            sentenceBuffer = sentenceBuffer.slice(split + 1);
          }
        }
      };

      try {
        await streamHeraReply({
          session,
          text,
          greet,
          signal: controller.signal,
          onStart: () => {
            if (turn !== turnIdRef.current) return;
            updateState('thinking');
          },
          onDelta: (chunk) => {
            if (turn !== turnIdRef.current) return;
            partialAssistantRef.current += chunk;
            setDraft(partialAssistantRef.current);
            sentenceBuffer += chunk;
            flushSentences(false);
          },
          onDone: (full) => {
            if (turn !== turnIdRef.current) return;
            flushSentences(true);
            const clean = full.trim();
            if (clean) {
              appendMessage(makeMessage('assistant', clean, 'voice'));
            }
            partialAssistantRef.current = '';
            setDraft('');
            streamDoneRef.current = true;
            if (!optionsRef.current.voiceReplies) {
              updateState('listening');
            } else {
              settleIfIdle();
            }
          },
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : 'HERA could not respond just now.';
        const partial = partialAssistantRef.current.trim();
        if (partial) {
          appendMessage(makeMessage('assistant', partial, 'voice', true));
        }
        partialAssistantRef.current = '';
        setDraft('');
        setError(message);
        streamDoneRef.current = true;
        updateState('listening');
      } finally {
        if (streamAbortRef.current === controller) streamAbortRef.current = null;
      }
    },
    [appendMessage, enqueueSpeech, settleIfIdle, updateState]
  );

  const sendTextInternal = useCallback(
    (text: string, source: 'voice' | 'text') => {
      if (!connectedRef.current) return;
      const clean = text.trim();
      if (!clean) return;
      if (stateRef.current === 'speaking' || stateRef.current === 'thinking') {
        stopForInterrupt();
      }
      void runStream(clean, false, source);
      if (source === 'voice') setPartialUser('');
    },
    [runStream, stopForInterrupt]
  );

  const greet = useCallback(() => {
    if (!connectedRef.current || greetedRef.current) return;
    greetedRef.current = true;
    void runStream('', true);
  }, [runStream]);

  const sendText = useCallback(
    (text: string) => {
      sendTextInternal(text, 'text');
    },
    [sendTextInternal]
  );

  const startRecognition = useCallback(() => {
    if (!browserSupportsSpeechRecognition) return;
    if (!connectedRef.current || optionsRef.current.muted || !optionsRef.current.voiceInput) return;
    try {
      void SpeechRecognition.startListening({
        continuous: true,
        interimResults: true,
        language: 'en-US',
      }).catch(() => {
        setError(
          'Microphone access is unavailable. You can type to HERA instead, or allow the microphone in your browser.'
        );
      });
    } catch {
      setError(
        'Microphone access is unavailable. You can type to HERA instead, or allow the microphone in your browser.'
      );
    }
  }, [browserSupportsSpeechRecognition]);

  const startMicMeter = useCallback(async () => {
    if (micStreamRef.current) return;
    const { stream } = await requestUserMedia(
      {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      },
      ['microphone']
    );
    if (!stream) return;
    try {
      if (!connectedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      micStreamRef.current = stream;
      const Context =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Context) return;
      const context = new Context();
      micContextRef.current = context;
      void context.resume().catch(() => undefined);
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let last = 0;
      const tick = (now: number) => {
        if (!connectedRef.current) return;
        if (now - last > 70) {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) {
            const value = (data[i] - 128) / 128;
            sum += value * value;
          }
          const rms = Math.sqrt(sum / data.length);
          setInputLevel(Math.min(1, rms * 3.6));
          last = now;
        }
        micRafRef.current = requestAnimationFrame(tick);
      };
      micRafRef.current = requestAnimationFrame(tick);
    } catch {
      setError('Microphone access is blocked. You can type to HERA instead.');
    }
  }, []);

  const connect = useCallback(
    async (session: HeraSession, options: HeraEngineOptions) => {
      sessionRef.current = session;
      optionsRef.current = { ...options };
      mutedRef.current = options.muted;
      greetedRef.current = false;
      listeningRef.current = false;
      connectedRef.current = true;
      streamAbortRef.current?.abort();
      streamAbortRef.current = null;
      stopSpeech();
      setMessages([]);
      setDraft('');
      setPartialUser('');
      setError(null);
      setLatencyMs(null);
      updateState('connecting');

      const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
      synth?.cancel();
      if (synth) {
        // Warm the voice list so the first sentence does not wait for it.
        synth.getVoices();
      }

      const Context =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Context) {
        try {
          const context = new Context();
          audioContextRef.current = context;
          void context.resume().catch(() => undefined);
        } catch {
          audioContextRef.current = null;
        }
      }

      if (options.voiceInput && !options.muted) {
        startRecognition();
        void startMicMeter();
      }
      updateState('listening');
    },
    [startMicMeter, startRecognition, stopSpeech, updateState]
  );

  const disconnect = useCallback(async () => {
    connectedRef.current = false;
    greetedRef.current = false;
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    turnIdRef.current += 1;
    stopSpeech();
    stopMicMeter();
    try {
      SpeechRecognition.abortListening();
    } catch {
      /* ignore */
    }
    resetTranscript();
    setPartialUser('');
    setDraft('');
    setMessages([]);
    streamDoneRef.current = true;
    updateState('idle');
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => undefined);
      audioContextRef.current = null;
    }
  }, [resetTranscript, stopMicMeter, stopSpeech, updateState]);

  const setMuted = useCallback(
    (muted: boolean) => {
      optionsRef.current.muted = muted;
      mutedRef.current = muted;
      if (muted) {
        try {
          SpeechRecognition.abortListening();
        } catch {
          /* ignore */
        }
        resetTranscript();
        setPartialUser('');
        stopMicMeter();
      } else if (connectedRef.current) {
        optionsRef.current.voiceInput = true;
        startRecognition();
        void startMicMeter();
      }
      if (stateRef.current !== 'speaking' && stateRef.current !== 'thinking') {
        updateState('listening');
      }
    },
    [resetTranscript, startMicMeter, startRecognition, stopMicMeter, updateState]
  );

  const setVoice = useCallback((voice: string) => {
    optionsRef.current.browserVoice = voice;
  }, []);

  const setVoiceReplies = useCallback(
    (enabled: boolean) => {
      optionsRef.current.voiceReplies = enabled;
      if (!enabled) {
        stopSpeech();
        if (streamDoneRef.current) updateState('listening');
      }
    },
    [stopSpeech, updateState]
  );

  useEffect(() => {
    listeningRef.current = listening;
  }, [listening]);

  useEffect(() => {
    if (!connectedRef.current || mutedRef.current) return;
    if (!finalTranscript) return;
    const text = finalTranscript.trim();
    resetTranscript();
    if (!meaningful(text)) return;
    if (
      stateRef.current === 'speaking' ||
      stateRef.current === 'thinking' ||
      stateRef.current === 'interrupted'
    ) {
      stopForInterrupt();
    }
    sendTextInternal(text, 'voice');
  }, [finalTranscript, resetTranscript, sendTextInternal, stopForInterrupt]);

  useEffect(() => {
    if (!connectedRef.current || mutedRef.current) {
      setPartialUser('');
      return;
    }
    setPartialUser(interimTranscript);
    if (!interimTranscript) {
      if (interruptTimerRef.current !== null) {
        window.clearTimeout(interruptTimerRef.current);
        interruptTimerRef.current = null;
      }
      return;
    }

    if (stateRef.current === 'speaking' || stateRef.current === 'thinking') {
      if (performance.now() - speechStartedAtRef.current < 550) return;
      const count = words(interimTranscript).length;
      if (count >= INTERRUPT_MIN_WORDS || interimTranscript.length >= INTERRUPT_MIN_CHARS) {
        if (interruptTimerRef.current === null) {
          interruptTimerRef.current = window.setTimeout(() => {
            interruptTimerRef.current = null;
            if (stateRef.current === 'speaking' || stateRef.current === 'thinking') {
              interrupt();
            }
          }, INTERRUPT_DELAY_MS);
        }
      }
    }
  }, [interimTranscript, interrupt]);

  useEffect(() => {
    if (!connectedRef.current) return;
    if (!optionsRef.current.voiceInput || optionsRef.current.muted) return;
    if (listening) return;
    if (!browserSupportsSpeechRecognition) return;
    const timer = window.setTimeout(() => {
      startRecognition();
    }, RESTART_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [listening, browserSupportsSpeechRecognition, startRecognition]);

  useEffect(() => {
    return () => {
      connectedRef.current = false;
      streamAbortRef.current?.abort();
      stopSpeech();
      stopMicMeter();
      if (audioContextRef.current) {
        void audioContextRef.current.close().catch(() => undefined);
      }
      if (interruptTimerRef.current !== null) {
        window.clearTimeout(interruptTimerRef.current);
      }
      if (interruptedResetRef.current !== null) {
        window.clearTimeout(interruptedResetRef.current);
      }
      try {
        SpeechRecognition.abortListening();
      } catch {
        /* ignore */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    state,
    messages,
    draft,
    partialUser,
    inputLevel,
    outputLevel,
    latencyMs,
    error,
    connect,
    disconnect,
    greet,
    sendText,
    setMuted,
    interrupt,
    setVoice,
    setVoiceReplies,
  };
}
