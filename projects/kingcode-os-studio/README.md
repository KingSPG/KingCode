# KingCode OS Studio (`Electron + Python`)

A dedicated multi-platform workspace folder for building **Desktop Operating Systems** and **Mobile Operating Systems** using **Electron** and **Python**, pre-configured for `.exe`, `.image`, and `.apk` output targets.

## Folder Structure

- `desktop-windows-exe/` — **NovaOS** (Electron + Python Windows Desktop OS -> `.exe` target via `electron-builder` NSIS/Portable + PyInstaller)
- `desktop-linux-image/` — **AuraOS** (Electron + Python Linux Live OS -> `.image` target via SquashFS / ext4 disk image builder + AppImage)
- `mobile-android-apk/` — **PulseOS** (Python mobile daemon + Electron frame simulator + Capacitor Android -> `.apk` target via Gradle)
- `build_all_targets.py` — Master Python 3.11 validator & multi-target build orchestrator
- `github-ci-build-os.yml` — Cross-platform CI workflow (`.exe`, `.image`, `.apk`) for Windows/Linux/Android runners
- `dist-targets/` — Output directory for compiled targets and build manifests

## Running Locally

Validate all Python OS kernels and inspect toolchain readiness right inside KingCode Terminal:

```bash
python3 projects/kingcode-os-studio/build_all_targets.py
```

Preview any OS shell UI immediately in KingCode by opening:
- `projects/kingcode-os-studio/index.html`
- `projects/kingcode-os-studio/desktop-windows-exe/ui/index.html`
- `projects/kingcode-os-studio/desktop-linux-image/ui/index.html`
- `projects/kingcode-os-studio/mobile-android-apk/ui/index.html`
