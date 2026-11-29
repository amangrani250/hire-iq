import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  HeraConnectionState,
  HeraEngine,
  HeraEngineOptions,
  HeraMessage,
  HeraSession,
} from '../types/hera';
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
    id: `hera-rt-${Date.now()}-${messageSeq}`,
    role,
    text,
    ts: Date.now(),
    source,
    interrupted,
  };
}

interface RealtimeEvent {
  type?: string;
  delta?: string;
  transcript?: string;
  item_id?: string;
  response?: { id?: string };
  error?: { message?: string; code?: string };
}

const REALTIME_URL = 'https://api.openai.com/v1/realtime';

export function useHeraRealtimeEngine(): HeraEngine {
  const [state, setState] = useState<HeraConnectionState>('idle');
  const [messages, setMessages] = useState<HeraMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [partialUser, setPartialUser] = useState('');
  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stateRef = useRef<HeraConnectionState>('idle');
  const connectedRef = useRef(false);
  const closingRef = useRef(false);
  const reconnectAttemptedRef = useRef(false);
  const sessionRef = useRef<HeraSession | null>(null);
  const optionsRef = useRef<HeraEngineOptions>({
    voiceReplies: true,
    muted: false,
    voiceInput: true,
    ttsProvider: 'browser',
  });

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const remoteSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const draftRef = useRef('');
  const partialUserRef = useRef('');
  const responseActiveRef = useRef(false);
  const turnStartedRef = useRef(0);
  const firstAudioRef = useRef(false);
  const greetedRef = useRef(false);
  const reconnectRef = useRef<() => void>(() => undefined);

  const updateState = useCallback((next: HeraConnectionState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const appendMessage = useCallback((message: HeraMessage) => {
    setMessages((current) => [...current, message]);
  }, []);

  const sendEvent = useCallback((event: Record<string, unknown>) => {
    const channel = dcRef.current;
    if (channel && channel.readyState === 'open') {
      try {
        channel.send(JSON.stringify(event));
      } catch {
        /* ignore */
      }
    }
  }, []);

  const setGain = useCallback((value: number) => {
    const context = audioContextRef.current;
    const gain = gainRef.current;
    if (context && gain) {
      gain.gain.setTargetAtTime(value, context.currentTime, 0.03);
    }
  }, []);

  const commitDraft = useCallback(
    (interrupted: boolean) => {
      const text = draftRef.current.trim();
      if (text) {
        appendMessage(makeMessage('assistant', text, 'voice', interrupted));
      }
      draftRef.current = '';
      setDraft('');
    },
    [appendMessage]
  );

  const markSpeaking = useCallback(() => {
    if (!firstAudioRef.current) {
      firstAudioRef.current = true;
      if (turnStartedRef.current > 0) {
        setLatencyMs(
          Math.max(100, Math.round(performance.now() - turnStartedRef.current))
        );
      }
    }
    updateState('speaking');
  }, [updateState]);

  const handleEvent = useCallback(
    (event: RealtimeEvent) => {
      const type = event.type || '';
      switch (type) {
        case 'input_audio_buffer.speech_started': {
          setPartialUser('');
          partialUserRef.current = '';
          if (stateRef.current === 'speaking' || stateRef.current === 'thinking') {
            sendEvent({ type: 'response.cancel' });
            sendEvent({ type: 'output_audio_buffer.clear' });
            setGain(0);
            commitDraft(true);
            responseActiveRef.current = false;
            updateState('interrupted');
          } else {
            updateState('listening');
          }
          break;
        }
        case 'input_audio_buffer.speech_stopped': {
          turnStartedRef.current = performance.now();
          firstAudioRef.current = false;
          if (stateRef.current !== 'speaking') updateState('thinking');
          break;
        }
        case 'conversation.item.input_audio_transcription.delta': {
          if (event.delta) {
            partialUserRef.current = (partialUserRef.current + event.delta).slice(-320);
            setPartialUser(partialUserRef.current);
          }
          break;
        }
        case 'conversation.item.input_audio_transcription.completed': {
          const transcript = (event.transcript || partialUserRef.current).trim();
          if (transcript) {
            appendMessage(makeMessage('user', transcript, 'voice'));
          }
          partialUserRef.current = '';
          setPartialUser('');
          if (!turnStartedRef.current) turnStartedRef.current = performance.now();
          updateState('thinking');
          break;
        }
        case 'response.created': {
          responseActiveRef.current = true;
          if (!turnStartedRef.current) turnStartedRef.current = performance.now();
          firstAudioRef.current = false;
          setGain(optionsRef.current.voiceReplies ? 1 : 0);
          updateState('thinking');
          break;
        }
        case 'response.audio_transcript.delta': {
          if (event.delta) {
            draftRef.current += event.delta;
            setDraft(draftRef.current);
            if (stateRef.current !== 'speaking') markSpeaking();
          }
          break;
        }
        case 'response.audio_transcript.done': {
          // Committed on response.done so the final event is the source of truth.
          break;
        }
        case 'output_audio_buffer.started': {
          markSpeaking();
          break;
        }
        case 'output_audio_buffer.stopped': {
          if (stateRef.current === 'speaking') updateState('listening');
          break;
        }
        case 'response.done': {
          responseActiveRef.current = false;
          commitDraft(false);
          turnStartedRef.current = 0;
          updateState('listening');
          break;
        }
        case 'error': {
          const message = event.error?.message || 'The realtime voice service reported an error.';
          const recoverable =
            /no active response|buffer is empty|cancel/i.test(message) ||
            event.error?.code === 'response_cancel_not_active';
          if (!recoverable) {
            setError(message);
          }
          if (stateRef.current === 'thinking' || stateRef.current === 'speaking') {
            updateState('listening');
          }
          break;
        }
        default:
          break;
      }
    },
    [appendMessage, commitDraft, markSpeaking, sendEvent, setGain, updateState]
  );

  const stopLevelLoop = useCallback(() => {
    if (levelRafRef.current !== null) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    setInputLevel(0);
    setOutputLevel(0);
  }, []);

  const startLevelLoop = useCallback(() => {
    if (levelRafRef.current !== null) return;
    const micData = new Uint8Array(256);
    const outData = new Uint8Array(256);
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 65) {
        const mic = micAnalyserRef.current;
        if (mic) {
          mic.getByteTimeDomainData(micData);
          let sum = 0;
          for (let i = 0; i < micData.length; i += 1) {
            const value = (micData[i] - 128) / 128;
            sum += value * value;
          }
          setInputLevel(Math.min(1, Math.sqrt(sum / micData.length) * 3.6));
        }
        const out = outputAnalyserRef.current;
        if (out) {
          out.getByteTimeDomainData(outData);
          let sum = 0;
          for (let i = 0; i < outData.length; i += 1) {
            const value = (outData[i] - 128) / 128;
            sum += value * value;
          }
          setOutputLevel(Math.min(1, Math.sqrt(sum / outData.length) * 3.4));
        }
        last = now;
      }
      levelRafRef.current = requestAnimationFrame(tick);
    };
    levelRafRef.current = requestAnimationFrame(tick);
  }, []);

  const teardownTransport = useCallback(() => {
    closingRef.current = true;
    try {
      dcRef.current?.close();
    } catch {
      /* ignore */
    }
    dcRef.current = null;
    try {
      pcRef.current?.close();
    } catch {
      /* ignore */
    }
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    try {
      remoteSourceRef.current?.disconnect();
    } catch {
      /* ignore */
    }
    remoteSourceRef.current = null;
    try {
      micSourceRef.current?.disconnect();
    } catch {
      /* ignore */
    }
    micSourceRef.current = null;
    gainRef.current = null;
    outputAnalyserRef.current = null;
    micAnalyserRef.current = null;
    stopLevelLoop();
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => undefined);
      audioContextRef.current = null;
    }
    connectedRef.current = false;
    responseActiveRef.current = false;
  }, [stopLevelLoop]);

  const setupRemoteAudio = useCallback(
    (stream: MediaStream) => {
      remoteStreamRef.current = stream;
      const Context =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Context) return;
      if (!audioContextRef.current) {
        audioContextRef.current = new Context();
      }
      const context = audioContextRef.current;
      void context.resume().catch(() => undefined);
      try {
        remoteSourceRef.current?.disconnect();
      } catch {
        /* ignore */
      }
      const source = context.createMediaStreamSource(stream);
      const gain = context.createGain();
      gain.gain.value = optionsRef.current.voiceReplies ? 1 : 0;
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      source.connect(gain);
      gain.connect(analyser);
      analyser.connect(context.destination);
      remoteSourceRef.current = source;
      gainRef.current = gain;
      outputAnalyserRef.current = analyser;
      startLevelLoop();
    },
    [startLevelLoop]
  );

  const connectInternal = useCallback(
    async (session: HeraSession, options: HeraEngineOptions, preserveMessages: boolean) => {
      sessionRef.current = session;
      optionsRef.current = { ...options };
      closingRef.current = false;
      connectedRef.current = false;
      if (!preserveMessages) {
        setMessages([]);
        setDraft('');
        setPartialUser('');
        draftRef.current = '';
        partialUserRef.current = '';
        greetedRef.current = false;
        setLatencyMs(null);
        reconnectAttemptedRef.current = false;
      }
      setError(null);
      updateState('connecting');

      // Stop any previous transport without clearing the transcript.
      try {
        dcRef.current?.close();
        pcRef.current?.close();
      } catch {
        /* ignore */
      }
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      if (audioContextRef.current) {
        void audioContextRef.current.close().catch(() => undefined);
        audioContextRef.current = null;
      }
      gainRef.current = null;
      outputAnalyserRef.current = null;
      micAnalyserRef.current = null;
      stopLevelLoop();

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

      let localStream: MediaStream | null = null;
      if (options.voiceInput) {
        const { stream: micStream, error: micError } = await requestUserMedia(
          {
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          },
          ['microphone']
        );

        if (micStream) {
          localStream = micStream;
          localStreamRef.current = localStream;
          localStream
            .getAudioTracks()
            .forEach((track) => {
              track.enabled = !options.muted;
            });
        } else {
          localStream = null;
          setError(
            micError
              ? `${micError} HERA can still reply in text - or allow the microphone and start a new voice session.`
              : 'Microphone access was blocked. HERA can still reply in text - or allow the microphone and start a new voice session.'
          );
        }
      }

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      pcRef.current = pc;

      if (localStream) {
        localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
        const context = audioContextRef.current;
        if (context) {
          try {
            const micSource = context.createMediaStreamSource(localStream);
            const micAnalyser = context.createAnalyser();
            micAnalyser.fftSize = 256;
            micSource.connect(micAnalyser);
            micSourceRef.current = micSource;
            micAnalyserRef.current = micAnalyser;
          } catch {
            /* metering is optional */
          }
        }
        startLevelLoop();
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) setupRemoteAudio(stream);
      };

      pc.onconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        const connection = pc.connectionState;
        if (closingRef.current) return;
        if (connection === 'failed' || connection === 'disconnected') {
          if (!reconnectAttemptedRef.current) {
            reconnectAttemptedRef.current = true;
            updateState('reconnecting');
            window.setTimeout(() => reconnectRef.current(), 800);
          } else {
            connectedRef.current = false;
            updateState('error');
            setError(
              'The live voice connection dropped. End this session and start a new one, or keep typing.'
            );
          }
        }
      };

      const secret = session.realtime?.client_secret;
      if (!secret) {
        teardownTransport();
        updateState('error');
        setError('The realtime voice session could not be created. Try again or use text.');
        throw new Error('Missing realtime client secret');
      }

      const dc = pc.createDataChannel('oai-events');
      dcRef.current = dc;
      dc.onmessage = (event) => {
        try {
          handleEvent(JSON.parse(event.data) as RealtimeEvent);
        } catch {
          /* ignore malformed events */
        }
      };

      const channelOpen = new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          reject(new Error('The realtime data channel timed out.'));
        }, 15000);
        dc.onopen = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        dc.onerror = () => {
          window.clearTimeout(timeout);
          reject(new Error('The realtime data channel failed.'));
        };
      });

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const sdpResponse = await fetch(
          `${REALTIME_URL}?model=${encodeURIComponent(session.realtime?.model || 'gpt-4o-realtime-preview')}`,
          {
            method: 'POST',
            body: offer.sdp,
            headers: {
              Authorization: `Bearer ${secret}`,
              'Content-Type': 'application/sdp',
            },
          }
        );

        if (!sdpResponse.ok) {
          const detail = (await sdpResponse.text()).slice(0, 240);
          throw new Error(`Realtime handshake failed (${sdpResponse.status}): ${detail}`);
        }

        await pc.setRemoteDescription({
          type: 'answer',
          sdp: await sdpResponse.text(),
        });

        await channelOpen;

        sendEvent({
          type: 'session.update',
          session: {
            instructions: session.realtime?.instructions || undefined,
            voice: options.realtimeVoice || session.realtime?.voice || 'shimmer',
            modalities: options.voiceReplies ? ['audio', 'text'] : ['text'],
            input_audio_transcription: { model: 'whisper-1' },
            turn_detection: {
              type: 'server_vad',
              threshold: 0.45,
              prefix_padding_ms: 300,
              silence_duration_ms: 450,
              create_response: true,
              interrupt_response: true,
            },
          },
        });

        connectedRef.current = true;
        updateState('listening');
        startLevelLoop();
      } catch (err) {
        teardownTransport();
        updateState('error');
        setError(
          err instanceof Error
            ? err.message
            : 'Could not open the live voice connection.'
        );
        throw err;
      }
    },
    [
      handleEvent,
      sendEvent,
      setupRemoteAudio,
      startLevelLoop,
      stopLevelLoop,
      teardownTransport,
      updateState,
    ]
  );

  const connect = useCallback(
    async (session: HeraSession, options: HeraEngineOptions) => {
      await connectInternal(session, options, false);
    },
    [connectInternal]
  );

  reconnectRef.current = () => {
    const session = sessionRef.current;
    if (!session) return;
    void connectInternal(session, optionsRef.current, true).catch(() => {
      connectedRef.current = false;
      updateState('error');
    });
  };

  const disconnect = useCallback(async () => {
    greetedRef.current = false;
    responseActiveRef.current = false;
    closingRef.current = true;
    draftRef.current = '';
    partialUserRef.current = '';
    setDraft('');
    setPartialUser('');
    setGain(0);
    teardownTransport();
    updateState('idle');
  }, [setGain, teardownTransport, updateState]);

  const greet = useCallback(() => {
    if (!connectedRef.current || greetedRef.current) return;
    greetedRef.current = true;
    turnStartedRef.current = performance.now();
    firstAudioRef.current = false;
    updateState('thinking');
    sendEvent({
      type: 'response.create',
      response: {
        instructions:
          'Greet the student warmly in one short sentence. Introduce yourself as HERA and ask what they are studying or working on today.',
      },
    });
  }, [sendEvent, updateState]);

  const sendText = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean || !connectedRef.current) return;
      if (stateRef.current === 'speaking' || stateRef.current === 'thinking') {
        sendEvent({ type: 'response.cancel' });
        sendEvent({ type: 'output_audio_buffer.clear' });
        commitDraft(true);
        responseActiveRef.current = false;
      }
      appendMessage(makeMessage('user', clean, 'text'));
      turnStartedRef.current = performance.now();
      firstAudioRef.current = false;
      setError(null);
      updateState('thinking');
      sendEvent({
        type: 'conversation.item.create',
        item: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: clean }],
        },
      });
      sendEvent({ type: 'response.create' });
    },
    [appendMessage, commitDraft, sendEvent, updateState]
  );

  const setMuted = useCallback((muted: boolean) => {
    optionsRef.current.muted = muted;
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
    if (muted) {
      partialUserRef.current = '';
      setPartialUser('');
    }
  }, []);

  const setVoice = useCallback(
    (voice: string) => {
      optionsRef.current.realtimeVoice = voice;
      if (connectedRef.current) {
        sendEvent({ type: 'session.update', session: { voice } });
      }
    },
    [sendEvent]
  );

  const setVoiceReplies = useCallback(
    (enabled: boolean) => {
      optionsRef.current.voiceReplies = enabled;
      setGain(enabled ? 1 : 0);
      if (connectedRef.current) {
        sendEvent({
          type: 'session.update',
          session: { modalities: enabled ? ['audio', 'text'] : ['text'] },
        });
      }
    },
    [sendEvent, setGain]
  );

  const interrupt = useCallback(() => {
    if (!connectedRef.current) return;
    sendEvent({ type: 'response.cancel' });
    sendEvent({ type: 'output_audio_buffer.clear' });
    setGain(0);
    commitDraft(true);
    responseActiveRef.current = false;
    updateState('interrupted');
    window.setTimeout(() => {
      if (connectedRef.current && stateRef.current === 'interrupted') {
        updateState('listening');
      }
    }, 600);
  }, [commitDraft, sendEvent, setGain, updateState]);

  useEffect(() => {
    return () => {
      closingRef.current = true;
      connectedRef.current = false;
      try {
        dcRef.current?.close();
        pcRef.current?.close();
      } catch {
        /* ignore */
      }
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      stopLevelLoop();
      if (audioContextRef.current) {
        void audioContextRef.current.close().catch(() => undefined);
        audioContextRef.current = null;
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
