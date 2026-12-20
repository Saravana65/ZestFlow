"""Customer checkout for the single-process campus simulator."""
import asyncio
from datetime import datetime, timedelta
from fastapi import WebSocket, WebSocketDisconnect
from models.reviews import CreateOrderReviewRequest
import hashlib
import json
import os
import secrets
import sqlite3
import time
from contextlib import closing
from decimal import Decimal
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from models.requests import CreateOrderRequest


class BeforeDispatchUnavailable(HTTPException):
    """A provider failed before the engine received this submission."""


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Line(Strict):
    menu_item_id: str = Field(min_length=1, max_length=64)
    quantity: int = Field(ge=1, le=10)
    customization_ids: list[str] = Field(default_factory=list, max_length=2)


class Cart(Strict):
    coupon: Literal["STUDENT10", "CAMPUS50"] | None = None
    scheduled_at: str | None = Field(default=None, max_length=40)
    delivery_note: str = Field(default="", max_length=140)
    restaurant_id: str
    location_id: str
    items: list[Line] = Field(min_length=1, max_length=10)
    delivery_mode: Literal["STANDARD", "CAMPUS_POOL"] = "STANDARD"
    delivery_timing: Literal["IMMEDIATE", "SCHEDULED"] = "IMMEDIATE"
    delay_minutes: Literal[60, 90] | None = None


class Review(Strict):
    rating: int = Field(ge=1, le=5)
    review_text: str = Field(min_length=3, max_length=500)


class Confirmation(Strict):
    cart: Cart
    quote_id: str
    payment: Literal["Demo UPI", "Demo Card", "Demo Wallet", "Demo Cash on Delivery"]


class PricedLine(Line):
    name: str
    unit_paise: int
    amount_paise: int
    prep: float
    freshness: float


class Price(BaseModel):
    delivery_mode: str = "STANDARD"
    scheduled_at: str | None = Field(default=None, max_length=40)
    delivery_note: str = Field(default="", max_length=140)
    restaurant_id: str
    restaurant: str
    pickup: list[float]
    location_id: str
    location: str
    drop: list[float]
    serviceable: bool
    modes: list[str]
    timing: str
    delay_minutes: int | None = None
    target_time: str | None = None
    coupons: list[str]
    limitations: list[str]
    items: list[PricedLine]
    subtotal_paise: int
    delivery_paise: int
    tax_paise: int
    discount_paise: int
    total_paise: int
    currency: str
    prep: float
    freshness: float


class Quote(Price):
    quote_id: str
    expires_at: int


class Receipt(Price):
    order_id: str
    payment: str
    created_at: int
    state: str
    live: bool
    is_pooled: bool = False
    rider: list[float] | None = None
    eta_mins: float | None


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


EXTRAS = {"CUTLERY": "Include cutlery", "SEPARATE_PACKING": "Pack separately"}
OFFERS = {"STUDENT10": (14900, "10% off up to INR 60"), "CAMPUS50": (19900, "INR 50 off")}


def slots(now):
    first = (now + timedelta(minutes=60)).replace(second=0, microsecond=0)
    first += timedelta(minutes=15 - first.minute % 15)
    return [(first + timedelta(minutes=15 * i)).isoformat() for i in range(8)]


