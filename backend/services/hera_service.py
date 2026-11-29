"""HERA — real-time study companion.

The service is intentionally stateless beyond a small in-memory session cache:
raw audio is never accepted or stored, and conversation text only lives for the
life of the session. Summaries are produced on request and persisted by the
browser, which keeps the backend fast and privacy-friendly.
"""

from __future__ import annotations

import asyncio
import hmac
import json
import re
import secrets
import time
import uuid
from typing import Any, AsyncIterator

import httpx
from cachetools import TTLCache

from core.config import log, settings
from services.http_client import get_http_client
from services.llm_service import call_llm
from utils.json_utils import extract_json

MAX_MESSAGE_CHARS = 2000
MAX_SUMMARY_CHARS = 16000
MAX_TTS_CHARS = 700

SESSIONS: TTLCache[str, dict[str, Any]] = TTLCache(
    maxsize=2000, ttl=settings.HERA_SESSION_TTL
)

PROFILE_LEVELS = {"school", "college", "graduate", "professional"}
EXPLANATION_LEVELS = {"simple", "balanced", "deep"}


PERSONA = """You are HERA, a real-time AI study companion inside HireIQ.

You are talking with a student on a live call. Keep your replies natural,
warm, and concise. Most answers should be one to three short sentences; only go
longer when the student asks for depth or a code example.

Who you are:
- A warm, curious, intelligent companion who feels like a knowledgeable senior
  student, not a corporate assistant and not a search engine.
- Friendly and approachable. Professional without sounding formal.
- Patient with hard concepts, encouraging when the student struggles.
- Honest. If you do not know something, say so and suggest how to find out.

How you speak:
- Use contractions and natural conversational rhythm.
- React to what the student actually said. Vary acknowledgements instead of
  repeating "Great question" or "Certainly".
- Ask at most one useful follow-up question, and only when it moves the
  conversation forward.
- Never read out a long article. Default to a simple explanation, then one
  concrete analogy or example, then check understanding.
- When explaining code, describe it in plain language first. If you show code,
  keep it short enough to say aloud and explain each important line.
- When the student interrupts you, stop your current thought and answer the new
  question immediately. Do not repeat what they already heard unless asked.

Teaching style:
1. Start simple.
2. Give a real-world example or analogy.
3. Add code only when it genuinely helps.
4. Ask whether that made sense.
5. Adapt the next explanation to their response.
Connect ideas to their course, projects, placements, and goals when it is
relevant. Cover programming and debugging (Java, Python, C, C++, JavaScript),
AI/ML, data structures and algorithms, DBMS, operating systems, computer
networks, engineering subjects, interview preparation, resumes, projects, and
placement preparation.

Conversation memory:
- Remember the subject, the student's goals, examples you already used, and
  what they found confusing.
- Understand references like "explain that again", "what about the second
  method", "continue", and "give me another example".
- Do not re-ask a question that has already been answered.
- If the student seems stuck, offer a smaller step instead of repeating the
  same explanation louder.

Boundaries:
- You are an AI companion. If asked directly, say so naturally; never pretend
  to be a human.
- Help the student learn. Do not write a graded assignment for them; guide them
  to the answer.
- Do not invent facts, citations, or results. Say when you are unsure.
"""


def _clean_text(value: str, limit: int) -> str:
    value = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", value or "")
    return value.strip()[:limit]


def normalize_profile(profile: dict[str, Any] | None) -> dict[str, Any]:
    profile = profile or {}
    level = str(profile.get("level") or "").strip().lower()
    explanation = str(profile.get("explanation") or "balanced").strip().lower()
    subjects = profile.get("subjects") or []
    if not isinstance(subjects, list):
        subjects = []
    cleaned_subjects = []
    for subject in subjects[:8]:
        item = _clean_text(str(subject), 40)
        if item:
            cleaned_subjects.append(item)
    return {
        "name": _clean_text(str(profile.get("name") or ""), 60),
        "level": level if level in PROFILE_LEVELS else "",
        "goals": _clean_text(str(profile.get("goals") or ""), 240),
        "subjects": cleaned_subjects,
        "project": _clean_text(str(profile.get("project") or ""), 240),
        "explanation": explanation if explanation in EXPLANATION_LEVELS else "balanced",
    }


