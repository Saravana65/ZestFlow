from concurrent.futures import ThreadPoolExecutor
import sqlite3
import pytest
from fastapi.testclient import TestClient
import main
from checkout import connect

BASE = "/v1/customer"
CART = {"restaurant_id":"REST_MEHFIL", "location_id":"LOC_HOSTEL_GATE_2",
        "items":[{"menu_item_id":"ITEM_MEHFIL_CHICKEN_BIRYANI","quantity":2},
                 {"menu_item_id":"ITEM_MEHFIL_PANEER_BIRYANI","quantity":1}]}


@pytest.fixture
def client(tmp_path,monkeypatch):
    monkeypatch.setenv("CHECKOUT_DB",str(tmp_path/"checkout.db"))
    with TestClient(main.app) as c:
        assert c.get(BASE+"/orders").status_code == 401
        assert c.post(BASE+"/session").is_success
        yield c


@pytest.mark.parametrize("update", [
    {"restaurant_id":"missing"}, {"location_id":"missing"}, {"total":1},
    {"items":[]}, {"delivery_timing":"SCHEDULED"}, {"coupon":"fake"},
    *[{"items":[dict(CART["items"][0],**bad)]} for bad in [
        {"quantity":0},{"quantity":-1},{"quantity":1.2},{"quantity":True},{"quantity":11},
        {"customization_ids":["fake"]},{"menu_item_id":"missing"},{"unit_paise":1}]]
])
def test_invalid(client, update):
    assert client.post(BASE+"/quotes",json={**CART,**update}).status_code==422


def checkout(c):
    q=c.post(BASE+"/quotes",json=CART).json()
    assert q["total_paise"]==sum(i["unit_paise"]*i["quantity"] for i in q["items"])
    assert q["freshness"]==min(i["freshness"] for i in q["items"])
    return dict(cart=CART,quote_id=q["quote_id"],payment="Demo Wallet")


def post(c,data):
    return c.post(BASE+"/orders",json=data,headers={"Idempotency-Key":"phase17c-test-key"})


def test_expiration_and_edit(client):
    data=checkout(client)
    assert post(client,dict(data,cart=dict(CART,items=CART["items"][:1]))).status_code==409
    db=connect()
    db.execute("UPDATE quotes SET expires=0")
    db.close()
    assert post(client,data).status_code==410


def test_concurrent_order_and_ownership(client):
    data=checkout(client)
    with ThreadPoolExecutor(3) as pool:
        results=list(pool.map(lambda _:post(client,data).json(),range(3)))
    oid=results[0]["order_id"]
    assert {o["order_id"] for o in results}=={oid}
    assert oid in main.engine.orders
    assert post(client,dict(data,payment="Demo Card")).status_code==409
    assert len(client.get(BASE+"/orders").json())==1
    url=BASE+"/orders/"+oid
    assert client.get(url).json()["items"]==results[0]["items"]
    assert client.post(url+"/cancel").status_code==409
    client.cookies.clear()
    client.post(BASE+"/session")
    assert client.get(BASE+"/orders").json()==[]
    assert client.get(url).status_code==client.post(url+"/cancel").status_code==404


def test_additive_schema(tmp_path,monkeypatch):
    monkeypatch.setenv("CHECKOUT_DB",str(tmp_path/"legacy.db"))
    db=sqlite3.connect(tmp_path/"legacy.db")
    db.execute("CREATE TABLE legacy AS SELECT 7 AS id")
    db.close()
    connect().close()
    db=connect()
    assert db.execute("SELECT id FROM legacy").fetchone()[0]==7
    db.close()


def test_session_expiry_and_missing_owner(client):
    db=connect()
    db.execute("UPDATE customer_sessions SET expires=0")
    db.close()
    assert client.get(BASE+"/orders").status_code == 401
    assert client.post(BASE+"/quotes",json=CART,headers={"Authorization":"Bearer invalid"}).status_code == 401


