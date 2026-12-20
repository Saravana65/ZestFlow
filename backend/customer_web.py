"""Single-worker public entry point. Do not expose main:app."""
import re
import secrets
import time

from fastapi import Depends, HTTPException, Request
from starlette.datastructures import Headers
from starlette.responses import JSONResponse

from checkout import identity
from main import app, settings
from migrated_catalogue import ASSETS, enabled as migrated_catalogue_enabled
from starlette.staticfiles import StaticFiles

if migrated_catalogue_enabled():
    app.mount("/catalogue-images", StaticFiles(directory=ASSETS), name="catalogue-images")

# Browser sockets cannot set Authorization. Exchange the HttpOnly checkout cookie
# for a short-lived, single-use grant scoped to one order and one origin.
grants = {}
stream = re.compile(r"/v1/customer/orders/([A-Za-z0-9_-]+)/events")
catalog = re.compile(r"/(?:health|locations|categories|search|restaurants(?:/[A-Za-z0-9_-]+(?:/menu|/pulse)?)?)")
orders = re.compile(r"/v1/customer/orders(?:/[A-Za-z0-9_-]+)?")
writes = re.compile(r"/v1/customer/(?:session|quotes|orders(?:/[A-Za-z0-9_-]+/(?:cancel|reviews|grant))?)")


@app.post("/v1/customer/orders/{oid}/grant", include_in_schema=False)
async def grant(oid: str, request: Request, owner=Depends(identity)):
    origin = request.headers.get("origin")
    if origin not in settings.frontend_origins:
        raise HTTPException(403, "Origin required")
    # Authorize before creating a grant. The stream repeats ownership and expiry checks.
    from checkout import connect
    from contextlib import closing
    with closing(connect()) as db:
        if not db.execute("SELECT 1 FROM submissions WHERE owner=? AND oid=?", (owner, oid)).fetchone():
            raise HTTPException(404, "Order unavailable")
    now = time.monotonic()
    for key in list(grants):
        if grants[key][0] <= now:
            del grants[key]
    if len(grants) >= 512:
        raise HTTPException(429, "Retry later")
    token = request.cookies.get("zf_checkout")
    if not token or request.headers.get("authorization"):
        raise HTTPException(401, "Cookie required")
    key = secrets.token_urlsafe(32)
    grants[key] = (now + 30, origin, oid, token)
    return {"grant": key}


async def customer_app(scope, receive, send):
    if scope["type"] == "lifespan":
        return await app(scope, receive, send)
    origin = Headers(scope=scope).get("origin")
    path = scope["path"]
    trusted = not origin or origin in settings.frontend_origins
    if scope["type"] == "websocket":
        match = stream.fullmatch(path)
        if not trusted or not match:
            return await send({"type": "websocket.close", "code": 1008})
        protocols = scope.get("subprotocols", [])
        if protocols:
            item = grants.pop(protocols[1], None) if len(protocols) == 2 and protocols[0] == "zf.v1" else None
            if not item or item[0] <= time.monotonic() or item[1:3] != (origin, match[1]):
                return await send({"type": "websocket.close", "code": 1008})
            headers = [(k, v) for k, v in scope["headers"] if k not in (b"authorization", b"cookie")]
            headers.append((b"authorization", b"Bearer " + item[3].encode()))
            scope = dict(scope, headers=headers)

            async def select_protocol(message):
                if message["type"] == "websocket.accept":
                    message["subprotocol"] = "zf.v1"
                await send(message)

            return await app(scope, receive, select_protocol)
        return await app(scope, receive, send)
    method = scope["method"]
    allowed = (method in ("GET", "OPTIONS") and (catalog.fullmatch(path) or (migrated_catalogue_enabled() and method == "GET" and re.fullmatch(r"/catalogue-images/[a-z0-9-]+\.jpg", path)) or orders.fullmatch(path) or path == "/v1/customer/options")) or (
        method in ("POST", "OPTIONS") and writes.fullmatch(path))
    if not allowed or not trusted:
        return await JSONResponse({"detail": "Access denied"}, 403)(scope, receive, send)

    async def private_send(message):
        if message["type"] == "http.response.start":
            headers = [(k, v) for k, v in message["headers"] if k != b"cache-control"]
            headers = [(k, v + b"; Secure" if k == b"set-cookie" and b"secure" not in v.lower() else v)
                       for k, v in headers]
            message["headers"] = headers + [(b"cache-control", b"private, no-store")]
        await send(message)

    return await app(scope, receive, private_send)
