"""Phase 11C Live Kubernetes Multi-Pod Verification & Ingress Benchmark Suite."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import statistics
import subprocess
import sys
import time

import httpx
import websockets

BACKEND_DIR = Path(__file__).resolve().parents[1]


async def verify_cross_pod(pod_a_url: str, pod_b_url: str) -> dict:
    async with httpx.AsyncClient(timeout=15.0) as client:
        # 1. Cross-pod Auth
        r_login = await client.post(f"{pod_a_url}/auth/login", json={"email": "fleet@zestflow.local", "password": "FleetDev#2026"})
        assert r_login.status_code == 200
        toks = r_login.json()
        assert (await client.get(f"{pod_b_url}/auth/me", headers={"Authorization": f"Bearer {toks['access_token']}"})).status_code == 200
        r_ref = await client.post(f"{pod_b_url}/auth/refresh", json={"refresh_token": toks["refresh_token"]})
        assert r_ref.status_code == 200
        new_toks = r_ref.json()
        assert (await client.post(f"{pod_a_url}/auth/refresh", json={"refresh_token": toks["refresh_token"]})).status_code == 401
        await client.post(f"{pod_a_url}/auth/logout", headers={"Authorization": f"Bearer {new_toks['access_token']}"}, json={"refresh_token": new_toks["refresh_token"]})
        assert (await client.get(f"{pod_b_url}/auth/me", headers={"Authorization": f"Bearer {new_toks['access_token']}"})).status_code == 401

        # 2. Cross-pod Cache Integrity (order_id isolated)
        ml_payload_a = {"order_id": "K8S-ORD-1", "mode": "AUTO", "food_category": "BIRYANI", "persist": False}
        ml_payload_b = {"order_id": "K8S-ORD-2", "mode": "AUTO", "food_category": "BIRYANI", "persist": False}
        ra = await client.post(f"{pod_a_url}/ml/predict-eta", json=ml_payload_a)
        rb = await client.post(f"{pod_b_url}/ml/predict-eta", json=ml_payload_b)
        assert ra.status_code == 200 and rb.status_code == 200
        assert rb.json()["order_id"] == "K8S-ORD-2"
        assert rb.json()["cache_hit"] is True

        # 3. Duplicate Simulation Prevention + Cross-Pod Lifecycle (Start A -> Pause B -> Resume A -> Cancel B)
        idem_key = f"k8s-idem-{int(time.time())}"
        s1, s2 = await asyncio.gather(
            client.post(f"{pod_a_url}/des/start", json={"scenario_id": "weekday_lunch", "strategy": "BASELINE_B_NEAREST", "speed_multiplier": 0.2, "persist": False}, headers={"Idempotency-Key": idem_key}),
            client.post(f"{pod_b_url}/des/start", json={"scenario_id": "weekday_lunch", "strategy": "BASELINE_B_NEAREST", "speed_multiplier": 0.2, "persist": False}, headers={"Idempotency-Key": idem_key}),
        )
        assert s1.status_code == 200 and s2.status_code == 200
        j1, j2 = s1.json(), s2.json()
        assert j1["run_id"] == j2["run_id"]
        assert j1.get("deduplicated") or j2.get("deduplicated")
        run_id = j1["run_id"]

        st_b = await client.get(f"{pod_b_url}/des/runs/{run_id}/status")
        assert st_b.status_code == 200

        p_b = await client.post(f"{pod_b_url}/des/runs/{run_id}/pause")
        assert p_b.status_code == 200
        assert p_b.json().get("lifecycle_state") == "PAUSED"

        r_a = await client.post(f"{pod_a_url}/des/runs/{run_id}/resume")
        assert r_a.status_code == 200
        assert r_a.json().get("lifecycle_state") == "RUNNING"

        c_b = await client.post(f"{pod_b_url}/des/runs/{run_id}/cancel")
        assert c_b.status_code == 200
        assert c_b.json().get("lifecycle_state") == "CANCELLED"

    return {
        "cross_pod_auth_verified": True,
        "cross_pod_cache_order_isolation_verified": True,
        "duplicate_sim_idempotency_verified": True,
        "cross_pod_lifecycle_pause_resume_cancel_verified": True,
    }


async def bench_ingress(ingress_url: str) -> dict:
    endpoints = [
        ("lightweight_read", "GET", "/health/live", None, 15, 45),
        ("postgres_query", "GET", "/des/runs?limit=10", None, 10, 30),
        ("routing_compute", "POST", "/routing/compute", {"source": {"lat": 17.445, "lon": 78.349}, "destination": {"lat": 17.452, "lon": 78.362}, "algorithm": "A_STAR"}, 5, 15),
        ("ml_inference", "POST", "/ml/predict-eta", {"mode": "AUTO", "food_category": "BIRYANI", "persist": False}, 5, 15),
        ("allocation_preview", "POST", "/allocation/preview", {"riders": [{"rider_id": "R1", "lat": 17.445, "lon": 78.349}], "orders": [{"order_id": "O1", "restaurant_lat": 17.447, "restaurant_lon": 78.351, "customer_lat": 17.452, "customer_lon": 78.362}]}, 5, 15),
        ("batching_preview", "POST", "/batching/preview", {"riders": [{"rider_id": "R1", "lat": 17.445, "lon": 78.349, "capacity": 3}], "orders": [{"order_id": "O1", "pickup_lat": 17.447, "pickup_lon": 78.351, "delivery_lat": 17.452, "delivery_lon": 78.362}], "strategy": "GREEDY_BATCHING"}, 5, 15),
    ]
    api_rows = []
    replica_counts: dict[str, int] = {}
    async with httpx.AsyncClient(base_url=ingress_url, timeout=15.0) as client:
        for _ in range(20):
            hr = await client.get("/health/ready")
            if hr.status_code == 200:
                rid = hr.json().get("replica_id", "unknown")
                replica_counts[rid] = replica_counts.get(rid, 0) + 1

        for name, method, path, body, conc, total in endpoints:
            sem = asyncio.Semaphore(conc)
            lats: list[float] = []
            errs = 0

            async def _one():
                nonlocal errs
                async with sem:
                    t0 = time.perf_counter()
                    try:
                        r = await client.request(method, path, json=body)
                        if r.status_code >= 400:
                            errs += 1
                    except Exception:
                        errs += 1
                    lats.append((time.perf_counter() - t0) * 1000.0)

            t_s = time.perf_counter()
            await asyncio.gather(*(_one() for _ in range(total)))
            dur = max(time.perf_counter() - t_s, 1e-6)
            sl = sorted(lats)
            api_rows.append({
                "category": name,
                "path": path,
                "concurrency": conc,
                "requests": total,
                "rps": round(total / dur, 1),
                "errors": errs,
                "median_ms": round(statistics.median(sl), 3),
                "p95_ms": round(sl[min(len(sl) - 1, int(0.95 * len(sl)))], 3),
            })

        # 50-client sustained WS delivery through Ingress
        ws_url = ingress_url.replace("http", "ws") + "/ws/simulation"
        conns = []
        ws_errs = 0
        t0 = time.perf_counter()
        for _ in range(50):
            try:
                ws = await websockets.connect(ws_url, origin="http://127.0.0.1:8080", open_timeout=5.0)
                await asyncio.wait_for(ws.recv(), timeout=3.0)
                conns.append(ws)
            except Exception:
                ws_errs += 1
        await client.post("/des/start", json={"scenario_id": "small_campus", "strategy": "BASELINE_B_NEAREST", "persist": False})
        async def _recv_one(ws):
            try:
                msg = await asyncio.wait_for(ws.recv(), timeout=4.0)
                return "des_simulation" in msg
            except Exception:
                return False
        got = sum(await asyncio.gather(*(_recv_one(w) for w in conns)))
        for w in conns:
            await w.close()
        ws_elapsed = round((time.perf_counter() - t0) * 1000.0, 2)

    return {
        "ingress_replica_distribution": replica_counts,
        "api_benchmarks": api_rows,
        "ws_sustained_50": {
            "target_clients": 50,
            "connected": len(conns),
            "events_received": got,
            "errors": ws_errs,
            "elapsed_ms": ws_elapsed,
        },
    }


async def main() -> None:
    pod_a = os.getenv("POD_A_URL", "http://127.0.0.1:18001")
    pod_b = os.getenv("POD_B_URL", "http://127.0.0.1:18002")
    ingress = os.getenv("INGRESS_URL", "http://127.0.0.1:8080")
    git_sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=BACKEND_DIR.parent, text=True).strip()
    summary = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "git_sha": git_sha,
        "cross_pod_verification": await verify_cross_pod(pod_a, pod_b),
        "ingress_benchmark": await bench_ingress(ingress),
    }
    out_path = BACKEND_DIR.parent / "docs" / "zestflow3" / "phase11" / "11c" / "results" / "phase11c_summary.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Wrote {out_path}")


if __name__ == "__main__":
    asyncio.run(main())
