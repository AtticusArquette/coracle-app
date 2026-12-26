# 0001: Stack

Date: 12 Dec 2026. Status: accepted.

## Decision

FastAPI + SQLModel on Postgres, React + TypeScript (Vite) served by Caddy, run with Docker
Compose. pip + venv for Python, npm for the web app. Web only: no native iOS or Android apps.

## Why

- FastAPI checks requests against Python's own types and writes the API docs from them. Metrics and
  health probes are a few lines each.
- SQLModel: one class is both the table and the typed API model.
- Postgres for a multi-user app; SQLite only in tests, so they run in seconds with no container.
- React + TypeScript is my strongest ground. Vite builds it; Caddy serves it and proxies `/api`.
- JWT tokens are stateless and work for the web app and the planned Claude MCP connector alike.
- pip and npm need nothing extra installed. uv or pnpm later if needed.
- Phones use the same web app (responsive; a PWA is optional later).

## Consequences

- v0.1 creates tables at start-up. Before any real data, v0.2 moves to Alembic migrations.
- Hosting: on a private Tailscale network at first. Since 1.1 there is a public copy on Railway.
