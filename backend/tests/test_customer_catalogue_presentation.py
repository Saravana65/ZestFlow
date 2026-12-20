from main import _with_customer_catalogue_metadata, catalogue_service


def test_customer_catalogue_metadata_matches_orderable_menu_on_all_routes(client):
    restaurants = client.get("/restaurants").json()["restaurants"]
    assert restaurants
    search_rows = client.get("/search").json()["restaurants"]
    search = {r["restaurant_id"]: r for r in search_rows}
    for restaurant in restaurants:
        rid = restaurant["restaurant_id"]
        detail = client.get(f"/restaurants/{rid}").json()
        menu = detail["menu"]
        available = [i for i in menu if i["available"] and restaurant["available"]]
        expected = {
            "starting_price_inr": min((i["price_inr"] for i in available), default=None),
            "available_menu_count": len(available),
            "is_veg_only": all(i["dietary_type"] == "VEG" for i in menu) if menu else None,
        }
        for row in (restaurant, search[rid], detail["restaurant"]):
            assert {key: row[key] for key in expected} == expected


def test_closed_restaurant_has_no_orderable_starting_price():
    restaurant = catalogue_service.get_restaurant("REST_MEHFIL")
    assert restaurant is not None
    closed = _with_customer_catalogue_metadata(restaurant.model_copy(update={"available": False}))
    assert closed.starting_price_inr is None
    assert closed.available_menu_count == 0
    assert closed.is_veg_only is False


def test_customer_search_uses_dietary_and_budget_filters(client):
    response = client.get("/search", params={"dietary": "VEG", "max_price_inr": 200})
    assert response.status_code == 200
    data = response.json()
    assert data["items"]
    assert all(i["dietary_type"] == "VEG" and i["price_inr"] <= 200 for i in data["items"])
    assert data["total_items"] == len(data["items"])
    for restaurant in data["restaurants"]:
        menu = catalogue_service.get_menu(restaurant["restaurant_id"])
        assert any(i.dietary_type == "VEG" and i.price_inr <= 200 for i in menu)
