"""File-tree and direct file CRUD endpoints used by the editor pane."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import workspace
from ..config import DEFAULT_MODELS, WORKSPACE_DIR


router = APIRouter(prefix="/api", tags=["files"])


class FileWrite(BaseModel):
    path: str
    content: str


@router.get("/workspace")
def workspace_info() -> dict[str, object]:
    return {
        "root": str(WORKSPACE_DIR),
        "models": DEFAULT_MODELS,
    }


@router.get("/files/tree")
def file_tree() -> dict[str, object]:
    nodes = workspace.list_tree()
    return {
        "files": [
            {"path": n.path, "name": n.name, "is_dir": n.is_dir, "size": n.size}
            for n in nodes
        ]
    }


@router.get("/files/content")
def file_content(path: str) -> dict[str, object]:
    try:
        return {"path": path, "content": workspace.read_file(path)}
    except workspace.WorkspaceError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.put("/files/content")
def upsert_file(payload: FileWrite) -> dict[str, object]:
    try:
        written = workspace.write_file(payload.path, payload.content)
    except workspace.WorkspaceError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"path": payload.path, "bytes_written": written}


@router.delete("/files/content")
def delete_file(path: str) -> dict[str, str]:
    try:
        workspace.delete_path(path)
    except workspace.WorkspaceError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"path": path, "status": "deleted"}
