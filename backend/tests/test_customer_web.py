from fastapi.testclient import TestClient
import main
from customer_web import customer_app, settings
from tests.test_checkout_v1 import BASE, checkout, post


def test_web(tmp_path, monkeypatch):
    monkeypatch.setenv("CHECKOUT_DB", str(tmp_path/"web.db"))
    with TestClient(customer_app, base_url="https://testserver") as c:
        c.headers["origin"] = settings.frontend_origins[0]
        assert c.get("/restaurants").headers["access-control-allow-origin"] == c.headers["origin"]
        assert c.get("/orders").status_code == 403
        assert c.get("/health", headers={"origin":"https://invalid.example"}).status_code == 403
        assert "Secure" in c.post(BASE+"/session").headers["set-cookie"]
        url = BASE+"/orders/"+post(c, checkout(c)).json()["order_id"]
        key = c.post(url+"/grant").json()["grant"]
        with c.websocket_connect(url+"/events", subprotocols=["zf.v1", key]) as ws:
            assert ws.accepted_subprotocol == "zf.v1"
        c.cookies.clear()
        assert c.post(url+"/grant").status_code == 401


def test_provider_retry(tmp_path, monkeypatch):
    monkeypatch.setenv("CHECKOUT_DB", str(tmp_path/"retry.db"))
    with TestClient(customer_app, base_url="https://testserver") as c:
        c.post(BASE+"/session")
        data = checkout(c)

        async def unavailable(*args, **kwargs):
            raise main.RoutingProviderError("network unavailable")

        with monkeypatch.context() as patch:
            patch.setattr(main.grounding_agent, "ground_order", unavailable)
            assert post(c, data).status_code == 503
        oid = post(c, data).json()["order_id"]
        assert post(c, data).json()["order_id"] == oid
        assert len(c.get(BASE+"/orders").json()) == 1


def test_connected_checkout_options(tmp_path, monkeypatch):
    monkeypatch.setenv("CHECKOUT_DB", str(tmp_path / "options.db"))
    with TestClient(customer_app, base_url="https://testserver") as c:
        c.post(BASE + "/session")
        options = c.get(BASE + "/options").json()
        data = checkout(c)
        cart = {**data["cart"], "delivery_mode": "CAMPUS_POOL",
                "delivery_timing": "SCHEDULED", "scheduled_at": options["slots"][0],
                "coupon": "STUDENT10", "delivery_note": "Meet at the gate"}
        cart["items"] = [{**item, "customization_ids": ["SEPARATE_PACKING"]}
                         for item in cart["items"]]
        quote = c.post(BASE + "/quotes", json=cart)
        assert quote.status_code == 200, quote.text
        body = quote.json()
        assert body["discount_paise"] == min(body["subtotal_paise"] // 10, 6000)
        order = post(c, {**data, "cart": cart, "quote_id": body["quote_id"]})
        assert order.status_code == 200, order.text
        receipt = order.json()
        assert receipt["state"] == "SCHEDULED_HOLD"
        assert receipt["delivery_note"] == cart["delivery_note"]
        assert receipt["items"][0]["customization_ids"] == ["SEPARATE_PACKING"]
        assert receipt["target_time"] == cart["scheduled_at"]
        assert main.engine.orders[receipt["order_id"]].allow_pool
