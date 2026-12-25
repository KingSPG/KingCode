#!/usr/bin/env python3
"""
AuraOS Init & Service Supervisor (Python 3.11)
Manages virtual runlevels, system daemons, and live rootfs metadata for AuraOS (.image).
"""

from __future__ import annotations

import argparse
import json
import sys
import time

BOOT_TS = time.time()

SERVICES = [
    {"unit": "aura-compositor.service", "state": "active", "sub": "running", "desc": "Electron Wayland/X11 Shell"},
    {"unit": "aura-pyinit.service", "state": "active", "sub": "running", "desc": "Python 3.11 Init Supervisor"},
    {"unit": "aura-networkd.service", "state": "active", "sub": "running", "desc": "Network & DHCP Daemon"},
    {"unit": "aura-pkgd.service", "state": "active", "sub": "listening", "desc": "Live SquashFS Package Mount"},
]


def handle_rpc(method: str, params: dict) -> dict:
    if method == "init.status":
        return {
            "distro": "AuraOS Live",
            "version": "1.0.0-lts",
            "targetExtension": ".image",
            "uptimeSec": round(time.time() - BOOT_TS, 2),
            "services": SERVICES,
        }
    if method == "init.toggle":
        unit = params.get("unit")
        for svc in SERVICES:
            if svc["unit"] == unit:
                svc["state"] = "inactive" if svc["state"] == "active" else "active"
                svc["sub"] = "dead" if svc["state"] == "inactive" else "running"
        return {"services": SERVICES}
    return {"error": f"Unknown init method: {method}"}


def run_self_test() -> None:
    res = handle_rpc("init.status", {})
    assert res["distro"] == "AuraOS Live"
    assert len(res["services"]) >= 4
    print(json.dumps({"ok": True, "distro": res["distro"], "serviceCount": len(res["services"])}))


def main() -> int:
    parser = argparse.ArgumentParser(description="AuraOS Python Init Supervisor")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        return 0

    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        req = json.loads(line)
        res = handle_rpc(req.get("method", ""), req.get("params") or {})
        sys.stdout.write(json.dumps({"id": req.get("id"), "result": res}) + "\n")
        sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
