import type { ProposedFileEdit } from "../types/opencode";

export interface DiffLine {
  type: "context" | "add" | "remove";
  oldLine?: number;
  newLine?: number;
  text: string;
}

/**
 * Computes a clean line-by-line diff using LCS for files up to reasonable preview size.
 */
export function computeLineDiff(before: string, after: string): DiffLine[] {
  const a = before.split("\n");
  const b = after.split("\n");

  if (a.length * b.length > 200_000) {
    // Fast fallback for very large files
    const lines: DiffLine[] = [];
    const max = Math.max(a.length, b.length);
    for (let i = 0; i < max; i++) {
      if (a[i] === b[i]) {
        lines.push({ type: "context", oldLine: i + 1, newLine: i + 1, text: a[i] ?? "" });
      } else {
        if (i < a.length) lines.push({ type: "remove", oldLine: i + 1, text: a[i] });
        if (i < b.length) lines.push({ type: "add", newLine: i + 1, text: b[i] });
      }
    }
    return lines;
  }

  const m = a.length;
  const n = b.length;
  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: "context", oldLine: i + 1, newLine: j + 1, text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: "remove", oldLine: i + 1, text: a[i] });
      i++;
    } else {
      out.push({ type: "add", newLine: j + 1, text: b[j] });
      j++;
    }
  }
  while (i < m) {
    out.push({ type: "remove", oldLine: i + 1, text: a[i] });
    i++;
  }
  while (j < n) {
    out.push({ type: "add", newLine: j + 1, text: b[j] });
    j++;
  }
  return out;
}

export function extractProposedEdits(markdown: string): ProposedFileEdit[] {
  const regex = /<<<FILE:\s*([^\n>]+?)>>>\n([\s\S]*?)<<<END_FILE>>>/g;
  const edits: ProposedFileEdit[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    const filePath = match[1].trim();
    const content = match[2].replace(/\n$/, "");
    if (filePath) {
      edits.push({ path: filePath, content });
    }
  }
  return edits;
}

export function stripProposedEditBlocks(markdown: string): string {
  return markdown
    .replace(/<<<FILE:\s*([^\n>]+?)>>>\n([\s\S]*?)<<<END_FILE>>>/g, "")
    .trim();
}

export function formatBytes(bytes?: number): string {
  if (bytes === undefined) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}
