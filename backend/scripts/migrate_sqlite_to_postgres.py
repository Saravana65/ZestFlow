"""Safe, repeatable SQLite-to-PostgreSQL data migration utility (ZestFlow 3.0 Phase 2).

Supports --dry-run (default) and --execute modes, reading from backed-up SQLite
databases in read-only mode, inserting in dependency order inside a transaction,
synchronizing SERIAL sequences, preventing duplicate/overwrite imports on
non-empty tables unless --skip-existing is specified, and verifying row counts
and primary keys between source and target.
"""
from __future__ import annotations

import argparse
import asyncio
import pathlib
import sqlite3
import sys
from dataclasses import dataclass
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

# Dependency-ordered migration plan: (sqlite_filename, [(table_name, pk_col, serial_col_or_None)])
MIGRATION_PLAN: list[tuple[str, list[tuple[str, str, str | None]]]] = [
    (
        "zestflow_cache.db",
        [
            ("geocoding_cache", "cache_key", None),
            ("route_cache", "cache_key", None),
            ("matrix_cache", "cache_key", None),
            ("food_intelligence_cache", "cache_key", None),
            ("review_sentiment_cache", "cache_key", None),
            ("review_pulse_cache", "cache_key", None),
            ("environment_cache", "cache_key", None),
            ("provider_request_metadata", "id", "id"),
        ],
    ),
    (
        "zestflow_reviews.db",
        [
            ("order_telemetry", "order_id", None),
            ("reviews", "review_id", None),
        ],
    ),
    (
        "zestflow_schedules.db",
        [
            ("scheduled_orders", "order_id", None),
            ("schedule_revisions", "id", "id"),
            ("kot_events", "order_id", None),
        ],
    ),
]


@dataclass
class TableMigrationReport:
    source_db: str
    table: str
    source_rows: int
    inserted_rows: int
    target_rows_after: int
    pks_match: bool


def inspect_sqlite_db(path: pathlib.Path) -> dict[str, int]:
    """Read table names and row counts from a SQLite database in read-only mode."""
    if not path.exists():
        raise FileNotFoundError(f"SQLite source database not found: {path}")
    con = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        tables = [
            row[0]
            for row in con.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
            )
        ]
        return {t: int(con.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]) for t in tables}
    finally:
        con.close()


def _read_sqlite_rows(path: pathlib.Path, table: str) -> tuple[list[str], list[dict[str, Any]]]:
    con = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    try:
        cur = con.execute(f'SELECT * FROM "{table}"')
        cols = [d[0] for d in cur.description]
        rows = [dict(r) for r in cur.fetchall()]
        return cols, rows
    finally:
        con.close()


