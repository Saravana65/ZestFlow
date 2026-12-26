"""Structured logging, OpenTelemetry tracing, and Prometheus metrics for ZestFlow 3.0."""

from __future__ import annotations

import json
import logging
import os
import re
import threading
import time
from collections import Counter, defaultdict
from contextlib import nullcontext
from datetime import datetime, timezone
from typing import Any

_REDACT_KEY_RE = re.compile(
    r"(password|secret|token|authorization|api[_-]?key|refresh|cookie|jwt)",
    re.IGNORECASE,
)
_BEARER_RE = re.compile(r"Bearer\s+[A-Za-z0-9\-._~+/]+=*", re.IGNORECASE)

_OTEL_CONFIGURED = False
_OTEL_ENABLED = False
_OTEL_ENDPOINT = ""
_OTEL_SAMPLE_RATIO = 1.0
_OTEL_TRACER: Any = None
_OTEL_LOCK = threading.Lock()


def _redact_value(key: str, value: Any) -> Any:
    if _REDACT_KEY_RE.search(key):
        return "[REDACTED]"
    if isinstance(value, str):
        return _BEARER_RE.sub("Bearer [REDACTED]", value)
    if isinstance(value, dict):
        return {k: _redact_value(str(k), v) for k, v in value.items()}
    if isinstance(value, list):
        return [_redact_value(key, item) for item in value]
    return value


class StructuredJsonFormatter(logging.Formatter):
    """JSON log formatter that strips credentials and injects correlation/trace IDs."""

    _RESERVED = {
        "name",
        "msg",
        "args",
        "levelname",
        "levelno",
        "pathname",
        "filename",
        "module",
        "exc_info",
        "exc_text",
        "stack_info",
        "lineno",
        "funcName",
        "created",
        "msecs",
        "relativeCreated",
        "thread",
        "threadName",
        "processName",
        "process",
        "message",
    }

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.fromtimestamp(record.created, tz=timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": _BEARER_RE.sub("Bearer [REDACTED]", record.getMessage()),
            "replica_id": os.getenv("REPLICA_ID", os.getenv("HOSTNAME", "local")),
        }
        trace_id = getattr(record, "trace_id", None)
        span_id = getattr(record, "span_id", None)
        if not trace_id:
            trace_id, span_id = _current_otel_ids()
        if trace_id:
            payload["trace_id"] = trace_id
        if span_id:
            payload["span_id"] = span_id

        for key, value in record.__dict__.items():
            if key in self._RESERVED or key.startswith("_"):
                continue
            payload[key] = _redact_value(key, value)
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


def _current_otel_ids() -> tuple[str | None, str | None]:
    try:
        from opentelemetry import trace as otel_trace  # type: ignore

        span = otel_trace.get_current_span()
        ctx = span.get_span_context() if span is not None else None
        if ctx is not None and getattr(ctx, "is_valid", False):
            return f"{ctx.trace_id:032x}", f"{ctx.span_id:016x}"
    except Exception:
        pass
    return None, None


def configure_structured_logging(level: str = "INFO") -> None:
    root = logging.getLogger()
    numeric = getattr(logging, level.upper(), logging.INFO)
    root.setLevel(numeric)
    if not root.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(StructuredJsonFormatter())
        root.addHandler(handler)
    else:
        for handler in root.handlers:
            handler.setFormatter(StructuredJsonFormatter())