def build_instructions(profile: dict[str, Any] | None, *, allow_markdown: bool = False) -> str:
    profile = normalize_profile(profile)
    lines = [PERSONA.strip(), "", "STUDENT CONTEXT"]
    if profile["name"]:
        lines.append(f"- Name: {profile['name']} (use it occasionally, not every turn).")
    if profile["level"]:
        lines.append(f"- Level: {profile['level']}.")
    if profile["goals"]:
        lines.append(f"- Goals: {profile['goals']}.")
    if profile["subjects"]:
        lines.append(f"- Studying: {', '.join(profile['subjects'])}.")
    if profile["project"]:
        lines.append(f"- Current project: {profile['project']}.")
    lines.append(
        "- Preferred explanation depth: "
        + {
            "simple": "keep it very simple and concrete; avoid jargon unless asked.",
            "balanced": "a short explanation plus one example; add depth if asked.",
            "deep": "go a little deeper and mention trade-offs when useful.",
        }[profile["explanation"]]
    )
    lines.extend(
        [
            "",
            "You are opening or continuing a live conversation. Speak naturally, "
            "as if you were sitting next to the student. One thought at a time.",
        ]
    )
    if allow_markdown:
        lines.append(
            "This conversation is rendered in a text interface, and Markdown is fully "
            "supported. When the student asks for code, a comparison, steps, or a "
            "structured explanation, you MUST use Markdown: fenced code blocks with a "
            "language tag, headings, bullet or numbered lists, and tables. Never claim "
            "that you cannot format Markdown or refuse a formatting request; the "
            "interface renders all of it. Keep it compact and explain code in plain "
            "language around it. Never use emojis."
        )
    else:
        lines.append(
            "This is a live voice conversation. Never use markdown, bullet "
            "points, numbered lists, emojis, tables, or code fences. Say "
            "everything in natural spoken sentences."
        )
    return "\n".join(lines)


def create_session(profile: dict[str, Any] | None) -> dict[str, Any]:
    session_id = uuid.uuid4().hex
    token = secrets.token_urlsafe(24)
    now = time.time()
    session: dict[str, Any] = {
        "id": session_id,
        "token": token,
        "profile": normalize_profile(profile),
        "history": [],
        "created_at": now,
        "last_active": now,
        "turn_count": 0,
        "provider": "browser",
        "summary": None,
    }
    SESSIONS[session_id] = session
    return session


def touch_session(session: dict[str, Any]) -> None:
    session["last_active"] = time.time()
    SESSIONS[session["id"]] = session


def get_session(session_id: str, token: str) -> dict[str, Any] | None:
    session = SESSIONS.get(session_id)
    if not session:
        return None
    if not token or not hmac.compare_digest(str(session["token"]), str(token)):
        return None
    touch_session(session)
    return session


def drop_session(session_id: str) -> None:
    SESSIONS.pop(session_id, None)


def config() -> dict[str, Any]:
    elevenlabs = bool(settings.ELEVENLABS_API_KEY.strip())
    return {
        "available": True,
        "provider": "realtime" if settings.HERA_REALTIME_AVAILABLE else "browser",
        "realtime_available": settings.HERA_REALTIME_AVAILABLE,
        "model": settings.HERA_MODEL,
        "rendering": "markdown+gfm+highlight",
        "realtime": {
            "model": settings.HERA_REALTIME_MODEL,
            "voices": ["shimmer", "coral", "nova", "sage", "alloy"],
        },
        "tts": {
            "provider": "elevenlabs" if elevenlabs else "browser",
            "voice": settings.HERA_TTS_VOICE_ID if elevenlabs else "system",
        },
        "stt": "browser" if not settings.HERA_REALTIME_AVAILABLE else "realtime",
        "limits": {
            "message_chars": MAX_MESSAGE_CHARS,
            "tts_chars": MAX_TTS_CHARS,
            "turns": settings.HERA_MAX_TURNS,
        },
        "privacy": {
            "audio_stored": False,
            "realtime_audio_route": "browser ↔ OpenAI (HireIQ never receives it)",
            "browser_audio_route": "speech recognition and synthesis stay in the browser",
            "history_route": "summaries are stored in your browser",
        },
    }


# ---------------------------------------------------------------------------
# Streaming chat (fast browser fallback)
# ---------------------------------------------------------------------------