async def execute_migration(
    source_dir: pathlib.Path,
    target_url: str,
    *,
    skip_existing: bool = False,
) -> list[TableMigrationReport]:
    """Migrate all 13 tables transactionally into PostgreSQL and verify integrity."""
    if not target_url.startswith("postgresql"):
        raise ValueError("target_url must be a PostgreSQL connection URL")

    engine = create_async_engine(target_url, pool_pre_ping=True)
    reports: list[TableMigrationReport] = []
    try:
        async with engine.begin() as conn:
            for db_name, table_specs in MIGRATION_PLAN:
                db_path = source_dir / db_name
                if not db_path.exists():
                    raise FileNotFoundError(f"Missing required SQLite backup: {db_path}")

                for table, pk_col, serial_col in table_specs:
                    cols, rows = _read_sqlite_rows(db_path, table)
                    existing_count = int(
                        (await conn.execute(text(f"SELECT COUNT(*) FROM {table}"))).scalar_one()
                    )
                    if existing_count > 0 and not skip_existing:
                        raise RuntimeError(
                            f"Target table {table!r} is non-empty ({existing_count} rows). "
                            "Refusing to overwrite without --skip-existing."
                        )

                    inserted = 0
                    if rows:
                        col_list = ", ".join(cols)
                        val_list = ", ".join(f":{c}" for c in cols)
                        conflict = f" ON CONFLICT ({pk_col}) DO NOTHING" if skip_existing else ""
                        stmt = text(f"INSERT INTO {table} ({col_list}) VALUES ({val_list}){conflict}")
                        res = await conn.execute(stmt, rows)
                        inserted = res.rowcount if res.rowcount is not None and res.rowcount >= 0 else len(rows)

                    if serial_col is not None:
                        await conn.execute(
                            text(
                                f"SELECT setval(pg_get_serial_sequence('{table}', '{serial_col}'), "
                                f"COALESCE((SELECT MAX({serial_col}) FROM {table}), 1), true)"
                            )
                        )

                    dest_count = int(
                        (await conn.execute(text(f"SELECT COUNT(*) FROM {table}"))).scalar_one()
                    )
                    src_pks = {r[pk_col] for r in rows}
                    dest_pks = {
                        r[0]
                        for r in (await conn.execute(text(f"SELECT {pk_col} FROM {table}"))).all()
                    }
                    pks_match = src_pks.issubset(dest_pks) if skip_existing else (src_pks == dest_pks)
                    if not pks_match:
                        raise RuntimeError(f"Primary key verification failed for {table!r}")

                    # Field-level equivalence check for every source row
                    if rows:
                        col_sel = ", ".join(cols)
                        dest_rows_raw = (
                            await conn.execute(text(f"SELECT {col_sel} FROM {table}"))
                        ).mappings().all()
                        dest_by_pk = {r[pk_col]: dict(r) for r in dest_rows_raw}
                        for src_row in rows:
                            pk_val = src_row[pk_col]
                            dst_row = dest_by_pk.get(pk_val)
                            if dst_row is None:
                                raise RuntimeError(f"Missing migrated row {pk_val!r} in {table!r}")
                            for c in cols:
                                sv, dv = src_row[c], dst_row[c]
                                if isinstance(sv, float) and isinstance(dv, float):
                                    if abs(sv - dv) > 1e-9:
                                        raise RuntimeError(
                                            f"Float mismatch in {table}.{c} for {pk_val}: {sv} != {dv}"
                                        )
                                elif sv != dv:
                                    raise RuntimeError(
                                        f"Field mismatch in {table}.{c} for {pk_val}: {sv!r} != {dv!r}"
                                    )

                    reports.append(
                        TableMigrationReport(
                            source_db=db_name,
                            table=table,
                            source_rows=len(rows),
                            inserted_rows=inserted,
                            target_rows_after=dest_count,
                            pks_match=pks_match,
                        )
                    )
    finally:
        await engine.dispose()
    return reports


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Migrate ZestFlow SQLite databases to PostgreSQL.")
    parser.add_argument(
        "--source-dir",
        type=pathlib.Path,
        default=pathlib.Path(__file__).resolve().parent.parent / "data" / "backups" / "phase2_pre_migration",
        help="Directory containing backed-up SQLite .db files.",
    )
    parser.add_argument("--target-url", default="", help="PostgreSQL asyncpg connection URL.")
    parser.add_argument("--execute", action="store_true", help="Execute live transactional migration.")
    parser.add_argument("--dry-run", action="store_true", help="Validate and report without writing.")
    parser.add_argument(
        "--skip-existing",
        action="store_true",
        help="Skip rows whose primary key already exists (idempotent re-runs).",
    )
    args = parser.parse_args(argv)

    total_rows = 0
    print(f"Source directory: {args.source_dir}")
    for db_name, _ in MIGRATION_PLAN:
        db_path = args.source_dir / db_name
        if not db_path.exists():
            print(f"[SKIP] {db_name} not found")
            continue
        counts = inspect_sqlite_db(db_path)
        db_total = sum(counts.values())
        total_rows += db_total
        print(f"[OK] {db_name}: {len(counts)} tables, {db_total} total rows")
        for table, count in counts.items():
            print(f"  - {table}: {count}")

    print(f"Total verified source rows across backup set: {total_rows}")
    if not args.execute or args.dry_run:
        print("Mode: DRY-RUN (no target database writes performed).")
        return 0

    if not args.target_url:
        print("Error: --target-url is required with --execute.", file=sys.stderr)
        return 2

    reports = asyncio.run(
        execute_migration(args.source_dir, args.target_url, skip_existing=args.skip_existing)
    )
    print("\nMigration verification summary:")
    for r in reports:
        print(
            f"  [VERIFIED] {r.table}: source={r.source_rows}, inserted={r.inserted_rows}, "
            f"target={r.target_rows_after}, pks_match={r.pks_match}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
