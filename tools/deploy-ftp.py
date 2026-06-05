#!/usr/bin/env python3
"""Upload changed site files to tur-vkazan.online via FTP."""
from __future__ import annotations

import ftplib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PASS_FILE = ROOT / ".deploy" / "ftp.pass"
HOST = "37.140.192.155"
USER = "u3503779"
REMOTE_DIRS = (
    "tur-vkazan.online",
    "www/tur-vkazan.online",
    "/var/www/u3503779/data/www/tur-vkazan.online",
)
FILES = (
    "index.html",
    "main.js",
    "styles.css",
    "styles-additions.css",
)


def main() -> int:
    if not PASS_FILE.is_file():
        print("Missing .deploy/ftp.pass", file=sys.stderr)
        return 1
    password = PASS_FILE.read_text(encoding="utf-8").strip()
    ftp = ftplib.FTP()
    ftp.connect(HOST, 21, timeout=60)
    ftp.login(USER, password)

    cwd_ok = False
    for remote in REMOTE_DIRS:
        try:
            ftp.cwd(remote)
            cwd_ok = True
            print(f"cwd: {remote}")
            break
        except ftplib.error_perm:
            continue
    if not cwd_ok:
        print("Could not cwd to site folder", file=sys.stderr)
        ftp.quit()
        return 1

    for name in FILES:
        path = ROOT / name
        if not path.is_file():
            print(f"skip missing {name}")
            continue
        with path.open("rb") as handle:
            ftp.storbinary(f"STOR {name}", handle)
        print(f"uploaded {name}")

    ftp.quit()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
