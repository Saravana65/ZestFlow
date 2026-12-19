"""Start the isolated shared demo with disposable storage and two loopback listeners."""
import asyncio
import os
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]


async def run():
    from local_checkout import app, customer, dashboard, uvicorn

    async with app.router.lifespan_context(app):
        await asyncio.gather(*(uvicorn.Server(uvicorn.Config(
            listener, host="127.0.0.1", port=port, lifespan="off",
            access_log=False, proxy_headers=False,
        )).serve() for listener, port in ((customer, 8293), (dashboard, 8294))))


def main():
    with TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        replica = Path(directory)
        backend = replica / "backend"
        shutil.copytree(ROOT / "backend", backend, ignore=shutil.ignore_patterns(
            ".env*", "*.db*", "*.sqlite*", "*.log", "__pycache__", ".venv", "venv",
        ))
        shutil.copytree(ROOT / "contracts", replica / "contracts")
        os.chdir(backend)
        sys.path.insert(0, str(backend))
        os.environ.update(
            OFFLINE_DEMO_MODE="true",
            FRONTEND_ORIGINS="http://localhost:8092,http://localhost:5173",
            DEVELOPMENT_ORIGINS="",
            DATABASE_PATH=str(replica / "cache.db"),
            CHECKOUT_DB=str(replica / "checkout.db"),
            CHAOS_ENABLED="true" if os.getenv("ZESTFLOW_SHARED_DEMO_CHAOS") == "1" else "false",
        )
        asyncio.run(run())


if __name__ == "__main__":
    main()
