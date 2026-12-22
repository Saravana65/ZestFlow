from __future__ import annotations

from typing import Optional

from core.geography import haversine_km
from models.catalogue import (
    CampusLocation,
    CategorySummary,
    DietaryType,
    MenuItem,
    RestaurantSummary,
)

# ==============================================================================
# CAMPUS DEMO CATALOGUE (Customer-Facing Discovery Registry)
# ==============================================================================
# Clearly documented hackathon campus catalogue backed by real Hyderabad/Keesara
# campus coordinates. Orders placed from this catalogue execute through the
# actual OSRM routing, PoolingEngine, TimelyOrderingEngine, and SimulationEngine.
# ==============================================================================

CAMPUS_DELIVERY_LOCATIONS: tuple[CampusLocation, ...] = (
    CampusLocation(
        location_id="LOC_HOSTEL_GATE_2",
        name="Boys Hostel Gate 2",
        gate_name="Hostel Gate 2",
        location_type="HOSTEL",
        display_address="Hostel Gate 2, Campus Zone, Cheeryal, Keesara, Telangana, India",
        coords=[17.5230, 78.6338],
        campus_zone_id="ZONE_NORTH_HOSTELS",
        aliases=["hostel gate 2", "boys hostel gate 2", "bh2 gate", "bh2"],
    ),
    CampusLocation(
        location_id="LOC_GIRLS_HOSTEL_GATE",
        name="Girls Hostel Gate",
        gate_name="Girls Hostel Gate",
        location_type="HOSTEL",
        display_address="Girls Hostel Gate, Campus Zone, Cheeryal, Keesara, Telangana, India",
        coords=[17.5218, 78.6325],
        campus_zone_id="ZONE_NORTH_HOSTELS",
        aliases=["girls hostel gate", "gh gate", "girls hostel"],
    ),
    CampusLocation(
        location_id="LOC_ACADEMIC_MAIN",
        name="Main Academic Block Gate",
        gate_name="Main Academic Block Gate",
        location_type="ACADEMIC",
        display_address="Main Academic Block Gate, Cheeryal, Keesara, Telangana, India",
        coords=[17.5205, 78.6312],
        campus_zone_id="ZONE_ACADEMIC_CORE",
        aliases=["main academic block gate", "academic block gate", "academic block c", "main academic gate"],
    ),
    CampusLocation(
        location_id="LOC_CAMPUS_MAIN_GATE",
        name="Campus Main Gate",
        gate_name="Campus Main Gate",
        location_type="GATE",
        display_address="Campus Main Gate, Cheeryal, Keesara, Telangana, India",
        coords=[17.5198, 78.6305],
        campus_zone_id="ZONE_SOUTH_GATE",
        aliases=["campus main gate", "gcet main gate", "main gate"],
    ),
    CampusLocation(
        location_id="LOC_SPORTS_COMPLEX",
        name="Campus Sports & Innovation Hostel",
        gate_name="Sports Block Gate",
        location_type="HOSTEL",
        display_address="Sports Block Gate, Cheeryal, Keesara, Telangana, India",
        coords=[17.5224, 78.6319],
        campus_zone_id="ZONE_NORTH_HOSTELS",
        aliases=["sports block gate", "sports hostel", "innovation hostel"],
    ),
)