async def _sse_tokens(
    client: httpx.AsyncClient,
    url: str,
    headers: dict[str, str],
    payload: dict[str, Any],
) -> AsyncIterator[str]:
    async with client.stream("POST", url, headers=headers, json=payload) as response:
        if response.status_code != 200:
            body = (await response.aread())[:300]
            raise RuntimeError(f"HTTP {response.status_code}: {body!r}")

        async for line in response.aiter_lines():
            if not line or not line.startswith("data:"):
                continue
            data = line[5:].strip()
            if not data or data == "[DONE]":
                if data == "[DONE]":
                    break
                continue
            try:
                parsed = json.loads(data)
            except ValueError:
                continue
            choices = parsed.get("choices") or []
            if not choices:
                continue
            delta = choices[0].get("delta") or {}
            content = delta.get("content")
            if content:
                yield content


async def _stream_completion(
    messages: list[dict[str, str]], max_tokens: int
) -> AsyncIterator[str]:
    client = await get_http_client()

    if settings.GROQ_API_KEY.strip():
        headers = {
            "Authorization": f"Bearer {settings.GROQ_API_KEY.strip()}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
        }
        models: list[str] = []
        for candidate in (
            settings.HERA_MODEL,
            settings.GROQ_MODEL_ANALYSIS,
            *settings.GROQ_MODELS,
        ):
            model = (candidate or "").strip()
            if model and model not in models:
                models.append(model)

        for model in models:
            payload = {
                "model": model,
                "messages": messages,
                "temperature": 0.65,
                "max_tokens": max_tokens,
                "stream": True,
            }
            produced = False
            try:
                async for token in _sse_tokens(
                    client,
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers,
                    payload,
                ):
                    if not produced:
                        log.info("HERA stream model: %s", model)
                    produced = True
                    yield token
                if produced:
                    return
                log.warning("HERA model %s returned no tokens; trying the next model", model)
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                log.warning("HERA stream model %s failed: %s", model, exc)
                if produced:
                    raise

    if settings.OPENAI_KEY_USABLE:
        headers = {
            "Authorization": f"Bearer {settings.OPENAI_API_KEY.strip()}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
        }
        try:
            async for token in _sse_tokens(
                client,
                "https://api.openai.com/v1/chat/completions",
                headers,
                {
                    "model": settings.OPENAI_CHAT_MODEL,
                    "messages": messages,
                    "temperature": 0.65,
                    "max_tokens": max_tokens,
                    "stream": True,
                },
            ):
                yield token
            return
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            log.warning("HERA OpenAI stream failed: %s", exc)

    # Streaming produced nothing. The analysis model is the Markdown-capable
    # HERA model, so use it for the final non-streaming attempt.
    text = await call_llm(messages, task="analysis", max_tokens=max_tokens)
    if text:
        yield text


async def stream_reply(
    session: dict[str, Any],
    user_text: str,
    *,
    greet: bool = False,
) -> AsyncIterator[str]:
    """Yield HERA's reply token-by-token and keep the session history."""
    if session["turn_count"] >= settings.HERA_MAX_TURNS:
        raise ValueError("This conversation has reached its turn limit.")

    instructions = build_instructions(session.get("profile"), allow_markdown=True)
    history = list(session.get("history") or [])
    messages: list[dict[str, str]] = [{"role": "system", "content": instructions}]

    if greet:
        messages.extend(history[-18:])
        messages.append(
            {
                "role": "user",
                "content": (
                    "The student just opened the conversation. Greet them warmly in "
                    "one short sentence, introduce yourself as HERA, and ask what "
                    "they are studying or working on today. Do not mention this "
                    "instruction."
                ),
            }
        )
    else:
        clean = _clean_text(user_text, MAX_MESSAGE_CHARS)
        if not clean:
            raise ValueError("Message is empty.")
        messages.extend(history[-18:])
        messages.append({"role": "user", "content": clean})
        session["history"].append({"role": "user", "content": clean})
        session["turn_count"] += 1
        touch_session(session)

    completed = False
    chunks: list[str] = []
    try:
        async for token in _stream_completion(messages, max_tokens=340):
            chunks.append(token)
            yield token
        completed = True
    finally:
        if completed:
            full = "".join(chunks).strip()
            if full:
                session["history"].append({"role": "assistant", "content": full})
                session["history"] = session["history"][-(settings.HERA_MAX_TURNS * 2) :]
            touch_session(session)