def test_campus_catalogue_boundaries(client,monkeypatch):
    food=main.catalogue_service.get_menu_item(CART["items"][0]["menu_item_id"])
    monkeypatch.setattr(food,"available",False)
    assert client.post(BASE+"/quotes",json=CART).status_code==422
    monkeypatch.setattr(food,"available",True)
    monkeypatch.setattr(food,"restaurant_id","different")
    assert client.post(BASE+"/quotes",json=CART).status_code==422


def test_legacy_and_customer_cannot_cross(client):
    legacy=client.post("/orders/create",json={
        "restaurant_id": CART["restaurant_id"], "location_id":CART["location_id"],
        "menu_item_id":CART["items"][0]["menu_item_id"]})
    assert legacy.status_code==201
    assert client.get(BASE+"/orders/"+legacy.json()["order_id"]).status_code==404
    data=checkout(client)
    client.cookies.clear()
    client.post(BASE+"/session")
    assert post(client,data).status_code==410


def test_customer_listener_scope():
    from local_checkout import customer
    c=TestClient(customer)
    for path in ["/orders","/simulation/state","/orders/ORD_101","/scheduling/orders/ORD_101"]:
        assert c.get(path).status_code==403
    assert c.post("/orders/create",json={}).status_code==403
    assert c.post(BASE+"/session",headers={"Origin":"https://untrusted.invalid"}).status_code==403


def test_replay_after_engine_restart(client):
    data=checkout(client)
    order=post(client,data).json()
    oid=order["order_id"]
    rec=main.engine.orders.pop(oid)
    try:
        replay=post(client,data).json()
        assert replay["order_id"]==oid and not replay["live"]
        assert client.post(BASE+"/orders/"+oid+"/cancel").status_code==409
    finally:
        main.engine.orders[oid]=rec


def test_scheduled_hold_and_customer_stream(client):
    cart = dict(CART, delivery_timing="SCHEDULED", delay_minutes=90)
    quote = client.post(BASE+"/quotes", json=cart).json()
    assert quote["target_time"]
    body = dict(cart=cart, quote_id=quote["quote_id"], payment="Demo Wallet")
    receipt = post(client, body).json()
    assert receipt["state"] == "SCHEDULED_HOLD"
    assert post(client, body).json()["order_id"] == receipt["order_id"]
    path = BASE+"/orders/"+receipt["order_id"]
    with client.websocket_connect(path+"/events") as ws:
        assert ws.receive_json()["order_id"] == receipt["order_id"]
    review = {"rating": 5, "review_text": "Very fresh"}
    assert client.post(path+"/reviews", json=review).status_code == 409
    assert client.post(path+"/reviews", json=dict(review,rating=True)).status_code == 422
    other = client.post(BASE+"/session?native=true").json()["token"]
    headers = {"Authorization": "Bearer "+other}
    assert client.post(path+"/reviews", headers=headers,json=review).status_code == 404
    from starlette.websockets import WebSocketDisconnect
    with pytest.raises(WebSocketDisconnect), client.websocket_connect(path+"/events",headers=headers):
        pytest.fail("Foreign session received a stream")
    assert client.post(path+"/cancel").json()["state"] == "CANCELLED"
    assert client.get(BASE+"/orders").json()[0]["state"] == "CANCELLED"


def test_browser_iso_slot_quotes_same_instant(client):
    from datetime import datetime, timezone

    options = client.get(BASE + "/options").json()
    slot = datetime.fromisoformat(options["slots"][1])
    browser_iso = slot.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    cart = dict(CART, delivery_timing="SCHEDULED", scheduled_at=browser_iso)
    response = client.post(BASE + "/quotes", json=cart)
    assert response.status_code == 200, response.text
    assert datetime.fromisoformat(response.json()["target_time"]) == slot
    assert client.post(BASE + "/quotes", json=dict(cart, scheduled_at=slot.replace(tzinfo=None).isoformat())).status_code == 422
