import { X, KeyRound, ExternalLink, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchWorkspaceInfo, type ModelInfo } from "@/lib/api";
import { useSettings } from "@/lib/store";

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const settings = useSettings();
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [draftKey, setDraftKey] = useState(settings.apiKey);
  const [draftBase, setDraftBase] = useState(settings.baseUrl);
  const [draftModel, setDraftModel] = useState(settings.model);

  useEffect(() => {
    if (!open) return;
    setDraftKey(settings.apiKey);
    setDraftBase(settings.baseUrl);
    setDraftModel(settings.model);
    void fetchWorkspaceInfo()
      .then((d) => setModels(d.models))
      .catch(() => setModels([]));
  }, [open, settings.apiKey, settings.baseUrl, settings.model]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <KeyRound size={16} className="text-orange-400" />
              MiMo Connection
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Kunci hanya disimpan di browser kamu (localStorage). Tidak pernah dikirim ke
              server selain MiMo.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <label className="block">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                MiMo API Key
              </span>
              <a
                href="https://platform.xiaomimimo.com/#/console/plan-manage"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-[11px] text-orange-400 hover:underline"
              >
                Get key <ExternalLink size={10} />
              </a>
            </div>
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="sk-..."
              className="input font-mono text-xs"
            />
          </label>

          <label className="block">
            <div className="mb-1 text-xs font-medium uppercase tracking-wider text-zinc-400">
              Base URL
            </div>
            <input
              type="text"
              spellCheck={false}
              value={draftBase}
              onChange={(e) => setDraftBase(e.target.value)}
              className="input font-mono text-xs"
            />
          </label>

          <label className="block">
            <div className="mb-1 text-xs font-medium uppercase tracking-wider text-zinc-400">
              Model
            </div>
            <select
              value={draftModel}
              onChange={(e) => setDraftModel(e.target.value)}
              className="input"
            >
              {(models.length
                ? models
                : [
                    {
                      id: draftModel,
                      label: draftModel,
                      description: "",
                    },
                  ]
              ).map((m) => (
                <option key={m.id} value={m.id} className="bg-zinc-900">
                  {m.label} {m.description ? `— ${m.description}` : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <button
            onClick={() => {
              settings.reset();
              setDraftKey("");
              setDraftBase("https://api.xiaomimimo.com/v1");
              setDraftModel("mimo-v2.5-pro");
            }}
            className="btn btn-ghost text-xs"
            title="Reset"
          >
            <RotateCcw size={12} /> Reset
          </button>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="btn btn-ghost text-xs">
              Cancel
            </button>
            <button
              onClick={() => {
                settings.setSettings({
                  apiKey: draftKey.trim(),
                  baseUrl: draftBase.trim() || "https://api.xiaomimimo.com/v1",
                  model: draftModel.trim() || "mimo-v2.5-pro",
                });
                onClose();
              }}
              className="btn btn-primary text-xs"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