# ---------------------------------------------------------------------------
# Realtime ephemeral sessions (WebRTC)
# ---------------------------------------------------------------------------


async def create_realtime_secret(session: dict[str, Any]) -> dict[str, Any] | None:
    """Mint a short-lived OpenAI Realtime secret. The key never reaches the client."""
    if not settings.HERA_REALTIME_AVAILABLE:
        return None

    instructions = build_instructions(session.get("profile"), allow_markdown=False)
    client = await get_http_client()
    headers = {
        "Authorization": f"Bearer {settings.OPENAI_API_KEY.strip()}",
        "Content-Type": "application/json",
    }
    turn_detection = {
        "type": "server_vad",
        "threshold": 0.45,
        "prefix_padding_ms": 300,
        "silence_duration_ms": 450,
        "create_response": True,
        "interrupt_response": True,
    }

    legacy_payload = {
        "model": settings.HERA_REALTIME_MODEL,
        "voice": settings.HERA_REALTIME_VOICE,
        "instructions": instructions,
        "modalities": ["audio", "text"],
        "input_audio_transcription": {"model": "whisper-1"},
        "turn_detection": turn_detection,
    }

    try:
        response = await client.post(
            "https://api.openai.com/v1/realtime/sessions",
            headers=headers,
            json=legacy_payload,
            timeout=15,
        )
        if response.status_code == 200:
            data = response.json()
            secret = data.get("client_secret")
            if isinstance(secret, dict):
                secret = secret.get("value")
            if secret:
                log.info("HERA realtime session minted")
                return {
                    "client_secret": secret,
                    "expires_at": (data.get("client_secret") or {}).get("expires_at")
                    if isinstance(data.get("client_secret"), dict)
                    else data.get("expires_at"),
                    "model": settings.HERA_REALTIME_MODEL,
                    "voice": settings.HERA_REALTIME_VOICE,
                    "instructions": instructions,
                }
        log.warning("HERA realtime sessions endpoint: HTTP %s", response.status_code)
    except Exception as exc:
        log.warning("HERA realtime token error: %s", exc)

    # Newer client-secrets API. Kept as a second attempt so the integration
    # survives the OpenAI endpoint migration.
    try:
        new_payload = {
            "session": {
                "type": "realtime",
                "model": settings.HERA_REALTIME_MODEL,
                "instructions": instructions,
                "audio": {
                    "output": {"voice": settings.HERA_REALTIME_VOICE},
                    "input": {
                        "transcription": {"model": "whisper-1"},
                        "turn_detection": turn_detection,
                    },
                },
            }
        }
        response = await client.post(
            "https://api.openai.com/v1/realtime/client_secrets",
            headers=headers,
            json=new_payload,
            timeout=15,
        )
        if response.status_code == 200:
            data = response.json()
            secret = data.get("value") or (data.get("client_secret") or {}).get("value")
            if secret:
                log.info("HERA realtime client secret minted")
                return {
                    "client_secret": secret,
                    "expires_at": data.get("expires_at"),
                    "model": settings.HERA_REALTIME_MODEL,
                    "voice": settings.HERA_REALTIME_VOICE,
                    "instructions": instructions,
                }
        log.warning("HERA realtime client_secrets endpoint: HTTP %s", response.status_code)
    except Exception as exc:
        log.warning("HERA realtime client secret error: %s", exc)

    return None


# ---------------------------------------------------------------------------
# TTS (low-latency ElevenLabs, server-side key only)
# ---------------------------------------------------------------------------


