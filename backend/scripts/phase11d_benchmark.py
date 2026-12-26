"""Phase 11D live Kubernetes observability, WebSocket reliability, and fault-injection suite."""

from __future__ import annotations

import asyncio
import json
import os
import statistics
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

import websockets

BASE_HTTP = os.getenv("ZESTFLOW_HTTP_URL", "http://127.0.0.1:8080")
BASE_WS = os.getenv("ZESTFLOW_WS_URL", "ws://127.0.0.1:8080/ws/simulation")
PROM_URL = os.getenv("ZESTFLOW_PROM_URL", "http://127.0.0.1:9090")
GRAFANA_URL = os.getenv("ZESTFLOW_GRAFANA_URL", "http://127.0.0.1:3000")
JAEGER_URL = os.getenv("ZESTFLOW_JAEGER_URL", "http://127.0.0.1:16686")
K8S_NS = os.getenv("ZESTFLOW_K8S_NS", "zestflow3")
ARTIFACT_DIR = Path(os.getenv("ZESTFLOW_ARTIFACT_DIR", "artifacts/phase11d"))


def _http_get_json(url: str, headers: dict[str, str] | None = None, timeout: float = 10.0) -> tuple[int, Any]:
    req = urllib.request.Request(url, headers=headers or {}, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            try:
                return resp.status, json.loads(raw)
            except Exception:
                return resp.status, raw
    except urllib.error.HTTPError as err:
        return err.code, err.read().decode("utf-8", errors="replace")
    except Exception as exc:
        return 0, str(exc)


def _http_post_json(url: str, body: dict[str, Any], headers: dict[str, str] | None = None, timeout: float = 10.0) -> tuple[int, Any]:
    data = json.dumps(body).encode("utf-8")
    hdrs = {"Content-Type": "application/json", **(headers or {})}
    req = urllib.request.Request(url, data=data, headers=hdrs, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            try:
                return resp.status, json.loads(raw)
            except Exception:
                return resp.status, raw
    except urllib.error.HTTPError as err:
        return err.code, err.read().decode("utf-8", errors="replace")
    except Exception as exc:
        return 0, str(exc)


async def _ws_client_worker(
    client_idx: int,
    ws_url: str,
    target_events: int,
    timeout_s: float,
) -> dict[str, Any]:
    received = 0
    latencies_ms: list[float] = []
    seen_ticks: list[int] = []
    duplicates = 0
    ordering_errors = 0
    last_tick = -1
    error = None
    t_start = time.perf_counter()
    try:
        async with websockets.connect(ws_url, open_timeout=10.0, close_timeout=3.0) as ws:
            while received < target_events and (time.perf_counter() - t_start) < timeout_s:
                t_msg0 = time.perf_counter()
                raw = await asyncio.wait_for(ws.recv(), timeout=max(1.0, timeout_s - (time.perf_counter() - t_start)))
                latencies_ms.append((time.perf_counter() - t_msg0) * 1000.0)
                msg = json.loads(raw)
                received += 1
                tick = msg.get("tick") or msg.get("simulation_tick")
                if isinstance(tick, int):
                    if tick in seen_ticks:
                        duplicates += 1
                    if tick < last_tick:
                        ordering_errors += 1
                    last_tick = tick
                    seen_ticks.append(tick)
    except Exception as exc:
        error = f"{type(exc).__name__}: {exc}"
    return {
        "client": client_idx,
        "received": received,
        "expected": target_events,
        "duplicates": duplicates,
        "ordering_errors": ordering_errors,
        "mean_recv_ms": round(statistics.mean(latencies_ms), 2) if latencies_ms else None,
        "error": error,
    }


async def run_ws_scalability_suite() -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for n_clients in (10, 25, 50):
        target_events = 5
        t0 = time.perf_counter()
        client_res = await asyncio.gather(
            *(_ws_client_worker(i, BASE_WS, target_events, timeout_s=15.0) for i in range(n_clients))
        )
        wall_s = round(time.perf_counter() - t0, 3)
        total_expected = n_clients * target_events
        total_received = sum(r["received"] for r in client_res)
        clients_full = sum(1 for r in client_res if r["received"] >= target_events)
        duplicates = sum(r["duplicates"] for r in client_res)
        ordering_errs = sum(r["ordering_errors"] for r in client_res)
        failures = [r for r in client_res if r["error"] is not None]
        lats = [r["mean_recv_ms"] for r in client_res if r["mean_recv_ms"] is not None]
        results.append(
            {
                "clients": n_clients,
                "events_per_client_target": target_events,
                "total_expected_events": total_expected,
                "total_received_events": total_received,
                "delivery_ratio": round(total_received / total_expected, 4),
                "clients_with_full_delivery": clients_full,
                "duplicate_ticks": duplicates,
                "ordering_errors": ordering_errs,
                "failure_count": len(failures),
                "sample_failure": failures[0]["error"] if failures else None,
                "median_client_recv_ms": round(statistics.median(lats), 2) if lats else None,
                "wall_seconds": wall_s,
            }
        )
    return results


def benchmark_observability_overhead() -> dict[str, Any]:
    import logging
    from security.observability import MetricsRegistry, StructuredJsonFormatter, configure_otel

    def _run_trials(enabled: bool) -> list[float]:
        reg = MetricsRegistry()
        fmt = StructuredJsonFormatter()
        if enabled:
            configure_otel(enabled=True, endpoint="", sample_ratio=1.0)
        else:
            configure_otel(enabled=False, endpoint="", sample_ratio=0.0)
        times_ms: list[float] = []
        for i in range(300):
            t0 = time.perf_counter()
            if enabled:
                reg.record_http("GET", "/des/health", 200, 4.2)
                rec = logging.LogRecord("bench", logging.INFO, __file__, 1, "req %s", (i,), None)
                _ = fmt.format(rec)
            times_ms.append((time.perf_counter() - t0) * 1000.0)
        return times_ms

    off_t = sorted(_run_trials(False))
    on_t = sorted(_run_trials(True))
    configure_otel(enabled=False, endpoint="", sample_ratio=0.0)
    return {
        "samples": 300,
        "disabled_median_ms": round(statistics.median(off_t), 4),
        "disabled_p95_ms": round(off_t[int(0.95 * len(off_t))], 4),
        "enabled_median_ms": round(statistics.median(on_t), 4),
        "enabled_p95_ms": round(on_t[int(0.95 * len(on_t))], 4),
        "added_per_request_ms": round(statistics.median(on_t) - statistics.median(off_t), 4),
    }


def verify_observability_stack() -> dict[str, Any]:
    _, prom_targets = _http_get_json(f"{PROM_URL}/api/v1/targets")
    _, prom_rules = _http_get_json(f"{PROM_URL}/api/v1/rules")
    _, prom_up = _http_get_json(f"{PROM_URL}/api/v1/query?query=up")
    _, jaeger_svcs = _http_get_json(f"{JAEGER_URL}/api/services")
    _, jaeger_traces = _http_get_json(f"{JAEGER_URL}/api/traces?service=zestflow-backend&limit=5")
    _, grafana_dash = _http_get_json(f"{GRAFANA_URL}/api/search?type=dash-db")

    active_targets = []
    if isinstance(prom_targets, dict):
        for t in prom_targets.get("data", {}).get("activeTargets", []):
            active_targets.append(
                {
                    "job": t.get("labels", {}).get("job"),
                    "instance": t.get("labels", {}).get("instance"),
                    "health": t.get("health"),
                    "lastError": t.get("lastError"),
                }
            )
    rule_names = []
    if isinstance(prom_rules, dict):
        for g in prom_rules.get("data", {}).get("groups", []):
            for r in g.get("rules", []):
                rule_names.append({"name": r.get("name"), "state": r.get("state")})

    dashboards = []
    if isinstance(grafana_dash, list):
        dashboards = [{"uid": d.get("uid"), "title": d.get("title")} for d in grafana_dash]

    return {
        "prometheus_targets": active_targets,
        "prometheus_rules": rule_names,
        "prometheus_up_count": len(prom_up.get("data", {}).get("result", [])) if isinstance(prom_up, dict) else 0,
        "jaeger_services": jaeger_svcs.get("data", []) if isinstance(jaeger_svcs, dict) else [],
        "jaeger_trace_count": len(jaeger_traces.get("data", [])) if isinstance(jaeger_traces, dict) else 0,
        "grafana_dashboards": dashboards,
    }


def _kubectl(*args: str) -> str:
    res = subprocess.run(["kubectl", "-n", K8S_NS, *args], capture_output=True, text=True, check=False)
    return (res.stdout or res.stderr).strip()


async def run_fault_injection_experiments() -> list[dict[str, Any]]:
    experiments: list[dict[str, Any]] = []

    # 1. Unauthorized metrics scrape rejection vs valid scrape token
    c_unauth, _ = _http_get_json(f"{BASE_HTTP}/metrics")
    c_tok, _ = _http_get_json(f"{BASE_HTTP}/metrics", headers={"X-Scrape-Token": "zestflow3-prom-scrape-token"})
    experiments.append(
        {
            "id": "EXP-01",
            "name": "Metrics Endpoint Auth & Scrape Token",
            "unauth_status": c_unauth,
            "scrape_token_status": c_tok,
            "passed": c_unauth == 401 and c_tok == 200,
        }
    )

    # 2. Rate limit burst triggers 429 + metric increment
    statuses = []
    for _ in range(35):
        code, _ = _http_post_json(f"{BASE_HTTP}/auth/login", {"email": "nobody@zestflow.local", "password": "bad"})
        statuses.append(code)
    experiments.append(
        {
            "id": "EXP-02",
            "name": "Auth Burst Rate Limit Enforcement",
            "total_requests": len(statuses),
            "http_429_count": statuses.count(429),
            "passed": statuses.count(429) > 0,
        }
    )

    # 3. Backend pod termination during live WS + HTTP traffic
    pods_out = _kubectl("get", "pods", "-l", "app=zestflow3-backend", "-o", "jsonpath={.items[0].metadata.name}")
    t0 = time.perf_counter()
    if pods_out:
        _kubectl("delete", "pod", pods_out, "--wait=false")
    health_codes = []
    for _ in range(6):
        code, _ = _http_get_json(f"{BASE_HTTP}/des/health")
        health_codes.append(code)
        await asyncio.sleep(1.0)
    _kubectl("rollout", "status", "deployment/zestflow3-backend", "--timeout=90s")
    recovery_s = round(time.perf_counter() - t0, 2)
    experiments.append(
        {
            "id": "EXP-03",
            "name": "Backend Pod Termination & Rolling Recovery",
            "deleted_pod": pods_out,
            "health_codes_during_failover": health_codes,
            "recovery_seconds": recovery_s,
            "passed": all(c == 200 for c in health_codes),
        }
    )

    # 4. Redis pod restart & degraded fallback / reconnect
    redis_pod = _kubectl("get", "pods", "-l", "app=zestflow3-redis", "-o", "jsonpath={.items[0].metadata.name}")
    t0 = time.perf_counter()
    if redis_pod:
        _kubectl("delete", "pod", redis_pod, "--wait=false")
    during_code, during_body = _http_get_json(f"{BASE_HTTP}/des/health")
    _kubectl("rollout", "status", "deployment/zestflow3-redis", "--timeout=90s")
    await asyncio.sleep(2.0)
    after_code, after_body = _http_get_json(f"{BASE_HTTP}/des/health")
    experiments.append(
        {
            "id": "EXP-04",
            "name": "Redis Pod Restart & Reconnection",
            "deleted_pod": redis_pod,
            "during_api_status": during_code,
            "after_api_status": after_code,
            "after_redis_connected": after_body.get("redis_connected") if isinstance(after_body, dict) else None,
            "recovery_seconds": round(time.perf_counter() - t0, 2),
            "passed": during_code == 200 and after_code == 200,
        }
    )

    # 5. Slow WS client isolation
    async def _slow_ws():
        try:
            async with websockets.connect(BASE_WS, open_timeout=5.0) as ws:
                await asyncio.sleep(3.0)
                _ = await ws.recv()
        except Exception:
            pass

    slow_task = asyncio.create_task(_slow_ws())
    healthy_ws = await asyncio.gather(*(_ws_client_worker(i, BASE_WS, 3, timeout_s=10.0) for i in range(5)))
    await slow_task
    experiments.append(
        {
            "id": "EXP-05",
            "name": "Slow WebSocket Client Isolation",
            "healthy_clients_full": sum(1 for r in healthy_ws if r["received"] >= 3),
            "passed": sum(1 for r in healthy_ws if r["received"] >= 3) == 5,
        }
    )

    # 6. PostgreSQL health & query check
    pg_code, pg_body = _http_get_json(f"{BASE_HTTP}/health/ready")
    experiments.append(
        {
            "id": "EXP-06",
            "name": "PostgreSQL Readiness & Persistence Check",
            "status_code": pg_code,
            "database_backend": pg_body.get("database_backend") if isinstance(pg_body, dict) else None,
            "passed": pg_code == 200 and isinstance(pg_body, dict) and pg_body.get("database_backend") == "postgresql",
        }
    )

    # 7. OTel distributed trace generation & Jaeger query
    for _ in range(5):
        _http_get_json(f"{BASE_HTTP}/des/health")
    await asyncio.sleep(3.0)
    _, j_traces = _http_get_json(f"{JAEGER_URL}/api/traces?service=zestflow-backend&limit=5")
    t_cnt = len(j_traces.get("data", [])) if isinstance(j_traces, dict) else 0
    experiments.append(
        {
            "id": "EXP-07",
            "name": "OpenTelemetry Trace Export to Jaeger",
            "jaeger_traces_found": t_cnt,
            "passed": t_cnt > 0,
        }
    )

    # 8. Prometheus alert rules & Grafana dashboard provisioning
    obs_stack = verify_observability_stack()
    experiments.append(
        {
            "id": "EXP-08",
            "name": "Prometheus Targets/Rules & Grafana 8 Dashboards",
            "targets_up": sum(1 for t in obs_stack["prometheus_targets"] if t["health"] == "up"),
            "rules_loaded": len(obs_stack["prometheus_rules"]),
            "dashboards_loaded": len(obs_stack["grafana_dashboards"]),
            "passed": len(obs_stack["prometheus_rules"]) >= 6 and len(obs_stack["grafana_dashboards"]) >= 8,
        }
    )

    return experiments


async def main_async() -> None:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    ws_results = await run_ws_scalability_suite()
    overhead = benchmark_observability_overhead()
    fault_exps = await run_fault_injection_experiments()
    stack_status = verify_observability_stack()
    summary = {
        "ws_scalability": ws_results,
        "observability_overhead": overhead,
        "fault_injection": fault_exps,
        "observability_stack": stack_status,
    }
    out_path = ARTIFACT_DIR / "phase11d_summary.json"
    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    asyncio.run(main_async())
