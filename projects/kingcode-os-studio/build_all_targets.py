#!/usr/bin/env python3
"""
KingCode OS Studio — Master Validator & Multi-Target Build Orchestrator
Validates Electron + Python Desktop/Mobile OS projects and checks native
packager toolchains for .exe, .image, and .apk compilation.
"""

from __future__ import annotations

import json
import os
import platform
import py_compile
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

STUDIO_ROOT = Path(__file__).resolve().parent
DIST_DIR = STUDIO_ROOT / "dist-targets"

TARGETS = [
    {
        "id": "novaos-win-exe",
        "name": "NovaOS Desktop",
        "category": "Desktop OS",
        "extension": ".exe",
        "project_dir": STUDIO_ROOT / "desktop-windows-exe",
        "python_entry": "python/nova_kernel.py",
        "electron_entry": "electron/main.js",
        "ui_entry": "ui/index.html",
        "builder_script": "scripts/build_exe.py",
        "required_tools": ["node", "npm"],
        "native_packagers": ["electron-builder", "pyinstaller", "makensis", "wine"],
        "expected_artifact": "NovaOS-Desktop-Setup.exe",
    },
    {
        "id": "auraos-linux-image",
        "name": "AuraOS Live",
        "category": "Desktop OS",
        "extension": ".image",
        "project_dir": STUDIO_ROOT / "desktop-linux-image",
        "python_entry": "python/aura_init.py",
        "electron_entry": "electron/main.js",
        "ui_entry": "ui/index.html",
        "builder_script": "scripts/build_image.py",
        "required_tools": ["node", "npm", "tar"],
        "native_packagers": ["mksquashfs", "mkfs.ext4", "genisoimage", "xorriso"],
        "expected_artifact": "AuraOS-Live-x86_64.image",
    },
    {
        "id": "pulseos-mobile-apk",
        "name": "PulseOS Mobile",
        "category": "Mobile OS",
        "extension": ".apk",
        "project_dir": STUDIO_ROOT / "mobile-android-apk",
        "python_entry": "python/pulse_mobile_daemon.py",
        "electron_entry": "electron/main.js",
        "ui_entry": "ui/index.html",
        "builder_script": "scripts/build_apk.py",
        "required_tools": ["node", "npm"],
        "native_packagers": ["gradle", "javac", "adb", "aapt2"],
        "expected_artifact": "PulseOS-Mobile-release.apk",
    },
]


def check_tool(cmd: str) -> str | None:
    return shutil.which(cmd)


def smoke_test_kernel(py_file: Path) -> dict:
    py_compile.compile(str(py_file), doraise=True)
    proc = subprocess.run(
        [sys.executable, str(py_file), "--self-test"],
        capture_output=True,
        text=True,
        timeout=10,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"Kernel self-test failed for {py_file.name}: {proc.stderr.strip()}")
    return json.loads(proc.stdout.strip())


def main() -> int:
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    report = {
        "studio": "KingCode OS Studio",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "host": {
            "system": platform.system(),
            "release": platform.release(),
            "machine": platform.machine(),
            "python": sys.version.split()[0],
        },
        "targets": [],
    }

    print("=== KingCode OS Studio: Multi-Target Validator ===")
    print(f"Workspace folder: {STUDIO_ROOT}")
    print(f"Host runtime: {platform.system()} {platform.machine()} · Python {sys.version.split()[0]}\n")

    all_ok = True
    for target in TARGETS:
        proj = target["project_dir"]
        py_path = proj / target["python_entry"]
        el_path = proj / target["electron_entry"]
        ui_path = proj / target["ui_entry"]
        build_script = proj / target["builder_script"]

        missing_files = [
            rel
            for rel, p in [
                (target["python_entry"], py_path),
                (target["electron_entry"], el_path),
                (target["ui_entry"], ui_path),
                (target["builder_script"], build_script),
            ]
            if not p.exists()
        ]

        tool_status = {t: bool(check_tool(t)) for t in target["required_tools"]}
        packager_status = {t: bool(check_tool(t)) for t in target["native_packagers"]}
        native_ready = any(packager_status.values())

        kernel_test = None
        kernel_error = None
        if py_path.exists():
            try:
                kernel_test = smoke_test_kernel(py_path)
            except Exception as exc:  # noqa: BLE001
                kernel_error = str(exc)
                all_ok = False
        else:
            all_ok = False

        status = "READY_TO_COMPILE" if (not missing_files and not kernel_error and native_ready) else (
            "SOURCE_VERIFIED_NEEDS_NATIVE_TOOLCHAIN" if (not missing_files and not kernel_error) else "ERROR"
        )

        entry = {
            "id": target["id"],
            "name": target["name"],
            "category": target["category"],
            "targetExtension": target["extension"],
            "expectedArtifact": target["expected_artifact"],
            "projectPath": str(proj.relative_to(STUDIO_ROOT)),
            "status": status,
            "missingFiles": missing_files,
            "kernelTest": kernel_test,
            "kernelError": kernel_error,
            "requiredTools": tool_status,
            "nativePackagers": packager_status,
        }
        report["targets"].append(entry)

        native_summary = ", ".join(
            f"{k}={'yes' if v else 'no'}" for k, v in packager_status.items()
        )
        print(f"[{target['category']}] {target['name']} ({target['extension']})")
        print(f"  Folder   : {entry['projectPath']}/")
        print(f"  Artifact : {target['expected_artifact']}")
        print(f"  Python   : {'PASS' if kernel_test else f'FAIL ({kernel_error})'}")
        print(f"  Native   : {native_summary}")
        print(f"  Status   : {status}\n")

    report_path = DIST_DIR / "build-report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Build readiness report written to: {report_path.relative_to(STUDIO_ROOT)}")
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
