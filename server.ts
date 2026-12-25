import "dotenv/config";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const execAsync = promisify(exec);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_ROOT = __dirname;

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  ".aistudio",
  ".next",
  ".turbo",
  "target",
]);

const ALLOWED_GEMINI_MODELS = new Set(["gemini-4-hydrogen", "gemini-helium"]);

type ExternalProviderId =
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "deepseek"
  | "mistral"
  | "xai"
  | "custom";

type ProviderId = "gemini" | ExternalProviderId;

interface ProviderPreset {
  id: ProviderId;
  name: string;
  envVar: string;
  baseUrl: string;
  defaultModels: string[];
  requiresBaseUrl?: boolean;
}

const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: "gemini",
    name: "Google Gemini",
    envVar: "GEMINI_API_KEY",
    baseUrl: "",
    defaultModels: ["gemini-4-hydrogen", "gemini-helium"],
  },
  {
    id: "openai",
    name: "OpenAI",
    envVar: "OPENAI_API_KEY",
    baseUrl: "https://api.openai.com/v1",
    defaultModels: ["gpt-4.1", "gpt-4o", "o3-mini"],
  },
  {
    id: "anthropic",
    name: "Anthropic",
    envVar: "ANTHROPIC_API_KEY",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModels: ["claude-sonnet-4-20250514", "claude-3-7-sonnet-latest"],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    envVar: "OPENROUTER_API_KEY",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModels: ["anthropic/claude-sonnet-4", "openai/gpt-4.1", "deepseek/deepseek-r1"],
  },
  {
    id: "groq",
    name: "Groq",
    envVar: "GROQ_API_KEY",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModels: ["llama-3.3-70b-versatile", "qwen-qwq-32b"],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    envVar: "DEEPSEEK_API_KEY",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModels: ["deepseek-chat", "deepseek-reasoner"],
  },
  {
    id: "mistral",
    name: "Mistral AI",
    envVar: "MISTRAL_API_KEY",
    baseUrl: "https://api.mistral.ai/v1",
    defaultModels: ["codestral-latest", "mistral-large-latest"],
  },
  {
    id: "xai",
    name: "xAI (Grok)",
    envVar: "XAI_API_KEY",
    baseUrl: "https://api.x.ai/v1",
    defaultModels: ["grok-3", "grok-3-mini"],
  },
  {
    id: "custom",
    name: "Custom OpenAI-Compatible",
    envVar: "",
    baseUrl: "",
    defaultModels: [],
    requiresBaseUrl: true,
  },
];

// Server-side in-memory store for external BYOK provider configuration (never persisted to disk or echoed back)
const runtimeProviderKeys = new Map<ExternalProviderId, string>();
const runtimeProviderBaseUrls = new Map<ExternalProviderId, string>();
const runtimeProviderModels = new Map<ExternalProviderId, string[]>();

function validateExternalBaseUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Custom API base URL must use http: or https:");
  }
  const host = parsed.hostname.toLowerCase();
  const isPrivateOrLoopback =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);

  if (isPrivateOrLoopback) {
    throw new Error("Private, loopback, and link-local addresses are not permitted for custom API endpoints.");
  }
  return parsed.toString().replace(/\/+$/, "");
}

function getProviderKey(id: ProviderId): string {
  if (id === "gemini") {
    return process.env.GEMINI_API_KEY ?? "";
  }
  const runtimeKey = runtimeProviderKeys.get(id);
  if (runtimeKey) return runtimeKey;
  const preset = PROVIDER_PRESETS.find((p) => p.id === id);
  return preset?.envVar ? process.env[preset.envVar] ?? "" : "";
}

interface TreeNode {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  children?: TreeNode[];
}

function resolveSafePath(relativePath: string): string | null {
  const cleaned = relativePath.replace(/^\/+/, "");
  const resolved = path.resolve(WORKSPACE_ROOT, cleaned);
  if (
    resolved !== WORKSPACE_ROOT &&
    !resolved.startsWith(WORKSPACE_ROOT + path.sep)
  ) {
    return null;
  }
  const segments = path.relative(WORKSPACE_ROOT, resolved).split(path.sep);
  if (segments.some((seg) => seg === ".git" || seg === "node_modules" || seg.startsWith(".env"))) {
    return null;
  }
  return resolved;
}