def price(cart, catalogue, now, target=None):
    if (cart.delivery_timing == "SCHEDULED") != bool(cart.delay_minutes or cart.scheduled_at) or (cart.delay_minutes and cart.scheduled_at):
        raise HTTPException(422, "Choose a scheduled interval or immediate delivery")
    if cart.scheduled_at:
        try:
            requested = datetime.fromisoformat(cart.scheduled_at)
        except ValueError:
            raise HTTPException(422, "Choose an available time slot") from None
        if requested.utcoffset() is None or (
            target is None and requested not in tuple(map(datetime.fromisoformat, slots(now)))
        ):
            raise HTTPException(422, "Choose an available time slot")
        target = cart.scheduled_at
    elif cart.delay_minutes:
        target = target or (now + timedelta(minutes=cart.delay_minutes)).isoformat()
    if target and datetime.fromisoformat(target) <= now:
        raise HTTPException(410, "Schedule expired")
    rest = catalogue.get_restaurant(cart.restaurant_id)
    loc = catalogue.get_location(cart.location_id)
    if not rest or not rest.available or not loc:
        raise HTTPException(422, "Unavailable restaurant or unsupported campus location")
    if len({i.menu_item_id for i in cart.items}) != len(cart.items) or sum(i.quantity for i in cart.items) > 20:
        raise HTTPException(422, "Use distinct items and at most 20 portions")
    lines = []
    for line in cart.items:
        food = catalogue.get_menu_item(line.menu_item_id)
        if not food or food.restaurant_id != rest.restaurant_id or not food.available:
            raise HTTPException(422, "Item unavailable at this restaurant")
        if len(set(line.customization_ids)) != len(line.customization_ids) or any(
            option not in EXTRAS for option in line.customization_ids
        ):
            raise HTTPException(422, "Invalid item customization")
        unit = int(Decimal(str(food.price_inr)) * 100)
        lines.append(dict(**line.model_dump(), name=food.name, unit_paise=unit,
                          amount_paise=unit * line.quantity, prep=food.estimated_kpt_mins,
                          freshness=food.freshness_limit_mins))
    subtotal = sum(i["amount_paise"] for i in lines)
    discount = 0
    if cart.coupon:
        if subtotal < OFFERS[cart.coupon][0]:
            raise HTTPException(422, "Cart is below the coupon minimum")
        discount = min(subtotal // 10, 6000) if cart.coupon == "STUDENT10" else 5000
    return dict(restaurant_id=rest.restaurant_id, restaurant=rest.name, pickup=rest.coords,
                location_id=loc.location_id, location=loc.name, drop=loc.coords,
                serviceable=True, modes=["STANDARD", "CAMPUS_POOL"], timing=cart.delivery_timing, target_time=target, delay_minutes=cart.delay_minutes, coupons=[cart.coupon] if cart.coupon else [],
                delivery_mode=cart.delivery_mode, scheduled_at=cart.scheduled_at, delivery_note=cart.delivery_note,
                limitations=["Campus Pool requires a compatible order"],
                items=lines, subtotal_paise=subtotal, delivery_paise=0, tax_paise=0,
                discount_paise=discount, total_paise=subtotal-discount, currency="INR",
                prep=max(i["prep"] for i in lines), freshness=min(i["freshness"] for i in lines))


def connect():
    path = Path(os.getenv("CHECKOUT_DB", "data/customer-v1.db"))
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, isolation_level=None)
    db.row_factory = sqlite3.Row
    db.executescript("""
        CREATE TABLE IF NOT EXISTS customer_sessions(owner TEXT PRIMARY KEY, expires INTEGER);
        CREATE TABLE IF NOT EXISTS quotes(id TEXT PRIMARY KEY, owner TEXT, expires INTEGER, snapshot TEXT);
        CREATE TABLE IF NOT EXISTS submissions(owner TEXT, key TEXT, fingerprint TEXT,
          quote TEXT UNIQUE, oid TEXT UNIQUE, receipt TEXT, PRIMARY KEY(owner,key));
    """)
    return db


def identity(request: Request):
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.startswith("Bearer ") else request.cookies.get("zf_checkout", "")
    owner = digest(token)
    if not token:
        raise HTTPException(401,"Missing session")
    with closing(connect()) as db:
        if not db.execute("SELECT 1 FROM customer_sessions WHERE owner=? AND expires>?", (owner,time.time())).fetchone():
            raise HTTPException(401, "Session expired")
    return owner


