#!/usr/bin/env python3
"""
Builds NovaOS Desktop (.exe) by freezing the Python kernel with PyInstaller
and packaging the Electron desktop shell via electron-builder (--win).
"""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    pyinstaller = shutil.which("pyinstaller")
    npm = shutil.which("npm")
    npx = shutil.which("npx")

    print("[NovaOS .exe Builder]")
    print(f"Project dir : {ROOT}")

    if not pyinstaller:
        print("Missing 'pyinstaller'. Install with: pip install pyinstaller")
        return 1
    if not npm or not npx:
        print("Missing Node.js/npm/npx for Electron packaging.")
        return 1

    dist_py = ROOT / "dist-py"
    dist_py.mkdir(exist_ok=True)

    subprocess.run(
        [
            pyinstaller,
            "--onefile",
            "--noconsole",
            "--distpath",
            str(dist_py),
            str(ROOT / "python" / "nova_kernel.py"),
        ],
        cwd=ROOT,
        check=True,
    )

    subprocess.run([npx, "electron-builder", "--win", "--x64"], cwd=ROOT, check=True)
    print("Windows .exe package created inside:", ROOT / "dist")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