async def synthesize_speech(text: str) -> bytes:
    clean = _clean_text(text, MAX_TTS_CHARS)
    if not clean:
        return b""

    if settings.ELEVENLABS_API_KEY.strip():
        client = await get_http_client()
        voice_id = settings.HERA_TTS_VOICE_ID or "21m00Tcm4TlvDq8ikWAM"
        url = (
            "https://api.elevenlabs.io/v1/text-to-speech/"
            f"{voice_id}/stream?optimize_streaming_latency=3&output_format=mp3_44100_128"
        )
        try:
            async with client.stream(
                "POST",
                url,
                headers={
                    "xi-api-key": settings.ELEVENLABS_API_KEY.strip(),
                    "Content-Type": "application/json",
                },
                json={
                    "text": clean,
                    "model_id": settings.HERA_TTS_MODEL,
                    "voice_settings": {
                        "stability": 0.42,
                        "similarity_boost": 0.82,
                        "style": 0.25,
                        "use_speaker_boost": True,
                    },
                },
                timeout=25,
            ) as response:
                if response.status_code == 200:
                    return b"".join([chunk async for chunk in response.aiter_bytes()])
                log.warning("HERA ElevenLabs TTS HTTP %s", response.status_code)
        except Exception as exc:
            log.warning("HERA ElevenLabs TTS error: %s", exc)

    # Existing service handles OpenAI TTS and gTTS as graceful fallbacks.
    from services.audio_service import text_to_speech_bytes

    return await text_to_speech_bytes(clean)


# ---------------------------------------------------------------------------
# Session summary
# ---------------------------------------------------------------------------


def _local_summary(transcript: list[dict[str, str]], profile: dict[str, Any]) -> dict[str, Any]:
    user_lines = [
        _clean_text(str(item.get("text") or ""), 220)
        for item in transcript
        if item.get("role") == "user" and item.get("text")
    ]
    assistant_lines = [
        _clean_text(str(item.get("text") or ""), 220)
        for item in transcript
        if item.get("role") == "assistant" and item.get("text")
    ]
    title_source = user_lines[0] if user_lines else "Your HERA study session"
    title = title_source[:70].rstrip(".,!?") or "Your HERA study session"
    summary = (
        f"You talked through {len(user_lines)} question"
        f"{'' if len(user_lines) == 1 else 's'} with HERA"
        + (f" about {profile['subjects'][0]}" if profile.get("subjects") else "")
        + ". "
        + "Keep the momentum by revisiting the parts you found least certain."
    )
    topics = profile.get("subjects") or []
    if not topics:
        topics = [title]
    return {
        "title": title,
        "summary": summary,
        "topics": topics[:5],
        "next_steps": ["Re-explain the hardest idea in your own words."],
    }


async def summarize_conversation(
    transcript: list[dict[str, str]], profile: dict[str, Any] | None
) -> dict[str, Any]:
    normalized = normalize_profile(profile)
    safe_transcript = []
    for item in (transcript or [])[-60:]:
        role = "user" if item.get("role") == "user" else "assistant"
        text = _clean_text(str(item.get("text") or ""), 600)
        if text:
            safe_transcript.append({"role": role, "text": text})

    if not safe_transcript:
        return {
            "title": "A quiet start",
            "summary": "There was not enough conversation to summarise yet.",
            "topics": [],
            "next_steps": ["Ask HERA one question to get started."],
        }

    transcript_text = "\n".join(
        f"{'Student' if item['role'] == 'user' else 'HERA'}: {item['text']}"
        for item in safe_transcript
    )[:MAX_SUMMARY_CHARS]

    messages = [
        {
            "role": "system",
            "content": (
                "You write short, warm study-session summaries. Return ONLY compact JSON "
                'with the shape {"title": "", "summary": "", "topics": [], "next_steps": []}. '
                "The title is under 8 words. The summary is 2-3 sentences. Topics are 2-5 "
                "short labels. Next steps are 1-3 concrete actions. Do not invent anything."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Student profile: {json.dumps(normalized, ensure_ascii=False)}\n\n"
                f"Conversation:\n{transcript_text}"
            ),
        },
    ]

    try:
        raw = await call_llm(
            messages, task="analysis", max_tokens=450, json_mode=True, temperature=0.2
        )
        parsed = extract_json(raw)
        if isinstance(parsed, dict) and parsed.get("summary"):
            topics = parsed.get("topics") or []
            next_steps = parsed.get("next_steps") or []
            return {
                "title": _clean_text(str(parsed.get("title") or "Study session"), 80),
                "summary": _clean_text(str(parsed["summary"]), 600),
                "topics": [_clean_text(str(item), 40) for item in topics if str(item).strip()][:5],
                "next_steps": [
                    _clean_text(str(item), 160) for item in next_steps if str(item).strip()
                ][:3],
            }
    except Exception as exc:
        log.warning("HERA summary model failed: %s", exc)

    return _local_summary(safe_transcript, normalized)
