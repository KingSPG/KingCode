<div align="center">

<a href="./public/landing.html">
  <img src="./public/assets/kingcode-hero-banner.svg" alt="KingCode Open-Source AI Software Studio and Multi-OS Platform Banner" width="100%" />
</a>

<br />

<h1>KingCode — Open-Source AI Software &amp; Multi-OS Studio</h1>

<p>
  <strong>Build websites, full-stack applications, and Electron + Python operating systems from one unified workbench.</strong>
</p>

<p>
  <a href="#install-center"><strong>Install Software</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="./public/landing.html"><strong>Interactive Landing Page</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#ai-providers"><strong>Connect Any AI API</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#architecture"><strong>Architecture</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="./LICENSE"><strong>MIT License</strong></a>
</p>

<p>
  <code>MIT Open Source</code> &nbsp;&middot;&nbsp; <code>Node.js 22 + React 19</code> &nbsp;&middot;&nbsp; <code>Python 3.11 + Electron 35</code> &nbsp;&middot;&nbsp; <code>.exe / .image / .apk Ready</code>
</p>

</div>

---

## Why KingCode?

KingCode is an open-source AI engineering studio built for developers who want full control over both **AI model selection** and **code ownership**. Inspect real repository files, stream architecture plans in **Plan Agent** mode, apply multi-file builds in **King Agent** mode, preview live HTML/CSS/JS interfaces, and package Electron + Python operating systems.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01. Multi-Company AI Engine</h3>
      <p>
        Switch freely between built-in <strong>Google Gemini</strong> and external APIs from <strong>OpenAI, Anthropic, OpenRouter, Groq, DeepSeek, Mistral AI, xAI (Grok)</strong>, or any custom HTTPS OpenAI-compatible provider. External keys stay strictly in server memory.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>02. Full-Stack Live Workbench</h3>
      <p>
        Browse project trees, edit code with unified line diffs, apply multiple generated files in one click (<strong>Apply All</strong>), run terminal builds, and test responsive UI inside a sandboxed Desktop/Mobile <strong>Preview</strong> pane.
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03. Electron + Python OS Studio</h3>
      <p>
        Includes a dedicated <code>projects/kingcode-os-studio/</code> suite with three complete OS environments: <strong>NovaOS Desktop</strong> (Windows <code>.exe</code>), <strong>AuraOS Live</strong> (Linux <code>.image</code>), and <strong>PulseOS Mobile</strong> (Android <code>.apk</code>).
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>04. Automated Cloud Releases</h3>
      <p>
        Pre-configured with <a href="./.github/workflows/build-kingcode-os.yml">GitHub Actions CI</a> to automatically compile native <code>.exe</code>, <code>.image</code>, and <code>.apk</code> packages on Windows, Ubuntu, and Android runners.
      </p>
    </td>
  </tr>
</table>

---

<h2 id="install-center">Software Download &amp; Install Center</h2>

Choose any component below to install **KingCode Studio** or build/install the **Desktop &amp; Mobile OS** packages directly.