def configure_otel(
    app: Any = None,
    *,
    enabled: bool = False,
    endpoint: str = "",
    sample_ratio: float = 1.0,
    service_name: str = "zestflow-backend",
) -> dict[str, Any]:
    """Configure OpenTelemetry tracing (OTLP HTTP) when enabled and packages exist."""
    global _OTEL_CONFIGURED, _OTEL_ENABLED, _OTEL_ENDPOINT, _OTEL_SAMPLE_RATIO, _OTEL_TRACER
    with _OTEL_LOCK:
        _OTEL_ENABLED = bool(enabled)
        _OTEL_ENDPOINT = str(endpoint or "").strip()
        _OTEL_SAMPLE_RATIO = max(0.0, min(1.0, float(sample_ratio)))
        if not _OTEL_ENABLED:
            _OTEL_CONFIGURED = False
            _OTEL_TRACER = None
            return {
                "enabled": False,
                "configured": False,
                "endpoint": _OTEL_ENDPOINT,
                "sample_ratio": _OTEL_SAMPLE_RATIO,
            }
        try:
            from opentelemetry import trace  # type: ignore
            from opentelemetry.sdk.resources import Resource  # type: ignore
            from opentelemetry.sdk.trace import TracerProvider  # type: ignore
            from opentelemetry.sdk.trace.export import BatchSpanProcessor  # type: ignore
            from opentelemetry.sdk.trace.sampling import TraceIdRatioBased  # type: ignore

            resource = Resource.create(
                {
                    "service.name": service_name,
                    "service.version": "3.0.0-phase11d",
                    "service.instance.id": os.getenv("REPLICA_ID", os.getenv("HOSTNAME", "local")),
                }
            )
            provider = TracerProvider(
                resource=resource,
                sampler=TraceIdRatioBased(_OTEL_SAMPLE_RATIO),
            )
            if _OTEL_ENDPOINT:
                from opentelemetry.exporter.otlp.proto.http.trace_exporter import (  # type: ignore
                    OTLPSpanExporter,
                )

                exporter = OTLPSpanExporter(endpoint=_OTEL_ENDPOINT)
                provider.add_span_processor(BatchSpanProcessor(exporter))
            trace.set_tracer_provider(provider)
            _OTEL_TRACER = trace.get_tracer(service_name)
            if app is not None:
                try:
                    from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor  # type: ignore

                    if not getattr(app, "_zestflow_otel_instrumented", False):
                        FastAPIInstrumentor.instrument_app(app, tracer_provider=provider)
                        setattr(app, "_zestflow_otel_instrumented", True)
                except Exception:
                    pass
            _OTEL_CONFIGURED = True
        except Exception:
            _OTEL_CONFIGURED = False
            _OTEL_TRACER = None
        return {
            "enabled": _OTEL_ENABLED,
            "configured": _OTEL_CONFIGURED,
            "endpoint": _OTEL_ENDPOINT,
            "sample_ratio": _OTEL_SAMPLE_RATIO,
        }


def get_tracer(name: str = "zestflow.backend") -> Any:
    if _OTEL_CONFIGURED and _OTEL_TRACER is not None:
        return _OTEL_TRACER
    try:
        from opentelemetry import trace  # type: ignore

        if _OTEL_CONFIGURED:
            return trace.get_tracer(name)
    except Exception:
        pass
    return None


def start_span(name: str, attributes: dict[str, Any] | None = None):
    """Return an OTel span context manager when configured, otherwise a no-op context."""
    tracer = get_tracer()
    if tracer is None:
        return nullcontext()
    try:
        return tracer.start_as_current_span(name, attributes=attributes or {})
    except Exception:
        return nullcontext()


def otel_status_dict() -> dict[str, Any]:
    return {
        "enabled": _OTEL_ENABLED,
        "configured": _OTEL_CONFIGURED,
        "endpoint": _OTEL_ENDPOINT,
        "sample_ratio": _OTEL_SAMPLE_RATIO,
    }


def _quantile(sorted_vals: list[float], q: float) -> float:
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return float(sorted_vals[0])
    idx = q * (len(sorted_vals) - 1)
    lo = int(idx)
    hi = min(lo + 1, len(sorted_vals) - 1)
    frac = idx - lo
    return float(sorted_vals[lo] * (1.0 - frac) + sorted_vals[hi] * frac)