CAMPUS_RESTAURANTS: tuple[RestaurantSummary, ...] = (
    RestaurantSummary(
        restaurant_id="REST_MEHFIL",
        name="Mehfil Biryani",
        cuisine_categories=["Biryani", "Hyderabadi", "North Indian"],
        image_url="https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
        coords=[17.5165, 78.6272],
        available=True,
        estimated_kpt_mins=14.0,
        campus_zone_id="ZONE_KEESARA_HUB",
        address="Mehfil Biryani, Keesara Main Road, Hyderabad, Telangana",
    ),
    RestaurantSummary(
        restaurant_id="REST_PISTA",
        name="Pista House",
        cuisine_categories=["Shawarma", "Haleem", "Mughlai"],
        image_url="https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=800&q=80",
        coords=[17.5120, 78.6220],
        available=True,
        estimated_kpt_mins=12.0,
        campus_zone_id="ZONE_KEESARA_HUB",
        address="Pista House, Cheeryal Cross Road, Hyderabad, Telangana",
    ),
    RestaurantSummary(
        restaurant_id="REST_CREAM",
        name="Cream Stone",
        cuisine_categories=["Ice Cream", "Desserts", "Beverages"],
        image_url="https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80",
        coords=[17.5080, 78.6180],
        available=True,
        estimated_kpt_mins=5.0,
        campus_zone_id="ZONE_SAINIKPURI_WEST",
        address="Cream Stone, Sainikpuri-Keesara Link Road, Hyderabad, Telangana",
    ),
    RestaurantSummary(
        restaurant_id="REST_TANDOOR",
        name="Campus Tandoor Hub",
        cuisine_categories=["North Indian", "Pizza", "Rolls"],
        image_url="https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80",
        coords=[17.5168, 78.6278],
        available=True,
        estimated_kpt_mins=13.0,
        campus_zone_id="ZONE_KEESARA_HUB",
        address="Campus Tandoor Hub, Keesara Road, Hyderabad, Telangana",
    ),
    RestaurantSummary(
        restaurant_id="REST_NIGHT",
        name="Night Canteen",
        cuisine_categories=["South Indian", "Burgers", "Beverages"],
        image_url="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80",
        coords=[17.5190, 78.6295],
        available=True,
        estimated_kpt_mins=8.0,
        campus_zone_id="ZONE_ACADEMIC_CORE",
        address="Night Canteen, GCET Campus Approach Road, Keesara, Telangana",
    ),
    RestaurantSummary(
        restaurant_id="REST_CHUTNEYS",
        name="Chutneys Tiffins",
        cuisine_categories=["South Indian", "Tiffins", "Beverages"],
        image_url="https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80",
        coords=[17.5172, 78.6264],
        available=True,
        estimated_kpt_mins=9.0,
        campus_zone_id="ZONE_KEESARA_HUB",
        address="Chutneys Tiffins, Keesara X Road, Hyderabad, Telangana",
    ),
    RestaurantSummary(
        restaurant_id="REST_WOK",
        name="Wok Express",
        cuisine_categories=["Chinese", "Noodles", "Bowls"],
        image_url="https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80",
        coords=[17.5152, 78.6251],
        available=True,
        estimated_kpt_mins=12.0,
        campus_zone_id="ZONE_KEESARA_HUB",
        address="Wok Express, Cheeryal Main Road, Hyderabad, Telangana",
    ),
    RestaurantSummary(
        restaurant_id="REST_BAKEHOUSE",
        name="Campus Bakehouse",
        cuisine_categories=["Bakery", "Desserts", "Beverages"],
        image_url="https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=80",
        coords=[17.5184, 78.6289],
        available=True,
        estimated_kpt_mins=7.0,
        campus_zone_id="ZONE_ACADEMIC_CORE",
        address="Campus Bakehouse, Near Main Gate, Keesara, Telangana",
    ),
    RestaurantSummary(
        restaurant_id="REST_PUNJABI",
        name="Punjabi Rasoi",
        cuisine_categories=["North Indian", "Punjabi", "Biryani"],
        image_url="https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80",
        coords=[17.5140, 78.6238],
        available=True,
        estimated_kpt_mins=15.0,
        campus_zone_id="ZONE_KEESARA_HUB",
        address="Punjabi Rasoi, ECIL-Keesara Road, Hyderabad, Telangana",
    ),
    RestaurantSummary(
        restaurant_id="REST_BOWL",
        name="Green Bowl Kitchen",
        cuisine_categories=["Healthy", "Salads", "Bowls"],
        image_url="https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80",
        coords=[17.5179, 78.6281],
        available=True,
        estimated_kpt_mins=10.0,
        campus_zone_id="ZONE_ACADEMIC_CORE",
        address="Green Bowl Kitchen, Student Plaza, Keesara, Telangana",
    ),
)