| Software | Platform | Package / Extension | Status in Repo | Install / Download |
| :--- | :--- | :--- | :--- | :--- |
| **KingCode Studio** | Web / Node.js 22 | Web Workbench + Express API | Ready to Run | [`Quick Start CLI`](#install-kingcode-workbench) |
| **NovaOS Desktop** | Windows x64 | `NovaOS-Desktop-Setup.exe` | Source + PyInstaller/NSIS Config | [`Install Guide & Script`](./projects/kingcode-os-studio/desktop-windows-exe/scripts/build_exe.py) |
| **AuraOS Live** | Linux x86_64 | `AuraOS-Live-x86_64.image` | **Built 8 MB ext4 `.image` Included** | [`Download .image`](./projects/kingcode-os-studio/desktop-linux-image/dist/AuraOS-Live-x86_64.image) |
| **PulseOS Mobile** | Android | `PulseOS-Mobile-release.apk` | Source + Capacitor Gradle Config | [`Install Guide & Script`](./projects/kingcode-os-studio/mobile-android-apk/scripts/build_apk.py) |

> **Live Web Landing Page:** When running KingCode locally or on your server, open **`/landing`** (or open `public/landing.html`) to use the graphical **Download & One-Click Installer Portal**.

---

<h3 id="install-kingcode-workbench">1. Install KingCode Web Studio (Local / Self-Hosted)</h3>

```bash
# 1. Clone this repository
git clone https://github.com/<your-username>/kingcode.git
cd kingcode

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Add GEMINI_API_KEY (and optional OPENAI_API_KEY / ANTHROPIC_API_KEY / etc.) inside .env

# 4. Start KingCode on http://localhost:3000
npm run dev
```

<details>
<summary><strong>2. Install &amp; Build NovaOS Desktop (Windows .exe)</strong></summary>

1. Ensure **Node.js 22+**, **Python 3.11+**, and **PyInstaller** (`pip install pyinstaller`) are installed on Windows (or trigger the included GitHub Actions workflow on `windows-latest`).
2. Run:

```powershell
cd projects/kingcode-os-studio/desktop-windows-exe
npm install
pip install pyinstaller
python scripts/build_exe.py
```

The installer **`NovaOS-Desktop-Setup.exe`** will be created inside `projects/kingcode-os-studio/desktop-windows-exe/dist/`.

</details>

<details>
<summary><strong>3. Install &amp; Mount AuraOS Live (Linux .image)</strong></summary>

A verified 8 MB ext4 rootfs image is already generated at:
`projects/kingcode-os-studio/desktop-linux-image/dist/AuraOS-Live-x86_64.image`

To inspect/mount on Linux or rebuild it:

```bash
# Rebuild ext4 / SquashFS live image
python3 projects/kingcode-os-studio/desktop-linux-image/scripts/build_image.py

# Mount and inspect the generated .image locally (Linux)
sudo mkdir -p /mnt/auraos
sudo mount -o loop projects/kingcode-os-studio/desktop-linux-image/dist/AuraOS-Live-x86_64.image /mnt/auraos
ls -la /mnt/auraos/opt/auraos
```

</details>

<details>
<summary><strong>4. Install &amp; Build PulseOS Mobile (Android .apk)</strong></summary>

1. Ensure **Node.js 22+**, **Java JDK 17+**, and the **Android SDK** are installed (or run `.github/workflows/build-kingcode-os.yml`).
2. Build and install onto a connected Android device via ADB:

```bash
cd projects/kingcode-os-studio/mobile-android-apk
npm install
npx cap add android
npx cap sync android
python3 scripts/build_apk.py

# Install APK to your Android phone via USB Debugging
adb install -r dist/PulseOS-Mobile-debug.apk
```

</details>

---

<h2 id="ai-providers">Supported AI Companies &amp; Models</h2>

Configure any provider inside the UI (**Model Selector &rarr; Connect Any Company API...**) or via `.env`:

| Company | Built-in / BYOK | Example Models | Env Variable |
| :--- | :--- | :--- | :--- |
| **Google Gemini** | Built-in | `gemini-4-hydrogen`, `gemini-helium` | `GEMINI_API_KEY` |
| **OpenAI** | BYOK / Server Memory | `gpt-4.1`, `gpt-4o`, `o3-mini` | `OPENAI_API_KEY` |
| **Anthropic** | BYOK / Server Memory | `claude-sonnet-4-20250514`, `claude-3-7-sonnet-latest` | `ANTHROPIC_API_KEY` |
| **OpenRouter** | BYOK / Server Memory | `anthropic/claude-sonnet-4`, `openai/gpt-4.1`, `deepseek/deepseek-r1` | `OPENROUTER_API_KEY` |
| **Groq** | BYOK / Server Memory | `llama-3.3-70b-versatile`, `qwen-qwq-32b` | `GROQ_API_KEY` |
| **DeepSeek** | BYOK / Server Memory | `deepseek-chat`, `deepseek-reasoner` | `DEEPSEEK_API_KEY` |
| **Mistral AI** | BYOK / Server Memory | `codestral-latest`, `mistral-large-latest` | `MISTRAL_API_KEY` |
| **xAI (Grok)** | BYOK / Server Memory | `grok-3`, `grok-3-mini` | `XAI_API_KEY` |
| **Custom Endpoint** | BYOK / HTTPS | Any OpenAI-compatible model ID | Configured in UI |

---

<h2 id="architecture">Repository Architecture</h2>

```text
.
├── README.md                              # Open-source GitHub landing page & install guide
├── LICENSE                                # MIT Open-Source License
├── server.ts                              # Express API, SSE AI router, workspace tools & downloads
├── src/                                   # React 19 + Tailwind CSS v4 KingCode Workbench UI
├── public/
│   ├── landing.html                       # Interactive web landing & download portal (/landing)
│   └── assets/kingcode-hero-banner.svg    # Vector hero graphic for README & landing page
├── .github/workflows/
│   └── build-kingcode-os.yml              # CI pipeline compiling .exe, .image, and .apk artifacts
└── projects/kingcode-os-studio/
    ├── build_all_targets.py               # Master Python 3.11 validator & kernel test runner
    ├── desktop-windows-exe/               # NovaOS Desktop (Electron + Python -> .exe)
    ├── desktop-linux-image/               # AuraOS Live (Electron + Python -> .image)
    └── mobile-android-apk/                # PulseOS Mobile (Electron Sim + Python + Capacitor -> .apk)
```

---

## Contributing & Open-Source Submission

Contributions, bug reports, and new OS or AI provider modules are welcome!

1. **Fork** this repository and create your feature branch: `git checkout -b feat/your-feature`
2. Verify TypeScript & Python checks before opening a PR:
   ```bash
   npm run lint
   npm run build
   python3 projects/kingcode-os-studio/build_all_targets.py
   ```
3. Open a **Pull Request** describing your changes clearly.

<div align="center">
  <br />
  <p>Licensed under the <a href="./LICENSE">MIT License</a> &middot; Built with KingCode Open-Source Studio</p>
</div>
