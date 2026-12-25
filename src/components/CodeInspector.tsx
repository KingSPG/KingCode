import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Smartphone,
  Terminal as TerminalIcon,
  X,
} from "lucide-react";
import type { AgentMode, TerminalEntry, WorkspaceFile } from "../types/opencode";
import { computeLineDiff, formatBytes, formatTimeShort } from "../lib/diff";

export type InspectorTab = "code" | "diff" | "preview" | "terminal";

interface CodeInspectorProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  activeFile: WorkspaceFile | null;
  fileLoading: boolean;
  fileError: string | null;
  onChangeContent: (next: string) => void;
  onSaveFile: () => Promise<void>;
  onResetFile: () => void;
  savingFile: boolean;
  agentMode: AgentMode;
  terminalHistory: TerminalEntry[];
  onRunCommand: (cmd: string) => Promise<void>;
  runningCommand: boolean;
  pendingDiffPreview: { path: string; before: string; after: string } | null;
  onClearPendingDiff: () => void;
  liveHtmlPreview: { path: string; html: string } | null;
  onClearLivePreview: () => void;
  onClose?: () => void;
}

const PRESET_COMMANDS = [
  "ls -la",
  "python3 projects/kingcode-os-studio/build_all_targets.py",
  "npm run lint",
  "npm run build",
];

