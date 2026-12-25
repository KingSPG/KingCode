import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  Code2,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  FileDiff,
  Hammer,
  Layers,
  Sparkles,
  TerminalSquare,
} from "lucide-react";
import type { AgentMode, ChatMessage, ProposedFileEdit } from "../types/opencode";
import { extractProposedEdits, formatTimeShort, stripProposedEditBlocks } from "../lib/diff";

interface AgentTimelineProps {
  messages: ChatMessage[];
  streaming: boolean;
  agentMode: AgentMode;
  onSelectStarterPrompt: (prompt: string) => void;
  onApplyEdit: (edit: ProposedFileEdit) => Promise<void>;
  onApplyAllEdits: (edits: ProposedFileEdit[]) => Promise<void>;
  onPreviewDiff: (edit: ProposedFileEdit) => void;
  onLivePreviewFile: (edit: ProposedFileEdit) => void;
  appliedPaths: Record<string, boolean>;
}

const STARTER_CARDS = [
  {
    id: "website",
    title: "Create a modern website.",
    prompt:
      "Build a complete modern SaaS landing website inside projects/modern-site/index.html with responsive sections, clean typography, and interactive navigation.",
    iconBg: "bg-[#1a2748] text-[#58a6ff]",
    Icon: Code2,
  },
  {
    id: "debug",
    title: "Debug and improve existing code.",
    prompt:
      "Inspect server.ts and src/App.tsx in this workspace, check architecture capacity, and suggest concrete improvements.",
    iconBg: "bg-[#14332a] text-[#34d399]",
    Icon: TerminalSquare,
  },
  {
    id: "scratch",
    title: "Build an application from scratch.",
    prompt:
      "Build a complete multi-file interactive task & analytics web app inside projects/task-app/index.html with local persistence and filtering.",
    iconBg: "bg-[#281b47] text-[#a78bfa]",
    Icon: Layers,
  },
] as const;

