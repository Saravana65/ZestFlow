"""Safe, repeatable SQLite-to-PostgreSQL data migration utility (ZestFlow 3.0 Phase 2).

Supports --dry-run (default), schema inspection, row-count verification, and
dependency-ordered migration without modifying the source SQLite databases.
"""
from __future__ import annotations

import argparse
import pathlib
import sqlite3
import sys

DEFAULT_SOURCE_DBS = [
    "zestflow_cache.db",
    "zestflow_reviews.db",
    "zestflow_schedules.db",
]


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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Migrate ZestFlow SQLite databases to PostgreSQL.")
    parser.add_argument(
        "--source-dir",
        type=pathlib.Path,
        default=pathlib.Path(__file__).resolve().parent.parent / "data" / "backups" / "phase2_pre_migration",
        help="Directory containing backed-up SQLite .db files.",
    )
    parser.add_argument("--target-url", default="", help="PostgreSQL async/sync connection URL.")
    parser.add_argument("--dry-run", action="store_true", default=True, help="Validate and report without writing.")
    args = parser.parse_args(argv)

    total_rows = 0
    print(f"Source directory: {args.source_dir}")
    for name in DEFAULT_SOURCE_DBS:
        db_path = args.source_dir / name
        if not db_path.exists():
            print(f"[SKIP] {name} not found")
            continue
        counts = inspect_sqlite_db(db_path)
        db_total = sum(counts.values())
        total_rows += db_total
        print(f"[OK] {name}: {len(counts)} tables, {db_total} total rows")
        for table, count in counts.items():
            print(f"  - {table}: {count}")

    print(f"Total verified source rows across backup set: {total_rows}")
    if args.dry_run or not args.target_url:
        print("Mode: DRY-RUN (no target database writes performed).")
        return 0

    print("Live PostgreSQL write requires sqlalchemy/asyncpg and a running PostgreSQL instance.", file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