async function buildTree(
  dir: string,
  depth = 0,
  maxDepth = 5,
  stats = { files: 0, dirs: 0 }
): Promise<TreeNode[]> {
  if (depth > maxDepth) return [];
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  const sorted = entries
    .filter((entry) => !IGNORED_DIRS.has(entry.name))
    .sort((a, b) => {
      if (a.isDirectory() && !b.isDirectory()) return -1;
      if (!a.isDirectory() && b.isDirectory()) return 1;
      return a.name.localeCompare(b.name);
    });

  const nodes: TreeNode[] = [];
  for (const entry of sorted) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(WORKSPACE_ROOT, fullPath).replace(/\\/g, "/");

    if (entry.isDirectory()) {
      stats.dirs += 1;
      const children = await buildTree(fullPath, depth + 1, maxDepth, stats);
      nodes.push({
        name: entry.name,
        path: relPath,
        type: "directory",
        children,
      });
    } else if (entry.isFile()) {
      stats.files += 1;
      let size = 0;
      try {
        const st = await fs.stat(fullPath);
        size = st.size;
      } catch {
        size = 0;
      }
      nodes.push({
        name: entry.name,
        path: relPath,
        type: "file",
        size,
      });
    }
  }
  return nodes;
}

function collectFilePaths(nodes: TreeNode[], acc: string[] = []): string[] {
  for (const node of nodes) {
    if (node.type === "file") {
      acc.push(node.path);
    } else if (node.children) {
      collectFilePaths(node.children, acc);
    }
  }
  return acc;
}

