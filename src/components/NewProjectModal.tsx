import { useState } from "react";
import { FolderPlus, X } from "lucide-react";

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (entryFile: string) => Promise<void>;
}

export function NewProjectModal({ open, onClose, onCreated }: NewProjectModalProps) {
  const [name, setName] = useState("");
  const [template, setTemplate] = useState<"website" | "react" | "typescript" | "markdown">(
    "website"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/workspace/project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), template }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create project");
      }
      setName("");
      await onCreated(data.entryFile);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#e3e4f0] dark:border-[#26263d] bg-[#ffffff] dark:bg-[#12121e] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e3e4f0] dark:border-[#222235]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#7c5cff]/15 text-[#7c5cff] flex items-center justify-center">
              <FolderPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#141422] dark:text-white">
                Create new project
              </h2>
              <p className="text-xs text-[#6b6d85] dark:text-[#8b8da8]">
                Creates real files inside <span className="font-mono">projects/</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#8b8da8] hover:text-[#141422] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#141422] dark:text-[#e4e5f2]">
              Project name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. portfolio-site"
              autoFocus
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#d6d7e6] dark:border-[#26263d] bg-[#f7f8fc] dark:bg-[#0d0d17] text-[#141422] dark:text-white placeholder:text-[#8b8da8] focus:outline-none focus:border-[#7c5cff]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#141422] dark:text-[#e4e5f2]">
              Starter template
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "website", label: "Website (HTML)" },
                  { id: "react", label: "React TSX" },
                  { id: "typescript", label: "TypeScript" },
                  { id: "markdown", label: "Markdown" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTemplate(item.id)}
                  className={`py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                    template === item.id
                      ? "border-[#7c5cff] bg-[#7c5cff]/12 text-[#7c5cff] dark:text-[#a78bfa]"
                      : "border-[#e3e4f0] dark:border-[#242438] text-[#6b6d85] dark:text-[#8b8da8] hover:text-[#141422] dark:hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="text-xs text-[#dc2626] dark:text-[#fca5a5]">{error}</div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#d6d7e6] dark:border-[#26263d] text-[#6b6d85] dark:text-[#a0a2bc] hover:text-[#141422] dark:hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || submitting}
              className="px-4 py-2 text-xs font-medium rounded-xl bg-gradient-to-r from-[#724dff] to-[#4b7cff] text-white disabled:opacity-40 hover:opacity-90 transition-opacity"
            >
              {submitting ? "Creating..." : "Create project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
