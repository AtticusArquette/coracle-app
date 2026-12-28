"""Coracle API entry point: `uvicorn app.main:app`.

Routes live under /api (Caddy sends /api/* here and everything else to the React app).
/metrics is outside /api on purpose: Caddy never exposes it, only Prometheus reaches it.
"""

import asyncio
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Response, status
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from starlette.routing import Route

from app import __version__
from app.config import get_settings
from app.db import get_engine, migrate
from app.guardrails import Guard, signup_mode
from app.guests import clean_up_hourly
from app.mcp_server import build_mcp
from app.mcp_server import endpoint as mcp_endpoint
from app.metrics import metrics_response, record_metrics
from app.routers import account, auth, decks, exams, library, review


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    migrate()
    server, web = build_mcp()
    async with server.session_manager.run():
        mcp_endpoint.app = web
        cleaning = asyncio.create_task(clean_up_hourly())
        yield
        cleaning.cancel()
        mcp_endpoint.app = None


app = FastAPI(
    title="Coracle",
    version=__version__,
    lifespan=lifespan,
    docs_url=None,  # our own /api/docs below, with Swagger UI's files served locally
    openapi_url="/api/openapi.json",
    redoc_url=None,
)
app.middleware("http")(record_metrics)
app.add_middleware(Guard)  # added last, so it runs first
app.include_router(auth.router)
app.include_router(decks.router)
app.include_router(review.router)
app.include_router(library.router)
app.include_router(exams.router)
app.include_router(account.router)
app.router.routes.append(Route("/mcp", mcp_endpoint, include_in_schema=False))

# The Docker image copies Swagger UI's files here (see the Dockerfile). Outside Docker the
# folder doesn't exist, and the docs page falls back to the CDN.
DOCS_STATIC = Path(os.environ.get("DOCS_STATIC_DIR", "/srv/docs-static"))
if DOCS_STATIC.is_dir():
    app.mount("/api/docs-static", StaticFiles(directory=DOCS_STATIC), name="docs-static")


@app.get("/api/docs", include_in_schema=False)
def docs() -> HTMLResponse:
    if not DOCS_STATIC.is_dir():
        return get_swagger_ui_html(openapi_url="/api/openapi.json", title="Coracle API")
    return get_swagger_ui_html(
        openapi_url="/api/openapi.json",
        title="Coracle API",
        swagger_js_url="/api/docs-static/swagger-ui-bundle.js",
        swagger_css_url="/api/docs-static/swagger-ui.css",
        swagger_favicon_url="/api/docs-static/favicon-32x32.png",
    )


@app.get("/api/healthz", tags=["health"])
def healthz() -> dict[str, str]:
    # Liveness: the process answers. Never checks the database, or a database blip
    # would get every API container restarted.
    return {"status": "alive"}


@app.get("/api/readyz", tags=["health"])
def readyz(response: Response) -> dict[str, str]:
    # Readiness: can we serve real requests? That needs the database.
    try:
        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:  # any failure means "not ready yet"
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {"status": "database unavailable"}
    return {"status": "ready"}


@app.get("/api/version", tags=["health"])
def version() -> dict[str, str]:
    return {
        "service": "coracle",
        "version": __version__,
        "edition": get_settings().edition,
        "signups": signup_mode(),
    }


@app.get("/metrics", include_in_schema=False)
def metrics() -> Response:
    return metrics_response()