export function BrandEmblem({ className = "w-14 h-14" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kcCrownGrad" x1="8" y1="12" x2="56" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9333ea" />
          <stop offset="50%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <linearGradient id="kcCrownFacet" x1="32" y1="12" x2="54" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <path
        d="M11 22L22 33L32 14L42 33L53 22L48 48H16L11 22Z"
        stroke="url(#kcCrownGrad)"
        strokeWidth="3.5"
        strokeLinejoin="round"
        fill="url(#kcCrownGrad)"
        fillOpacity="0.18"
      />
      <path
        d="M32 14L42 33L53 22L48 48H32V14Z"
        fill="url(#kcCrownFacet)"
        fillOpacity="0.22"
      />
      <path
        d="M16 48H48"
        stroke="url(#kcCrownGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function renderFormattedText(text: string) {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("```") && part.endsWith("```")) {
      const inner = part.slice(3, -3);
      const firstNewline = inner.indexOf("\n");
      const lang = firstNewline > -1 ? inner.slice(0, firstNewline).trim() : "";
      const code = firstNewline > -1 ? inner.slice(firstNewline + 1) : inner;
      return <CodeBlock key={idx} lang={lang} code={code} />;
    }
    return (
      <div key={idx} className="whitespace-pre-wrap break-words leading-[1.68] text-[14px]">
        {part}
      </div>
    );
  });
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="my-3 rounded-xl border border-[#e5e5ef] dark:border-[#242438] bg-[#f4f5fb] dark:bg-[#10101c] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#e5e5ef] dark:border-[#242438] text-[11px] text-[#6b6d85] dark:text-[#8b8da8]">
        <span className="font-mono">{lang || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 hover:text-[#141422] dark:hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3 h-3 text-[#34d399]" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto font-mono text-[12px] leading-[1.6] text-[#171726] dark:text-[#e6e7f4]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function AgentTimeline({
  messages,
  streaming,
  agentMode,
  onSelectStarterPrompt,
  onApplyEdit,
  onApplyAllEdits,
  onPreviewDiff,
  onLivePreviewFile,
  appliedPaths,
}: AgentTimelineProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, messages[messages.length - 1]?.content]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 overflow-y-auto">
        <div className="w-full max-w-[540px] flex flex-col items-center text-center">
          <BrandEmblem className="w-14 h-14 mb-2" />

          <div className="text-[28px] font-bold tracking-tight leading-none mb-3">
            <span className="text-[#141422] dark:text-white">King</span>
            <span className="bg-gradient-to-r from-[#8b5cf6] via-[#6d5dfc] to-[#38bdf8] bg-clip-text text-transparent">
              Code
            </span>
          </div>

          <h1 className="text-[26px] sm:text-[28px] font-semibold tracking-tight text-[#141422] dark:text-white mb-6">
            What should we build?
          </h1>

          <div className="w-full space-y-2.5">
            {STARTER_CARDS.map((card) => {
              const Icon = card.Icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onSelectStarterPrompt(card.prompt)}
                  className="w-full flex items-center justify-between gap-4 px-3.5 py-2.5 rounded-xl border border-[#e3e4f0] dark:border-[#232336] bg-[#ffffff] dark:bg-[#131320]/90 hover:border-[#7c5cff]/50 dark:hover:border-[#7c5cff]/45 hover:bg-[#f7f8fc] dark:hover:bg-[#18182a] transition-all group text-left"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[13.5px] font-medium text-[#1b1c2d] dark:text-[#e6e7f4] truncate">
                      {card.title}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#8b8da8] group-hover:text-[#7c5cff] shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-6">
      <div className="max-w-[780px] mx-auto space-y-6">
        {messages.map((msg, idx) => {
          const isUser = msg.role === "user";
          const isLastStreaming = streaming && idx === messages.length - 1 && !isUser;
          const proposedEdits = !isUser ? extractProposedEdits(msg.content) : [];
          const cleanBody = !isUser ? stripProposedEditBlocks(msg.content) : msg.content;
          const allApplied =
            proposedEdits.length > 0 &&
            proposedEdits.every((e) => Boolean(appliedPaths[`${msg.id}:${e.path}`]));

          return (
            <div key={msg.id} className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-[#6b6d85] dark:text-[#8b8da8]">
                <span className="font-medium text-[#141422] dark:text-white flex items-center gap-1.5">
                  {isUser ? (
                    "You"
                  ) : msg.agent === "plan" ? (
                    <>
                      <Compass className="w-3.5 h-3.5 text-[#ec4899] dark:text-[#f472b6]" />
                      <span>KingCode · Plan Agent</span>
                    </>
                  ) : (
                    <>
                      <Hammer className="w-3.5 h-3.5 text-[#7c5cff] dark:text-[#818cf8]" />
                      <span>KingCode · King Agent</span>
                    </>
                  )}
                </span>
                {!isUser && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px]">{msg.model}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {formatTimeShort(msg.timestamp)}
                </span>
              </div>

              <div
                className={
                  isUser
                    ? "rounded-xl border border-[#e3e4f0] dark:border-[#242438] bg-[#f5f6fb] dark:bg-[#141422] px-4 py-3 text-[#141422] dark:text-[#ededf7]"
                    : "text-[#1e1f30] dark:text-[#e4e5f2]"
                }
              >
                {msg.error ? (
                  <div className="p-3 rounded-lg border border-[#ef4444]/30 bg-[#ef4444]/10 text-xs text-[#dc2626] dark:text-[#fca5a5]">
                    {msg.error}
                  </div>
                ) : cleanBody ? (
                  renderFormattedText(cleanBody)
                ) : isLastStreaming ? (
                  <div className="flex items-center gap-2 text-xs text-[#6b6d85] dark:text-[#8b8da8]">
                    <Sparkles className="w-3.5 h-3.5 text-[#7c5cff]" />
                    <span>Thinking and analyzing workspace...</span>
                  </div>
                ) : null}

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-[#e3e4f0] dark:border-[#222235] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                    <span className="text-[#6b6d85] dark:text-[#8b8da8]">Sources</span>
                    {msg.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#6366f1] dark:text-[#818cf8] hover:underline"
                      >
                        <span className="truncate max-w-[220px]">{src.title || src.url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}

                {proposedEdits.length > 0 && (
                  <div className="mt-4 space-y-2.5">
                    {proposedEdits.length > 1 && (
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs text-[#6b6d85] dark:text-[#8b8da8] font-mono tabular-nums">
                          {proposedEdits.length} files ready to apply
                        </span>
                        <button
                          type="button"
                          disabled={allApplied || agentMode === "plan"}
                          onClick={() => onApplyAllEdits(proposedEdits)}
                          className="px-3 py-1 text-xs font-semibold rounded-lg bg-gradient-to-r from-[#724dff] to-[#4b7cff] text-white disabled:opacity-40 hover:opacity-95"
                        >
                          {allApplied ? "All Files Applied" : `Apply All (${proposedEdits.length})`}
                        </button>
                      </div>
                    )}

                    {proposedEdits.map((edit) => {
                      const editKey = `${msg.id}:${edit.path}`;
                      const isApplied = Boolean(appliedPaths[editKey]);
                      const isHtml = edit.path.endsWith(".html") || edit.path.endsWith(".svg");
                      return (
                        <div
                          key={editKey}
                          className="rounded-xl border border-[#e3e4f0] dark:border-[#25253c] bg-[#f7f8fc] dark:bg-[#131320] p-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileDiff className="w-4 h-4 text-[#7c5cff] shrink-0" />
                            <div className="min-w-0">
                              <div className="font-mono text-xs text-[#141422] dark:text-white truncate">
                                {edit.path}
                              </div>
                              <div className="text-[11px] text-[#6b6d85] dark:text-[#8b8da8] font-mono tabular-nums">
                                {edit.content.split("\n").length} lines proposed
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isHtml && (
                              <button
                                type="button"
                                onClick={() => onLivePreviewFile(edit)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#d6d7e6] dark:border-[#2c2c44] text-[#58a6ff] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                              >
                                <Eye className="w-3 h-3" />
                                Preview
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onPreviewDiff(edit)}
                              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#d6d7e6] dark:border-[#2c2c44] text-[#141422] dark:text-[#e6e7f4] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                            >
                              Diff
                            </button>
                            <button
                              type="button"
                              disabled={isApplied || agentMode === "plan"}
                              onClick={() => onApplyEdit(edit)}
                              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-gradient-to-r from-[#724dff] to-[#4b7cff] text-white disabled:opacity-40 hover:opacity-90 transition-opacity whitespace-nowrap"
                            >
                              {isApplied ? "Applied" : "Apply File"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
