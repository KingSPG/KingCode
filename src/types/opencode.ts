export type AgentMode = "build" | "plan";

export type ProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "deepseek"
  | "mistral"
  | "xai"
  | "custom";

export type ModelId = string;

export interface ProviderSummary {
  id: ProviderId;
  name: string;
  configured: boolean;
  defaultModels: string[];
  requiresBaseUrl?: boolean;
  baseUrl?: string;
}

export interface TreeNode {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  children?: TreeNode[];
}

export interface WorkspaceFile {
  path: string;
  content: string;
  originalContent: string;
  size: number;
  modifiedAt: string;
}

export interface ProposedFileEdit {
  path: string;
  content: string;
  applied?: boolean;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  agent: AgentMode;
  provider?: ProviderId;
  model: ModelId;
  timestamp: string;
  sources?: GroundedSource[];
  error?: string;
}

export interface SessionRecord {
  id: string;
  title: string;
  agent: AgentMode;
  provider: ProviderId;
  model: ModelId;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface TerminalEntry {
  id: string;
  command: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
  timestamp: string;
}
