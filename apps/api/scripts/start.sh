#!/bin/sh
# Production start command: bring the database up to date, then serve the API.
# Railway, Render and most hosts set PORT; it falls back to 8000.
set -e
cd "$(dirname "$0")/.."
uv run --no-dev alembic upgrade head
exec uv run --no-dev uvicorn app.main:app \
  --host 0.0.0.0 --port "${PORT:-8000}" \
  --proxy-headers --forwarded-allow-ips="*"
