"""Reproducible PostGIS spatial benchmark (ZestFlow 3.0 Phase 2B).

Runs against an isolated benchmark table (`benchmark_spatial_locations`) in a
disposable test database (e.g. zestflow3_test) using deterministic seed=42.
Measures insert latency, non-indexed vs GiST-indexed ST_DWithin radius search,
nearest-neighbor (<->), GiST index build time, storage size, and EXPLAIN (ANALYZE, BUFFERS).
"""
from __future__ import annotations

import argparse
import asyncio
import math
import os
import random
import statistics
import time

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine


def _percentile(values: list[float], p: float) -> float:
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, math.ceil((p / 100.0) * len(ordered)) - 1))
    return ordered[idx]


async def run_benchmark(db_url: str, sizes: list[int], trials: int = 15) -> None:
    engine = create_async_engine(db_url, pool_size=5, max_overflow=5, pool_pre_ping=True)
    rng = random.Random(42)

    try:
        for n in sizes:
            async with engine.begin() as conn:
                await conn.execute(text("DROP TABLE IF EXISTS benchmark_spatial_locations"))
                await conn.execute(
                    text(
                        """
                        CREATE TABLE benchmark_spatial_locations (
                            id TEXT PRIMARY KEY,
                            entity_type TEXT NOT NULL,
                            latitude DOUBLE PRECISION NOT NULL,
                            longitude DOUBLE PRECISION NOT NULL,
                            location_geog geography(Point, 4326) GENERATED ALWAYS AS (
                                ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography
                            ) STORED
                        )
                        """
                    )
                )

            rows = [
                {
                    "id": f"bench_{i}",
                    "entity_type": "rider" if i % 2 == 0 else "restaurant",
                    "lat": 17.50 + rng.uniform(-0.15, 0.15),
                    "lon": 78.60 + rng.uniform(-0.15, 0.15),
                }
                for i in range(n)
            ]

            t0 = time.perf_counter()
            async with engine.begin() as conn:
                for start in range(0, n, 2000):
                    await conn.execute(
                        text(
                            "INSERT INTO benchmark_spatial_locations (id, entity_type, latitude, longitude) "
                            "VALUES (:id, :entity_type, :lat, :lon)"
                        ),
                        rows[start : start + 2000],
                    )
            insert_ms = (time.perf_counter() - t0) * 1000.0

            async with engine.connect() as conn:
                await conn.execute(text("ANALYZE benchmark_spatial_locations"))

            radius_sql = text(
                """
                SELECT id, ST_Distance(location_geog, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography) AS d
                FROM benchmark_spatial_locations
                WHERE ST_DWithin(location_geog, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography, 1500.0)
                ORDER BY d ASC
                LIMIT 20
                """
            )
            nn_sql = text(
                """
                SELECT id, ST_Distance(location_geog, ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography) AS d
                FROM benchmark_spatial_locations
                ORDER BY location_geog <-> ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography
                LIMIT 5
                """
            )

            no_idx_latencies: list[float] = []
            async with engine.connect() as conn:
                for _ in range(trials):
                    q_t0 = time.perf_counter()
                    await conn.execute(radius_sql, {"lon": 78.60, "lat": 17.50})
                    no_idx_latencies.append((time.perf_counter() - q_t0) * 1000.0)

            t_idx0 = time.perf_counter()
            async with engine.begin() as conn:
                await conn.execute(
                    text(
                        "CREATE INDEX idx_bench_geog ON benchmark_spatial_locations USING GIST (location_geog)"
                    )
                )
            idx_build_ms = (time.perf_counter() - t_idx0) * 1000.0

            async with engine.connect() as conn:
                await conn.execute(text("ANALYZE benchmark_spatial_locations"))

            idx_latencies: list[float] = []
            nn_latencies: list[float] = []
            async with engine.connect() as conn:
                for _ in range(trials):
                    q_t0 = time.perf_counter()
                    await conn.execute(radius_sql, {"lon": 78.60, "lat": 17.50})
                    idx_latencies.append((time.perf_counter() - q_t0) * 1000.0)

                    n_t0 = time.perf_counter()
                    await conn.execute(nn_sql, {"lon": 78.60, "lat": 17.50})
                    nn_latencies.append((time.perf_counter() - n_t0) * 1000.0)

                size_bytes = int(
                    (
                        await conn.execute(
                            text("SELECT pg_total_relation_size('benchmark_spatial_locations')")
                        )
                    ).scalar_one()
                )
                explain_rows = (
                    await conn.execute(
                        text(
                            "EXPLAIN (ANALYZE, BUFFERS) "
                            "SELECT id FROM benchmark_spatial_locations "
                            "WHERE ST_DWithin(location_geog, ST_SetSRID(ST_MakePoint(78.60, 17.50), 4326)::geography, 1500.0) "
                            "LIMIT 20"
                        )
                    )
                ).scalars().all()

            print(f"\n=== Dataset N={n} (seed=42, trials={trials}) ===")
            print(f"insert_ms={insert_ms:.2f} | gist_build_ms={idx_build_ms:.2f} | total_bytes={size_bytes}")
            print(
                f"radius_no_idx: median={statistics.median(no_idx_latencies):.2f}ms "
                f"p95={_percentile(no_idx_latencies, 95):.2f}ms"
            )
            print(
                f"radius_gist:   median={statistics.median(idx_latencies):.2f}ms "
                f"p95={_percentile(idx_latencies, 95):.2f}ms"
            )
            print(
                f"nearest_gist:  median={statistics.median(nn_latencies):.2f}ms "
                f"p95={_percentile(nn_latencies, 95):.2f}ms"
            )
            print("EXPLAIN (ANALYZE, BUFFERS):")
            for line in explain_rows:
                print("  " + line)

        async with engine.begin() as conn:
            await conn.execute(text("DROP TABLE IF EXISTS benchmark_spatial_locations"))
    finally:
        await engine.dispose()


def main() -> int:
    parser = argparse.ArgumentParser(description="Run PostGIS spatial benchmark.")
    parser.add_argument(
        "--db-url",
        default=os.getenv("TEST_DATABASE_URL", ""),
        help="PostgreSQL+asyncpg URL for isolated benchmark database.",
    )
    parser.add_argument("--sizes", nargs="+", type=int, default=[100, 1000, 10000, 100000])
    parser.add_argument("--trials", type=int, default=15)
    args = parser.parse_args()
    if not args.db_url:
        raise SystemExit("Error: --db-url or TEST_DATABASE_URL is required.")
    asyncio.run(run_benchmark(args.db_url, args.sizes, args.trials))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
