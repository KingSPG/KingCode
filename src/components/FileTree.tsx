import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FileCode2, Folder, FolderOpen } from "lucide-react";
import type { TreeNode } from "../types/opencode";
import { formatBytes } from "../lib/diff";

interface FileTreeProps {
  tree: TreeNode[];
  activePath: string | null;
  onSelectFile: (path: string) => void;
  loading: boolean;
  searchQuery?: string;
}

function filterTree(nodes: TreeNode[], query: string): TreeNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  const result: TreeNode[] = [];
  for (const node of nodes) {
    if (node.type === "file") {
      if (node.path.toLowerCase().includes(q)) result.push(node);
    } else if (node.children) {
      const filteredChildren = filterTree(node.children, q);
      if (filteredChildren.length > 0 || node.name.toLowerCase().includes(q)) {
        result.push({ ...node, children: filteredChildren });
      }
    }
  }
  return result;
}

export function FileTree({
  tree,
  activePath,
  onSelectFile,
  loading,
  searchQuery = "",
}: FileTreeProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    projects: true,
    src: true,
    opencode: false,
  });

  const visibleTree = useMemo(() => filterTree(tree, searchQuery), [tree, searchQuery]);

  const toggleDir = (dirPath: string) => {
    setExpanded((prev) => ({ ...prev, [dirPath]: !prev[dirPath] }));
  };

  const renderNodes = (nodes: TreeNode[], depth = 0) => {
    return nodes.map((node) => {
      if (node.type === "directory") {
        const isOpen = searchQuery.trim().length > 0 || Boolean(expanded[node.path]);
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() => toggleDir(node.path)}
              style={{ paddingLeft: `${depth * 12 + 6}px` }}
              className="w-full flex items-center gap-1.5 py-1.5 pr-2 text-left text-xs text-[#6b6d85] dark:text-[#989ab3] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.04] rounded-lg transition-colors"
            >
              {isOpen ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-70" />
              )}
              {isOpen ? (
                <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[#7c5cff] dark:text-[#818cf8]" />
              ) : (
                <Folder className="w-3.5 h-3.5 shrink-0 opacity-75" />
              )}
              <span className="truncate font-medium">{node.name}</span>
            </button>
            {isOpen && node.children && <div>{renderNodes(node.children, depth + 1)}</div>}
          </div>
        );
      }

      const isActive = activePath === node.path;
      return (
        <button
          key={node.path}
          type="button"
          onClick={() => onSelectFile(node.path)}
          style={{ paddingLeft: `${depth * 12 + 22}px` }}
          className={`w-full flex items-center justify-between gap-2 py-1.5 pr-2 text-left text-xs rounded-lg transition-colors ${
            isActive
              ? "bg-[#7c5cff]/14 text-[#141422] dark:text-white font-medium"
              : "text-[#6b6d85] dark:text-[#989ab3] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
          }`}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <FileCode2
              className={`w-3.5 h-3.5 shrink-0 ${
                isActive ? "text-[#7c5cff] dark:text-[#818cf8]" : "opacity-60"
              }`}
            />
            <span className="truncate font-mono text-[11.5px]">{node.name}</span>
          </span>
          {node.size !== undefined && (
            <span className="text-[10px] font-mono tabular-nums text-[#8b8da8] dark:text-[#666882] shrink-0">
              {formatBytes(node.size)}
            </span>
          )}
        </button>
      );
    });
  };

  if (loading) {
    return (
      <div className="space-y-1.5 py-2">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-6 rounded-lg bg-[#eaeaf5] dark:bg-white/[0.04] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (visibleTree.length === 0) {
    return (
      <div className="py-3 text-xs text-[#6b6d85] dark:text-[#787a94]">
        No matching workspace files.
      </div>
    );
  }

  return <div className="space-y-0.5">{renderNodes(visibleTree)}</div>;
}
