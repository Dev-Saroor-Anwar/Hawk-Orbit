#!/bin/sh
# Runs background jobs in a process of their own. Start as many as you need, and set
# JOBS_IN_API=false on the API. They need the same settings as the API.
set -e
cd "$(dirname "$0")/.."
exec uv run --no-dev python -m app.worker
