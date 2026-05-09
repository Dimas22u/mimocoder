"""Runtime configuration for the MimoCoder backend.

API keys and base URLs may come from environment variables or be supplied
per-request by the frontend (so the user can plug in their own MiMo key
without restarting the server). Anything sent in the request takes precedence.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()


WORKSPACE_DIR = Path(
    os.getenv("MIMOCODER_WORKSPACE", str(Path(__file__).resolve().parent.parent / "workspace"))
).resolve()
WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)


@dataclass(frozen=True)
class MimoSettings:
    """Resolved settings for a single MiMo API call."""

    api_key: str
    base_url: str
    model: str

    @classmethod
    def resolve(
        cls,
        api_key: str | None = None,
        base_url: str | None = None,
        model: str | None = None,
    ) -> "MimoSettings":
        return cls(
            api_key=api_key or os.getenv("MIMO_API_KEY", "") or os.getenv("XIAOMI_API_KEY", ""),
            base_url=base_url or os.getenv("MIMO_BASE_URL", "https://api.xiaomimimo.com/v1"),
            model=model or os.getenv("MIMO_MODEL", "mimo-v2.5-pro"),
        )

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)


DEFAULT_MODELS = [
    {
        "id": "mimo-v2.5-pro",
        "label": "MiMo V2.5 Pro",
        "description": "Flagship reasoning + coding agent (1M context, 128K output)",
    },
    {
        "id": "mimo-v2.5",
        "label": "MiMo V2.5",
        "description": "Multimodal omnimodal model, agentic, half the cost of Pro",
    },
    {
        "id": "mimo-v2-pro",
        "label": "MiMo V2 Pro",
        "description": "Previous generation flagship",
    },
    {
        "id": "mimo-v2-flash",
        "label": "MiMo V2 Flash",
        "description": "Fast, cost-efficient text model",
    },
]
