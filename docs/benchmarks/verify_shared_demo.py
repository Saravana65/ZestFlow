"""Create one test order on the disposable shared demo and verify both boundaries."""
import json
import uuid
from urllib.parse import urlparse
import httpx
from websockets.sync.client import connect

CUSTOMER = "http://localhost:8293"
DASHBOARD = "http://localhost:8294"
ORIGIN = "http://localhost:8092"
ENGINEERING_ORIGIN = "http://localhost:5173"


def contains_value(node, expected):
    if isinstance(node, dict):
        return any(contains_value(value, expected) for value in node.values())
    if isinstance(node, list):
        return any(contains_value(value, expected) for value in node)
    return node == expected


def checked(response):
    response.raise_for_status()
    return response.json()


def verify():
    with httpx.Client(base_url=CUSTOMER, headers={"Origin": ORIGIN}, timeout=90) as customer:
        assert customer.get("/simulation/state").status_code == 403
        assert httpx.get(DASHBOARD + "/simulation/state", headers={"Origin": ORIGIN}).status_code == 403
        checked(customer.post("/v1/customer/session"))
        restaurants = checked(customer.get("/restaurants"))["restaurants"]
        location = checked(customer.get("/locations"))["locations"][0]
        restaurant = next(r for r in restaurants if r["available"])
        menu = checked(customer.get("/restaurants/" + restaurant["restaurant_id"] + "/menu"))["items"]
        first, second = [i for i in menu if i["available"]][:2]
        cart = {"restaurant_id": restaurant["restaurant_id"], "location_id": location["location_id"],
                "items": [{"menu_item_id": first["item_id"], "quantity": 2},
                          {"menu_item_id": second["item_id"], "quantity": 1}],
                "coupon": "STUDENT10"}
        quote = checked(customer.post("/v1/customer/quotes", json=cart))
        assert quote["discount_paise"] > 0
        key = str(uuid.uuid4())
        data = {"cart": cart, "quote_id": quote["quote_id"], "payment": "Demo Wallet"}
        order = checked(customer.post("/v1/customer/orders", json=data, headers={"Idempotency-Key": key}))
        order_id = order["order_id"]
        replay = checked(customer.post("/v1/customer/orders", json=data, headers={"Idempotency-Key": key}))
        assert replay["order_id"] == order_id
        assert len(checked(customer.get("/v1/customer/orders"))) == 1
        path = "/v1/customer/orders/" + order_id
        assert httpx.get(CUSTOMER + path).status_code == 401
        checked(httpx.get(DASHBOARD + "/health"))
        snapshot = checked(httpx.get(DASHBOARD + "/simulation/state", headers={"Origin": ENGINEERING_ORIGIN}, timeout=30))
        assert contains_value(snapshot, order_id), "Missing from engineering snapshot"
        cookie = customer.cookies.get("zf_checkout")
        with connect("ws://" + urlparse(CUSTOMER).netloc + path + "/events", origin=ORIGIN,
                     additional_headers={"Cookie": "zf_checkout=" + cookie}) as socket:
            event = json.loads(socket.recv(timeout=15))
            assert event["order_id"] == order_id
        print(f"Customer receipt, engineering snapshot and scoped WebSocket matched {order_id}")
        print(f"State {event['state']}, ETA {event['eta_mins']}, discount {quote['discount_paise']} paise")


if __name__ == "__main__":
    verify()