function flattenPaths(nodes: TreeNode[]): string[] {
  const rank = (p: string) => {
    if (p.startsWith("projects/")) return 0;
    if (p.startsWith("src/")) return 1;
    if (!p.includes("/")) return 2;
    if (p.startsWith("opencode/")) return 4;
    return 3;
  };
  return collectFilePaths(nodes).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the server environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "4mb" }));

  // Open-source Landing & Download Center route
  app.get("/landing", (_req, res) => {
    res.sendFile(path.join(WORKSPACE_ROOT, "public", "landing.html"));
  });

  // Strict allowlisted artifact downloads (prevents path traversal)
  app.get("/api/downloads/auraos-image", async (_req, res) => {
    const filePath = path.join(
      WORKSPACE_ROOT,
      "projects",
      "kingcode-os-studio",
      "desktop-linux-image",
      "dist",
      "AuraOS-Live-x86_64.image"
    );
    try {
      await fs.access(filePath);
      res.download(filePath, "AuraOS-Live-x86_64.image");
    } catch {
      res.status(404).json({
        error: "AuraOS-Live-x86_64.image has not been built yet. Run build_image.py first.",
      });
    }
  });

  app.get("/api/downloads/auraos-rootfs", async (_req, res) => {
    const filePath = path.join(
      WORKSPACE_ROOT,
      "projects",
      "kingcode-os-studio",
      "desktop-linux-image",
      "dist",
      "auraos-rootfs.tar.gz"
    );
    try {
      await fs.access(filePath);
      res.download(filePath, "auraos-rootfs.tar.gz");
    } catch {
      res.status(404).json({
        error: "auraos-rootfs.tar.gz has not been built yet. Run build_image.py first.",
      });
    }
  });

  app.get("/api/downloads/install-script/:target", (req, res) => {
    const target = req.params.target;
    let filename = "";
    let content = "";

    switch (target) {
      case "kingcode":
        filename = "install-kingcode.sh";
        content = [
          "#!/usr/bin/env bash",
          "set -euo pipefail",
          "echo 'Installing KingCode Open-Source Studio...'",
          "npm install",
          "cp -n .env.example .env || true",
          "echo 'Run npm run dev to start KingCode on http://localhost:3000'",
          "",
        ].join("\n");
        break;
      case "novaos":
        filename = "install-novaos-exe.ps1";
        content = [
          "# NovaOS Desktop (.exe) Windows Installer Builder",
          "$ErrorActionPreference = 'Stop'",
          "Set-Location 'projects/kingcode-os-studio/desktop-windows-exe'",
          "npm install",
          "pip install pyinstaller",
          "python scripts/build_exe.py",
          "Write-Host 'Installer built inside projects/kingcode-os-studio/desktop-windows-exe/dist/'",
          "",
        ].join("\n");
        break;
      case "auraos":
        filename = "install-auraos-image.sh";
        content = [
          "#!/usr/bin/env bash",
          "set -euo pipefail",
          "python3 projects/kingcode-os-studio/desktop-linux-image/scripts/build_image.py",
          "echo 'AuraOS disk image ready at projects/kingcode-os-studio/desktop-linux-image/dist/AuraOS-Live-x86_64.image'",
          "",
        ].join("\n");
        break;
      case "pulseos":
        filename = "install-pulseos-apk.sh";
        content = [
          "#!/usr/bin/env bash",
          "set -euo pipefail",
          "cd projects/kingcode-os-studio/mobile-android-apk",
          "npm install",
          "npx cap add android || true",
          "npx cap sync android",
          "python3 scripts/build_apk.py",
          "echo 'Run: adb install -r dist/PulseOS-Mobile-debug.apk'",
          "",
        ].join("\n");
        break;
      default:
        return res.status(404).json({ error: "Unknown installer script target" });
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.send(content);
  });

  // List configured AI providers & models (never exposes secrets)
  app.get("/api/providers", (_req, res) => {
    const providers = PROVIDER_PRESETS.map((preset) => {
      const customModels =
        preset.id !== "gemini" ? runtimeProviderModels.get(preset.id) ?? [] : [];
      const mergedModels = Array.from(new Set([...customModels, ...preset.defaultModels]));
      const customUrl =
        preset.id !== "gemini" ? runtimeProviderBaseUrls.get(preset.id) : undefined;
      return {
        id: preset.id,
        name: preset.name,
        configured: Boolean(getProviderKey(preset.id)),
        defaultModels: mergedModels,
        requiresBaseUrl: Boolean(preset.requiresBaseUrl),
        baseUrl: customUrl || preset.baseUrl,
      };
    });
    res.json({ providers });
  });

  // Configure external AI company API credentials in server memory
  app.post("/api/providers/configure", (req, res) => {
    const { providerId, apiKey, baseUrl, customModel } = req.body ?? {};
    if (providerId === "gemini") {
      return res.status(400).json({
        error: "Built-in Google Gemini uses the platform environment automatically.",
      });
    }

    const preset = PROVIDER_PRESETS.find((p) => p.id === providerId);
    if (!preset || preset.id === "gemini") {
      return res.status(400).json({ error: "Unknown AI provider" });
    }

    const extId = preset.id as ExternalProviderId;

    if (typeof baseUrl === "string" && baseUrl.trim()) {
      try {
        const validated = validateExternalBaseUrl(baseUrl);
        runtimeProviderBaseUrls.set(extId, validated);
      } catch (err) {
        return res.status(400).json({
          error: err instanceof Error ? err.message : "Invalid base URL",
        });
      }
    } else if (extId === "custom" && !runtimeProviderBaseUrls.get(extId)) {
      return res.status(400).json({
        error: "Custom provider requires a valid HTTPS base URL (e.g. https://api.together.xyz/v1).",
      });
    }

    if (typeof apiKey === "string" && apiKey.trim()) {
      runtimeProviderKeys.set(extId, apiKey.trim());
    }

    if (typeof customModel === "string" && customModel.trim()) {
      const existing = runtimeProviderModels.get(extId) ?? [];
      runtimeProviderModels.set(
        extId,
        Array.from(new Set([customModel.trim(), ...existing]))
      );
    }

    res.json({
      ok: true,
      id: extId,
      configured: Boolean(getProviderKey(extId)),
    });
  });

  // Workspace tree & metadata
  app.get("/api/workspace/tree", async (_req, res) => {
    try {
      const stats = { files: 0, dirs: 0 };
      const tree = await buildTree(WORKSPACE_ROOT, 0, 5, stats);

      let opencodeMeta: { name?: string; version?: string; description?: string } | null = null;
      try {
        const raw = await fs.readFile(path.join(WORKSPACE_ROOT, "opencode", "package.json"), "utf8");
        const parsed = JSON.parse(raw);
        opencodeMeta = {
          name: parsed.name,
          version: parsed.version,
          description: parsed.description,
        };
      } catch {
        opencodeMeta = null;
      }

      res.json({
        rootName: path.basename(WORKSPACE_ROOT),
        stats,
        opencodeMeta,
        tree,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Failed to inspect workspace tree",
      });
    }
  });

  // Fast workspace content search
  app.get("/api/workspace/search", async (req, res) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!query || query.length < 2) {
      return res.json({ matches: [] });
    }
    try {
      const tree = await buildTree(WORKSPACE_ROOT, 0, 5);
      const files = flattenPaths(tree).slice(0, 1200);
      const lowerQ = query.toLowerCase();
      const matches: Array<{ path: string; line: number; text: string }> = [];

      for (const rel of files) {
        if (matches.length >= 40) break;
        const safe = resolveSafePath(rel);
        if (!safe) continue;
        try {
          const st = await fs.stat(safe);
          if (st.size > 200_000) continue;
          const text = await fs.readFile(safe, "utf8");
          const lines = text.split("\n");
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].toLowerCase().includes(lowerQ)) {
              matches.push({
                path: rel,
                line: i + 1,
                text: lines[i].trim().slice(0, 140),
              });
              if (matches.length >= 40) break;
            }
          }
        } catch {
          // skip unreadable binary files
        }
      }
      res.json({ matches });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Search failed",
      });
    }
  });

  // Read file
  app.get("/api/workspace/file", async (req, res) => {
    const rel = typeof req.query.path === "string" ? req.query.path : "";
    if (!rel) {
      return res.status(400).json({ error: "Missing file path query parameter" });
    }
    const safe = resolveSafePath(rel);
    if (!safe) {
      return res.status(403).json({ error: "Access denied for requested path" });
    }

    try {
      const st = await fs.stat(safe);
      if (!st.isFile()) {
        return res.status(400).json({ error: "Requested path is not a file" });
      }
      if (st.size > 600_000) {
        return res.status(413).json({
          error: `File exceeds preview limit (${Math.round(st.size / 1024)} KB)`,
        });
      }
      const content = await fs.readFile(safe, "utf8");
      res.json({
        path: path.relative(WORKSPACE_ROOT, safe).replace(/\\/g, "/"),
        content,
        size: st.size,
        modifiedAt: st.mtime.toISOString(),
      });
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : "File not found",
      });
    }
  });

  // Write file
  app.post("/api/workspace/file", async (req, res) => {
    const { path: rel, content } = req.body ?? {};
    if (typeof rel !== "string" || typeof content !== "string") {
      return res.status(400).json({ error: "Expected string path and content" });
    }
    const safe = resolveSafePath(rel);
    if (!safe) {
      return res.status(403).json({ error: "Write access denied for this path" });
    }

    try {
      await fs.mkdir(path.dirname(safe), { recursive: true });
      await fs.writeFile(safe, content, "utf8");
      const st = await fs.stat(safe);
      res.json({
        ok: true,
        path: path.relative(WORKSPACE_ROOT, safe).replace(/\\/g, "/"),
        size: st.size,
        modifiedAt: st.mtime.toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Failed to save file",
      });
    }
  });

  // Create a new project folder or starter template
  app.post("/api/workspace/project", async (req, res) => {
    const { name, template = "react" } = req.body ?? {};
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ error: "Project name is required" });
    }
    const sanitized = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    if (!sanitized) {
      return res.status(400).json({ error: "Invalid project name" });
    }

    const projectRel = `projects/${sanitized}`;
    const safeDir = resolveSafePath(projectRel);
    if (!safeDir) {
      return res.status(403).json({ error: "Invalid project path" });
    }

    try {
      await fs.mkdir(safeDir, { recursive: true });
      let entryFile = `${projectRel}/index.ts`;
      let initialContent = `// ${name.trim()}\nexport function main() {\n  console.log("Hello from ${sanitized}");\n}\n`;

      if (template === "website") {
        entryFile = `${projectRel}/index.html`;
        initialContent = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${name.trim()}</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; padding: 3rem 1.5rem; background: #0b0b14; color: #f4f4fb; }
      .wrap { max-width: 720px; margin: 0 auto; }
      h1 { font-size: 2.25rem; margin-bottom: 0.75rem; }
      p { color: #9ca3af; line-height: 1.6; }
      .btn { display: inline-block; margin-top: 1.25rem; padding: 0.75rem 1.25rem; border-radius: 10px; background: #6d4aff; color: #fff; text-decoration: none; font-weight: 600; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <h1>${name.trim()}</h1>
      <p>Built inside KingCode. Edit this file or ask King Agent to expand it into a multi-page website.</p>
      <a class="btn" href="#start">Get Started</a>
    </div>
  </body>
</html>
`;
      } else if (template === "react") {
        entryFile = `${projectRel}/App.tsx`;
        initialContent = `export function App() {\n  return (\n    <main className="p-6">\n      <h1>${name.trim()}</h1>\n    </main>\n  );\n}\n`;
      } else if (template === "markdown") {
        entryFile = `${projectRel}/README.md`;
        initialContent = `# ${name.trim()}\n\nCreated in KingCode workspace.\n`;
      }

      const safeEntry = resolveSafePath(entryFile);
      if (!safeEntry) {
        return res.status(403).json({ error: "Invalid entry file path" });
      }
      await fs.writeFile(safeEntry, initialContent, "utf8");
      res.json({
        ok: true,
        projectPath: projectRel,
        entryFile,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Failed to create project",
      });
    }
  });

  // Execute workspace command (Build mode)
  app.post("/api/workspace/exec", async (req, res) => {
    const { command, agent } = req.body ?? {};
    if (agent === "plan") {
      return res.status(403).json({
        error: "Command execution is disabled while in Plan Agent mode. Switch to King Agent to run commands.",
      });
    }
    if (typeof command !== "string" || !command.trim()) {
      return res.status(400).json({ error: "Missing command" });
    }

    const trimmed = command.trim();
    const blockedPatterns = [
      /\brm\s+-rf\s+\//i,
      /\bsudo\b/i,
      /\bshutdown\b/i,
      /\breboot\b/i,
      /\bmkfs\b/i,
      /\bdd\s+if=/i,
      /:\(\)\s*\{\s*:\|:\s*&\s*\}/,
    ];
    if (blockedPatterns.some((pattern) => pattern.test(trimmed))) {
      return res.status(403).json({ error: "Blocked unsafe shell command" });
    }

    const started = Date.now();
    try {
      const { stdout, stderr } = await execAsync(trimmed, {
        cwd: WORKSPACE_ROOT,
        timeout: 20000,
        maxBuffer: 1024 * 1024,
        env: { ...process.env, PAGER: "cat" },
      });
      res.json({
        exitCode: 0,
        stdout,
        stderr,
        durationMs: Date.now() - started,
      });
    } catch (err: unknown) {
      const execErr = err as { code?: number; stdout?: string; stderr?: string; message?: string };
      res.json({
        exitCode: typeof execErr.code === "number" ? execErr.code : 1,
        stdout: execErr.stdout ?? "",
        stderr: execErr.stderr ?? execErr.message ?? "Command failed",
        durationMs: Date.now() - started,
      });
    }
  });

  // KingCode Multi-Provider AI Coding Agent (Streaming SSE)
  app.post("/api/agent/chat", async (req, res) => {
    const {
      messages,
      agent = "build",
      provider = "gemini",
      model = "gemini-4-hydrogen",
      activeFile,
      attachedPaths = [],
      webSearch = false,
    } = req.body ?? {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Messages array is required" });
    }

    const chosenAgent = agent === "plan" ? "plan" : "build";
    const preset = PROVIDER_PRESETS.find((p) => p.id === provider) ?? PROVIDER_PRESETS[0];

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const sendEvent = (eventName: string, payload: unknown) => {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const tree = await buildTree(WORKSPACE_ROOT, 0, 5);
      const fileList = flattenPaths(tree).slice(0, 250);

      let activeFileContext = "";
      if (activeFile && typeof activeFile.path === "string" && typeof activeFile.content === "string") {
        const snippet = activeFile.content.slice(0, 24000);
        activeFileContext = `\n\nCurrently open file (${activeFile.path}):\n\`\`\`\n${snippet}\n\`\`\``;
      }

      let attachedContext = "";
      if (Array.isArray(attachedPaths) && attachedPaths.length > 0) {
        const uniquePaths = attachedPaths
          .filter((p): p is string => typeof p === "string")
          .slice(0, 8);
        const loadedBlocks: string[] = [];
        for (const rel of uniquePaths) {
          const safe = resolveSafePath(rel);
          if (!safe) continue;
          try {
            const raw = await fs.readFile(safe, "utf8");
            loadedBlocks.push(`Attached file (${rel}):\n\`\`\`\n${raw.slice(0, 16000)}\n\`\`\``);
          } catch {
            // ignore unreadable attached file
          }
        }
        if (loadedBlocks.length > 0) {
          attachedContext = `\n\n${loadedBlocks.join("\n\n")}`;
        }
      }

      const systemInstruction =
        chosenAgent === "plan"
          ? [
              "You are KingCode in PLAN AGENT mode (read-only exploration and software architecture).",
              "Analyze the workspace, explain code clearly, design scalable architectures, and produce concrete step-by-step plans.",
              "Do NOT output file-write blocks (`<<<FILE:...>>>`) in Plan mode because Plan mode denies file edits by default.",
              "Be concise, technical, and grounded strictly in the workspace files provided.",
              `\nWorkspace files (${fileList.length} shown):\n${fileList.join("\n")}${activeFileContext}${attachedContext}`,
            ].join("\n")
          : [
              "You are KingCode in KING AGENT mode (full-access software, website, and app engineering agent).",
              "Help the user architect, build, debug, and ship multi-file websites, full-stack web apps, and TypeScript/Node.js software in this workspace.",
              "When creating or editing files that the user can apply directly to disk, wrap EACH complete file in this exact marker format (you may output multiple file blocks in one response):",
              "<<<FILE: relative/path/to/file.ext>>>",
              "<complete updated file contents>",
              "<<<END_FILE>>>",
              "For standalone web previews, you can create complete HTML/CSS/JS files (e.g. projects/my-site/index.html) or React/Express modules in src/ and projects/.",
              "Use standard markdown code fences for illustrative snippets that should not overwrite files.",
              `\nWorkspace files (${fileList.length} shown):\n${fileList.join("\n")}${activeFileContext}${attachedContext}`,
            ].join("\n");

      const cleanMessages = messages.map((m: { role?: string; content?: string }) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: m.content ?? "",
      }));

      // 1) Built-in Google Gemini (Interactions API)
      if (preset.id === "gemini") {
        const ai = getAiClient();
        const chosenModel = ALLOWED_GEMINI_MODELS.has(model) ? model : "gemini-4-hydrogen";
        const conversationInput = cleanMessages
          .map((m) => `${m.role === "assistant" ? "Assistant" : "User"}: ${m.content}`)
          .join("\n\n");

        const tools = webSearch ? [{ type: "google_search" as const }] : undefined;

        const stream = await ai.interactions.create({
          model: chosenModel,
          input: conversationInput,
          system_instruction: systemInstruction,
          ...(tools ? { tools } : {}),
          stream: true,
          store: false,
        });

        const sourcesMap = new Map<string, { url: string; title?: string }>();
        for await (const event of stream) {
          if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
            sendEvent("delta", { text: event.delta.text });
          }
          if (event.event_type === "interaction.completed" && event.interaction?.steps) {
            for (const step of event.interaction.steps) {
              if (step.type === "model_output" && Array.isArray(step.content)) {
                for (const block of step.content) {
                  if (block.type === "text" && Array.isArray(block.annotations)) {
                    for (const ann of block.annotations) {
                      if (ann.type === "url_citation" && ann.url && !sourcesMap.has(ann.url)) {
                        sourcesMap.set(ann.url, { url: ann.url, title: ann.title });
                      }
                    }
                  }
                }
              }
            }
          }
        }
        if (sourcesMap.size > 0) {
          sendEvent("sources", { sources: Array.from(sourcesMap.values()) });
        }
        sendEvent("done", { ok: true });
        return res.end();
      }

      // 2) External Company APIs (OpenAI, Anthropic, OpenRouter, Groq, DeepSeek, Mistral, xAI, Custom)
      const extId = preset.id as ExternalProviderId;
      const extKey = getProviderKey(extId);
      if (!extKey) {
        sendEvent("error", {
          error: `${preset.name} API key is not configured yet. Open the Model selector and click "Connect Company API" to enter your key.`,
        });
        return res.end();
      }

      if (extId === "anthropic") {
        const upstream = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": extKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: model || preset.defaultModels[0],
            max_tokens: 8192,
            system: systemInstruction,
            messages: cleanMessages,
            stream: true,
          }),
        });

        if (!upstream.ok || !upstream.body) {
          const errText = await upstream.text().catch(() => "");
          sendEvent("error", {
            error: `Anthropic API error (${upstream.status}): ${errText.slice(0, 300) || upstream.statusText}`,
          });
          return res.end();
        }

        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr || jsonStr === "[DONE]") continue;
            try {
              const parsed = JSON.parse(jsonStr);
              if (parsed.type === "content_block_delta" && parsed.delta?.text) {
                sendEvent("delta", { text: parsed.delta.text });
              }
            } catch {
              // skip partial JSON
            }
          }
        }
        sendEvent("done", { ok: true });
        return res.end();
      }

      // OpenAI & OpenAI-compatible providers
      const baseUrl = runtimeProviderBaseUrls.get(extId) || preset.baseUrl;
      if (!baseUrl) {
        sendEvent("error", {
          error: "Custom provider endpoint URL is missing. Configure it in Model Settings.",
        });
        return res.end();
      }

      const validatedBase = validateExternalBaseUrl(baseUrl);
      const endpoint = validatedBase.endsWith("/chat/completions")
        ? validatedBase
        : `${validatedBase}/chat/completions`;

      const upstream = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${extKey}`,
        },
        body: JSON.stringify({
          model: model || preset.defaultModels[0] || "gpt-4.1",
          stream: true,
          messages: [{ role: "system", content: systemInstruction }, ...cleanMessages],
        }),
      });

      if (!upstream.ok || !upstream.body) {
        const errText = await upstream.text().catch(() => "");
        sendEvent("error", {
          error: `${preset.name} API error (${upstream.status}): ${errText.slice(0, 300) || upstream.statusText}`,
        });
        return res.end();
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const deltaText = parsed.choices?.[0]?.delta?.content;
            if (typeof deltaText === "string" && deltaText.length > 0) {
              sendEvent("delta", { text: deltaText });
            }
          } catch {
            // skip partial JSON
          }
        }
      }

      sendEvent("done", { ok: true });
      return res.end();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Agent request failed";
      sendEvent("error", { error: message });
      return res.end();
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(WORKSPACE_ROOT, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`KingCode server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