def routes(engine, catalogue, create, cancel, review, settings):
    api = APIRouter(prefix="/v1/customer", tags=["Customer checkout"])
    gate = asyncio.Lock()

    @api.post("/session")
    async def session(request: Request, response: Response, native: bool = False):
        response.headers["Cache-Control"] = "no-store"
        if not native:
            try:
                identity(request)
                return {"active": True}
            except HTTPException:
                pass
        token = secrets.token_urlsafe(32)
        ttl = 7 * 86400
        with closing(connect()) as db:
            db.execute("INSERT INTO customer_sessions VALUES (?,?)", (digest(token),time.time()+ttl))
        if native:
            return {"token": token}
        response.set_cookie("zf_checkout",token,httponly=True,secure=request.url.scheme=="https",
                            samesite="strict",max_age=ttl,path="/v1/customer")
        return {"active": True}

    @api.get("/options")
    async def options():
        return {"slots": slots(engine.sim_clock), "customizations": EXTRAS,
                "coupons": [{"code": code, "minimum_paise": minimum, "label": label}
                            for code, (minimum, label) in OFFERS.items()]}

    @api.post("/quotes", response_model=Quote)
    async def quote(cart: Cart, owner=Depends(identity)):
        snapshot = price(cart,catalogue,engine.sim_clock)
        qid = secrets.token_hex(16)
        expires = int(time.time()) + 300
        with closing(connect()) as db:
            db.execute("DELETE FROM quotes WHERE expires<=?", (time.time(),))
            db.execute("INSERT INTO quotes VALUES (?,?,?,?)",(qid,owner,expires,json.dumps(snapshot)))
        return dict(**snapshot,quote_id=qid,expires_at=expires)

    def current(db, row):
        receipt = json.loads(row["receipt"])
        rec = engine.orders.get(row["oid"])
        if not rec or rec.customer_session_id != row["owner"]:
            return dict(receipt, live=False, eta_mins=None)
        receipt.update(state=rec.state.value, eta_mins=rec.live_eta_mins, live=True)
        receipt["is_pooled"] = rec.is_pooled
        db.execute("UPDATE submissions SET receipt=? WHERE oid=?", (json.dumps(receipt),row["oid"]))
        rider = engine.riders.get(rec.rider_id)
        if rider and rec.state.value == "OUT_FOR_DELIVERY" and rec.order_id in rider.pooled_order_ids:
            receipt["rider"] = [rider.lat, rider.lon]
        return receipt

    @api.post("/orders", response_model=Receipt)
    async def submit(body: Confirmation, owner=Depends(identity),
                     idempotency_key: str = Header(min_length=16, max_length=100)):
        fingerprint = digest(body.model_dump_json())
        async with gate:
            with closing(connect()) as db:
                row = db.execute("SELECT * FROM submissions WHERE owner=? AND key=?", (owner,idempotency_key)).fetchone()
                if row:
                    if row["fingerprint"] != fingerprint:
                        raise HTTPException(409, "Submission key used for different checkout")
                    if not row["receipt"]:
                        raise HTTPException(503, "Pending reconciliation")
                    return current(db,row)
                q = db.execute("SELECT * FROM quotes WHERE owner=? AND id=?", (owner,body.quote_id)).fetchone()
                if not q or q["expires"] <= time.time():
                    raise HTTPException(410, "Request a fresh quote")
                snap = price(body.cart,catalogue,engine.sim_clock,json.loads(q["snapshot"]).get("target_time"))
                if snap != json.loads(q["snapshot"]):
                    raise HTTPException(409, "Checkout changed. Review a new quote")
                try:
                    db.execute("INSERT INTO submissions(owner,key,fingerprint,quote) VALUES (?,?,?,?)",
                               (owner,idempotency_key,fingerprint,body.quote_id))
                except sqlite3.IntegrityError:
                    raise HTTPException(409, "Quote already submitted")
                lead = max(snap["items"], key=lambda i:i["prep"])
                try:
                    order = await create(CreateOrderRequest(restaurant_id=body.cart.restaurant_id,
                        menu_item_id=lead["menu_item_id"], location_id=body.cart.location_id,
                        target_time=snap["target_time"], kpt_mins=snap["prep"], freshness_limit_mins=snap["freshness"]),
                        customer=owner, allow_pool=body.cart.delivery_mode == "CAMPUS_POOL")
                except HTTPException as exc:
                    if exc.status_code < 500 or isinstance(exc, BeforeDispatchUnavailable):
                        db.execute("DELETE FROM submissions WHERE quote=?", (body.quote_id,))
                    raise
                oid = order["order_id"]
                rec = engine.orders[oid]
                rec.price_inr = snap["total_paise"]/100
                receipt = dict(**snap, order_id=oid, payment=body.payment, created_at=int(time.time()),
                               state=rec.state.value, live=True, eta_mins=rec.live_eta_mins)
                db.execute("UPDATE submissions SET oid=?,receipt=? WHERE quote=?",
                           (oid,json.dumps(receipt),body.quote_id))
                return receipt

    def owned(db, owner, oid):
        row = db.execute("SELECT * FROM submissions WHERE owner=? AND oid=?", (owner,oid)).fetchone()
        if not row:
            raise HTTPException(404,"Order unavailable")
        return row

    @api.get("/orders", response_model=list[Receipt])
    async def history(owner=Depends(identity)):
        with closing(connect()) as db:
            return [current(db,r) for r in db.execute(
                "SELECT * FROM submissions WHERE owner=? AND receipt IS NOT NULL ORDER BY rowid DESC",(owner,)).fetchall()]

    @api.get("/orders/{oid}", response_model=Receipt)
    async def detail(oid: str, owner=Depends(identity)):
        with closing(connect()) as db:
            return current(db,owned(db,owner,oid))

    @api.post("/orders/{oid}/cancel", response_model=Receipt)
    async def stop(oid: str, owner=Depends(identity)):
        with closing(connect()) as db:
            row = owned(db,owner,oid)
            if not current(db,row)["live"]:
                raise HTTPException(409,"Simulation no longer active")
            await cancel(oid,owner,None)
            return current(db,row)

    @api.post("/orders/{oid}/reviews")
    async def rate(oid: str, body: Review, owner=Depends(identity)):
        with closing(connect()) as db:
            if not current(db, owned(db, owner, oid))["live"]:
                raise HTTPException(409, "Simulation no longer active")
        try:
            payload = CreateOrderReviewRequest(review_scope="RESTAURANT", rating=body.rating,
                                               review_text=body.review_text.strip())
        except ValueError:
            raise HTTPException(422, "Invalid review")
        await review(oid, payload, None, owner)
        return {"accepted": True}

    @api.websocket("/orders/{oid}/events")
    async def events(ws: WebSocket, oid: str):
        origin = ws.headers.get("origin")
        if origin and origin not in settings.frontend_origins and origin != "https://" + ws.headers.get("host", ""):
            return await ws.close(code=1008)
        try:
            owner = identity(ws)
            with closing(connect()) as db:
                owned(db, owner, oid)
            await ws.accept()
            previous = None
            while True:
                data = await detail(oid, identity(ws))
                if data != previous:
                    await ws.send_json(Receipt(**data).model_dump())
                    previous = data
                if not data["live"] or data["state"] in ("DELIVERED", "CANCELLED"):
                    return await ws.close()
                try:
                    await asyncio.wait_for(ws.receive_text(), timeout=2)
                    return await ws.close(code=1008)
                except asyncio.TimeoutError:
                    pass
        except HTTPException:
            await ws.close(code=1008)
        except WebSocketDisconnect:
            pass

    return api