export function CodeInspector({
  activeTab,
  onTabChange,
  activeFile,
  fileLoading,
  fileError,
  onChangeContent,
  onSaveFile,
  onResetFile,
  savingFile,
  agentMode,
  terminalHistory,
  onRunCommand,
  runningCommand,
  pendingDiffPreview,
  onClearPendingDiff,
  liveHtmlPreview,
  onClearLivePreview,
  onClose,
}: CodeInspectorProps) {
  const [commandInput, setCommandInput] = useState("");
  const [copiedPath, setCopiedPath] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");

  const isDirty = Boolean(
    activeFile && activeFile.content !== activeFile.originalContent
  );

  const diffLines = useMemo(() => {
    if (pendingDiffPreview) {
      return computeLineDiff(pendingDiffPreview.before, pendingDiffPreview.after);
    }
    if (activeFile) {
      return computeLineDiff(activeFile.originalContent, activeFile.content);
    }
    return [];
  }, [activeFile, pendingDiffPreview]);

  const diffStats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const line of diffLines) {
      if (line.type === "add") added += 1;
      if (line.type === "remove") removed += 1;
    }
    return { added, removed };
  }, [diffLines]);

  const previewHtml = useMemo(() => {
    if (liveHtmlPreview) return liveHtmlPreview.html;
    if (activeFile && (activeFile.path.endsWith(".html") || activeFile.path.endsWith(".svg"))) {
      return activeFile.content;
    }
    return null;
  }, [activeFile, liveHtmlPreview]);

  const handleCopyPath = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.path);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1500);
    } catch {
      // ignore
    }
  };

  const handleSubmitCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim() || runningCommand) return;
    const cmd = commandInput;
    setCommandInput("");
    await onRunCommand(cmd);
  };

  const lineCount = activeFile ? activeFile.content.split("\n").length : 0;

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#ffffff] dark:bg-[#0d0d17]">
      {/* Tab Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-[#e3e4f0] dark:border-[#1f1f32] bg-[#f7f8fc] dark:bg-[#11111d]">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#eaeaf5] dark:bg-[#19192a]">
          {(
            [
              { id: "code", label: "Code" },
              { id: "diff", label: "Diff" },
              { id: "preview", label: "Preview" },
              { id: "terminal", label: "Terminal" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? "bg-white dark:bg-[#25253c] text-[#141422] dark:text-white shadow-xs"
                  : "text-[#6b6d85] dark:text-[#8b8da8] hover:text-[#141422] dark:hover:text-white"
              }`}
            >
              {tab.label}
              {tab.id === "diff" && (diffStats.added > 0 || diffStats.removed > 0) && (
                <span className="ml-1.5 font-mono text-[10px] tabular-nums text-[#7c5cff] dark:text-[#a78bfa]">
                  +{diffStats.added}/-{diffStats.removed}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {activeTab === "code" && activeFile && (
            <>
              {isDirty && (
                <button
                  type="button"
                  onClick={onResetFile}
                  title="Revert unsaved edits"
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#6b6d85] dark:text-[#a0a2bc] hover:text-[#141422] dark:hover:text-white rounded-md hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Revert
                </button>
              )}
              <button
                type="button"
                disabled={!isDirty || savingFile}
                onClick={onSaveFile}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-gradient-to-r from-[#724dff] to-[#4b7cff] text-white disabled:opacity-35 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Save className="w-3 h-3" />
                {savingFile ? "Saving" : "Save"}
              </button>
            </>
          )}

          {activeTab === "preview" && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPreviewViewport("desktop")}
                title="Desktop viewport"
                className={`p-1 rounded ${
                  previewViewport === "desktop"
                    ? "bg-[#7c5cff]/18 text-[#7c5cff]"
                    : "text-[#8b8da8] hover:text-white"
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport("mobile")}
                title="Mobile viewport"
                className={`p-1 rounded ${
                  previewViewport === "mobile"
                    ? "bg-[#7c5cff]/18 text-[#7c5cff]"
                    : "text-[#8b8da8] hover:text-white"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
              {liveHtmlPreview && (
                <button
                  type="button"
                  onClick={onClearLivePreview}
                  className="ml-1 text-[11px] text-[#8b8da8] hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          {activeTab === "diff" && pendingDiffPreview && (
            <button
              type="button"
              onClick={onClearPendingDiff}
              className="text-xs text-[#6b6d85] dark:text-[#8b8da8] hover:text-[#141422] dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Back to file
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close workbench"
              className="p-1 rounded-md text-[#8b8da8] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Subheader metadata bar */}
      {activeTab !== "terminal" && (pendingDiffPreview || liveHtmlPreview || activeFile) && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[#e3e4f0] dark:border-[#1c1c2e] text-[11.5px] text-[#6b6d85] dark:text-[#8b8da8]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-mono truncate text-[#141422] dark:text-[#e4e5f2]">
              {activeTab === "preview" && liveHtmlPreview
                ? liveHtmlPreview.path
                : pendingDiffPreview
                ? pendingDiffPreview.path
                : activeFile?.path}
            </span>
            {activeFile && !pendingDiffPreview && activeTab !== "preview" && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums shrink-0">{lineCount} lines</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums shrink-0">{formatBytes(activeFile.size)}</span>
                {isDirty && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#f59e0b] font-medium shrink-0">Modified</span>
                  </>
                )}
              </>
            )}
          </div>
          {activeFile && !pendingDiffPreview && activeTab !== "preview" && (
            <button
              type="button"
              onClick={handleCopyPath}
              aria-label="Copy file path"
              className="p-1 rounded hover:bg-black/[0.05] dark:hover:bg-white/[0.06] text-[#8b8da8] hover:text-[#141422] dark:hover:text-white transition-colors shrink-0"
            >
              {copiedPath ? <Check className="w-3.5 h-3.5 text-[#34d399]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {activeTab === "code" && (
          <>
            {fileLoading ? (
              <div className="p-4 space-y-2">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-4 rounded bg-[#eaeaf5] dark:bg-white/[0.04] animate-pulse"
                    style={{ width: `${55 + ((idx * 17) % 40)}%` }}
                  />
                ))}
              </div>
            ) : fileError ? (
              <div className="p-6 text-xs text-[#dc2626] dark:text-[#fca5a5]">{fileError}</div>
            ) : !activeFile ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <p className="text-sm font-medium text-[#141422] dark:text-white">
                  No file selected
                </p>
                <p className="mt-1 text-xs text-[#6b6d85] dark:text-[#8b8da8] max-w-xs">
                  Select a file from Projects in the sidebar to inspect, edit, and save changes.
                </p>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex overflow-auto font-mono text-[12px] leading-[1.6]">
                <div
                  aria-hidden="true"
                  className="select-none py-3 px-2.5 text-right text-[#a0a2bc] dark:text-[#555770] border-r border-[#e3e4f0] dark:border-[#1c1c2e] bg-[#f7f8fc] dark:bg-[#0a0a12] tabular-nums shrink-0"
                >
                  {activeFile.content.split("\n").map((_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>
                <textarea
                  value={activeFile.content}
                  onChange={(e) => onChangeContent(e.target.value)}
                  spellCheck={false}
                  aria-label={`Editor for ${activeFile.path}`}
                  className="flex-1 min-w-0 p-3 bg-transparent text-[#141422] dark:text-[#e6e7f4] focus:outline-none resize-none whitespace-pre overflow-x-auto leading-[1.6]"
                />
              </div>
            )}
          </>
        )}

        {activeTab === "diff" && (
          <div className="flex-1 overflow-auto font-mono text-[12px] leading-[1.6]">
            {!activeFile && !pendingDiffPreview ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <p className="text-sm font-medium text-[#141422] dark:text-white">
                  No diff to inspect
                </p>
                <p className="mt-1 text-xs text-[#6b6d85] dark:text-[#8b8da8] max-w-xs">
                  Edit a file in Code or preview a King Agent patch to inspect line additions and removals.
                </p>
              </div>
            ) : diffStats.added === 0 && diffStats.removed === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <p className="text-sm font-medium text-[#141422] dark:text-white">
                  Working file matches disk
                </p>
                <p className="mt-1 text-xs text-[#6b6d85] dark:text-[#8b8da8]">
                  No pending additions or deletions in this file.
                </p>
              </div>
            ) : (
              <div className="py-2">
                {diffLines.map((line, idx) => {
                  const rowBg =
                    line.type === "add"
                      ? "bg-[#16a34a]/10 dark:bg-[#34d399]/12 text-[#15803d] dark:text-[#6ee7b7]"
                      : line.type === "remove"
                      ? "bg-[#dc2626]/10 dark:bg-[#ef4444]/12 text-[#b91c1c] dark:text-[#fca5a5]"
                      : "text-[#6b6d85] dark:text-[#989ab3]";
                  const prefix = line.type === "add" ? "+" : line.type === "remove" ? "-" : " ";
                  return (
                    <div key={idx} className={`flex items-start px-2 ${rowBg}`}>
                      <span className="w-9 shrink-0 text-right pr-2 select-none opacity-50 tabular-nums">
                        {line.oldLine ?? ""}
                      </span>
                      <span className="w-9 shrink-0 text-right pr-2 select-none opacity-50 tabular-nums">
                        {line.newLine ?? ""}
                      </span>
                      <span className="w-4 shrink-0 select-none">{prefix}</span>
                      <span className="whitespace-pre-wrap break-all flex-1">{line.text || " "}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "preview" && (
          <div className="flex-1 min-h-0 flex items-center justify-center bg-[#f0f1f8] dark:bg-[#07070c] p-3 overflow-auto">
            {previewHtml ? (
              <div
                className={`h-full bg-white rounded-xl border border-[#e3e4f0] dark:border-[#242438] overflow-hidden shadow-lg transition-all ${
                  previewViewport === "mobile" ? "w-[375px] max-w-full" : "w-full"
                }`}
              >
                <iframe
                  title="KingCode Live Website Preview"
                  sandbox="allow-scripts"
                  srcDoc={previewHtml}
                  className="w-full h-full border-0 bg-white"
                />
              </div>
            ) : (
              <div className="text-center max-w-xs space-y-2 p-6">
                <p className="text-sm font-medium text-[#141422] dark:text-white">
                  Open an HTML file to preview
                </p>
                <p className="text-xs text-[#6b6d85] dark:text-[#8b8da8] leading-relaxed">
                  Create a website via <span className="font-medium">New Project → Website</span> or ask King Agent to build an <span className="font-mono">.html</span> page to see it rendered live here.
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === "terminal" && (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="px-3 py-2 border-b border-[#e3e4f0] dark:border-[#1c1c2e] flex flex-wrap items-center gap-1.5 bg-[#f7f8fc] dark:bg-[#10101b]">
              <span className="text-[11px] text-[#6b6d85] dark:text-[#8b8da8] mr-1">Presets</span>
              {PRESET_COMMANDS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={runningCommand || agentMode === "plan"}
                  onClick={() => onRunCommand(preset)}
                  className="px-2 py-0.5 text-[11px] font-mono rounded-md border border-[#d6d7e6] dark:border-[#25253c] text-[#141422] dark:text-[#d6d7ec] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 font-mono text-[12px]">
              {agentMode === "plan" && (
                <div className="p-3 rounded-xl border border-[#ec4899]/30 bg-[#ec4899]/8 text-xs text-[#be185d] dark:text-[#f472b6]">
                  Terminal execution is paused in Plan Agent mode. Switch to King Agent to run shell commands.
                </div>
              )}

              {terminalHistory.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#8b8da8] font-sans">
                  <TerminalIcon className="w-5 h-5 mx-auto mb-2 opacity-60" />
                  Run workspace commands inside <span className="font-mono">/app/applet</span>.
                </div>
              ) : (
                terminalHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-[#e3e4f0] dark:border-[#222235] bg-[#f7f8fc] dark:bg-[#12121e] overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[#e3e4f0] dark:border-[#1f1f32] text-[11px]">
                      <span className="font-semibold text-[#141422] dark:text-white truncate">
                        $ {entry.command}
                      </span>
                      <span className="text-[#6b6d85] dark:text-[#8b8da8] tabular-nums shrink-0">
                        exit {entry.exitCode} · {entry.durationMs}ms · {formatTimeShort(entry.timestamp)}
                      </span>
                    </div>
                    {(entry.stdout || entry.stderr) && (
                      <pre className="p-3 text-[11.5px] leading-relaxed overflow-x-auto whitespace-pre-wrap break-words text-[#1b1c2d] dark:text-[#d6d7ec]">
                        {entry.stdout}
                        {entry.stderr ? (
                          <span className="text-[#dc2626] dark:text-[#fca5a5]">{entry.stderr}</span>
                        ) : null}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSubmitCommand}
              className="p-2.5 border-t border-[#e3e4f0] dark:border-[#1f1f32] flex items-center gap-2 bg-[#f7f8fc] dark:bg-[#11111d]"
            >
              <span className="font-mono text-xs text-[#7c5cff] pl-1">$</span>
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                disabled={agentMode === "plan" || runningCommand}
                placeholder={
                  agentMode === "plan"
                    ? "Switch to King Agent to run commands"
                    : "Enter command (e.g. npm run build)"
                }
                className="flex-1 min-w-0 bg-transparent font-mono text-xs text-[#141422] dark:text-white placeholder:text-[#8b8da8] focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={agentMode === "plan" || runningCommand || !commandInput.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-gradient-to-r from-[#724dff] to-[#4b7cff] text-white disabled:opacity-35 whitespace-nowrap shrink-0"
              >
                <Play className="w-3 h-3" />
                {runningCommand ? "Running" : "Run"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
