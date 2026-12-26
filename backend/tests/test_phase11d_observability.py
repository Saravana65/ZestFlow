"""Phase 11D unit & integration tests for observability, metrics, logging, and WS reliability."""

from __future__ import annotations

import asyncio
import json
import logging
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

import main
from security.observability import (
    MetricsRegistry,
    StructuredJsonFormatter,
    configure_otel,
)
from services.websocket_manager import ConnectionManager


def test_structured_json_formatter_redacts_secrets():
    formatter = StructuredJsonFormatter()
    record = logging.LogRecord(
        name="zestflow.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=10,
        msg="Auth header Bearer abc.def.ghi failed",
        args=(),
        exc_info=None,
    )
    record.password = "super-secret-pass"
    record.jwt_token = "tok-12345"
    record.correlation_id = "corr-999"
    parsed = json.loads(formatter.format(record))
    assert parsed["message"] == "Auth header Bearer [REDACTED] failed"
    assert parsed["password"] == "[REDACTED]"
    assert parsed["jwt_token"] == "[REDACTED]"
    assert parsed["correlation_id"] == "corr-999"


def test_metrics_registry_prometheus_and_summary():
    reg = MetricsRegistry()
    reg.record_http("GET", "/des/health", 200, 12.5)
    reg.record_http("POST", "/des/run", 500, 45.0)
    reg.record_solver("ortools", "ok", 18.2)
    reg.record_ml_prediction("xgboost_eta", 3.4, batch_size=10)
    reg.record_des_run("completed", events_emitted=42)
    reg.set_ws_connections(5)
    reg.record_ws_delivery(sent=5, dropped=0)

    summary = reg.summary_dict()
    assert summary["http_requests_total"] == 2
    assert summary["http_5xx_total"] == 1
    assert summary["solver_calls_total"] == 1
    assert summary["ml_predictions_total"] == 10
    assert summary["ws_connections_active"] == 5

    prom = reg.render_prometheus(db_backend="postgresql", db_healthy=True)
    assert 'zestflow_http_requests_total{method="GET",path="/des/health",status="200"} 1' in prom
    assert 'zestflow_http_request_duration_ms_bucket{method="GET",path="/des/health",le="25.0"} 1' in prom
    assert 'zestflow_solver_calls_total{solver="ortools",status="ok"} 1' in prom
    assert 'zestflow_ml_predictions_total{model="xgboost_eta"} 10' in prom
    assert 'zestflow_database_healthy{backend="postgresql"} 1' in prom


def test_otel_configure_disabled_returns_clean_status():
    res = configure_otel(enabled=False, endpoint="http://localhost:4318/v1/traces")
    assert res["enabled"] is False
    assert res["configured"] is False


def test_des_health_reflects_redis_enabled_flag(monkeypatch):
    client = TestClient(main.app)
    h1 = client.get("/des/health")
    assert h1.status_code == 200
    assert h1.json()["redis_enabled"] == main.redis_service.enabled
    assert "observability" in h1.json()

    monkeypatch.setattr(main.redis_service, "enabled", True)
    h2 = client.get("/des/health")
    assert h2.status_code == 200
    assert h2.json()["redis_enabled"] is True


def test_metrics_endpoint_accepts_scrape_token_and_rejects_anon(monkeypatch):
    client = TestClient(main.app)
    r_unauth = client.get("/metrics")
    assert r_unauth.status_code == 401

    from dataclasses import replace
    monkeypatch.setattr(main, "settings", replace(main.settings, prometheus_scrape_token="zf-scrape-secret"))
    r_bad = client.get("/metrics", headers={"X-Scrape-Token": "wrong"})
    assert r_bad.status_code == 401

    r_ok = client.get("/metrics", headers={"X-Scrape-Token": "zf-scrape-secret"})
    assert r_ok.status_code == 200
    assert "zestflow_http_requests_total" in r_ok.text
    assert "zestflow_process_uptime_seconds" in r_ok.text


class _FakeWS:
    def __init__(self, delay_s: float = 0.0, fail: bool = False) -> None:
        self.delay_s = delay_s
        self.fail = fail
        self.messages: list[dict] = []
        self.closed = False

    async def accept(self) -> None:
        return None

    async def send_json(self, payload: dict) -> None:
        if self.fail:
            raise RuntimeError("broken pipe")
        if self.delay_s > 0:
            await asyncio.sleep(self.delay_s)
        self.messages.append(payload)

    async def close(self, code: int = 1000) -> None:
        self.closed = True


@pytest.mark.asyncio
async def test_websocket_sustained_multi_event_and_slow_client_isolation():
    mgr = ConnectionManager(send_timeout_seconds=0.1, max_connections=100)
    healthy = [_FakeWS() for _ in range(25)]
    slow = _FakeWS(delay_s=0.35)

    for ws in healthy:
        assert await mgr.connect(ws) is True
    assert await mgr.connect(slow) is True

    for seq in range(1, 11):
        await mgr.broadcast({"seq_test": seq, "type": "tick"})

    for ws in healthy:
        assert [m["seq_test"] for m in ws.messages] == list(range(1, 11))

    assert mgr.evicted_slow_clients >= 1
    assert len(mgr.active_connections) == 25
    replay = mgr.get_recent_events(since_seq=5)
    assert len(replay) == 5
    assert [item["payload"]["seq_test"] for item in replay] == [6, 7, 8, 9, 10]