class MetricsRegistry:
    """Thread-safe Prometheus-compatible metrics collector for ZestFlow 3.0."""

    _LATENCY_BUCKETS_MS = (5.0, 10.0, 25.0, 50.0, 100.0, 250.0, 500.0, 1000.0, 2500.0, 5000.0)

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.http_requests: Counter[tuple[str, str, int]] = Counter()
        self.http_duration_ms_sum: defaultdict[tuple[str, str], float] = defaultdict(float)
        self.http_duration_ms_count: Counter[tuple[str, str]] = Counter()
        self.http_duration_buckets: defaultdict[tuple[str, str, float], int] = defaultdict(int)
        self.http_recent_durations_ms: list[float] = []
        self.rate_limit_hits: Counter[str] = Counter()
        self.auth_events: Counter[tuple[str, str]] = Counter()
        self.solver_calls: Counter[tuple[str, str]] = Counter()
        self.solver_duration_ms_sum: defaultdict[str, float] = defaultdict(float)
        self.solver_duration_ms_count: Counter[str] = Counter()
        self.ml_predictions_total: Counter[str] = Counter()
        self.ml_duration_ms_sum: defaultdict[str, float] = defaultdict(float)
        self.des_runs_total: Counter[str] = Counter()
        self.des_events_emitted: int = 0
        self.ws_connections_active: int = 0
        self.ws_messages_sent: int = 0
        self.ws_messages_dropped: int = 0
        self.db_queries_total: Counter[str] = Counter()
        self.db_query_errors: int = 0
        self.redis_ops_total: Counter[tuple[str, str]] = Counter()
        self.started_at_epoch: float = time.time()
        self.start_time: float = self.started_at_epoch

    def record_http(self, method: str, path: str, status_code: int, duration_ms: float) -> None:
        dur = max(0.0, float(duration_ms))
        with self._lock:
            self.http_requests[(method, path, int(status_code))] += 1
            self.http_duration_ms_sum[(method, path)] += dur
            self.http_duration_ms_count[(method, path)] += 1
            for bucket in self._LATENCY_BUCKETS_MS:
                if dur <= bucket:
                    self.http_duration_buckets[(method, path, bucket)] += 1
            self.http_duration_buckets[(method, path, float("inf"))] += 1
            self.http_recent_durations_ms.append(dur)
            if len(self.http_recent_durations_ms) > 2000:
                self.http_recent_durations_ms = self.http_recent_durations_ms[-1000:]

    def record_rate_limit(self, scope: str) -> None:
        with self._lock:
            self.rate_limit_hits[scope] += 1

    def record_auth(self, action: str, outcome: str) -> None:
        with self._lock:
            self.auth_events[(action, outcome)] += 1

    def record_solver(self, solver: str, status: str, duration_ms: float) -> None:
        with self._lock:
            self.solver_calls[(solver, status)] += 1
            self.solver_duration_ms_sum[solver] += max(0.0, float(duration_ms))
            self.solver_duration_ms_count[solver] += 1

    def record_ml_prediction(self, model_name: str, duration_ms: float, batch_size: int = 1) -> None:
        with self._lock:
            self.ml_predictions_total[model_name] += max(1, int(batch_size))
            self.ml_duration_ms_sum[model_name] += max(0.0, float(duration_ms))

    def record_des_run(self, status: str, events_emitted: int = 0) -> None:
        with self._lock:
            self.des_runs_total[status] += 1
            self.des_events_emitted += max(0, int(events_emitted))

    def set_ws_connections(self, count: int) -> None:
        with self._lock:
            self.ws_connections_active = max(0, int(count))

    def record_ws_delivery(self, sent: int = 0, dropped: int = 0) -> None:
        with self._lock:
            self.ws_messages_sent += max(0, int(sent))
            self.ws_messages_dropped += max(0, int(dropped))

    def record_db_query(self, backend: str, *, error: bool = False) -> None:
        with self._lock:
            self.db_queries_total[backend] += 1
            if error:
                self.db_query_errors += 1

    def record_redis_op(self, op: str, outcome: str) -> None:
        with self._lock:
            self.redis_ops_total[(op, outcome)] += 1

    def summary_dict(self) -> dict[str, Any]:
        with self._lock:
            total_reqs = sum(self.http_requests.values())
            err_reqs = sum(v for (_, _, code), v in self.http_requests.items() if code >= 500)
            sorted_lat = sorted(self.http_recent_durations_ms)
            p50 = _quantile(sorted_lat, 0.50)
            p95 = _quantile(sorted_lat, 0.95)
            p99 = _quantile(sorted_lat, 0.99)
            return {
                "http_requests_total": total_reqs,
                "http_5xx_total": err_reqs,
                "http_5xx_rate": round((err_reqs / total_reqs) if total_reqs else 0.0, 6),
                "http_latency_ms_p50": round(p50, 3),
                "http_latency_ms_p95": round(p95, 3),
                "http_latency_ms_p99": round(p99, 3),
                "rate_limit_hits_total": sum(self.rate_limit_hits.values()),
                "solver_calls_total": sum(self.solver_calls.values()),
                "ml_predictions_total": sum(self.ml_predictions_total.values()),
                "des_runs_total": sum(self.des_runs_total.values()),
                "ws_connections_active": self.ws_connections_active,
                "ws_messages_sent": self.ws_messages_sent,
                "ws_messages_dropped": self.ws_messages_dropped,
                "db_query_errors": self.db_query_errors,
                "otel": otel_status_dict(),
            }

    def render_prometheus(
        self,
        extra_gauges: dict[str, float | int] | None = None,
        *,
        active_ws_connections: int | None = None,
        db_backend: str | None = None,
        db_healthy: bool | None = None,
    ) -> str:
        lines: list[str] = [
            "# HELP zestflow_http_requests_total Total HTTP requests handled",
            "# TYPE zestflow_http_requests_total counter",
        ]
        with self._lock:
            if active_ws_connections is not None:
                self.ws_connections_active = max(0, int(active_ws_connections))
            for (method, path, status_code), count in sorted(self.http_requests.items()):
                lines.append(
                    f'zestflow_http_requests_total{{method="{method}",path="{path}",status="{status_code}"}} {count}'
                )
            lines.extend(
                [
                    "# HELP zestflow_http_request_duration_ms_bucket HTTP request duration histogram in ms",
                    "# TYPE zestflow_http_request_duration_ms_bucket histogram",
                ]
            )
            for (method, path), total in sorted(self.http_duration_ms_sum.items()):
                cnt = self.http_duration_ms_count[(method, path)]
                for bucket in self._LATENCY_BUCKETS_MS:
                    b_val = self.http_duration_buckets.get((method, path, bucket), 0)
                    lines.append(
                        f'zestflow_http_request_duration_ms_bucket{{method="{method}",path="{path}",le="{bucket}"}} {b_val}'
                    )
                inf_val = self.http_duration_buckets.get((method, path, float("inf")), cnt)
                lines.append(
                    f'zestflow_http_request_duration_ms_bucket{{method="{method}",path="{path}",le="+Inf"}} {inf_val}'
                )
                lines.append(
                    f'zestflow_http_request_duration_ms_sum{{method="{method}",path="{path}"}} {total:.3f}'
                )
                lines.append(
                    f'zestflow_http_request_duration_ms_count{{method="{method}",path="{path}"}} {cnt}'
                )
            lines.extend(
                [
                    "# HELP zestflow_rate_limit_hits_total Total rate limit rejections",
                    "# TYPE zestflow_rate_limit_hits_total counter",
                ]
            )
            for scope, count in sorted(self.rate_limit_hits.items()):
                lines.append(f'zestflow_rate_limit_hits_total{{scope="{scope}"}} {count}')
            lines.extend(
                [
                    "# HELP zestflow_auth_events_total Authentication lifecycle events",
                    "# TYPE zestflow_auth_events_total counter",
                ]
            )
            for (action, outcome), count in sorted(self.auth_events.items()):
                lines.append(
                    f'zestflow_auth_events_total{{action="{action}",outcome="{outcome}"}} {count}'
                )
            lines.extend(
                [
                    "# HELP zestflow_solver_calls_total Optimization solver invocations",
                    "# TYPE zestflow_solver_calls_total counter",
                ]
            )
            for (solver, status), count in sorted(self.solver_calls.items()):
                lines.append(f'zestflow_solver_calls_total{{solver="{solver}",status="{status}"}} {count}')
            for solver, total in sorted(self.solver_duration_ms_sum.items()):
                cnt = self.solver_duration_ms_count[solver]
                lines.append(f'zestflow_solver_duration_ms_sum{{solver="{solver}"}} {total:.3f}')
                lines.append(f'zestflow_solver_duration_ms_count{{solver="{solver}"}} {cnt}')
            lines.extend(
                [
                    "# HELP zestflow_ml_predictions_total ML predictions served",
                    "# TYPE zestflow_ml_predictions_total counter",
                ]
            )
            for model_name, count in sorted(self.ml_predictions_total.items()):
                lines.append(f'zestflow_ml_predictions_total{{model="{model_name}"}} {count}')
            lines.extend(
                [
                    "# HELP zestflow_des_runs_total Discrete-event simulation runs by status",
                    "# TYPE zestflow_des_runs_total counter",
                ]
            )
            for status, count in sorted(self.des_runs_total.items()):
                lines.append(f'zestflow_des_runs_total{{status="{status}"}} {count}')
            lines.append(f"zestflow_des_events_emitted_total {self.des_events_emitted}")
            lines.append(f"zestflow_ws_connections_active {self.ws_connections_active}")
            lines.append(f"zestflow_ws_messages_sent_total {self.ws_messages_sent}")
            lines.append(f"zestflow_ws_messages_dropped_total {self.ws_messages_dropped}")
            for backend, count in sorted(self.db_queries_total.items()):
                lines.append(f'zestflow_db_queries_total{{backend="{backend}"}} {count}')
            lines.append(f"zestflow_db_query_errors_total {self.db_query_errors}")
            for (op, outcome), count in sorted(self.redis_ops_total.items()):
                lines.append(f'zestflow_redis_ops_total{{op="{op}",outcome="{outcome}"}} {count}')
            lines.append(
                f"zestflow_process_uptime_seconds {max(0.0, time.time() - self.started_at_epoch):.3f}"
            )
            if db_backend is not None and db_healthy is not None:
                lines.append(
                    f'zestflow_database_healthy{{backend="{db_backend}"}} {1 if db_healthy else 0}'
                )
            if extra_gauges:
                for name, value in sorted(extra_gauges.items()):
                    lines.append(f"{name} {value}")
        return "\n".join(lines) + "\n"


metrics_registry = MetricsRegistry()
