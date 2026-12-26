"""Phase 11B Multi-Instance, Redis, ML Concurrency, and Sustained WebSocket Benchmark Suite."""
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
import redis.asyncio as aioredis
import websockets

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


async def bench_ml_concurrency(url_a: str) -> dict:
    payload = {
        "mode": "AUTO",
        "road_distance_km": 3.5,
        "rider_to_rest_km": 1.0,
        "baseline_routing_eta_mins": 11.0,
        "estimated_prep_mins": 8.0,
        "traffic_multiplier": 1.1,
        "batch_size": 1,
        "food_category": "BIRYANI",
        "persist": False,
    }
    results = []
    async with httpx.AsyncClient(base_url=url_a, timeout=20.0) as client:
        for conc, total in [(15, 15), (30, 30)]:
            sem = asyncio.Semaphore(conc)
            lats: list[float] = []
            errs = 0

            async def _one():
                nonlocal errs
                async with sem:
                    t0 = time.perf_counter()
                    try:
                        r = await client.post("/ml/predict-eta", json=payload)
                        if r.status_code != 200:
                            errs += 1
                    except Exception:
                        errs += 1
                    lats.append((time.perf_counter() - t0) * 1000.0)

            t_s = time.perf_counter()
            await asyncio.gather(*(_one() for _ in range(total)))
            dur = max(time.perf_counter() - t_s, 1e-6)
            sl = sorted(lats)
            results.append({
                "concurrency": conc,
                "requests": total,
                "errors": errs,
                "rps": round(total / dur, 1),
                "median_ms": round(statistics.median(sl), 3),
                "p95_ms": round(sl[min(len(sl) - 1, int(0.95 * len(sl)))], 3),
            })
    return {"concurrent_ml": results}


async def bench_redis_ops(redis_url: str) -> dict:
    r = aioredis.from_url(redis_url, encoding="utf-8", decode_responses=True)
    await r.ping()
    ops_results = []
    for n_ops in [100, 1000, 10000]:
        t0 = time.perf_counter()
        pipe = r.pipeline()
        for i in range(n_ops):
            pipe.set(f"zf:bench:k:{i % 200}", f"val-{i}", ex=60)
        await pipe.execute()
        set_ms = (time.perf_counter() - t0) * 1000.0

        t1 = time.perf_counter()
        pipe = r.pipeline()
        for i in range(n_ops):
            pipe.get(f"zf:bench:k:{i % 200}")
        await pipe.execute()
        get_ms = (time.perf_counter() - t1) * 1000.0

        ops_results.append({
            "ops": n_ops,
            "pipeline_set_ms": round(set_ms, 2),
            "pipeline_set_ops_per_sec": round(n_ops / max(set_ms / 1000.0, 1e-6), 1),
            "pipeline_get_ms": round(get_ms, 2),
            "pipeline_get_ops_per_sec": round(n_ops / max(get_ms / 1000.0, 1e-6), 1),
        })

    conc_results = []
    for conc in [1, 10, 25, 50]:
        total = max(conc * 10, 50)
        sem = asyncio.Semaphore(conc)
        lats: list[float] = []

        async def _single(i: int):
            async with sem:
                t0 = time.perf_counter()
                await r.set(f"zf:bench:c:{i % 50}", "1", ex=30)
                await r.get(f"zf:bench:c:{i % 50}")
                lats.append((time.perf_counter() - t0) * 1000.0)

        t_s = time.perf_counter()
        await asyncio.gather(*(_single(i) for i in range(total)))
        dur = max(time.perf_counter() - t_s, 1e-6)
        sl = sorted(lats)
        conc_results.append({
            "concurrency": conc,
            "requests": total,
            "rps": round(total / dur, 1),
            "median_ms": round(statistics.median(sl), 3),
            "p95_ms": round(sl[min(len(sl) - 1, int(0.95 * len(sl)))], 3),
        })

    info = await r.info("memory")
    await r.aclose()
    return {
        "pipeline_scaling": ops_results,
        "concurrent_get_set": conc_results,
        "redis_used_memory_human": info.get("used_memory_human"),
    }


