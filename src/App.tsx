import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Compass,
  Cpu,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  Globe,
  Hammer,
  Home,
  MessageSquare,
  PanelLeft,
  Paperclip,
  Plus,
  Puzzle,
  Search,
  Send,
  Server,
  Settings,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  UserCircle,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import type {
  AgentMode,
  ChatMessage,
  ModelId,
  ProposedFileEdit,
  ProviderId,
  ProviderSummary,
  SessionRecord,
  TerminalEntry,
  TreeNode,
  WorkspaceFile,
} from "./types/opencode";
import { FileTree } from "./components/FileTree";
import { CodeInspector, type InspectorTab } from "./components/CodeInspector";
import { AgentTimeline, BrandEmblem } from "./components/AgentTimeline";
import { DocsView } from "./components/DocsView";
import { NewProjectModal } from "./components/NewProjectModal";
import { SettingsView } from "./components/SettingsView";
import { ProviderModal } from "./components/ProviderModal";
import { formatTimeShort } from "./lib/diff";

type RailView = "home" | "sessions" | "docs" | "settings";

const SESSIONS_STORAGE_KEY = "kingcode_sessions_v1";
const THEME_STORAGE_KEY = "kingcode_theme_v1";

function createNewSession(
  agent: AgentMode = "build",
  provider: ProviderId = "gemini",
  model: ModelId = "gemini-4-hydrogen"
): SessionRecord {
  const now = new Date().toISOString();
  return {
    id: `ses_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: "New session",
    agent,
    provider,
    model,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function loadInitialSessions(): SessionRecord[] {
  try {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((s) => ({
          ...s,
          provider: s.provider ?? "gemini",
          model: s.model ?? "gemini-4-hydrogen",
        }));
      }
    }
  } catch {
    // ignore storage errors
  }
  return [createNewSession()];
}

function flattenFilePaths(nodes: TreeNode[], acc: string[] = []): string[] {
  for (const node of nodes) {
    if (node.type === "file") {
      acc.push(node.path);
    } else if (node.children) {
      flattenFilePaths(node.children, acc);
    }
  }
  return acc;
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved ? saved === "dark" : true;
    } catch {
      return true;
    }
  });

  const [railView, setRailView] = useState<RailView>("home");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarSearchOpen, setSidebarSearchOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState("");

  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("code");

  // Workspace tree & active file
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [treeStats, setTreeStats] = useState<{ files: number; dirs: number }>({
    files: 0,
    dirs: 0,
  });
  const [opencodeMeta, setOpencodeMeta] = useState<{
    name?: string;
    version?: string;
    description?: string;
  } | null>(null);
  const [treeLoading, setTreeLoading] = useState(true);

  const [activeFile, setActiveFile] = useState<WorkspaceFile | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [savingFile, setSavingFile] = useState(false);

  // Providers
  const [providers, setProviders] = useState<ProviderSummary[]>([
    {
      id: "gemini",
      name: "Google Gemini",
      configured: true,
      defaultModels: ["gemini-4-hydrogen", "gemini-helium"],
    },
  ]);

  // Sessions & composer state
  const [sessions, setSessions] = useState<SessionRecord[]>(loadInitialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(
    () => sessions[0]?.id ?? ""
  );
  const [prompt, setPrompt] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [appliedPaths, setAppliedPaths] = useState<Record<string, boolean>>({});
  const [webSearch, setWebSearch] = useState(false);
  const [attachedPaths, setAttachedPaths] = useState<string[]>([]);

  // Popovers & Modals
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [providerModalOpen, setProviderModalOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [attachFilter, setAttachFilter] = useState("");
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [agentMenuOpen, setAgentMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // Diff, Live Preview & Terminal
  const [pendingDiffPreview, setPendingDiffPreview] = useState<{
    path: string;
    before: string;
    after: string;
  } | null>(null);
  const [liveHtmlPreview, setLiveHtmlPreview] = useState<{
    path: string;
    html: string;
  } | null>(null);
  const [terminalHistory, setTerminalHistory] = useState<TerminalEntry[]>([]);
  const [runningCommand, setRunningCommand] = useState(false);
  const [sessionFilter, setSessionFilter] = useState("");

  const abortControllerRef = useRef<AbortController | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0],
    [sessions, activeSessionId]
  );

  const allFilePaths = useMemo(() => flattenFilePaths(tree), [tree]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? "dark" : "light");
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [sessions]);

  const refreshTree = useCallback(async () => {
    setTreeLoading(true);
    try {
      const res = await fetch("/api/workspace/tree");
      const data = await res.json();
      if (res.ok) {
        setTree(data.tree ?? []);
        setTreeStats(data.stats ?? { files: 0, dirs: 0 });
        setOpencodeMeta(data.opencodeMeta ?? null);
      }
    } catch {
      // ignore
    } finally {
      setTreeLoading(false);
    }
  }, []);

  const refreshProviders = useCallback(async () => {
    try {
      const res = await fetch("/api/providers");
      const data = await res.json();
      if (res.ok && Array.isArray(data.providers)) {
        setProviders(data.providers);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshTree();
    void refreshProviders();
  }, [refreshTree, refreshProviders]);

  const openFile = useCallback(async (filePath: string) => {
    setFileLoading(true);
    setFileError(null);
    setPendingDiffPreview(null);
    setLiveHtmlPreview(null);
    try {
      const res = await fetch(`/api/workspace/file?path=${encodeURIComponent(filePath)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to read file");
      }
      setActiveFile({
        path: data.path,
        content: data.content,
        originalContent: data.content,
        size: data.size,
        modifiedAt: data.modifiedAt,
      });
      setRailView("home");
      setInspectorOpen(true);
      setInspectorTab(
        data.path.endsWith(".html") || data.path.endsWith(".svg") ? "preview" : "code"
      );
      setMobileSidebarOpen(false);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Failed to load file");
    } finally {
      setFileLoading(false);
    }
  }, []);

  const updateActiveSession = useCallback(
    (updater: (prev: SessionRecord) => SessionRecord) => {
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSession.id ? updater(s) : s))
      );
    },
    [activeSession.id]
  );

  const toggleAgentMode = useCallback(() => {
    updateActiveSession((s) => ({
      ...s,
      agent: s.agent === "build" ? "plan" : "build",
      updatedAt: new Date().toISOString(),
    }));
  }, [updateActiveSession]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Tab" && e.shiftKey) {
        e.preventDefault();
        toggleAgentMode();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleAgentMode]);

  const handleCreateSession = () => {
    const fresh = createNewSession(
      activeSession.agent,
      activeSession.provider,
      activeSession.model
    );
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setRailView("home");
    setMobileSidebarOpen(false);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createNewSession();
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSessionId) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleSaveActiveFile = async () => {
    if (!activeFile) return;
    setSavingFile(true);
    try {
      const res = await fetch("/api/workspace/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: activeFile.path,
          content: activeFile.content,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save file");
      }
      setActiveFile((prev) =>
        prev
          ? {
              ...prev,
              originalContent: prev.content,
              size: data.size,
              modifiedAt: data.modifiedAt,
            }
          : null
      );
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSavingFile(false);
    }
  };

  const handleRunCommand = async (cmd: string) => {
    setRunningCommand(true);
    setInspectorOpen(true);
    setInspectorTab("terminal");
    try {
      const res = await fetch("/api/workspace/exec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: cmd, agent: activeSession.agent }),
      });
      const data = await res.json();
      const entry: TerminalEntry = {
        id: `term_${Date.now()}`,
        command: cmd,
        exitCode: res.ok ? data.exitCode : res.status,
        stdout: res.ok ? data.stdout ?? "" : "",
        stderr: res.ok ? data.stderr ?? "" : data.error ?? "Command failed",
        durationMs: data.durationMs ?? 0,
        timestamp: new Date().toISOString(),
      };
      setTerminalHistory((prev) => [...prev, entry]);
    } catch (err) {
      setTerminalHistory((prev) => [
        ...prev,
        {
          id: `term_${Date.now()}`,
          command: cmd,
          exitCode: 1,
          stdout: "",
          stderr: err instanceof Error ? err.message : "Request failed",
          durationMs: 0,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setRunningCommand(false);
    }
  };

  const handleApplyEdit = async (edit: ProposedFileEdit) => {
    if (activeSession.agent === "plan") return;
    const res = await fetch("/api/workspace/file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: edit.path, content: edit.content }),
    });
    if (res.ok) {
      setAppliedPaths((prev) => {
        const next = { ...prev };
        for (const m of activeSession.messages) {
          next[`${m.id}:${edit.path}`] = true;
        }
        return next;
      });
      await refreshTree();
      await openFile(edit.path);
    }
  };

  const handleApplyAllEdits = async (edits: ProposedFileEdit[]) => {
    if (activeSession.agent === "plan" || edits.length === 0) return;
    for (const edit of edits) {
      const res = await fetch("/api/workspace/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: edit.path, content: edit.content }),
      });
      if (res.ok) {
        setAppliedPaths((prev) => {
          const next = { ...prev };
          for (const m of activeSession.messages) {
            next[`${m.id}:${edit.path}`] = true;
          }
          return next;
        });
      }
    }
    await refreshTree();
    const htmlEdit = edits.find((e) => e.path.endsWith(".html"));
    await openFile((htmlEdit ?? edits[0]).path);
  };

  const handlePreviewDiff = async (edit: ProposedFileEdit) => {
    let before = "";
    try {
      const res = await fetch(`/api/workspace/file?path=${encodeURIComponent(edit.path)}`);
      if (res.ok) {
        const data = await res.json();
        before = data.content ?? "";
      }
    } catch {
      before = "";
    }
    setPendingDiffPreview({ path: edit.path, before, after: edit.content });
    setInspectorOpen(true);
    setInspectorTab("diff");
  };

  const handleLivePreviewFile = (edit: ProposedFileEdit) => {
    setLiveHtmlPreview({ path: edit.path, html: edit.content });
    setInspectorOpen(true);
    setInspectorTab("preview");
  };

  const handleEnhancePrompt = () => {
    if (!prompt.trim()) {
      setPrompt(
        "Build a complete, responsive modern web application in projects/app/index.html with clean design, interactive controls, and full working logic."
      );
      return;
    }
    if (!prompt.toLowerCase().includes("requirements")) {
      setPrompt(
        `${prompt.trim()}\n\nRequirements: Architect clean modular code, output complete ready-to-apply <<<FILE: path>>> blocks, and ensure every interactive control works end-to-end.`
      );
    }
  };

  const handleSendPrompt = async (customText?: string) => {
    const text = (customText ?? prompt).trim();
    if (!text || streaming) return;

    setAttachMenuOpen(false);
    setToolsMenuOpen(false);

    if (text === "/clear") {
      setPrompt("");
      updateActiveSession((s) => ({ ...s, messages: [], title: "New session" }));
      return;
    }
    if (text === "/plan") {
      setPrompt("");
      updateActiveSession((s) => ({ ...s, agent: "plan" }));
      return;
    }
    if (text === "/build") {
      setPrompt("");
      updateActiveSession((s) => ({ ...s, agent: "build" }));
      return;
    }
    if (text === "/help") {
      setPrompt("");
      const helpMsg: ChatMessage = {
        id: `msg_${Date.now()}`,
        role: "assistant",
        agent: activeSession.agent,
        provider: activeSession.provider,
        model: activeSession.model,
        timestamp: new Date().toISOString(),
        content: [
          "Available KingCode commands:",
          "- `/build` — Switch to King Agent (full file edits, website scaffolding & terminal)",
          "- `/plan` — Switch to Plan Agent (read-only exploration & architecture)",
          "- `/clear` — Clear messages in the active conversation",
          "- `Tab` (when prompt empty) or `Shift+Tab` — Toggle King Agent / Plan Agent",
        ].join("\n"),
      };
      updateActiveSession((s) => ({ ...s, messages: [...s.messages, helpMsg] }));
      return;
    }

    if (!customText) setPrompt("");

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: "user",
      content: text,
      agent: activeSession.agent,
      provider: activeSession.provider,
      model: activeSession.model,
      timestamp: new Date().toISOString(),
    };

    const assistantMsgId = `msg_${Date.now()}_a`;
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      agent: activeSession.agent,
      provider: activeSession.provider,
      model: activeSession.model,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...activeSession.messages, userMsg];
    const nextTitle =
      activeSession.messages.length === 0
        ? text.slice(0, 44) + (text.length > 44 ? "..." : "")
        : activeSession.title;

    updateActiveSession((s) => ({
      ...s,
      title: nextTitle,
      updatedAt: new Date().toISOString(),
      messages: [...nextMessages, assistantMsg],
    }));

    setStreaming(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          agent: activeSession.agent,
          provider: activeSession.provider,
          model: activeSession.model,
          webSearch,
          attachedPaths,
          activeFile: activeFile
            ? { path: activeFile.path, content: activeFile.content }
            : undefined,
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!response.ok || !response.body) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload.error || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let currentEvent = "message";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trimEnd();
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;
            try {
              const payload = JSON.parse(rawJson);
              if (currentEvent === "delta" && payload.text) {
                updateActiveSession((s) => ({
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: m.content + payload.text } : m
                  ),
                }));
              } else if (currentEvent === "sources" && Array.isArray(payload.sources)) {
                updateActiveSession((s) => ({
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, sources: payload.sources } : m
                  ),
                }));
              } else if (currentEvent === "error" && payload.error) {
                updateActiveSession((s) => ({
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, error: payload.error } : m
                  ),
                }));
              }
            } catch {
              // ignore partial JSON
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const errorText = err instanceof Error ? err.message : "Agent connection failed";
        updateActiveSession((s) => ({
          ...s,
          messages: s.messages.map((m) =>
            m.id === assistantMsgId ? { ...m, error: errorText } : m
          ),
        }));
      }
    } finally {
      setStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    setStreaming(false);
  };

  const populatedSessions = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    return sessions.filter((s) => {
      if (s.messages.length === 0) return false;
      if (!q) return true;
      return s.title.toLowerCase().includes(q);
    });
  }, [sessions, sidebarSearch]);

  const filteredSessionsPage = useMemo(() => {
    const q = sessionFilter.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => s.title.toLowerCase().includes(q));
  }, [sessions, sessionFilter]);

  const filteredAttachOptions = useMemo(() => {
    const q = attachFilter.trim().toLowerCase();
    const list = q
      ? allFilePaths.filter((p) => p.toLowerCase().includes(q))
      : allFilePaths;
    return list.slice(0, 40);
  }, [allFilePaths, attachFilter]);

  const activeProviderName =
    providers.find((p) => p.id === activeSession.provider)?.name ?? "Google Gemini";

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#f6f7fb] dark:bg-[#090910] text-[#141422] dark:text-[#ededf7]">
      {/* Leftmost Vertical Icon Rail */}
      <aside className="w-[54px] shrink-0 flex flex-col items-center justify-between py-3 border-r border-[#e3e4f0] dark:border-[#1a1a2a] bg-[#eff0f8] dark:bg-[#0c0c15] z-30">
        <div className="flex flex-col items-center gap-3 w-full">
          <button
            type="button"
            onClick={() => setRailView("home")}
            aria-label="KingCode Home"
            className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors"
          >
            <BrandEmblem className="w-7 h-7" />
          </button>

          <nav className="flex flex-col items-center gap-1.5 w-full px-2 mt-1">
            {(
              [
                { id: "home", Icon: Home, label: "Home Workspace" },
                { id: "sessions", Icon: MessageSquare, label: "Conversations" },
                {
                  id: "files",
                  Icon: Folder,
                  label: "Code Inspector",
                  onClick: () => {
                    setRailView("home");
                    setInspectorOpen(true);
                    setInspectorTab("code");
                  },
                },
                {
                  id: "diff",
                  Icon: Clock,
                  label: "Diff & History",
                  onClick: () => {
                    setRailView("home");
                    setInspectorOpen(true);
                    setInspectorTab("diff");
                  },
                },
                { id: "docs", Icon: Puzzle, label: "Capabilities & Docs" },
                { id: "settings", Icon: Settings, label: "Settings" },
              ] as const
            ).map((item) => {
              const Icon = item.Icon;
              const isActive =
                (item.id === "home" && railView === "home" && !inspectorOpen) ||
                (item.id === "files" &&
                  railView === "home" &&
                  inspectorOpen &&
                  inspectorTab === "code") ||
                (item.id === "diff" &&
                  railView === "home" &&
                  inspectorOpen &&
                  inspectorTab === "diff") ||
                railView === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => {
                    if ("onClick" in item && item.onClick) {
                      item.onClick();
                    } else {
                      setRailView(item.id as RailView);
                    }
                  }}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                    isActive
                      ? "bg-white dark:bg-[#1a1a2e] text-[#7c5cff] dark:text-[#818cf8] border border-[#d6d7e6] dark:border-[#6c5ce7]/45 shadow-xs"
                      : "text-[#6b6d85] dark:text-[#7f819c] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] border border-transparent"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </nav>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            aria-label="Workspace info"
            title="Workspace info"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6b6d85] dark:text-[#7f819c] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors"
          >
            <UserCircle className="w-5 h-5" />
          </button>

          {profileOpen && (
            <div className="absolute left-12 bottom-0 w-64 rounded-xl border border-[#e3e4f0] dark:border-[#26263d] bg-[#ffffff] dark:bg-[#131320] shadow-xl p-3.5 text-xs space-y-2 z-50">
              <div className="font-semibold text-[#141422] dark:text-white">
                KingCode Workspace
              </div>
              <div className="text-[#6b6d85] dark:text-[#8b8da8] font-mono tabular-nums">
                {opencodeMeta?.version ? `v${opencodeMeta.version} · ` : ""}
                {treeStats.files} files · {treeStats.dirs} dirs
              </div>
              <div className="text-[#6b6d85] dark:text-[#8b8da8]">
                Active: <span className="font-mono">{activeProviderName}</span>
              </div>
              <div className="pt-1.5 border-t border-[#e3e4f0] dark:border-[#222235] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setProviderModalOpen(true);
                  }}
                  className="text-[#7c5cff] dark:text-[#a78bfa] font-medium hover:underline"
                >
                  Company APIs
                </button>
                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  className="text-[#6b6d85] dark:text-[#a0a2bc] hover:underline"
                >
                  {darkMode ? "Light Theme" : "Dark Theme"}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Secondary Sidebar */}
      {(sidebarOpen || mobileSidebarOpen) && (
        <aside
          className={`${
            mobileSidebarOpen
              ? "flex fixed inset-y-0 left-[54px] z-40 shadow-2xl"
              : "hidden md:flex"
          } w-[268px] shrink-0 flex-col border-r border-[#e3e4f0] dark:border-[#1a1a2a] bg-[#f4f5fb] dark:bg-[#0f0f19]`}
        >
          {/* Sidebar Top Header */}
          <div className="h-12 px-3.5 flex items-center justify-between gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setBrandMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[15px] font-semibold tracking-tight whitespace-nowrap"
              >
                <span className="text-[#141422] dark:text-white">King</span>
                <span className="text-[#7c5cff] dark:text-[#818cf8] -ml-1.5">Code</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#8b8da8]" />
              </button>

              {brandMenuOpen && (
                <div className="absolute left-0 top-8 w-52 rounded-xl border border-[#e3e4f0] dark:border-[#26263d] bg-[#ffffff] dark:bg-[#141422] shadow-xl py-1.5 text-xs z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setBrandMenuOpen(false);
                      handleCreateSession();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-[#141422] dark:text-white"
                  >
                    New Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBrandMenuOpen(false);
                      setNewProjectOpen(true);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-[#141422] dark:text-white"
                  >
                    Create new project
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBrandMenuOpen(false);
                      setProviderModalOpen(true);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-[#141422] dark:text-white"
                  >
                    Connect Company API...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBrandMenuOpen(false);
                      setDarkMode((d) => !d);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-[#6b6d85] dark:text-[#a0a2bc]"
                  >
                    Toggle {darkMode ? "Light" : "Dark"} Theme
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSidebarSearchOpen((v) => !v)}
                aria-label="Search sidebar"
                title="Search recents and files"
                className={`p-1.5 rounded-lg transition-colors ${
                  sidebarSearchOpen
                    ? "bg-[#7c5cff]/15 text-[#7c5cff]"
                    : "text-[#6b6d85] dark:text-[#8b8da8] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  setMobileSidebarOpen(false);
                }}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="p-1.5 rounded-lg text-[#6b6d85] dark:text-[#8b8da8] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          {sidebarSearchOpen && (
            <div className="px-3 pb-2.5">
              <input
                type="text"
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                placeholder="Search chats & files..."
                autoFocus
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#d6d7e6] dark:border-[#26263d] bg-[#ffffff] dark:bg-[#141422] text-[#141422] dark:text-white placeholder:text-[#8b8da8] focus:outline-none focus:border-[#7c5cff]"
              />
            </div>
          )}

          {/* + New Chat CTA */}
          <div className="px-3 pb-4">
            <button
              type="button"
              onClick={handleCreateSession}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-[13px] font-medium border border-[#7c5cff]/40 bg-[#ffffff] dark:bg-[#17162a] hover:bg-[#f0effa] dark:hover:bg-[#1f1d38] text-[#141422] dark:text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Chat
            </button>
          </div>

          {/* Scrollable Recents & Projects */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-5">
            {/* Recents */}
            <section className="space-y-2">
              <div className="text-xs font-medium text-[#6b6d85] dark:text-[#8b8da8] px-1">
                Recents
              </div>

              {populatedSessions.length === 0 ? (
                <div className="px-1 py-2 text-xs leading-relaxed text-[#6b6d85] dark:text-[#6f728d] flex items-start gap-2">
                  <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-70" />
                  <span>No conversations yet. Start a prompt or create a project.</span>
                </div>
              ) : (
                <div className="space-y-1">
                  {populatedSessions.map((ses) => {
                    const isCurrent = ses.id === activeSession.id && railView === "home";
                    return (
                      <div
                        key={ses.id}
                        className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                          isCurrent
                            ? "bg-[#7c5cff]/14 text-[#141422] dark:text-white font-medium"
                            : "text-[#6b6d85] dark:text-[#989ab3] hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSessionId(ses.id);
                            setRailView("home");
                            setMobileSidebarOpen(false);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate">{ses.title}</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(ses.id)}
                          aria-label="Delete chat"
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-[#ef4444] transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Projects & Workspace Files */}
            <section className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-medium text-[#6b6d85] dark:text-[#8b8da8]">
                  Projects
                </span>
                <button
                  type="button"
                  onClick={() => setNewProjectOpen(true)}
                  aria-label="Create new project"
                  title="Create new project"
                  className="p-1 rounded-md text-[#6b6d85] dark:text-[#8b8da8] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>

              <FileTree
                tree={tree}
                activePath={activeFile?.path ?? null}
                onSelectFile={openFile}
                loading={treeLoading}
                searchQuery={sidebarSearch}
              />

              <button
                type="button"
                onClick={() => setNewProjectOpen(true)}
                className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-medium border border-[#d6d7e6] dark:border-[#242438] bg-[#ffffff] dark:bg-[#131320] hover:border-[#7c5cff]/45 text-[#141422] dark:text-[#e4e5f2] transition-colors"
              >
                <FolderPlus className="w-3.5 h-3.5 text-[#58a6ff]" />
                Create new project
              </button>
            </section>
          </div>
        </aside>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col relative">
        {/* Top Utility Header */}
        <header className="h-12 shrink-0 px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Expand sidebar"
                className="hidden md:inline-flex p-1.5 rounded-lg text-[#6b6d85] dark:text-[#8b8da8] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              aria-label="Toggle sidebar"
              className="md:hidden p-1.5 rounded-lg text-[#6b6d85] dark:text-[#8b8da8] hover:text-[#141422] dark:hover:text-white"
            >
              <PanelLeft className="w-4 h-4" />
            </button>

            {activeFile && (
              <button
                type="button"
                onClick={() => {
                  setRailView("home");
                  setInspectorOpen(true);
                  setInspectorTab("code");
                }}
                className="text-xs font-mono text-[#6b6d85] dark:text-[#8b8da8] hover:text-[#141422] dark:hover:text-white truncate"
              >
                {activeFile.path}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setRailView("home");
                setInspectorOpen((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                inspectorOpen && railView === "home"
                  ? "border-[#7c5cff]/50 bg-[#7c5cff]/14 text-[#141422] dark:text-white"
                  : "border-[#d6d7e6] dark:border-[#242438] bg-[#ffffff] dark:bg-[#131320] text-[#52546a] dark:text-[#b4b6cc] hover:text-[#141422] dark:hover:text-white"
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-[#7c5cff] dark:text-[#a78bfa]" />
              Workbench
            </button>

            <button
              type="button"
              onClick={() => setNewProjectOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-[#d6d7e6] dark:border-[#242438] bg-[#ffffff] dark:bg-[#131320] text-[#141422] dark:text-[#e4e5f2] hover:border-[#7c5cff]/45 transition-colors whitespace-nowrap shrink-0"
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#58a6ff]" />
              New Project
            </button>
          </div>
        </header>

        {/* Workspace Body */}
        <div className="flex-1 min-h-0 flex">
          {railView === "docs" ? (
            <DocsView
              opencodeMeta={opencodeMeta}
              onOpenFile={openFile}
              onReturnToWorkspace={() => setRailView("home")}
            />
          ) : railView === "settings" ? (
            <SettingsView
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              agentMode={activeSession.agent}
              onChangeAgentMode={(mode) =>
                updateActiveSession((s) => ({ ...s, agent: mode }))
              }
              provider={activeSession.provider}
              model={activeSession.model}
              onOpenProviders={() => setProviderModalOpen(true)}
              webSearch={webSearch}
              onToggleWebSearch={() => setWebSearch((v) => !v)}
              treeStats={treeStats}
            />
          ) : railView === "sessions" ? (
            <div className="flex-1 overflow-y-auto px-6 py-8">
              <div className="max-w-3xl mx-auto space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e3e4f0] dark:border-[#222235] pb-4">
                  <div>
                    <h1 className="text-xl font-semibold text-[#141422] dark:text-white">
                      Conversations
                    </h1>
                    <p className="text-xs text-[#6b6d85] dark:text-[#8b8da8] mt-1 tabular-nums">
                      {sessions.length} saved session{sessions.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <input
                    type="text"
                    value={sessionFilter}
                    onChange={(e) => setSessionFilter(e.target.value)}
                    placeholder="Filter sessions..."
                    className="px-3 py-1.5 text-xs rounded-xl bg-[#ffffff] dark:bg-[#131320] border border-[#d6d7e6] dark:border-[#242438] focus:outline-none focus:border-[#7c5cff] w-60"
                  />
                </div>

                <div className="border border-[#e3e4f0] dark:border-[#242438] rounded-xl divide-y divide-[#e3e4f0] dark:divide-[#222235] overflow-hidden bg-[#ffffff] dark:bg-[#12121e]">
                  {filteredSessionsPage.map((ses) => (
                    <div
                      key={ses.id}
                      className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-[#f7f8fc] dark:hover:bg-[#181828] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSessionId(ses.id);
                          setRailView("home");
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="text-sm font-medium text-[#141422] dark:text-white truncate">
                          {ses.title}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-[#6b6d85] dark:text-[#8b8da8] font-mono tabular-nums">
                          <span>{ses.agent === "plan" ? "Plan Agent" : "King Agent"}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ses.model}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ses.messages.length} messages</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatTimeShort(ses.updatedAt)}</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSession(ses.id)}
                        aria-label="Delete session"
                        className="p-1.5 rounded-lg text-[#8b8da8] hover:text-[#ef4444] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Center Chat + Composer */}
              <main className="flex-1 min-w-0 flex flex-col">
                <AgentTimeline
                  messages={activeSession.messages}
                  streaming={streaming}
                  agentMode={activeSession.agent}
                  onSelectStarterPrompt={(p) => void handleSendPrompt(p)}
                  onApplyEdit={handleApplyEdit}
                  onApplyAllEdits={handleApplyAllEdits}
                  onPreviewDiff={handlePreviewDiff}
                  onLivePreviewFile={handleLivePreviewFile}
                  appliedPaths={appliedPaths}
                />

                {/* Bottom Floating Composer Dock */}
                <div className="shrink-0 px-4 md:px-8 pb-5 pt-2">
                  <div className="max-w-[780px] mx-auto relative rounded-2xl border border-[#d9daea] dark:border-[#25253b] bg-[#ffffff] dark:bg-[#12121f] shadow-lg shadow-black/[0.04] dark:shadow-black/40 focus-within:border-[#7c5cff]/70 transition-colors">
                    {/* Attach File Picker Popover */}
                    {attachMenuOpen && (
                      <div className="absolute left-3 bottom-full mb-2 w-80 rounded-xl border border-[#e3e4f0] dark:border-[#26263d] bg-[#ffffff] dark:bg-[#141422] shadow-2xl p-2.5 z-40">
                        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#e3e4f0] dark:border-[#222235]">
                          <span className="text-xs font-medium text-[#141422] dark:text-white">
                            Attach workspace files (up to 8)
                          </span>
                          <button
                            type="button"
                            onClick={() => setAttachMenuOpen(false)}
                            className="p-0.5 text-[#8b8da8] hover:text-[#141422] dark:hover:text-white"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={attachFilter}
                          onChange={(e) => setAttachFilter(e.target.value)}
                          placeholder="Search file path..."
                          autoFocus
                          className="w-full mb-2 px-2.5 py-1.5 text-xs rounded-lg border border-[#d6d7e6] dark:border-[#26263d] bg-[#f7f8fc] dark:bg-[#0d0d17] text-[#141422] dark:text-white focus:outline-none focus:border-[#7c5cff]"
                        />
                        <div className="max-h-48 overflow-y-auto space-y-0.5">
                          {filteredAttachOptions.map((filePath) => {
                            const selected = attachedPaths.includes(filePath);
                            return (
                              <button
                                key={filePath}
                                type="button"
                                onClick={() => {
                                  setAttachedPaths((prev) =>
                                    selected
                                      ? prev.filter((p) => p !== filePath)
                                      : [...prev.slice(-7), filePath]
                                  );
                                }}
                                className={`w-full px-2.5 py-1.5 text-left text-[11.5px] font-mono rounded-lg truncate transition-colors ${
                                  selected
                                    ? "bg-[#7c5cff]/18 text-[#7c5cff] dark:text-[#a78bfa]"
                                    : "text-[#52546a] dark:text-[#b4b6cc] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                                }`}
                              >
                                {selected ? "✓ " : ""}
                                {filePath}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Tools Popover */}
                    {toolsMenuOpen && (
                      <div className="absolute left-48 bottom-full mb-2 w-60 rounded-xl border border-[#e3e4f0] dark:border-[#26263d] bg-[#ffffff] dark:bg-[#141422] shadow-2xl py-1.5 text-xs z-40">
                        <button
                          type="button"
                          onClick={() => {
                            setToolsMenuOpen(false);
                            setInspectorOpen(true);
                            setInspectorTab("preview");
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-[#141422] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#58a6ff]" />
                          Live Website Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToolsMenuOpen(false);
                            setInspectorOpen(true);
                            setInspectorTab("code");
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-[#141422] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                        >
                          <Code2 className="w-3.5 h-3.5 text-[#818cf8]" />
                          Open Code Editor
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToolsMenuOpen(false);
                            setInspectorOpen(true);
                            setInspectorTab("diff");
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-[#141422] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                        >
                          <Clock className="w-3.5 h-3.5 text-[#a78bfa]" />
                          Open Diff Viewer
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToolsMenuOpen(false);
                            setInspectorOpen(true);
                            setInspectorTab("terminal");
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-[#141422] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                        >
                          <Terminal className="w-3.5 h-3.5 text-[#34d399]" />
                          Open Terminal Runner
                        </button>
                        <div className="my-1 border-t border-[#e3e4f0] dark:border-[#222235]" />
                        <button
                          type="button"
                          onClick={() => {
                            setToolsMenuOpen(false);
                            setProviderModalOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-[#141422] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                        >
                          <Server className="w-3.5 h-3.5 text-[#7c5cff]" />
                          Configure Company APIs
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToolsMenuOpen(false);
                            void handleSendPrompt("/help");
                          }}
                          className="w-full px-3.5 py-2 text-left text-[#6b6d85] dark:text-[#989ab3] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                        >
                          Show Slash Commands
                        </button>
                      </div>
                    )}

                    {/* Composer Header Bar (Agent ▾ | Provider/Model ▾) */}
                    <div className="flex flex-wrap items-center gap-2 px-3.5 pt-3 pb-1">
                      {/* Agent Selector */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setAgentMenuOpen((v) => !v);
                            setModelMenuOpen(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#e3e4f0] dark:border-[#282840] bg-[#f7f8fc] dark:bg-[#19192a] text-xs font-medium text-[#141422] dark:text-white hover:border-[#7c5cff]/50 transition-colors"
                        >
                          {activeSession.agent === "build" ? (
                            <Bot className="w-3.5 h-3.5 text-[#818cf8]" />
                          ) : (
                            <Compass className="w-3.5 h-3.5 text-[#f472b6]" />
                          )}
                          <span>
                            {activeSession.agent === "build" ? "King Agent" : "Plan Agent"}
                          </span>
                          <ChevronDown className="w-3 h-3 text-[#8b8da8]" />
                        </button>

                        {agentMenuOpen && (
                          <div className="absolute left-0 bottom-9 w-56 rounded-xl border border-[#e3e4f0] dark:border-[#26263d] bg-[#ffffff] dark:bg-[#141422] shadow-xl py-1.5 text-xs z-40">
                            <button
                              type="button"
                              onClick={() => {
                                updateActiveSession((s) => ({ ...s, agent: "build" }));
                                setAgentMenuOpen(false);
                              }}
                              className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                            >
                              <Hammer className="w-3.5 h-3.5 text-[#818cf8]" />
                              <div>
                                <div className="font-medium text-[#141422] dark:text-white">
                                  King Agent
                                </div>
                                <div className="text-[10.5px] text-[#6b6d85] dark:text-[#8b8da8]">
                                  Full-access apps, websites &amp; terminal
                                </div>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateActiveSession((s) => ({ ...s, agent: "plan" }));
                                setAgentMenuOpen(false);
                              }}
                              className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                            >
                              <Compass className="w-3.5 h-3.5 text-[#f472b6]" />
                              <div>
                                <div className="font-medium text-[#141422] dark:text-white">
                                  Plan Agent
                                </div>
                                <div className="text-[10.5px] text-[#6b6d85] dark:text-[#8b8da8]">
                                  Read-only planning &amp; code review
                                </div>
                              </div>
                            </button>
                          </div>
                        )}
                      </div>

                      <span
                        className="h-4 w-px bg-[#e3e4f0] dark:bg-[#26263d]"
                        aria-hidden="true"
                      />

                      {/* Multi-Company Model Selector */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setModelMenuOpen((v) => !v);
                            setAgentMenuOpen(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium text-[#52546a] dark:text-[#b4b6cc] hover:text-[#141422] dark:hover:text-white transition-colors"
                        >
                          <Cpu className="w-3.5 h-3.5 text-[#8b8da8]" />
                          <span className="font-mono text-[11.5px]">{activeSession.model}</span>
                          <span className="text-[10.5px] text-[#8b8da8]">
                            ({activeProviderName})
                          </span>
                          <ChevronDown className="w-3 h-3 text-[#8b8da8]" />
                        </button>

                        {modelMenuOpen && (
                          <div className="absolute left-0 bottom-9 w-72 rounded-xl border border-[#e3e4f0] dark:border-[#26263d] bg-[#ffffff] dark:bg-[#141422] shadow-2xl py-2 text-xs z-40 max-h-80 overflow-y-auto">
                            {providers.map((prov) => (
                              <div key={prov.id} className="mb-1.5 last:mb-0">
                                <div className="px-3 py-1 flex items-center justify-between text-[10.5px] font-medium text-[#8b8da8]">
                                  <span>{prov.name}</span>
                                  {prov.configured ? (
                                    <span className="inline-flex items-center gap-1 text-[#34d399]">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Ready
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setModelMenuOpen(false);
                                        setProviderModalOpen(true);
                                      }}
                                      className="text-[#7c5cff] hover:underline"
                                    >
                                      Add API
                                    </button>
                                  )}
                                </div>
                                {prov.defaultModels.map((m) => {
                                  const isSelected =
                                    activeSession.provider === prov.id &&
                                    activeSession.model === m;
                                  return (
                                    <button
                                      key={`${prov.id}:${m}`}
                                      type="button"
                                      onClick={() => {
                                        if (!prov.configured && prov.id !== "gemini") {
                                          setModelMenuOpen(false);
                                          setProviderModalOpen(true);
                                          return;
                                        }
                                        updateActiveSession((s) => ({
                                          ...s,
                                          provider: prov.id,
                                          model: m,
                                        }));
                                        setModelMenuOpen(false);
                                      }}
                                      className={`w-full px-3 py-1.5 text-left font-mono text-[11.5px] flex items-center justify-between hover:bg-black/[0.04] dark:hover:bg-white/[0.05] ${
                                        isSelected
                                          ? "text-[#7c5cff] dark:text-[#a78bfa] font-semibold"
                                          : "text-[#141422] dark:text-[#e4e5f2]"
                                      }`}
                                    >
                                      <span className="truncate">{m}</span>
                                      {isSelected && <span className="text-[10px]">Active</span>}
                                    </button>
                                  );
                                })}
                              </div>
                            ))}

                            <div className="mt-1.5 pt-1.5 border-t border-[#e3e4f0] dark:border-[#222235] px-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setModelMenuOpen(false);
                                  setProviderModalOpen(true);
                                }}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#7c5cff]/12 text-[#7c5cff] dark:text-[#a78bfa] font-medium hover:bg-[#7c5cff]/20 transition-colors"
                              >
                                <Server className="w-3.5 h-3.5" />
                                Connect Any Company API...
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {attachedPaths.length > 0 && (
                        <>
                          <span
                            className="h-4 w-px bg-[#e3e4f0] dark:bg-[#26263d]"
                            aria-hidden="true"
                          />
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#7c5cff] dark:text-[#a78bfa]">
                            {attachedPaths.map((p) => (
                              <span key={p} className="inline-flex items-center gap-1">
                                <span>@{p.split("/").pop()}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAttachedPaths((prev) => prev.filter((item) => item !== p))
                                  }
                                  aria-label={`Remove ${p}`}
                                  className="hover:text-[#ef4444]"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Textarea */}
                    <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Tab" && !e.shiftKey && prompt.trim() === "") {
                          e.preventDefault();
                          toggleAgentMode();
                          return;
                        }
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleSendPrompt();
                        }
                      }}
                      rows={2}
                      placeholder={
                        activeSession.agent === "plan"
                          ? "Describe what you want to explore or plan..."
                          : "Describe what you want to build..."
                      }
                      className="w-full px-4 py-2 bg-transparent text-sm text-[#141422] dark:text-white placeholder:text-[#8b8da8] dark:placeholder:text-[#6f728d] focus:outline-none resize-none"
                    />

                    {/* Composer Bottom Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3 pt-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setAttachMenuOpen((v) => !v);
                            setToolsMenuOpen(false);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                            attachedPaths.length > 0 || attachMenuOpen
                              ? "border-[#7c5cff]/50 bg-[#7c5cff]/14 text-[#7c5cff] dark:text-[#a78bfa]"
                              : "border-[#e3e4f0] dark:border-[#242438] bg-[#f7f8fc] dark:bg-[#161626] text-[#52546a] dark:text-[#b4b6cc] hover:text-[#141422] dark:hover:text-white"
                          }`}
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          Attach
                        </button>

                        <button
                          type="button"
                          onClick={() => setWebSearch((v) => !v)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                            webSearch
                              ? "border-[#7c5cff]/60 bg-[#7c5cff]/16 text-[#7c5cff] dark:text-[#a78bfa]"
                              : "border-[#e3e4f0] dark:border-[#242438] bg-[#f7f8fc] dark:bg-[#161626] text-[#52546a] dark:text-[#b4b6cc] hover:text-[#141422] dark:hover:text-white"
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          Web Search
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setToolsMenuOpen((v) => !v);
                            setAttachMenuOpen(false);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                            toolsMenuOpen
                              ? "border-[#7c5cff]/50 bg-[#7c5cff]/14 text-[#7c5cff] dark:text-[#a78bfa]"
                              : "border-[#e3e4f0] dark:border-[#242438] bg-[#f7f8fc] dark:bg-[#161626] text-[#52546a] dark:text-[#b4b6cc] hover:text-[#141422] dark:hover:text-white"
                          }`}
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          Tools
                          <ChevronDown className="w-3 h-3 opacity-75" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleEnhancePrompt}
                          title="Refine prompt"
                          aria-label="Refine prompt"
                          className="w-8 h-8 rounded-full border border-[#e3e4f0] dark:border-[#26263d] bg-[#f7f8fc] dark:bg-[#18182a] flex items-center justify-center text-[#6b6d85] dark:text-[#a78bfa] hover:text-[#141422] dark:hover:text-white hover:border-[#7c5cff]/50 transition-colors shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>

                        {streaming ? (
                          <button
                            type="button"
                            onClick={handleStopStreaming}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl bg-[#dc2626] text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                          >
                            <Square className="w-3.5 h-3.5 fill-current" />
                            Stop
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!prompt.trim()}
                            onClick={() => void handleSendPrompt()}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-[#724dff] to-[#4b7cff] text-white shadow-md shadow-[#6d4aff]/25 disabled:opacity-40 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Send
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </main>

              {/* Slide-in / Split Code Workbench */}
              {inspectorOpen && (
                <section className="w-full lg:w-[46%] max-w-[680px] min-w-0 border-l border-[#e3e4f0] dark:border-[#1f1f32] flex flex-col">
                  <CodeInspector
                    activeTab={inspectorTab}
                    onTabChange={setInspectorTab}
                    activeFile={activeFile}
                    fileLoading={fileLoading}
                    fileError={fileError}
                    onChangeContent={(next) =>
                      setActiveFile((prev) => (prev ? { ...prev, content: next } : null))
                    }
                    onSaveFile={handleSaveActiveFile}
                    onResetFile={() =>
                      setActiveFile((prev) =>
                        prev ? { ...prev, content: prev.originalContent } : null
                      )
                    }
                    savingFile={savingFile}
                    agentMode={activeSession.agent}
                    terminalHistory={terminalHistory}
                    onRunCommand={handleRunCommand}
                    runningCommand={runningCommand}
                    pendingDiffPreview={pendingDiffPreview}
                    onClearPendingDiff={() => setPendingDiffPreview(null)}
                    liveHtmlPreview={liveHtmlPreview}
                    onClearLivePreview={() => setLiveHtmlPreview(null)}
                    onClose={() => setInspectorOpen(false)}
                  />
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create New Project Modal */}
      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreated={async (entryFile) => {
          await refreshTree();
          await openFile(entryFile);
        }}
      />

      {/* Connect Any Company AI API Modal */}
      <ProviderModal
        open={providerModalOpen}
        onClose={() => setProviderModalOpen(false)}
        providers={providers}
        activeProvider={activeSession.provider}
        activeModel={activeSession.model}
        onSelectProviderModel={(provider, model) => {
          updateActiveSession((s) => ({ ...s, provider, model }));
        }}
        onProvidersUpdated={refreshProviders}
      />
    </div>
  );
}
