"""RED metrics, one set for each route: Rate, Errors, Duration per route."""

import time
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Gauge, Histogram, generate_latest
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, col, func, select

from app.db import get_engine
from app.models import Card, utcnow

# "route" is the route TEMPLATE (/api/decks/{deck_id}), never the raw URL: one series per
# route, not one per deck id or per URL a scanner tries (cardinality guard).
REQUESTS = Counter("http_requests_total", "HTTP requests handled", ["method", "route", "status"])
LATENCY = Histogram(
    "http_request_duration_seconds", "Time to handle a request", ["method", "route"]
)
SKIP = {"/metrics"}  # don't count Prometheus scraping us


async def record_metrics(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    start = time.perf_counter()
    status = "500"  # what the client sees if the handler raises
    try:
        response = await call_next(request)
        status = str(response.status_code)
        return response
    finally:
        route = request.scope.get("route")
        path = getattr(route, "path", "unmatched")
        if path not in SKIP:
            REQUESTS.labels(request.method, path, status).inc()
            LATENCY.labels(request.method, path).observe(time.perf_counter() - start)


def _count_due() -> float:
    # Asked at each scrape. NaN ("don't know") if the database is down: /metrics must still
    # answer then, because that is exactly when you want to look at it.
    try:
        with Session(get_engine()) as session:
            due = select(func.count()).where(
                col(Card.due) <= utcnow(), col(Card.suspended).is_(False)
            )
            return float(session.exec(due).one())
    except SQLAlchemyError:
        return float("nan")


DUE = Gauge("coracle_cards_due", "Cards due for review now, across all users")
DUE.set_function(_count_due)


def metrics_response() -> Response:
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)
