from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api import chat as chat_api
from .api import files as files_api
from .config import MimoSettings, WORKSPACE_DIR

app = FastAPI(title="MimoCoder API", version="0.1.0")

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

app.include_router(chat_api.router)
app.include_router(files_api.router)


@app.get("/healthz")
async def healthz() -> dict[str, object]:
    settings = MimoSettings.resolve()
    return {
        "status": "ok",
        "workspace": str(WORKSPACE_DIR),
        "model": settings.model,
        "base_url": settings.base_url,
        "configured": settings.is_configured,
    }
