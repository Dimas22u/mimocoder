"""Sandboxed file operations for the agent's workspace.

All paths are resolved relative to ``WORKSPACE_DIR`` and any attempt to escape
the workspace via absolute paths or ``..`` segments raises ``WorkspaceError``.
"""
from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from .config import WORKSPACE_DIR

MAX_FILE_BYTES = 1_000_000  # 1 MB
EXCLUDED_DIRS = {"node_modules", ".git", "__pycache__", ".venv", ".next", "dist", "build"}


class WorkspaceError(ValueError):
    """Raised when a path escapes the workspace or is otherwise invalid."""


@dataclass(frozen=True)
class FileNode:
    path: str
    name: str
    is_dir: bool
    size: int | None = None


def _resolve(rel_path: str) -> Path:
    """Resolve ``rel_path`` to an absolute path strictly inside WORKSPACE_DIR."""
    if rel_path is None:
        raise WorkspaceError("path is required")
    candidate = (WORKSPACE_DIR / rel_path).resolve()
    try:
        candidate.relative_to(WORKSPACE_DIR)
    except ValueError as exc:
        raise WorkspaceError(f"path escapes workspace: {rel_path!r}") from exc
    return candidate


def list_tree() -> list[FileNode]:
    """Return a flat, sorted list of every file and dir in the workspace."""
    nodes: list[FileNode] = []
    for root, dirs, files in os.walk(WORKSPACE_DIR):
        dirs[:] = [d for d in dirs if d not in EXCLUDED_DIRS]
        for d in dirs:
            full = Path(root) / d
            rel = full.relative_to(WORKSPACE_DIR).as_posix()
            nodes.append(FileNode(path=rel, name=d, is_dir=True))
        for f in files:
            full = Path(root) / f
            rel = full.relative_to(WORKSPACE_DIR).as_posix()
            try:
                size = full.stat().st_size
            except OSError:
                size = None
            nodes.append(FileNode(path=rel, name=f, is_dir=False, size=size))
    nodes.sort(key=lambda n: (not n.is_dir, n.path))
    return nodes


def read_file(rel_path: str) -> str:
    """Read a UTF-8 text file from the workspace."""
    target = _resolve(rel_path)
    if not target.exists() or not target.is_file():
        raise WorkspaceError(f"file not found: {rel_path}")
    if target.stat().st_size > MAX_FILE_BYTES:
        raise WorkspaceError(f"file too large (>{MAX_FILE_BYTES} bytes): {rel_path}")
    return target.read_text(encoding="utf-8", errors="replace")


def write_file(rel_path: str, content: str) -> int:
    """Create or overwrite a workspace file. Returns bytes written."""
    target = _resolve(rel_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    data = content.encode("utf-8")
    if len(data) > MAX_FILE_BYTES:
        raise WorkspaceError(f"content too large (>{MAX_FILE_BYTES} bytes)")
    target.write_bytes(data)
    return len(data)


def delete_path(rel_path: str) -> None:
    target = _resolve(rel_path)
    if not target.exists():
        raise WorkspaceError(f"path not found: {rel_path}")
    if target.is_dir():
        for sub in sorted(target.rglob("*"), reverse=True):
            if sub.is_dir():
                sub.rmdir()
            else:
                sub.unlink()
        target.rmdir()
    else:
        target.unlink()


def run_command(command: str, timeout: int = 30) -> dict[str, object]:
    """Execute a shell command inside the workspace dir.

    Output is captured and truncated to 20 KB. The agent uses this for build
    checks, running tests, etc. — it is intentionally limited.
    """
    if not command or not command.strip():
        raise WorkspaceError("command is required")
    proc = subprocess.run(
        command,
        shell=True,
        cwd=str(WORKSPACE_DIR),
        capture_output=True,
        text=True,
        timeout=timeout,
    )
    out = (proc.stdout or "")[-20_000:]
    err = (proc.stderr or "")[-20_000:]
    return {"exit_code": proc.returncode, "stdout": out, "stderr": err}


def search_text(query: str, max_results: int = 50) -> list[dict[str, object]]:
    """Naive ripgrep-like search across the workspace (Python-only, no rg dep)."""
    if not query:
        return []
    matches: list[dict[str, object]] = []
    for node in list_tree():
        if node.is_dir:
            continue
        try:
            content = read_file(node.path)
        except (WorkspaceError, UnicodeDecodeError):
            continue
        for lineno, line in enumerate(content.splitlines(), start=1):
            if query in line:
                matches.append({"path": node.path, "line": lineno, "content": line[:300]})
                if len(matches) >= max_results:
                    return matches
    return matches


def iter_excluded_dirs() -> Iterable[str]:
    return EXCLUDED_DIRS
