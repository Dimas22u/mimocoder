import { useCallback, useEffect, useState } from "react";
import { Settings, Github, ExternalLink } from "lucide-react";
import { ChatPanel } from "@/components/ChatPanel";
import { EditorPane } from "@/components/EditorPane";
import { FileTree } from "@/components/FileTree";
import { SettingsDialog } from "@/components/SettingsDialog";
import { deleteFile, fetchFile, fetchTree, saveFile, type FileNode } from "@/lib/api";

function App() {
  const [files, setFiles] = useState<FileNode[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [content, setContent] = useState<string>("");
  const [originalContent, setOriginalContent] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const refreshTree = useCallback(async () => {
    try {
      const data = await fetchTree();
      setFiles(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadFile = useCallback(async (path: string) => {
    setLoading(true);
    try {
      const data = await fetchFile(path);
      setSelected(path);
      setContent(data);
      setOriginalContent(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshTree();
  }, [refreshTree]);

  // Re-read the open file whenever the tree refreshes (so AI edits show up).
  useEffect(() => {
    if (!selected) return;
    void fetchFile(selected)
      .then((next) => {
        if (next !== originalContent) {
          setContent(next);
          setOriginalContent(next);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  const handleSave = useCallback(async () => {
    if (!selected) return;
    await saveFile(selected, content);
    setOriginalContent(content);
    void refreshTree();
  }, [selected, content, refreshTree]);

  const handleDelete = useCallback(async () => {
    if (!selected) return;
    if (!confirm(`Delete ${selected}?`)) return;
    await deleteFile(selected);
    setSelected(null);
    setContent("");
    setOriginalContent("");
    void refreshTree();
  }, [selected, refreshTree]);

  const handleNewFile = useCallback(async () => {
    const path = prompt("New file path (relative to workspace):");
    if (!path) return;
    await saveFile(path, "");
    void refreshTree();
    void loadFile(path);
  }, [refreshTree, loadFile]);

  // Ctrl+S keybinding for save.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        if (selected && content !== originalContent) void handleSave();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selected, content, originalContent, handleSave]);

  const dirty = content !== originalContent;

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-zinc-900 bg-zinc-950 px-4 py-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-orange-400 to-orange-600 font-bold text-zinc-950">
            M
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight text-zinc-100">MimoCoder</div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">
              an AI coding agent powered by Xiaomi MiMo
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="https://platform.xiaomimimo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost text-xs"
          >
            MiMo Platform <ExternalLink size={11} />
          </a>
          <a
            href="https://github.com/comlat12/mimocoder"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost text-xs"
          >
            <Github size={12} /> Repo
          </a>
          <button
            onClick={() => setSettingsOpen(true)}
            className="btn btn-ghost text-xs"
            title="Settings"
          >
            <Settings size={12} /> Settings
          </button>
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[220px_minmax(0,1fr)_minmax(360px,420px)]">
        <FileTree
          files={files}
          selected={selected}
          onSelect={(p) => void loadFile(p)}
          onRefresh={() => void refreshTree()}
          onNewFile={() => void handleNewFile()}
        />
        <EditorPane
          path={selected}
          content={content}
          onChange={setContent}
          onSave={() => void handleSave()}
          onDelete={() => void handleDelete()}
          dirty={dirty}
          loading={loading}
        />
        <ChatPanel
          onWorkspaceChanged={() => void refreshTree()}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </main>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

export default App;
