interface DocsViewProps {
  opencodeMeta: { name?: string; version?: string; description?: string } | null;
  onOpenFile: (path: string) => void;
  onReturnToWorkspace: () => void;
}

export function DocsView({ opencodeMeta, onOpenFile, onReturnToWorkspace }: DocsViewProps) {
  return (
    <div className="flex-1 overflow-y-auto px-6 py-10">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="border-b border-[#e3e4f0] dark:border-[#222235] pb-6">
          <p className="text-xs font-mono text-[#6b6d85] dark:text-[#8b8da8]">
            KingCode Workspace · {opencodeMeta?.version ? `core v${opencodeMeta.version}` : "ready"}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#141422] dark:text-white">
            KingCode Capabilities &amp; Architecture
          </h1>
          <p className="mt-2 text-sm text-[#6b6d85] dark:text-[#989ab3] leading-relaxed">
            KingCode combines multi-provider AI coding (built-in Gemini plus OpenAI, Anthropic, OpenRouter, Groq, DeepSeek, Mistral, xAI, or custom endpoints) with real file editing, live HTML preview, line diffs, and Node.js terminal builds.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[#141422] dark:text-white">
            What You Can Build Here
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-[#e3e4f0] dark:border-[#242438] bg-[#ffffff] dark:bg-[#12121e]">
              <div className="text-sm font-semibold text-[#7c5cff] dark:text-[#818cf8]">
                Websites &amp; Web Apps
              </div>
              <p className="mt-1.5 text-xs text-[#6b6d85] dark:text-[#989ab3] leading-relaxed">
                Generate multi-file React, TypeScript, Express APIs, or HTML/CSS/JS websites with one-click Apply All and instant sandboxed Live Preview.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#e3e4f0] dark:border-[#242438] bg-[#ffffff] dark:bg-[#12121e]">
              <div className="text-sm font-semibold text-[#34d399]">
                Runtime Boundaries
              </div>
              <p className="mt-1.5 text-xs text-[#6b6d85] dark:text-[#989ab3] leading-relaxed">
                Runs on Node.js 22 Linux container (ephemeral disk, single exposed port 3000). Ideal for web apps &amp; APIs; native Android/iOS/Rust desktop binaries require external SDKs.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[#141422] dark:text-white">
            Workspace Entrypoints
          </h2>
          <div className="divide-y divide-[#e3e4f0] dark:divide-[#222235] border border-[#e3e4f0] dark:border-[#242438] rounded-xl overflow-hidden bg-[#ffffff] dark:bg-[#12121e]">
            {[
              { path: "README.md", desc: "Open-source GitHub landing page, feature matrix, and install center" },
              { path: "public/landing.html", desc: "Interactive Web Landing Page & Software Download Portal (/landing)" },
              { path: "projects/kingcode-os-studio/index.html", desc: "Electron + Python Multi-OS Studio portal (.exe, .image, .apk)" },
              { path: "server.ts", desc: "Multi-provider Express server, workspace APIs, downloads, and SSE streaming" },
              { path: "src/App.tsx", desc: "KingCode workspace layout, composer, and workbench shell" },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  onOpenFile(item.path);
                  onReturnToWorkspace();
                }}
                className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-[#f7f8fc] dark:hover:bg-[#181828] transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-medium text-[#141422] dark:text-white">
                    {item.path}
                  </div>
                  <div className="text-xs text-[#6b6d85] dark:text-[#8b8da8] mt-0.5">
                    {item.desc}
                  </div>
                </div>
                <span className="text-xs font-medium text-[#7c5cff] dark:text-[#818cf8] shrink-0">
                  Open
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
