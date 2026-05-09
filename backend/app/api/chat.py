"""Streaming chat endpoint backed by the MimoCoder agent."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from ..agent import run_agent
from ..config import MimoSettings


router = APIRouter(prefix="/api", tags=["chat"])


class ChatMessage(BaseModel):
    role: str
    content: str | None = None


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    api_key: str | None = Field(default=None, description="Override MiMo API key for this request")
    base_url: str | None = None
    model: str | None = None


@router.post("/chat")
async def chat(req: ChatRequest) -> StreamingResponse:
    settings = MimoSettings.resolve(api_key=req.api_key, base_url=req.base_url, model=req.model)
    serialized: list[dict[str, Any]] = [
        {"role": m.role, "content": m.content or ""} for m in req.messages
    ]
    generator = run_agent(messages=serialized, settings=settings)
    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
