#!/usr/bin/env python3
"""Upload site files via SFTP (password) when SSH key is unavailable."""
from __future__ import annotations

import stat
import sys
from pathlib import Path, PurePosixPath

import paramiko

ROOT = Path(__file__).resolve().parents[1]
PASS_FILE = ROOT / ".deploy" / "ftp.pass"
HOST = "37.140.192.155"
USER = "u3503779"
REMOTE = "/var/www/u3503779/data/www/tur-vkazan.online"
DIR_MODE = 0o755


FILES = (
    "favicon.ico",
    "favicon_io/favicon.ico",
    "favicon_io/favicon-16x16.png",
    "favicon_io/favicon-32x32.png",
    "favicon_io/favicon-48x48.png",
    "favicon_io/apple-touch-icon.png",
    "favicon_io/android-chrome-192x192.png",
    "favicon_io/android-chrome-512x512.png",
    "favicon_io/site.webmanifest",
    "index.html",
    "main.js",
    "styles.css",
    "styles-additions.css",
)


def ensure_remote_dir(sftp: paramiko.SFTPClient, remote_dir: str) -> None:
    parts: list[str] = []
    for part in PurePosixPath(remote_dir).parts:
        parts.append(part)
        path = "/".join(parts)
        if path in ("", "/"):
            continue
        try:
            sftp.stat(path)
        except OSError:
            sftp.mkdir(path)
        sftp.chmod(path, DIR_MODE)



def main() -> int:
    if not PASS_FILE.is_file():
        print("Missing .deploy/ftp.pass", file=sys.stderr)
        return 1
    password = PASS_FILE.read_text(encoding="utf-8").strip()

    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, port=22, username=USER, password=password, timeout=30)
    sftp = client.open_sftp()

    for name in FILES:
        local = ROOT / name
        if not local.is_file():
            print(f"skip missing {name}")
            continue
        remote = f"{REMOTE}/{name}"
        ensure_remote_dir(sftp, str(PurePosixPath(remote).parent))
        sftp.put(str(local), remote)
        sftp.chmod(remote, stat.S_IRUSR | stat.S_IWUSR | stat.S_IRGRP | stat.S_IROTH)
        print(f"uploaded {name}")

    sftp.close()
    client.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
