"""Run shared simulator on two loopback interfaces. Never publish the dashboard port."""
import asyncio
import os
from pathlib import Path
import uvicorn
from main import app, settings
from starlette.responses import JSONResponse
from starlette.datastructures import Headers


async def customer(scope, receive, send):
    path = scope["path"]
    if scope["type"] == "websocket":
        if path.startswith("/v1/customer/orders/") and path.endswith("/events"):
            return await app(scope, receive, send)
        return await send({"type":"websocket.close","code":1008})
    allowed = path.startswith("/v1/customer/") or (
        scope["method"] in {"GET","OPTIONS"} and
        (path in {"/health","/restaurants","/categories","/locations","/search"} or path.startswith("/restaurants/")))
    origin = Headers(scope=scope).get("origin")
    if not allowed or (origin and origin not in settings.frontend_origins):
        return await JSONResponse({"detail":"Access denied"},403)(scope,receive,send)
    await app(scope,receive,send)


async def dashboard(scope, receive, send):
    headers = Headers(scope=scope)
    origin = headers.get("origin")
    host = headers.get("host", "").rpartition(":")[0]
    if host not in {"localhost", "127.0.0.1"} or (origin and origin not in {"http://localhost:5173", "http://127.0.0.1:5173"}):
        if scope["type"] == "websocket":
            return await send({"type":"websocket.close","code":1008})
        return await JSONResponse({"detail":"Engineering only"},403)(scope,receive,send)
    await app(scope,receive,send)


async def run():
    listeners = [(customer, 8173, {}), (dashboard, 8174, {})]
    if directory := os.environ.get("ZESTFLOW_USB_TLS"):
        tls = Path(directory)
        listeners.append((customer, 8443, {
            "ssl_certfile": str(tls / "server.crt"),
            "ssl_keyfile": str(tls / "server.key"),
        }))
    async with app.router.lifespan_context(app):
        await asyncio.gather(*(uvicorn.Server(uvicorn.Config(
            endpoint, host="127.0.0.1", port=port, lifespan="off",
            access_log=False, proxy_headers=False, **options)).serve()
            for endpoint, port, options in listeners))


if __name__ == "__main__":
    asyncio.run(run())
