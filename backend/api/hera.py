"""HTTP API for HERA, the real-time study companion."""

from __future__ import annotations

import time
from typing import Literal

import orjson
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field

from core.config import log, settings
from services import hera_service
from services.hera_service import (
    MAX_MESSAGE_CHARS,
    create_session,
    drop_session,
    get_session,
    stream_reply,
    summarize_conversation,
    synthesize_speech,
)

router = APIRouter(prefix="/api/hera", tags=["hera"])


class StudentProfile(BaseModel):
    name: str = ""
    level: str = ""
    goals: str = ""
    subjects: list[str] = Field(default_factory=list)
    project: str = ""
    explanation: Literal["simple", "balanced", "deep"] = "balanced"


class CreateSessionBody(BaseModel):
    profile: StudentProfile = Field(default_factory=StudentProfile)
    force_browser: bool = False


class ChatBody(BaseModel):
    session_id: str
    session_token: str
    text: str = Field(default="", max_length=MAX_MESSAGE_CHARS)
    greet: bool = False


class TtsBody(BaseModel):
    session_id: str
    session_token: str
    text: str = Field(min_length=1, max_length=hera_service.MAX_TTS_CHARS)


class SummaryBody(BaseModel):
    session_id: str
    session_token: str
    transcript: list[dict] = Field(default_factory=list, max_length=80)


class EndBody(BaseModel):
    session_id: str
    session_token: str


def _sse(payload: dict) -> str:
    return f"data: {orjson.dumps(payload).decode('utf-8')}\n\n"


def _require_session(session_id: str, token: str) -> dict:
    session = get_session(session_id, token)
    if not session:
        raise HTTPException(status_code=401, detail="This HERA session has expired. Start a new one.")
    return session


@router.get("/config")
async def hera_config():
    """Capabilities and privacy notes. Never exposes provider keys."""
    return hera_service.config()


@router.post("/session")
async def create_hera_session(body: CreateSessionBody):
    session = create_session(body.profile.model_dump())
    tts_provider = "elevenlabs" if settings.ELEVENLABS_API_KEY.strip() else "browser"

    if settings.HERA_REALTIME_AVAILABLE and not body.force_browser:
        secret = await hera_service.create_realtime_secret(session)
        if secret:
            session["provider"] = "realtime"
            return Response(
                content=orjson.dumps(
                    {
                        "session_id": session["id"],
                        "session_token": session["token"],
                        "provider": "realtime",
                        "tts": {
                            "provider": tts_provider,
                            "voice": settings.HERA_TTS_VOICE_ID,
                        },
                        "realtime": {
                            "client_secret": secret["client_secret"],
                            "expires_at": secret.get("expires_at"),
                            "model": secret["model"],
                            "voice": secret["voice"],
                            "instructions": secret.get("instructions", ""),
                        },
                    }
                ),
                media_type="application/json",
                headers={"Cache-Control": "no-store"},
            )
        log.warning("HERA realtime unavailable; session %s will use the browser pipeline", session["id"][:8])

    session["provider"] = "browser"
    return Response(
        content=orjson.dumps(
            {
                "session_id": session["id"],
                "session_token": session["token"],
                "provider": "browser",
                "tts": {"provider": tts_provider, "voice": settings.HERA_TTS_VOICE_ID},
                "realtime": None,
                "notice": (
                    "Native Realtime isn't configured — HERA is using the browser voice pipeline."
                ),
            }
        ),
        media_type="application/json",
        headers={"Cache-Control": "no-store"},
    )


@router.post("/chat")
async def hera_chat(body: ChatBody, request: Request):
    session = _require_session(body.session_id, body.session_token)
    if not body.greet and not body.text.strip():
        raise HTTPException(status_code=400, detail="Message is empty.")

    started = time.perf_counter()

    async def event_stream():
        chunks: list[str] = []
        first_token_ms: int | None = None
        try:
            yield _sse({"type": "start", "provider": "browser"})
            async for token in stream_reply(session, body.text, greet=body.greet):
                if first_token_ms is None:
                    first_token_ms = int((time.perf_counter() - started) * 1000)
                chunks.append(token)
                yield _sse({"type": "delta", "text": token})
                if await request.is_disconnected():
                    break
            full = "".join(chunks).strip()
            yield _sse(
                {
                    "type": "done",
                    "text": full,
                    "first_token_ms": first_token_ms,
                    "elapsed_ms": int((time.perf_counter() - started) * 1000),
                }
            )
            log.info(
                "HERA turn: first_token=%sms total=%sms chars=%d",
                first_token_ms,
                int((time.perf_counter() - started) * 1000),
                len(full),
            )
        except ValueError as exc:
            yield _sse({"type": "error", "message": str(exc)})
        except Exception as exc:
            log.warning("HERA chat stream failed: %s", exc)
            yield _sse(
                {
                    "type": "error",
                    "message": "HERA lost her train of thought. Please try that again.",
                }
            )

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@router.post("/tts")
async def hera_tts(body: TtsBody):
    _require_session(body.session_id, body.session_token)
    started = time.perf_counter()
    audio = await synthesize_speech(body.text)
    if not audio:
        raise HTTPException(
            status_code=503,
            detail="Voice synthesis is unavailable. HERA can still reply in text.",
        )
    log.info(
        "HERA TTS: %d chars -> %d KB in %dms",
        len(body.text),
        len(audio) // 1024,
        int((time.perf_counter() - started) * 1000),
    )
    return Response(
        content=audio,
        media_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
    )


@router.post("/summary")
async def hera_summary(body: SummaryBody):
    session = _require_session(body.session_id, body.session_token)
    summary = await summarize_conversation(body.transcript, session.get("profile"))
    session["summary"] = summary
    return summary


@router.post("/end")
async def hera_end(body: EndBody):
    _require_session(body.session_id, body.session_token)
    drop_session(body.session_id)
    return {"ended": True}
