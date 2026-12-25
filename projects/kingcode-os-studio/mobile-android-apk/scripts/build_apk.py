#!/usr/bin/env python3
"""
Builds PulseOS-Mobile-release.apk via Capacitor + Android Gradle.
Requires Node.js, Java JDK 17+, and Android SDK installed on the build host.
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ANDROID_DIR = ROOT / "android"
DIST_DIR = ROOT / "dist"


def main() -> int:
    npx = shutil.which("npx")
    javac = shutil.which("javac")

    print("[PulseOS .apk Builder]")
    print(f"Project dir : {ROOT}")

    if not npx or not javac:
        print("Android APK build requires Node.js, JDK 17+, and Android SDK/Gradle.")
        print("Use projects/kingcode-os-studio/github-ci-build-os.yml or Android Studio locally.")
        return 1

    if not ANDROID_DIR.exists():
        subprocess.run([npx, "cap", "add", "android"], cwd=ROOT, check=True)
    subprocess.run([npx, "cap", "sync", "android"], cwd=ROOT, check=True)

    gradlew = ANDROID_DIR / ("gradlew.bat" if shutil.which("cmd") else "gradlew")
    subprocess.run([str(gradlew), "assembleDebug"], cwd=ANDROID_DIR, check=True)

    apk_src = ANDROID_DIR / "app" / "build" / "outputs" / "apk" / "debug" / "app-debug.apk"
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    if apk_src.exists():
        dest = DIST_DIR / "PulseOS-Mobile-debug.apk"
        shutil.copy2(apk_src, dest)
        print(f"Generated APK: {dest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
