# Hawk Orbit API. Build from apps/api:  docker build -t hawk-orbit-api .
FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy

# Install dependencies first so they are cached between code changes.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project

COPY . .
RUN uv sync --locked --no-dev
# Everything is installed, so "uv run" needn't check and compile it again at each start.
ENV UV_NO_SYNC=1

EXPOSE 8000
CMD ["./scripts/start.sh"]
