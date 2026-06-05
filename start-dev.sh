#!/bin/bash
# Локальный сервер: python3 server.py (порт 8000 по умолчанию)
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-8000}"

if command -v lsof >/dev/null 2>&1; then
  OLD_PID="$(lsof -ti:"$PORT" 2>/dev/null || true)"
  if [ -n "$OLD_PID" ]; then
    echo "Порт $PORT занят (PID $OLD_PID) — перезапускаю..."
    kill $OLD_PID 2>/dev/null || kill -9 $OLD_PID 2>/dev/null || true
    sleep 1
  fi
fi

export PORT
exec python3 server.py
