#!/usr/bin/env python3
"""
NovaOS Desktop Kernel (Python 3.11)
Runs as the backend OS subsystem for the Electron Desktop Shell via JSON-RPC over stdio.
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import sys
import time
from datetime import datetime, timezone

BOOT_TIME = time.time()

VIRTUAL_FS = {
    "C:/": ["Users", "Program Files", "Windows", "System32"],
    "C:/Users/King/": ["Desktop", "Documents", "Projects"],
    "C:/Users/King/Desktop/": ["NovaOS_Welcome.txt", "Build_Targets.md"],
    "C:/Users/King/Documents/": ["architecture.json", "release_notes.txt"],
    "C:/Users/King/Projects/": ["desktop_app.py", "electron_shell.js"],
}

FILE_CONTENTS = {
    "C:/Users/King/Desktop/NovaOS_Welcome.txt": "Welcome to NovaOS Desktop (Electron + Python Kernel v1.0.0).\nTarget package: NovaOS-Desktop-Setup.exe",
    "C:/Users/King/Desktop/Build_Targets.md": "# NovaOS Build\n- Electron Renderer\n- Python 3.11 Kernel\n- NSIS Windows .exe installer",
    "C:/Users/King/Documents/release_notes.txt": "NovaOS v1.0.0: Window manager, virtual FS, and Python IPC subsystem active.",
}

PROCESSES = [
    {"pid": 100, "name": "nova_kernel.py", "type": "Python Subsystem", "cpu": "1.4%", "mem": "28 MB"},
    {"pid": 204, "name": "electron.exe", "type": "Window Compositor", "cpu": "3.8%", "mem": "118 MB"},
    {"pid": 312, "name": "vfs_daemon", "type": "Filesystem Service", "cpu": "0.3%", "mem": "14 MB"},
    {"pid": 408, "name": "taskbar_shell", "type": "Desktop UI", "cpu": "0.9%", "mem": "42 MB"},
]


def handle_rpc(method: str, params: dict) -> dict:
    if method == "sys.info":
        return {
            "osName": "NovaOS Desktop",
            "version": "1.0.0",
            "targetExtension": ".exe",
            "hostPlatform": platform.platform(),
            "pythonVersion": sys.version.split()[0],
            "uptimeSec": round(time.time() - BOOT_TIME, 2),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    if method == "fs.list":
        folder = str(params.get("path", "C:/Users/King/Desktop/"))
        return {"path": folder, "entries": VIRTUAL_FS.get(folder, [])}
    if method == "fs.read":
        file_path = str(params.get("path", ""))
        return {"path": file_path, "content": FILE_CONTENTS.get(file_path, "")}
    if method == "proc.list":
        return {"processes": PROCESSES}
    if method == "shell.exec":
        cmd = str(params.get("command", "")).strip()
        if cmd == "uname":
            return {"output": f"NovaOS Desktop 1.0.0 x86_64 (Python {sys.version.split()[0]})"}
        if cmd == "ls":
            return {"output": "  ".join(VIRTUAL_FS["C:/Users/King/Desktop/"])}
        if cmd == "ps":
            return {"output": "\n".join(f"{p['pid']}  {p['name']}  ({p['type']})" for p in PROCESSES)}
        if cmd == "help":
            return {"output": "Available commands: help, uname, ls, ps, ver"}
        if cmd == "ver":
            return {"output": "NovaOS Desktop [Version 1.0.0.2026]"}
        return {"output": f"nova-sh: {cmd}: executed via Python kernel"}
    return {"error": f"Unknown RPC method: {method}"}


def run_self_test() -> None:
    info = handle_rpc("sys.info", {})
    procs = handle_rpc("proc.list", {})
    fs_root = handle_rpc("fs.list", {"path": "C:/Users/King/Desktop/"})
    assert info["osName"] == "NovaOS Desktop"
    assert len(procs["processes"]) >= 4
    assert "NovaOS_Welcome.txt" in fs_root["entries"]
    print(json.dumps({"ok": True, "kernel": info, "processCount": len(procs["processes"])}))


def main() -> int:
    parser = argparse.ArgumentParser(description="NovaOS Python Kernel")
    parser.add_argument("--self-test", action="store_true", help="Run kernel verification check")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        return 0

    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
            res = handle_rpc(req.get("method", ""), req.get("params") or {})
            sys.stdout.write(json.dumps({"id": req.get("id"), "result": res}) + "\n")
            sys.stdout.flush()
        except Exception as exc:  # noqa: BLE001
            sys.stdout.write(json.dumps({"id": None, "error": str(exc)}) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