CAMPUS_MENU_ITEMS: tuple[MenuItem, ...] = (
    MenuItem(
        item_id="ITEM_MEHFIL_CHICKEN_BIRYANI",
        restaurant_id="REST_MEHFIL",
        name="Chicken Dum Biryani",
        description="Slow-cooked Hyderabadi basmati rice with spiced chicken, mirchi ka salan, and raita.",
        category="Biryani",
        price_inr=249.0,
        image_url="https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=14.0,
        freshness_limit_mins=30.0,
        available=True,
        dietary_type="NON_VEG",
    ),
    MenuItem(
        item_id="ITEM_MEHFIL_PANEER_BIRYANI",
        restaurant_id="REST_MEHFIL",
        name="Paneer Dum Biryani",
        description="Fragrant saffron biryani layered with grilled malai paneer and roasted cashews.",
        category="Biryani",
        price_inr=229.0,
        image_url="https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=13.0,
        freshness_limit_mins=30.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_MEHFIL_MUTTON_BIRYANI",
        restaurant_id="REST_MEHFIL",
        name="Mutton Biryani",
        description="Traditional royal nizami mutton dum biryani served hot in insulated foil.",
        category="Biryani",
        price_inr=319.0,
        image_url="https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=16.0,
        freshness_limit_mins=30.0,
        available=True,
        dietary_type="NON_VEG",
    ),
    MenuItem(
        item_id="ITEM_PISTA_CHICKEN_SHAWARMA",
        restaurant_id="REST_PISTA",
        name="Chicken Shawarma",
        description="Charcoal-roasted chicken wrapped in warm rumali roti with garlic toum.",
        category="Shawarma",
        price_inr=159.0,
        image_url="https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=10.0,
        freshness_limit_mins=22.0,
        available=True,
        dietary_type="NON_VEG",
    ),
    MenuItem(
        item_id="ITEM_PISTA_HALEEM",
        restaurant_id="REST_PISTA",
        name="Special Hyderabadi Haleem",
        description="Rich slow-pounded wheat and meat delicacy topped with ghee, fried onions, and cashews.",
        category="Haleem",
        price_inr=239.0,
        image_url="https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=11.0,
        freshness_limit_mins=30.0,
        available=True,
        dietary_type="NON_VEG",
    ),
    MenuItem(
        item_id="ITEM_PISTA_FALAFEL_WRAP",
        restaurant_id="REST_PISTA",
        name="Crispy Falafel Wrap",
        description="Herb-spiced chickpea falafel with hummus and pickled vegetables in pita.",
        category="Shawarma",
        price_inr=139.0,
        image_url="https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=9.0,
        freshness_limit_mins=20.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_CREAM_BELGIAN_CHOC",
        restaurant_id="REST_CREAM",
        name="Belgian Chocolate Ice Cream",
        description="Cold-stone smashed dark Belgian chocolate ice cream with choco-fudge & brownie bits.",
        category="Ice Cream",
        price_inr=169.0,
        image_url="https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=4.0,
        freshness_limit_mins=8.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_CREAM_DEATH_BY_CHOC",
        restaurant_id="REST_CREAM",
        name="Death By Chocolate Sundae",
        description="Triple chocolate ice cream sundae layered with warm fudge and roasted almonds.",
        category="Desserts",
        price_inr=199.0,
        image_url="https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=5.0,
        freshness_limit_mins=10.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_CREAM_COLD_COFFEE",
        restaurant_id="REST_CREAM",
        name="Classic Iced Cold Coffee",
        description="Chilled espresso blend with velvety ice cream and cocoa dust.",
        category="Beverages",
        price_inr=119.0,
        image_url="https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=4.0,
        freshness_limit_mins=12.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_TANDOOR_PANEER_PIZZA",
        restaurant_id="REST_TANDOOR",
        name="Tandoori Paneer Pizza",
        description="Wood-fired 10-inch crust topped with smoky tandoori paneer, peppers, and mozzarella.",
        category="Pizza",
        price_inr=269.0,
        image_url="https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=14.0,
        freshness_limit_mins=25.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_TANDOOR_CHICKEN_TIKKA_ROLL",
        restaurant_id="REST_TANDOOR",
        name="Chicken Tikka Kathi Roll",
        description="Flaky paratha stuffed with charcoal chicken tikka, mint chutney, and onions.",
        category="Rolls",
        price_inr=149.0,
        image_url="https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=10.0,
        freshness_limit_mins=22.0,
        available=True,
        dietary_type="NON_VEG",
    ),
    MenuItem(
        item_id="ITEM_TANDOOR_BUTTER_CHICKEN_BOWL",
        restaurant_id="REST_TANDOOR",
        name="Butter Chicken Rice Bowl",
        description="Creamy tomato-butter chicken gravy paired with jeera rice.",
        category="North Indian",
        price_inr=219.0,
        image_url="https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=13.0,
        freshness_limit_mins=28.0,
        available=True,
        dietary_type="NON_VEG",
    ),
    MenuItem(
        item_id="ITEM_NIGHT_MASALA_DOSA",
        restaurant_id="REST_NIGHT",
        name="Crispy Ghee Masala Dosa",
        description="Golden fermented crepe filled with spiced potato masala, coconut chutney, and sambar.",
        category="South Indian",
        price_inr=99.0,
        image_url="https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=8.0,
        freshness_limit_mins=18.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_NIGHT_CHICKEN_BURGER",
        restaurant_id="REST_NIGHT",
        name="Crispy Chicken Burger",
        description="Crunchy spiced chicken fillet with cheddar, lettuce, and peri-peri mayo.",
        category="Burgers",
        price_inr=139.0,
        image_url="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=9.0,
        freshness_limit_mins=20.0,
        available=True,
        dietary_type="NON_VEG",
    ),
    MenuItem(
        item_id="ITEM_NIGHT_FILTER_COFFEE",
        restaurant_id="REST_NIGHT",
        name="Hot Madras Filter Coffee",
        description="Freshly brewed South Indian decoction coffee in a spill-proof thermal flask.",
        category="Beverages",
        price_inr=49.0,
        image_url="https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=4.0,
        freshness_limit_mins=15.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_CHUTNEYS_IDLI_SAMBAR",
        restaurant_id="REST_CHUTNEYS",
        name="Steamed Ghee Idli (3 pcs)",
        description="Soft steamed rice cakes topped with warm ghee, served with ginger chutney and sambar.",
        category="Tiffins",
        price_inr=79.0,
        image_url="https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=7.0,
        freshness_limit_mins=20.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_CHUTNEYS_MLA_PESARATTU",
        restaurant_id="REST_CHUTNEYS",
        name="MLA Pesarattu",
        description="Crisp green gram dosa stuffed with spiced upma and paired with allam chutney.",
        category="South Indian",
        price_inr=109.0,
        image_url="https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=9.0,
        freshness_limit_mins=18.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_WOK_HAKKA_NOODLES",
        restaurant_id="REST_WOK",
        name="Veg Hakka Noodles",
        description="Wok-tossed noodles with crisp cabbage, bell peppers, soy sauce, and spring onions.",
        category="Noodles",
        price_inr=149.0,
        image_url="https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=11.0,
        freshness_limit_mins=22.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_WOK_CHICKEN_FRIED_RICE",
        restaurant_id="REST_WOK",
        name="Schezwan Chicken Fried Rice",
        description="Smoky jasmine fried rice tossed with diced chicken, egg, and house schezwan sauce.",
        category="Chinese",
        price_inr=189.0,
        image_url="https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=12.0,
        freshness_limit_mins=24.0,
        available=True,
        dietary_type="NON_VEG",
    ),
    MenuItem(
        item_id="ITEM_BAKEHOUSE_BROWNIE",
        restaurant_id="REST_BAKEHOUSE",
        name="Warm Walnut Brownie",
        description="Fudgy dark chocolate brownie loaded with roasted walnuts and chocolate drizzle.",
        category="Desserts",
        price_inr=119.0,
        image_url="https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=5.0,
        freshness_limit_mins=25.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_BAKEHOUSE_CHOCO_CROISSANT",
        restaurant_id="REST_BAKEHOUSE",
        name="Chocolate Butter Croissant",
        description="Flaky laminated pastry filled with melted dark chocolate ganache.",
        category="Bakery",
        price_inr=99.0,
        image_url="https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=6.0,
        freshness_limit_mins=28.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_PUNJABI_PANEER_LABABDAR",
        restaurant_id="REST_PUNJABI",
        name="Paneer Lababdar with Naan",
        description="Rich cashew-tomato gravy with soft paneer cubes, served with two butter naans.",
        category="Punjabi",
        price_inr=239.0,
        image_url="https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=15.0,
        freshness_limit_mins=28.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_PUNJABI_CHOLE_BHATURE",
        restaurant_id="REST_PUNJABI",
        name="Punjabi Chole Bhature",
        description="Slow-simmered spiced chickpeas served with two fluffy golden bhature and pickle.",
        category="North Indian",
        price_inr=159.0,
        image_url="https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=13.0,
        freshness_limit_mins=24.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_BOWL_QUINOA_SALAD",
        restaurant_id="REST_BOWL",
        name="Protein Quinoa Power Bowl",
        description="Roasted chickpeas, avocado, cherry tomatoes, cucumber, and lemon-herb dressing.",
        category="Salads",
        price_inr=199.0,
        image_url="https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=9.0,
        freshness_limit_mins=30.0,
        available=True,
        dietary_type="VEG",
    ),
    MenuItem(
        item_id="ITEM_BOWL_GRILLED_PANEER",
        restaurant_id="REST_BOWL",
        name="Herb Grilled Paneer Bowl",
        description="Brown rice bowl topped with grilled paneer, sautéed greens, and roasted corn salsa.",
        category="Healthy",
        price_inr=219.0,
        image_url="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80",
        estimated_kpt_mins=10.0,
        freshness_limit_mins=26.0,
        available=True,
        dietary_type="VEG",
    ),
)