async def verify_multi_instance(url_a: str, url_b: str, ws_a: str, ws_b: str) -> dict:
    async with httpx.AsyncClient(timeout=15.0) as client:
        # 1. Cross-replica auth + rotation + logout
        r_login = await client.post(f"{url_a}/auth/login", json={"email": "fleet@zestflow.local", "password": "FleetDev#2026"})
        assert r_login.status_code == 200
        toks = r_login.json()
        r_me_b = await client.get(f"{url_b}/auth/me", headers={"Authorization": f"Bearer {toks['access_token']}"})
        assert r_me_b.status_code == 200
        r_ref_b = await client.post(f"{url_b}/auth/refresh", json={"refresh_token": toks["refresh_token"]})
        assert r_ref_b.status_code == 200
        new_toks = r_ref_b.json()
        r_reuse_a = await client.post(f"{url_a}/auth/refresh", json={"refresh_token": toks["refresh_token"]})
        assert r_reuse_a.status_code == 401
        await client.post(
            f"{url_a}/auth/logout",
            headers={"Authorization": f"Bearer {new_toks['access_token']}"},
            json={"refresh_token": new_toks["refresh_token"]},
        )
        r_after_logout_b = await client.get(f"{url_b}/auth/me", headers={"Authorization": f"Bearer {new_toks['access_token']}"})
        assert r_after_logout_b.status_code == 401

        # 2. Cross-instance simulation coordination (start on A, check status on B)
        r_start = await client.post(
            f"{url_a}/des/start",
            json={"scenario_id": "small_campus", "strategy": "BASELINE_B_NEAREST", "persist": False},
            headers={"Idempotency-Key": f"idem-{int(time.time())}"},
        )
        assert r_start.status_code == 200
        run_id = r_start.json()["run_id"]
        r_status_b = await client.get(f"{url_b}/des/runs/{run_id}/status")
        assert r_status_b.status_code == 200

        # 3. Cross-instance WebSocket Pub/Sub + Sustained Load (10, 25, 50, 100 clients across A & B)
        ws_sustained = []
        for n_clients in [10, 25, 50, 100]:
            half = n_clients // 2
            conns = []
            t0 = time.perf_counter()
            errs = 0
            for idx in range(n_clients):
                target_ws = ws_a if idx < half else ws_b
                try:
                    ws = await websockets.connect(target_ws, origin="http://localhost:5173", open_timeout=5.0)
                    await asyncio.wait_for(ws.recv(), timeout=3.0)
                    conns.append(ws)
                except Exception:
                    errs += 1
            # Trigger cross-replica simulation event on A and check delivery across both A & B
            await client.post(f"{url_a}/des/start", json={"scenario_id": "small_campus", "strategy": "BASELINE_B_NEAREST", "persist": False})
            received = 0
            for ws in conns:
                try:
                    msg = await asyncio.wait_for(ws.recv(), timeout=3.0)
                    if "des_simulation" in msg:
                        received += 1
                except Exception:
                    pass
                await ws.close()
            ws_sustained.append({
                "target_clients": n_clients,
                "connected": len(conns),
                "cross_replica_events_received": received,
                "errors": errs,
                "elapsed_ms": round((time.perf_counter() - t0) * 1000.0, 2),
            })

    return {
        "cross_replica_auth_verified": True,
        "cross_replica_sim_status_verified": True,
        "ws_sustained_cross_replica": ws_sustained,
    }


async def main() -> None:
    url_a = os.getenv("BACKEND_A_URL", "http://127.0.0.1:8001")
    url_b = os.getenv("BACKEND_B_URL", "http://127.0.0.1:8002")
    ws_a = url_a.replace("http", "ws") + "/ws/simulation"
    ws_b = url_b.replace("http", "ws") + "/ws/simulation"
    redis_url = os.getenv("REDIS_URL", "redis://:zestflow_redis_dev_only@127.0.0.1:6379/0")
    git_sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=BACKEND_DIR.parent, text=True).strip()

    summary = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "git_sha": git_sha,
        "ml_concurrent_fix": await bench_ml_concurrency(url_a),
        "redis_benchmark": await bench_redis_ops(redis_url),
        "multi_instance_verification": await verify_multi_instance(url_a, url_b, ws_a, ws_b),
    }
    out_path = BACKEND_DIR.parent / "docs" / "zestflow3" / "phase11" / "11b" / "results" / "phase11b_summary.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Wrote {out_path}")


if __name__ == "__main__":
    asyncio.run(main())
