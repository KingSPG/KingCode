#!/usr/bin/env python3
"""
Builds the AuraOS Live rootfs stage and packages it into AuraOS-Live-x86_64.image
using mksquashfs (SquashFS live disk image) when running on a standard Linux host.
"""

from __future__ import annotations

import shutil
import subprocess
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STAGE = ROOT / "rootfs-stage"
DIST = ROOT / "dist"


def prepare_rootfs() -> None:
    if STAGE.exists():
        shutil.rmtree(STAGE)
    for sub in ["opt/auraos/electron", "opt/auraos/ui", "opt/auraos/python", "etc"]:
        (STAGE / sub).mkdir(parents=True, exist_ok=True)

    shutil.copytree(ROOT / "electron", STAGE / "opt/auraos/electron", dirs_exist_ok=True)
    shutil.copytree(ROOT / "ui", STAGE / "opt/auraos/ui", dirs_exist_ok=True)
    shutil.copytree(ROOT / "python", STAGE / "opt/auraos/python", dirs_exist_ok=True)
    (STAGE / "etc" / "aura-release").write_text(
        'NAME="AuraOS Live"\nVERSION="1.0.0"\nARCH="x86_64"\n',
        encoding="utf-8",
    )


def main() -> int:
    DIST.mkdir(parents=True, exist_ok=True)
    prepare_rootfs()

    rootfs_tar = DIST / "auraos-rootfs.tar.gz"
    with tarfile.open(rootfs_tar, "w:gz") as tar:
        tar.add(STAGE, arcname="auraos-rootfs")
    print(f"Prepared rootfs tarball: {rootfs_tar}")

    mksquashfs = shutil.which("mksquashfs")
    mkfs_ext4 = shutil.which("mkfs.ext4") or ("/sbin/mkfs.ext4" if Path("/sbin/mkfs.ext4").exists() else None)
    target_image = DIST / "AuraOS-Live-x86_64.image"

    if mksquashfs:
        subprocess.run(
            [mksquashfs, str(STAGE), str(target_image), "-noappend", "-comp", "xz"],
            check=True,
        )
        print(f"Built live SquashFS disk image: {target_image}")
        return 0

    if mkfs_ext4:
        if target_image.exists():
            target_image.unlink()
        subprocess.run(
            [
                mkfs_ext4,
                "-d",
                str(STAGE),
                "-L",
                "AURAOS_LIVE",
                "-F",
                str(target_image),
                "8M",
            ],
            check=True,
        )
        print(f"Built real ext4 filesystem disk image: {target_image}")
        return 0

    print("Note: Neither 'mksquashfs' nor 'mkfs.ext4' is installed in this container.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
