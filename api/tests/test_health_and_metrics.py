"""Probes, version, and the RED metrics."""

from fastapi.testclient import TestClient
from prometheus_client import REGISTRY

from app import __version__


def count(route: str, status: str, method: str = "GET") -> float:
    labels = {"method": method, "route": route, "status": status}
    return REGISTRY.get_sample_value("http_requests_total", labels) or 0.0


def test_probes_and_version(client: TestClient):
    assert client.get("/api/healthz").json() == {"status": "alive"}
    assert client.get("/api/readyz").status_code == 200
    assert client.get("/api/version").json()["version"] == __version__


def test_requests_are_counted_by_route_template(client: TestClient, auth: dict[str, str]):
    before = count("/api/decks/{deck_id}", "404")
    client.get("/api/decks/999", headers=auth)
    client.get("/api/decks/1000", headers=auth)
    # Two different ids, one series: the template, not the URL.
    assert count("/api/decks/{deck_id}", "404") == before + 2


def test_unknown_urls_share_one_label_and_metrics_skips_itself(client: TestClient):
    before_unmatched = count("unmatched", "404")
    before_metrics = count("/metrics", "200")
    client.get("/wp-admin")
    client.get("/.env")
    body = client.get("/metrics").text
    assert count("unmatched", "404") == before_unmatched + 2
    assert count("/metrics", "200") == before_metrics
    assert "http_request_duration_seconds_bucket" in body


def test_docs_page_uses_local_swagger_files(client: TestClient):
    # v0.1.1: no CDN, so /api/docs works offline or where cdn.jsdelivr.net is unreachable.
    html = client.get("/api/docs").text
    assert "/api/docs-static/swagger-ui-bundle.js" in html
    assert "cdn.jsdelivr.net" not in html
    assert client.get("/api/docs-static/swagger-ui-bundle.js").status_code == 200
