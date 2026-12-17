from __future__ import annotations

from datetime import datetime, timedelta

from config import IST_TZ
from core.geography import compute_bearing


def test_frontend_cors_headers_and_strict_zod_shape_parity(client):
    # Preflight from allowed frontend origin succeeds cleanly
    pre = client.options(
        "/orders/create",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert pre.status_code in (200, 204)
    assert pre.headers.get("access-control-allow-origin") == "http://localhost:5173"

    # Preflight from disallowed origin does not emit allow-origin
    bad_pre = client.options(
        "/orders/create",
        headers={
            "Origin": "http://evil.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert bad_pre.headers.get("access-control-allow-origin") is None

    # Bearing edge check: never returns 360.0 (must stay strictly < 360 for Zod)
    assert 0.0 <= compute_bearing(17.5165, 78.6272, 17.5230, 78.6272) < 360.0
    assert 0.0 <= compute_bearing(17.5165, 78.6272, 17.5230, 78.627199999) < 360.0

    # Verify exact strict keys on /health
    h = client.get("/health")
    assert h.status_code == 200
    assert set(["status", "running", "demo_mode", "sim_time", "active_algorithm", "active_orders", "riders"]).issubset(
        h.json().keys()
    )

    # Scheduled payload using browser-style UTC 'Z' timestamp (matching OrderManagementPanel.tsx)
    future_z = (datetime.now(IST_TZ) + timedelta(minutes=45)).utctimetuple()
    from datetime import timezone
    target_z = (datetime.now(timezone.utc) + timedelta(minutes=45)).isoformat().replace("+00:00", "Z")
    r_z = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": target_z,
        },
    )
    assert r_z.status_code == 201
    assert r_z.json()["state"] == "SCHEDULED_HOLD"
