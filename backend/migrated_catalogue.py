"""Original fictional catalogue for the isolated campus staging simulator."""
import json
import os
from pathlib import Path

from core.catalogue import CAMPUS_RESTAURANTS, CatalogueService
from models.catalogue import MenuItem, RestaurantSummary

ASSETS = Path(__file__).with_name("catalogue_assets")
STAGING_IMAGE_BASE = "https://zestflow-final-connected-staging.onrender.com/catalogue-images"
ANCHORS = dict(zip(
    ("zone-west-tech", "zone-north-campus", "zone-central-city",
     "zone-east-corridor", "zone-south-heritage"),
    CAMPUS_RESTAURANTS,
    strict=True,
))


def enabled():
    return os.getenv("ZESTFLOW_MIGRATED_CATALOGUE") == "1"


class MigratedCatalogue(CatalogueService):
    def __init__(self):
        super().__init__()
        data = json.loads(Path(__file__).with_name("migrated_catalogue.json").read_text(encoding="utf-8"))
        prep = {}
        for row in data["items"]:
            item = MenuItem(
                item_id=row["id"], restaurant_id=row["restaurant"], name=row["name"],
                description=row["description"], category=row["category"], price_inr=row["price"],
                image_url=f'{STAGING_IMAGE_BASE}/{row["image"]}.jpg',
                estimated_kpt_mins=row["prep"], freshness_limit_mins=row["freshness"],
                dietary_type="VEG" if row["dietary"] == "veg" else "NON_VEG",
                available=row["available"],
            )
            if item.item_id in self._items:
                raise ValueError(f"Duplicate catalogue item {item.item_id}")
            self._items[item.item_id] = item
            if item.available:
                prep[item.restaurant_id] = max(prep.get(item.restaurant_id, 0), item.estimated_kpt_mins)
        for row in data["restaurants"]:
            anchor = ANCHORS[row["zone"]]
            restaurant = RestaurantSummary(
                restaurant_id=row["id"], name=row["name"], cuisine_categories=row["cuisines"],
                image_url=f'{STAGING_IMAGE_BASE}/{row["image"]}.jpg',
                coords=anchor.coords, campus_zone_id=anchor.campus_zone_id,
                address=f'Simulated campus pickup | Original fictional listing: {row["address"]}',
                estimated_kpt_mins=prep.get(row["id"], anchor.estimated_kpt_mins),
                available=row["available"] and row["id"] in prep,
            )
            if restaurant.restaurant_id in self._restaurants:
                raise ValueError(f"Duplicate catalogue restaurant {restaurant.restaurant_id}")
            self._restaurants[restaurant.restaurant_id] = restaurant
        missing = {item.restaurant_id for item in self._items.values()} - self._restaurants.keys()
        if missing:
            raise ValueError(f"Menu items reference missing restaurants: {sorted(missing)}")