class CatalogueService:
    """In-memory campus demo catalogue supporting discovery, search, and order resolution."""

    def __init__(self) -> None:
        self._restaurants = {r.restaurant_id: r for r in CAMPUS_RESTAURANTS}
        self._items = {m.item_id: m for m in CAMPUS_MENU_ITEMS}
        self._locations = {loc.location_id: loc for loc in CAMPUS_DELIVERY_LOCATIONS}

    def list_restaurants(
        self,
        cuisine: Optional[str] = None,
        available_only: bool = True,
    ) -> list[RestaurantSummary]:
        out = list(self._restaurants.values())
        if available_only:
            out = [r for r in out if r.available]
        if cuisine and cuisine.strip():
            c_norm = cuisine.strip().lower()
            out = [
                r
                for r in out
                if any(c_norm in c.lower() for c in r.cuisine_categories)
            ]
        return out

    def get_restaurant(self, restaurant_id: str) -> Optional[RestaurantSummary]:
        return self._restaurants.get(restaurant_id.strip())

    def find_restaurant_by_name(self, name: str) -> Optional[RestaurantSummary]:
        norm = " ".join((name or "").strip().lower().split())
        if not norm:
            return None
        for r in self._restaurants.values():
            if r.name.lower() == norm:
                return r
        for r in self._restaurants.values():
            if norm in r.name.lower() or r.name.lower() in norm:
                return r
        return None

    def get_menu(
        self,
        restaurant_id: str,
        category: Optional[str] = None,
        dietary_type: Optional[DietaryType] = None,
        available_only: bool = True,
    ) -> list[MenuItem]:
        items = [m for m in self._items.values() if m.restaurant_id == restaurant_id.strip()]
        if available_only:
            items = [m for m in items if m.available]
        if category and category.strip():
            cat_norm = category.strip().lower()
            items = [m for m in items if cat_norm in m.category.lower()]
        if dietary_type:
            items = [m for m in items if m.dietary_type == dietary_type]
        return items

    def get_menu_item(self, item_id: str) -> Optional[MenuItem]:
        return self._items.get(item_id.strip())

    def find_menu_item_by_name(
        self, food_item: str, restaurant_id: Optional[str] = None
    ) -> Optional[MenuItem]:
        norm = " ".join((food_item or "").strip().lower().split())
        if not norm:
            return None
        pool = [
            m
            for m in self._items.values()
            if restaurant_id is None or m.restaurant_id == restaurant_id
        ]
        for m in pool:
            if m.name.lower() == norm:
                return m
        for m in pool:
            if norm in m.name.lower() or m.name.lower() in norm:
                return m
        return None

    def list_categories(self, available_only: bool = True) -> list[CategorySummary]:
        cat_items: dict[str, list[MenuItem]] = {}
        for item in self._items.values():
            if available_only and not item.available:
                continue
            cat_items.setdefault(item.category, []).append(item)

        summaries: list[CategorySummary] = []
        for cat_name, items in sorted(cat_items.items()):
            slug = "CAT_" + "_".join(cat_name.upper().split())
            rest_count = len({i.restaurant_id for i in items})
            summaries.append(
                CategorySummary(
                    category_id=slug,
                    name=cat_name,
                    item_count=len(items),
                    restaurant_count=rest_count,
                    image_url=items[0].image_url,
                )
            )
        return summaries

    def search(
        self,
        q: str = "",
        cuisine: Optional[str] = None,
        category: Optional[str] = None,
        available_only: bool = True,
    ) -> tuple[list[RestaurantSummary], list[MenuItem]]:
        q_norm = " ".join((q or "").strip().lower().split())
        restaurants = self.list_restaurants(cuisine=cuisine, available_only=available_only)
        items = list(self._items.values())
        if available_only:
            items = [m for m in items if m.available]

        if cuisine and cuisine.strip():
            allowed_rests = {r.restaurant_id for r in restaurants}
            items = [m for m in items if m.restaurant_id in allowed_rests]

        if category and category.strip():
            cat_norm = category.strip().lower()
            items = [m for m in items if cat_norm in m.category.lower()]
            cat_rest_ids = {m.restaurant_id for m in items}
            restaurants = [r for r in restaurants if r.restaurant_id in cat_rest_ids]

        if q_norm:
            restaurants = [
                r
                for r in restaurants
                if q_norm in r.name.lower()
                or any(q_norm in c.lower() for c in r.cuisine_categories)
                or q_norm in r.address.lower()
            ]
            items = [
                m
                for m in items
                if q_norm in m.name.lower()
                or q_norm in m.description.lower()
                or q_norm in m.category.lower()
            ]

        return restaurants, items

    def list_locations(self, zone_id: Optional[str] = None) -> list[CampusLocation]:
        locs = list(self._locations.values())
        if zone_id and zone_id.strip():
            z_norm = zone_id.strip().upper()
            locs = [loc for loc in locs if loc.campus_zone_id.upper() == z_norm]
        return locs

    def get_location(self, location_id: str) -> Optional[CampusLocation]:
        return self._locations.get(location_id.strip())

    def find_location_by_name(self, name: str) -> Optional[CampusLocation]:
        norm = " ".join((name or "").strip().lower().split())
        if not norm:
            return None
        for loc in self._locations.values():
            if norm == loc.name.lower() or norm == loc.gate_name.lower() or norm in loc.aliases:
                return loc
        for loc in self._locations.values():
            if any(alias in norm for alias in loc.aliases):
                return loc
        return None

    def resolve_zone_for_coords(self, coords: list[float]) -> Optional[str]:
        if len(coords) != 2:
            return None
        best_loc: Optional[CampusLocation] = None
        best_dist = float("inf")
        for loc in self._locations.values():
            d = haversine_km(coords[0], coords[1], loc.coords[0], loc.coords[1])
            if d < best_dist:
                best_dist = d
                best_loc = loc
        if best_loc is not None and best_dist <= 1.5:
            return best_loc.campus_zone_id
        return None


catalogue_service = CatalogueService()
