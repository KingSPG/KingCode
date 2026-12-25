import { Moon, Server, Sun } from "lucide-react";
import type { AgentMode, ModelId, ProviderId } from "../types/opencode";

interface SettingsViewProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  agentMode: AgentMode;
  onChangeAgentMode: (mode: AgentMode) => void;
  provider: ProviderId;
  model: ModelId;
  onOpenProviders: () => void;
  webSearch: boolean;
  onToggleWebSearch: () => void;
  treeStats: { files: number; dirs: number };
}

export function SettingsView({
  darkMode,
  onToggleDarkMode,
  agentMode,
  onChangeAgentMode,
  provider,
  model,
  onOpenProviders,
  webSearch,
  onToggleWebSearch,
  treeStats,
}: SettingsViewProps) {
  return (
    <div className="flex-1 overflow-y-auto px-6 py-10">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="border-b border-[#e3e4f0] dark:border-[#222235] pb-4">
          <h1 className="text-xl font-semibold text-[#141422] dark:text-white">
            KingCode Settings
          </h1>
          <p className="text-xs text-[#6b6d85] dark:text-[#8b8da8] mt-1 font-mono tabular-nums">
            {treeStats.files} workspace files · {treeStats.dirs} directories
          </p>
        </div>

        <div className="rounded-xl border border-[#e3e4f0] dark:border-[#242438] bg-[#ffffff] dark:bg-[#12121e] divide-y divide-[#e3e4f0] dark:divide-[#222235]">
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#141422] dark:text-white">
                Appearance
              </div>
              <div className="text-xs text-[#6b6d85] dark:text-[#8b8da8]">
                Switch between midnight obsidian dark and clean light surfaces
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#d6d7e6] dark:border-[#2a2a42] text-[#141422] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            >
              {darkMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {darkMode ? "Dark Mode" : "Light Mode"}
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#141422] dark:text-white">
                Default Agent Mode
              </div>
              <div className="text-xs text-[#6b6d85] dark:text-[#8b8da8]">
                King Agent allows file edits and terminal runs; Plan Agent is read-only
              </div>
            </div>
            <div className="flex items-center p-0.5 rounded-lg bg-[#f0f1f8] dark:bg-[#19192a]">
              {(
                [
                  { id: "build", label: "King Agent" },
                  { id: "plan", label: "Plan Agent" },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeAgentMode(mode.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    agentMode === mode.id
                      ? "bg-white dark:bg-[#26263d] text-[#141422] dark:text-white"
                      : "text-[#6b6d85] dark:text-[#8b8da8]"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#141422] dark:text-white">
                AI Provider &amp; Model
              </div>
              <div className="text-xs text-[#6b6d85] dark:text-[#8b8da8] font-mono mt-0.5">
                {provider} · {model}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenProviders}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#d6d7e6] dark:border-[#2a2a42] text-[#141422] dark:text-white hover:border-[#7c5cff]/50"
            >
              <Server className="w-3.5 h-3.5 text-[#7c5cff]" />
              Configure APIs
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#141422] dark:text-white">
                Web Search Grounding
              </div>
              <div className="text-xs text-[#6b6d85] dark:text-[#8b8da8]">
                Enable live web citations for documentation and framework lookups
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleWebSearch}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                webSearch
                  ? "border-[#7c5cff] bg-[#7c5cff]/15 text-[#7c5cff] dark:text-[#a78bfa]"
                  : "border-[#d6d7e6] dark:border-[#2a2a42] text-[#6b6d85] dark:text-[#8b8da8]"
              }`}
            >
              {webSearch ? "Enabled" : "Disabled"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
