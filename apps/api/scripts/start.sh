#!/bin/sh
# Production start command: bring the database up to date, then serve the API.
# Railway, Render and most hosts set PORT; it falls back to 8000.
set -e
cd "$(dirname "$0")/.."
# Copies that start together take turns (migrations/env.py). Set RUN_MIGRATIONS=false when
# the host runs "python -m app.migrate" itself, once before each deploy.
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  uv run --no-dev python -m app.migrate
fi
# The API works out the visitor's address itself (VisitorAddressMiddleware). Uvicorn would
# believe any X-Forwarded-For header, which lets people dodge the traffic limits.
# When the host stops this copy, requests get 10 seconds to finish and background jobs 15.
# Hosts usually allow 30 in all.
exec uv run --no-dev uvicorn app.main:app \
  --host 0.0.0.0 --port "${PORT:-8000}" \
  --no-proxy-headers \
  --timeout-graceful-shutdown 10
