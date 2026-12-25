import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Server, X } from "lucide-react";
import type { ProviderId, ProviderSummary } from "../types/opencode";

interface ProviderModalProps {
  open: boolean;
  onClose: () => void;
  providers: ProviderSummary[];
  activeProvider: ProviderId;
  activeModel: string;
  onSelectProviderModel: (provider: ProviderId, model: string) => void;
  onProvidersUpdated: () => Promise<void>;
}

export function ProviderModal({
  open,
  onClose,
  providers,
  activeProvider,
  activeModel,
  onSelectProviderModel,
  onProvidersUpdated,
}: ProviderModalProps) {
  const [selectedId, setSelectedId] = useState<ProviderId>(
    activeProvider === "gemini" ? "openai" : activeProvider
  );
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const selectedPreset = providers.find((p) => p.id === selectedId);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSavedNotice(null);
    const preset = providers.find((p) => p.id === selectedId);
    setBaseUrl(preset?.baseUrl ?? "");
    if (selectedId === activeProvider && activeModel) {
      setCustomModel(activeModel);
    } else if (preset?.defaultModels[0]) {
      setCustomModel(preset.defaultModels[0]);
    } else {
      setCustomModel("");
    }
  }, [open, selectedId, providers, activeProvider, activeModel]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || selectedId === "gemini") return;
    setSaving(true);
    setError(null);
    setSavedNotice(null);

    try {
      const res = await fetch("/api/providers/configure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: selectedId,
          apiKey: apiKey.trim() || undefined,
          baseUrl: baseUrl.trim() || undefined,
          customModel: customModel.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save provider settings");
      }

      setApiKey("");
      await onProvidersUpdated();
      const chosenModel =
        customModel.trim() || selectedPreset?.defaultModels[0] || "gpt-4.1";
      onSelectProviderModel(selectedId, chosenModel);
      setSavedNotice(`${selectedPreset?.name ?? selectedId} active in server memory.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to configure provider");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-[#e3e4f0] dark:border-[#26263d] bg-[#ffffff] dark:bg-[#12121e] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e3e4f0] dark:border-[#222235]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#7c5cff]/15 text-[#7c5cff] flex items-center justify-center">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#141422] dark:text-white">
                AI Providers &amp; Custom Company APIs
              </h2>
              <p className="text-xs text-[#6b6d85] dark:text-[#8b8da8]">
                Use built-in Gemini or connect OpenAI, Anthropic, OpenRouter, Groq, DeepSeek, or any OpenAI-compatible API.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close provider dialog"
            className="p-1.5 rounded-lg text-[#8b8da8] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          {/* Provider list */}
          <div className="sm:w-56 shrink-0 border-b sm:border-b-0 sm:border-r border-[#e3e4f0] dark:border-[#222235] p-3 overflow-y-auto space-y-1 bg-[#f7f8fc] dark:bg-[#0e0e18]">
            {providers
              .filter((p) => p.id !== "gemini")
              .map((provider) => {
                const isSelected = selectedId === provider.id;
                return (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => setSelectedId(provider.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left transition-colors ${
                      isSelected
                        ? "bg-[#7c5cff]/16 text-[#141422] dark:text-white font-medium border border-[#7c5cff]/40"
                        : "text-[#52546a] dark:text-[#989ab3] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] border border-transparent"
                    }`}
                  >
                    <span className="truncate">{provider.name}</span>
                    {provider.configured && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                    )}
                  </button>
                );
              })}
          </div>

          {/* Provider form */}
          <form onSubmit={handleSave} className="flex-1 p-5 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-[#141422] dark:text-white">
                  {selectedPreset?.name}
                </div>
                <div className="text-xs text-[#6b6d85] dark:text-[#8b8da8]">
                  {selectedPreset?.configured
                    ? "Connected in server memory"
                    : "Enter credentials below to route requests through the server"}
                </div>
              </div>
              {selectedPreset?.configured && (
                <button
                  type="button"
                  onClick={() => {
                    const model =
                      customModel.trim() || selectedPreset.defaultModels[0] || "gpt-4.1";
                    onSelectProviderModel(selectedId, model);
                    onClose();
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#7c5cff]/45 text-[#7c5cff] dark:text-[#a78bfa] hover:bg-[#7c5cff]/10"
                >
                  Use Now
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#141422] dark:text-[#e4e5f2]">
                API Key
              </label>
              <div className="relative flex items-center">
                <KeyRound className="w-3.5 h-3.5 text-[#8b8da8] absolute left-3 pointer-events-none" />
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={
                    selectedPreset?.configured
                      ? "•••••••••••• (leave blank to keep existing)"
                      : "Paste external provider API key"
                  }
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-xl border border-[#d6d7e6] dark:border-[#26263d] bg-[#f7f8fc] dark:bg-[#0d0d17] text-[#141422] dark:text-white placeholder:text-[#8b8da8] focus:outline-none focus:border-[#7c5cff]"
                />
              </div>
              <p className="text-[11px] text-[#6b6d85] dark:text-[#8b8da8]">
                Held strictly in server memory for this runtime and never stored in browser storage.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#141422] dark:text-[#e4e5f2]">
                Model ID
              </label>
              <input
                type="text"
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
                placeholder="e.g. gpt-4.1, claude-sonnet-4-20250514, deepseek-chat"
                className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-[#d6d7e6] dark:border-[#26263d] bg-[#f7f8fc] dark:bg-[#0d0d17] text-[#141422] dark:text-white placeholder:text-[#8b8da8] focus:outline-none focus:border-[#7c5cff]"
              />
              {selectedPreset && selectedPreset.defaultModels.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedPreset.defaultModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCustomModel(m)}
                      className="px-2 py-0.5 text-[11px] font-mono rounded-md border border-[#e3e4f0] dark:border-[#26263d] text-[#52546a] dark:text-[#a0a2bc] hover:text-[#141422] dark:hover:text-white"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {(selectedId === "custom" || selectedPreset?.baseUrl) && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#141422] dark:text-[#e4e5f2]">
                  API Base URL {selectedId === "custom" ? "(Required)" : "(Optional override)"}
                </label>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.example.com/v1"
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-[#d6d7e6] dark:border-[#26263d] bg-[#f7f8fc] dark:bg-[#0d0d17] text-[#141422] dark:text-white placeholder:text-[#8b8da8] focus:outline-none focus:border-[#7c5cff]"
                />
              </div>
            )}

            {error && (
              <div className="text-xs text-[#dc2626] dark:text-[#fca5a5]">{error}</div>
            )}
            {savedNotice && (
              <div className="text-xs text-[#16a34a] dark:text-[#6ee7b7]">{savedNotice}</div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#d6d7e6] dark:border-[#26263d] text-[#6b6d85] dark:text-[#a0a2bc] hover:text-[#141422] dark:hover:text-white"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-[#724dff] to-[#4b7cff] text-white disabled:opacity-40 hover:opacity-95"
              >
                {saving ? "Saving..." : "Save & Activate"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
