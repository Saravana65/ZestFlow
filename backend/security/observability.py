"""Structured logging, correlation IDs, redaction, and Prometheus-compatible metrics."""
from __future__ import annotations

from collections import defaultdict
import threading
import time
from typing import Any


SENSITIVE_KEYS = frozenset({"password", "token", "access_token", "refresh_token", "authorization", "x-admin-key", "secret"})


def redact_sensitive_dict(data: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for k, v in data.items():
        if k.lower() in SENSITIVE_KEYS:
            out[k] = "[REDACTED]"
        elif isinstance(v, dict):
            out[k] = redact_sensitive_dict(v)
        else:
            out[k] = v
    return out


class MetricsRegistry:
    """Thread-safe in-process metrics collector formatted for Prometheus exposition."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.http_requests_total: dict[tuple[str, str, int], int] = defaultdict(int)
        self.http_request_duration_ms_sum: dict[str, float] = defaultdict(float)
        self.http_request_duration_count: dict[str, int] = defaultdict(int)
        self.solver_invocations_total: dict[str, int] = defaultdict(int)
        self.ml_inference_latency_ms_sum: float = 0.0
        self.ml_inference_count: int = 0
        self.rate_limit_rejections_total: dict[str, int] = defaultdict(int)
        self.start_time = time.time()

    def record_http(self, method: str, path: str, status_code: int, duration_ms: float) -> None:
        with self._lock:
            self.http_requests_total[(method, path, status_code)] += 1
            self.http_request_duration_ms_sum[path] += duration_ms
            self.http_request_duration_count[path] += 1

    def record_solver(self, solver_name: str) -> None:
        with self._lock:
            self.solver_invocations_total[solver_name] += 1

    def record_ml_latency(self, duration_ms: float) -> None:
        with self._lock:
            self.ml_inference_latency_ms_sum += duration_ms
            self.ml_inference_count += 1

    def record_rate_limit(self, policy_name: str) -> None:
        with self._lock:
            self.rate_limit_rejections_total[policy_name] += 1

    def render_prometheus(self, *, active_ws_connections: int, db_backend: str, db_healthy: bool) -> str:
        lines: list[str] = [
            "# HELP zestflow_uptime_seconds Process uptime in seconds",
            "# TYPE zestflow_uptime_seconds gauge",
            f"zestflow_uptime_seconds {time.time() - self.start_time:.2f}",
            "# HELP zestflow_websocket_connections Active WebSocket connections",
            "# TYPE zestflow_websocket_connections gauge",
            f"zestflow_websocket_connections {active_ws_connections}",
            "# HELP zestflow_db_ready Database readiness status (1=ready, 0=unavailable)",
            "# TYPE zestflow_db_ready gauge",
            f'zestflow_db_ready{{backend="{db_backend}"}} {1 if db_healthy else 0}',
            "# HELP zestflow_http_requests_total Total HTTP requests by method, path, and status",
            "# TYPE zestflow_http_requests_total counter",
        ]
        with self._lock:
            for (method, path, code), count in sorted(self.http_requests_total.items()):
                lines.append(f'zestflow_http_requests_total{{method="{method}",path="{path}",status="{code}"}} {count}')
            lines.append("# HELP zestflow_rate_limit_rejections_total Total HTTP 429 rate limit rejections")
            lines.append("# TYPE zestflow_rate_limit_rejections_total counter")
            for pol, count in sorted(self.rate_limit_rejections_total.items()):
                lines.append(f'zestflow_rate_limit_rejections_total{{policy="{pol}"}} {count}')
            lines.append("# HELP zestflow_solver_invocations_total Solver invocations")
            lines.append("# TYPE zestflow_solver_invocations_total counter")
            for solver, count in sorted(self.solver_invocations_total.items()):
                lines.append(f'zestflow_solver_invocations_total{{solver="{solver}"}} {count}')
            lines.append("# HELP zestflow_ml_inference_count Total ML inference calls")
            lines.append("# TYPE zestflow_ml_inference_count counter")
            lines.append(f"zestflow_ml_inference_count {self.ml_inference_count}")
            lines.append("# HELP zestflow_ml_inference_latency_ms_sum Cumulative ML inference latency in ms")
            lines.append("# TYPE zestflow_ml_inference_latency_ms_sum counter")
            lines.append(f"zestflow_ml_inference_latency_ms_sum {self.ml_inference_latency_ms_sum:.3f}")
        return "\n".join(lines) + "\n"


metrics_registry = MetricsRegistry()
