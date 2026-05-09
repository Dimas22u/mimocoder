import Editor from "@monaco-editor/react";
import { Save, FileText, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

interface EditorPaneProps {
  path: string | null;
  content: string;
  onChange: (next: string) => void;
  onSave: () => void;
  onDelete: () => void;
  dirty: boolean;
  loading: boolean;
}

const EXT_LANG: Record<string, string> = {
  ts: "typescript",
  tsx: "typescript",
  js: "javascript",
  jsx: "javascript",
  py: "python",
  rs: "rust",
  go: "go",
  java: "java",
  kt: "kotlin",
  swift: "swift",
  css: "css",
  scss: "scss",
  html: "html",
  json: "json",
  md: "markdown",
  yml: "yaml",
  yaml: "yaml",
  sh: "shell",
  bash: "shell",
  sql: "sql",
  toml: "toml",
};

function detectLanguage(path: string | null): string {
  if (!path) return "plaintext";
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return EXT_LANG[ext] ?? "plaintext";
}

export function EditorPane({
  path,
  content,
  onChange,
  onSave,
  onDelete,
  dirty,
  loading,
}: EditorPaneProps) {
  const [language, setLanguage] = useState(detectLanguage(path));

  useEffect(() => {
    setLanguage(detectLanguage(path));
  }, [path]);

  if (!path) {
    return (
      <div className="flex h-full flex-1 flex-col items-center justify-center bg-zinc-950 text-zinc-500">
        <FileText size={36} className="mb-2 text-zinc-700" />
        <p className="text-sm">Pilih file di sidebar atau minta agent untuk membuat satu.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-1 flex-col bg-zinc-950">
      <div className="flex items-center justify-between border-b border-zinc-900 px-3 py-2">
        <div className="flex items-center gap-2 truncate">
          <FileText size={14} className="text-zinc-400" />
          <span className="truncate font-mono text-xs text-zinc-200">{path}</span>
          {dirty && <span className="h-1.5 w-1.5 rounded-full bg-orange-400" title="Unsaved" />}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onDelete}
            className="btn btn-ghost px-2 py-1 text-xs"
            title="Delete"
          >
            <Trash2 size={12} />
          </button>
          <button
            onClick={onSave}
            disabled={!dirty}
            className="btn btn-primary px-2 py-1 text-xs"
            title="Save (Ctrl+S)"
          >
            <Save size={12} /> Save
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-hidden">
        {loading ? (
          <div className="flex h-full items-center justify-center text-xs text-zinc-500">
            Loading…
          </div>
        ) : (
          <Editor
            value={content}
            language={language}
            theme="vs-dark"
            onChange={(val) => onChange(val ?? "")}
            options={{
              fontSize: 13,
              fontFamily:
                "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              wordWrap: "on",
              automaticLayout: true,
              tabSize: 2,
              renderLineHighlight: "line",
            }}
          />
        )}
      </div>
    </div>
  );
}
