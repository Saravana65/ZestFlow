"""Expanded synthetic Hyderabad/Campus restaurant & menu catalogue (30 restaurants, 300+ dishes).

All restaurants, ratings, promotions, and prices are explicitly synthetic demonstration data.
Preserves the original 10 campus restaurant IDs while expanding discovery and multi-item ordering.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Optional

from core.catalogue import CAMPUS_DELIVERY_LOCATIONS, CAMPUS_MENU_ITEMS, CAMPUS_RESTAURANTS
from core.geography import haversine_km


@dataclass(frozen=True)
class ExpandedMenuVariant:
    variant_id: str
    name: str
    price_delta_paise: int


@dataclass(frozen=True)
class ExpandedMenuAddon:
    addon_id: str
    name: str
    price_paise: int
    dietary_type: str = "VEG"


@dataclass(frozen=True)
class ExpandedMenuItem:
    item_id: str
    restaurant_id: str
    name: str
    description: str
    category: str
    price_paise: int
    image_url: str
    estimated_kpt_mins: float
    freshness_limit_mins: float
    freshness_profile: str
    dietary_type: str  # VEG | NON_VEG | VEGAN
    available: bool = True
    variants: tuple[ExpandedMenuVariant, ...] = ()
    addons: tuple[ExpandedMenuAddon, ...] = ()
    rating_demo: float = 4.3
    is_demo_estimate: bool = True

    def to_dict(self) -> dict[str, Any]:
        return {
            "item_id": self.item_id,
            "restaurant_id": self.restaurant_id,
            "name": self.name,
            "description": self.description,
            "category": self.category,
            "price_paise": self.price_paise,
            "price_inr": round(self.price_paise / 100.0, 2),
            "image_url": self.image_url,
            "estimated_kpt_mins": self.estimated_kpt_mins,
            "freshness_limit_mins": self.freshness_limit_mins,
            "freshness_profile": self.freshness_profile,
            "dietary_type": self.dietary_type,
            "available": self.available,
            "variants": [
                {
                    "variant_id": v.variant_id,
                    "name": v.name,
                    "price_delta_paise": v.price_delta_paise,
                    "price_delta_inr": round(v.price_delta_paise / 100.0, 2),
                }
                for v in self.variants
            ],
            "addons": [
                {
                    "addon_id": a.addon_id,
                    "name": a.name,
                    "price_paise": a.price_paise,
                    "price_inr": round(a.price_paise / 100.0, 2),
                    "dietary_type": a.dietary_type,
                }
                for a in self.addons
            ],
            "rating_demo": self.rating_demo,
            "is_demo_estimate": self.is_demo_estimate,
        }


@dataclass(frozen=True)
class ExpandedRestaurant:
    restaurant_id: str
    name: str
    cuisine_categories: tuple[str, ...]
    image_url: str
    lat: float
    lon: float
    campus_zone_id: str
    address: str
    estimated_kpt_mins: float
    operating_hours: str
    price_for_two_paise: int
    rating_demo: float
    promo_badge: str
    is_veg_only: bool
    available: bool = True
    is_demo_catalogue: bool = True

    def to_dict(self, ref_lat: float = 17.5230, ref_lon: float = 78.6338) -> dict[str, Any]:
        dist_km = round(haversine_km(self.lat, self.lon, ref_lat, ref_lon), 2)
        eta_mins = round(self.estimated_kpt_mins + max(5.0, dist_km * 4.5), 0)
        return {
            "restaurant_id": self.restaurant_id,
            "name": self.name,
            "cuisine_categories": list(self.cuisine_categories),
            "image_url": self.image_url,
            "coords": [self.lat, self.lon],
            "campus_zone_id": self.campus_zone_id,
            "address": self.address,
            "estimated_kpt_mins": self.estimated_kpt_mins,
            "estimated_delivery_mins": int(eta_mins),
            "delivery_distance_km": dist_km,
            "operating_hours": self.operating_hours,
            "price_for_two_paise": self.price_for_two_paise,
            "price_for_two_inr": round(self.price_for_two_paise / 100.0, 2),
            "rating_demo": self.rating_demo,
            "promo_badge": self.promo_badge,
            "is_veg_only": self.is_veg_only,
            "available": self.available,
            "is_demo_catalogue": self.is_demo_catalogue,
        }


_CATEGORY_IMAGES: dict[str, str] = {
    "Biryani": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
    "South Indian": "https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=800&q=80",
    "North Indian": "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80",
    "Pizza": "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80",
    "Burgers": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80",
    "Chinese": "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80",
    "Bowls": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
    "Bakery": "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
    "Desserts": "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=80",
    "Beverages": "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80",
    "Healthy": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80",
    "Cafe": "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80",
}

_DISH_TEMPLATES: dict[str, list[tuple[str, str, int, str, float, float, str]]] = {
    "Biryani": [
        ("Signature Dum Biryani", "Slow-cooked basmati rice layered with aromatic spices", 24900, "NON_VEG", 14.0, 40.0, "HOT_MEAL"),
        ("Paneer Zafrani Biryani", "Char-grilled paneer cubes tossed in saffron rice", 21900, "VEG", 13.0, 40.0, "HOT_MEAL"),
        ("Subz Veg Handi Biryani", "Garden vegetables cooked in sealed earthen pot", 18900, "VEGAN", 12.0, 40.0, "HOT_MEAL"),
        ("Chicken 65 Fry Biryani", "Crispy spiced chicken bites over Hyderabadi rice", 26900, "NON_VEG", 15.0, 35.0, "CRISPY_FRIED"),
        ("Mirchi Ka Salan & Raita Combo", "Traditional peanut-sesame gravy with cooling raita", 7900, "VEGAN", 5.0, 45.0, "HOT_MEAL"),
    ],
    "South Indian": [
        ("Ghee Roast Masala Dosa", "Crisp fermented crepe with spiced potato masala", 11900, "VEG", 9.0, 20.0, "CRISPY_FRIED"),
        ("Steamed Idli & Medu Vada", "Three pillowy idlis with crispy lentil vada & sambar", 8900, "VEGAN", 7.0, 25.0, "HOT_MEAL"),
        ("Pesarattu Upma", "Green gram dosa stuffed with ginger-spiced semolina", 12900, "VEGAN", 10.0, 22.0, "CRISPY_FRIED"),
        ("Podi Butter Utappam", "Thick rice pancake dusted with roasted gunpowder podi", 13500, "VEG", 10.0, 22.0, "HOT_MEAL"),
        ("Filter Kaapi Flask (250ml)", "Decoction coffee frothed with farm milk", 7500, "VEG", 5.0, 25.0, "HOT_BEVERAGE"),
    ],
    "North Indian": [
        ("Butter Chicken Bowl", "Tandoori chicken simmered in velvety tomato-butter gravy", 25900, "NON_VEG", 14.0, 40.0, "HOT_MEAL"),
        ("Dal Makhani & Garlic Naan", "24-hour black lentils with two charred garlic naans", 21900, "VEG", 13.0, 35.0, "HOT_MEAL"),
        ("Paneer Tikka Lababdar", "Cottage cheese in spiced onion-tomato reduction", 22900, "VEG", 13.0, 38.0, "HOT_MEAL"),
        ("Chole Bhature Platter", "Spiced chickpeas with puffed golden bhaturas & pickle", 15900, "VEGAN", 11.0, 22.0, "CRISPY_FRIED"),
        ("Tandoori Roti Basket (4 pcs)", "Whole-wheat clay oven rotis brushed with butter", 9900, "VEG", 8.0, 25.0, "BAKERY"),
    ],
    "Pizza": [
        ("Margherita Artisanal 10\"", "San Marzano tomato base, fresh mozzarella & basil", 23900, "VEG", 13.0, 25.0, "PIZZA"),
        ("Smoked Peri-Peri Chicken Pizza", "Charred peri-peri chicken, jalapeños & red onions", 29900, "NON_VEG", 14.0, 25.0, "PIZZA"),
        ("Farmhouse Garden Thin Crust", "Bell peppers, mushrooms, olives & sweet corn", 25900, "VEG", 13.0, 25.0, "PIZZA"),
        ("Vegan Roasted Veggie Flatbread", "Dairy-free herb crust with zucchini & sun-dried tomatoes", 24900, "VEGAN", 12.0, 25.0, "PIZZA"),
        ("Cheesy Garlic Breadsticks", "Oven-baked herb sticks with marinara dip", 12900, "VEG", 9.0, 20.0, "BAKERY"),
    ],
    "Burgers": [
        ("Double Smash Chicken Burger", "Seared chicken patties, cheddar & house smoky sauce", 21900, "NON_VEG", 11.0, 22.0, "BURGER"),
        ("Crispy Herb Paneer Burger", "Panko-crusted paneer fillet with mint mayo", 18900, "VEG", 10.0, 22.0, "BURGER"),
        ("Plant-Based Crunch Burger", "Crispy chickpea-quinoa patty with vegan slaw", 19900, "VEGAN", 10.0, 22.0, "BURGER"),
        ("Peri-Peri Crinkle Fries", "Crisp golden fries tossed in spicy seasoning", 9900, "VEGAN", 7.0, 15.0, "CRISPY_FRIED"),
        ("Loaded Cheese Jalapeño Nuggets", "Warm cheddar-filled bites with chipotle dip", 13900, "VEG", 8.0, 18.0, "CRISPY_FRIED"),
    ],
    "Chinese": [
        ("Schezwan Hakka Noodles", "Wok-tossed noodles with crisp vegetables & chili oil", 16900, "VEGAN", 10.0, 30.0, "HOT_MEAL"),
        ("Chilli Chicken Dry", "Crispy chicken tossed with bell peppers & soy glaze", 22900, "NON_VEG", 12.0, 25.0, "CRISPY_FRIED"),
        ("Veg Manchurian Fried Rice", "Steamed wok rice paired with tangy vegetable balls", 17900, "VEGAN", 11.0, 30.0, "HOT_MEAL"),
        ("Crispy Corn Pepper Salt", "Sweet corn kernels flash-fried with scallions", 14900, "VEGAN", 9.0, 18.0, "CRISPY_FRIED"),
        ("Hot & Sour Vegetable Soup", "Peppery broth with mushrooms, tofu & bamboo shoots", 10900, "VEGAN", 7.0, 30.0, "HOT_BEVERAGE"),
    ],
    "Bowls": [
        ("Teriyaki Chicken Rice Bowl", "Grilled chicken over sticky rice with sesame greens", 23900, "NON_VEG", 11.0, 30.0, "HOT_MEAL"),
        ("Chipotle Paneer Burrito Bowl", "Cilantro rice, black beans, salsa & grilled paneer", 21900, "VEG", 10.0, 30.0, "HOT_MEAL"),
        ("Mediterranean Falafel Quinoa Bowl", "Herb falafel, hummus, pickled cabbage & pita", 20900, "VEGAN", 9.0, 30.0, "SALAD"),
        ("Thai Green Curry Bowl", "Fragrant coconut curry with jasmine rice", 22900, "VEGAN", 12.0, 35.0, "HOT_MEAL"),
        ("Protein Egg & Avocado Bowl", "Soft-boiled eggs, roasted sweet potato & greens", 19900, "NON_VEG", 9.0, 25.0, "SALAD"),
    ],
    "Bakery": [
        ("Butter Croissant Duo", "Flaky French-style laminated pastry baked fresh", 14900, "VEG", 6.0, 45.0, "BAKERY"),
        ("Paneer Tikka Puff Pastry", "Golden puff filled with spiced cottage cheese", 8900, "VEG", 6.0, 35.0, "BAKERY"),
        ("Sourdough Avocado Toast", "Toasted artisan sourdough with smashed avocado & chili", 17900, "VEGAN", 8.0, 20.0, "BAKERY"),
        ("Chocolate Hazelnut Éclair", "Choux pastry piped with dark cocoa custard", 12900, "VEG", 5.0, 30.0, "COLD_DESSERT"),
        ("Blueberry Crumb Muffin", "Moist bakery muffin studded with wild blueberries", 9900, "VEG", 5.0, 45.0, "BAKERY"),
    ],
    "Desserts": [
        ("Belgian Dark Chocolate Scoop", "Rich 70% cocoa gelato in insulated tub", 14900, "VEG", 4.0, 14.0, "ICE_CREAM"),
        ("Mango Alphonso Sorbet", "Dairy-free tropical fruit sorbet", 13900, "VEGAN", 4.0, 14.0, "ICE_CREAM"),
        ("Warm Walnut Brownie", "Fudgy chocolate square with roasted walnuts", 12900, "VEG", 6.0, 35.0, "BAKERY"),
        ("Gulab Jamun Duo (Warm)", "Cardamom-scented milk dumplings in rose syrup", 8900, "VEG", 5.0, 35.0, "HOT_MEAL"),
        ("Tiramisu Jar", "Espresso-soaked sponge layered with mascarpone", 16900, "VEG", 4.0, 20.0, "COLD_DESSERT"),
    ],
    "Beverages": [
        ("Cold Brew Tonic", "18-hour steeped Arabica over chilled botanical tonic", 13900, "VEGAN", 4.0, 25.0, "COLD_BEVERAGE"),
        ("Classic Mango Lassi", "Churned yogurt blended with Alphonso mango pulp", 10900, "VEG", 4.0, 20.0, "COLD_BEVERAGE"),
        ("Mint Lemon Cooler", "Freshly muddled lime, mint & sparkling water", 7900, "VEGAN", 4.0, 20.0, "COLD_BEVERAGE"),
        ("Belgian Thick Shake", "Double chocolate milkshake in sealed bottle", 15900, "VEG", 5.0, 18.0, "COLD_BEVERAGE"),
        ("Masala Ginger Chai Flask", "Spiced Assam tea brewed with crushed ginger", 8900, "VEG", 6.0, 25.0, "HOT_BEVERAGE"),
    ],
    "Healthy": [
        ("Quinoa Edamame Power Salad", "Crisp kale, edamame, cherry tomatoes & lemon vinaigrette", 18900, "VEGAN", 7.0, 30.0, "SALAD"),
        ("Grilled Herb Chicken Salad", "Lean protein breast over romaine & olive dressing", 22900, "NON_VEG", 9.0, 25.0, "SALAD"),
        ("Greek Feta & Olive Bowl", "Cucumber, kalamata olives, feta & oregano", 17900, "VEG", 7.0, 30.0, "SALAD"),
        ("Chia Berry Overnight Oats", "Almond milk oats topped with chia & strawberries", 14900, "VEGAN", 4.0, 25.0, "COLD_DESSERT"),
        ("ABC Cold-Pressed Juice", "Apple, beetroot & carrot without added sugar", 11900, "VEGAN", 4.0, 25.0, "COLD_BEVERAGE"),
    ],
    "Cafe": [
        ("Iced Vietnamese Latte", "Double espresso over sweetened condensed milk", 14900, "VEG", 5.0, 20.0, "COLD_BEVERAGE"),
        ("Hot Cappuccino (250ml)", "Velvety micro-foam over single-origin espresso", 12900, "VEG", 5.0, 20.0, "HOT_BEVERAGE"),
        ("Pesto Mozzarella Panini", "Pressed ciabatta with basil pesto & grilled tomatoes", 17900, "VEG", 8.0, 22.0, "BAKERY"),
        ("Smoked Chicken Club Sandwich", "Triple-layer toasted sandwich with herb mayo", 19900, "NON_VEG", 9.0, 22.0, "BAKERY"),
        ("Matcha Oat Latte", "Ceremonial grade matcha whisked with oat milk", 16900, "VEGAN", 5.0, 20.0, "HOT_BEVERAGE"),
    ],
}

_RESTAURANT_SPECS: list[tuple[str, str, tuple[str, ...], float, float, str, str, float, str, int, float, str, bool]] = [
    ("REST_MEHFIL", "Mehfil Biryani", ("Biryani", "North Indian"), 17.5165, 78.6272, "ZONE_SOUTH_GATE", "Keesara Main Rd, Cheeryal", 14.0, "11:00 - 23:30", 50000, 4.5, "20% OFF up to ₹80 (Demo)", False),
    ("REST_PISTA_HOUSE", "Pista House", ("Biryani", "Desserts"), 17.5174, 78.6285, "ZONE_SOUTH_GATE", "Banjara Arcade, Keesara", 12.0, "11:00 - 23:45", 45000, 4.4, "Free Delivery (Demo)", False),
    ("REST_CREAM_STONE", "Cream Stone", ("Desserts", "Beverages"), 17.5186, 78.6296, "ZONE_ACADEMIC_CORE", "Student Plaza, Cheeryal", 5.0, "12:00 - 00:30", 32000, 4.6, "Buy 1 Get 1 Scoops (Demo)", True),
    ("REST_CAMPUS_TANDOOR", "Campus Tandoor Hub", ("North Indian", "Biryani"), 17.5192, 78.6301, "ZONE_ACADEMIC_CORE", "Academic Junction, Keesara", 13.0, "11:30 - 23:00", 42000, 4.3, "₹50 OFF above ₹249 (Demo)", False),
    ("REST_NIGHT_CANTEEN", "Night Canteen", ("Burgers", "Chinese"), 17.5210, 78.6318, "ZONE_NORTH_HOSTELS", "Hostel Hub Lane 1", 9.0, "18:00 - 03:00", 28000, 4.2, "Late Night 15% OFF (Demo)", False),
    ("REST_CHUTNEYS", "Chutneys Tiffins", ("South Indian", "Beverages"), 17.5170, 78.6279, "ZONE_SOUTH_GATE", "Temple Square, Cheeryal", 9.0, "06:30 - 22:30", 26000, 4.5, "Breakfast Combo ₹149 (Demo)", True),
    ("REST_BARKAAS", "Barkaas Mandi House", ("Biryani", "North Indian"), 17.5160, 78.6265, "ZONE_SOUTH_GATE", "Ring Road West, Keesara", 15.0, "12:00 - 23:30", 55000, 4.4, "Group Feast 20% OFF (Demo)", False),
    ("REST_KARACHI_BAKERY", "Karachi Bakery", ("Bakery", "Desserts"), 17.5180, 78.6290, "ZONE_ACADEMIC_CORE", "Central Market, Cheeryal", 7.0, "08:00 - 22:00", 30000, 4.5, "Fresh Bake Hour (Demo)", True),
    ("REST_WOK_EXPRESS", "Wok Express", ("Chinese", "Bowls"), 17.5195, 78.6304, "ZONE_ACADEMIC_CORE", "Innovation Strip, Campus", 11.0, "11:30 - 23:00", 36000, 4.3, "Combo ₹199 (Demo)", False),
    ("REST_TEA_TIME", "Tea Time Cafe", ("Cafe", "Beverages"), 17.5202, 78.6310, "ZONE_NORTH_HOSTELS", "Library Walk, Campus", 6.0, "07:00 - 23:00", 20000, 4.4, "Chai + Puff ₹99 (Demo)", True),
    ("REST_SHAH_GHOUSE", "Shah Ghouse Kitchen", ("Biryani", "North Indian"), 17.5155, 78.6260, "ZONE_SOUTH_GATE", "Highway Enclave, Keesara", 14.0, "11:00 - 23:59", 52000, 4.6, "Flat ₹75 OFF (Demo)", False),
    ("REST_UADUPI_UPAHAR", "Udupi Upahar", ("South Indian", "Healthy"), 17.5176, 78.6282, "ZONE_SOUTH_GATE", "Station Road, Cheeryal", 8.0, "06:00 - 22:00", 24000, 4.4, "Zero Fee Morning (Demo)", True),
    ("REST_CRUST_CO", "Crust & Oven Co.", ("Pizza", "Bakery"), 17.5189, 78.6299, "ZONE_ACADEMIC_CORE", "Tech Park Food Court", 13.0, "11:00 - 23:30", 48000, 4.5, "25% OFF Pizzas (Demo)", False),
    ("REST_SMASH_LAB", "Smash Burger Lab", ("Burgers", "Beverages"), 17.5206, 78.6314, "ZONE_NORTH_HOSTELS", "North Hostel Plaza", 10.0, "12:00 - 01:00", 38000, 4.3, "Free Fries on ₹299 (Demo)", False),
    ("REST_GREEN_BOWL", "Green Bowl Collective", ("Healthy", "Bowls"), 17.5198, 78.6308, "ZONE_ACADEMIC_CORE", "Wellness Block, Campus", 8.0, "08:00 - 21:30", 40000, 4.6, "100% Vegan Friendly (Demo)", True),
    ("REST_MOMO_NOODLE", "Dragon Wok & Momo", ("Chinese", "Beverages"), 17.5212, 78.6322, "ZONE_NORTH_HOSTELS", "Hostel Gate 1 Corner", 11.0, "12:00 - 23:30", 32000, 4.2, "20% OFF Bowls (Demo)", False),
    ("REST_ROAST_BREW", "Roast & Brew Artisan", ("Cafe", "Bakery"), 17.5184, 78.6294, "ZONE_ACADEMIC_CORE", "Design Studio Courtyard", 7.0, "07:30 - 22:30", 35000, 4.5, "Student Coffee Pass (Demo)", True),
    ("REST_PUNJAB_DHABA", "Punjab Grill & Tandoor", ("North Indian", "Biryani"), 17.5162, 78.6270, "ZONE_SOUTH_GATE", "Keesara Bypass", 14.0, "11:30 - 23:30", 46000, 4.3, "Thali Special ₹199 (Demo)", False),
    ("REST_NAPOLI_SLICE", "Napoli Woodfire Slice", ("Pizza", "Desserts"), 17.5190, 78.6302, "ZONE_ACADEMIC_CORE", "Central Plaza Level 2", 13.0, "11:30 - 23:30", 50000, 4.4, "Free Garlic Bread (Demo)", False),
    ("REST_GELATO_WORKS", "Gelato Works Studio", ("Desserts", "Cafe"), 17.5200, 78.6309, "ZONE_ACADEMIC_CORE", "Amphitheatre Walk", 5.0, "12:00 - 00:00", 30000, 4.7, "Insulated Pack Included", True),
    ("REST_MILLET_KITCHEN", "Deccan Millet Kitchen", ("South Indian", "Healthy"), 17.5179, 78.6288, "ZONE_SOUTH_GATE", "Ayurveda Lane, Cheeryal", 10.0, "07:00 - 21:30", 28000, 4.5, "Clean Fuel 15% OFF (Demo)", True),
    ("REST_POKE_TERIYAKI", "Kyoto Teriyaki Bowls", ("Bowls", "Healthy"), 17.5193, 78.6303, "ZONE_ACADEMIC_CORE", "Engineering Block B", 11.0, "11:00 - 22:30", 44000, 4.4, "₹60 OFF Bowls (Demo)", False),
    ("REST_BOMBAY_CHAAT", "Bombay Street & Grill", ("Burgers", "North Indian"), 17.5209, 78.6317, "ZONE_NORTH_HOSTELS", "Night Market Stall 4", 9.0, "15:00 - 23:30", 25000, 4.2, "Evening Combo ₹129 (Demo)", True),
    ("REST_CHAI_SUTTA", "Kettle & Crumb", ("Cafe", "Bakery"), 17.5214, 78.6324, "ZONE_NORTH_HOSTELS", "Boys Hostel Gate 2", 6.0, "07:00 - 01:00", 22000, 4.4, "Midnight Brew 10% OFF", True),
    ("REST_SPICE_ROUTE", "The Spice Route", ("North Indian", "Chinese"), 17.5168, 78.6276, "ZONE_SOUTH_GATE", "Cheeryal Cross", 13.0, "11:30 - 23:00", 44000, 4.3, "Flat ₹50 OFF (Demo)", False),
    ("REST_FRESH_PRESS", "FreshPress Juicery", ("Healthy", "Beverages"), 17.5197, 78.6306, "ZONE_ACADEMIC_CORE", "Sports Complex Gate", 5.0, "06:30 - 21:00", 26000, 4.6, "Post-Workout 20% OFF", True),
    ("REST_PARADISE_CAMPUS", "Paradise Campus Express", ("Biryani", "Desserts"), 17.5166, 78.6274, "ZONE_SOUTH_GATE", "Main Highway Plaza", 13.0, "11:00 - 23:30", 54000, 4.5, "Express 25m Delivery", False),
    ("REST_TACO_BOWL", "Salsa & Bean Kitchen", ("Bowls", "Burgers"), 17.5203, 78.6311, "ZONE_NORTH_HOSTELS", "Student Union Wing", 10.0, "11:30 - 23:00", 38000, 4.3, "Vegan Options Available", False),
    ("REST_SWEET_TRUTH", "The Sweet Truth Bakehouse", ("Bakery", "Desserts"), 17.5187, 78.6297, "ZONE_ACADEMIC_CORE", "Library Terrace", 6.0, "09:00 - 23:30", 34000, 4.6, "Free Brownie on ₹349", True),
    ("REST_DOSA_FACTORY", "99 Dosa Factory", ("South Indian", "Chinese"), 17.5216, 78.6327, "ZONE_NORTH_HOSTELS", "Girls Hostel Gate", 9.0, "07:00 - 23:00", 24000, 4.4, "Student Special ₹99", True),
]


def _build_expanded_catalogue() -> tuple[list[ExpandedRestaurant], list[ExpandedMenuItem]]:
    restaurants: list[ExpandedRestaurant] = []
    items: list[ExpandedMenuItem] = []

    for r_idx, spec in enumerate(_RESTAURANT_SPECS):
        (
            rid,
            name,
            cuisines,
            lat,
            lon,
            zone,
            addr,
            kpt,
            hours,
            p2,
            rating,
            promo,
            veg_only,
        ) = spec
        primary_cat = cuisines[0]
        r_img = _CATEGORY_IMAGES.get(primary_cat, _CATEGORY_IMAGES["Biryani"])
        restaurants.append(
            ExpandedRestaurant(
                restaurant_id=rid,
                name=name,
                cuisine_categories=cuisines,
                image_url=r_img,
                lat=lat,
                lon=lon,
                campus_zone_id=zone,
                address=addr,
                estimated_kpt_mins=kpt,
                operating_hours=hours,
                price_for_two_paise=p2,
                rating_demo=rating,
                promo_badge=promo,
                is_veg_only=veg_only,
            )
        )

        # Build 10 deterministic menu items per restaurant (300 total)
        dish_idx = 0
        for cat in cuisines:
            templates = _DISH_TEMPLATES.get(cat, _DISH_TEMPLATES["Biryani"])
            for t_name, t_desc, t_paise, t_diet, t_kpt, t_fresh, t_prof in templates:
                dish_idx += 1
                diet = "VEG" if (veg_only and t_diet == "NON_VEG") else t_diet
                item_name = f"{t_name}" if not (veg_only and t_diet == "NON_VEG") else f"Paneer {t_name}"
                item_id = f"{rid}_ITEM_{dish_idx:02d}"
                variants = (
                    ExpandedMenuVariant(f"{item_id}_REG", "Regular", 0),
                    ExpandedMenuVariant(f"{item_id}_LRG", "Large", 6000),
                    ExpandedMenuVariant(f"{item_id}_FAM", "Jumbo Pack", 12000),
                )
                addons = (
                    ExpandedMenuAddon(f"{item_id}_ADD_1", "Extra Dip / Raita", 2500, "VEG"),
                    ExpandedMenuAddon(f"{item_id}_ADD_2", "Mint Masala Chaas", 3900, "VEG"),
                )
                items.append(
                    ExpandedMenuItem(
                        item_id=item_id,
                        restaurant_id=rid,
                        name=item_name,
                        description=t_desc,
                        category=cat,
                        price_paise=t_paise + (r_idx % 3) * 1000,
                        image_url=_CATEGORY_IMAGES.get(cat, r_img),
                        estimated_kpt_mins=t_kpt,
                        freshness_limit_mins=t_fresh,
                        freshness_profile=t_prof,
                        dietary_type=diet,
                        available=True,
                        variants=variants,
                        addons=addons,
                        rating_demo=round(min(4.9, rating + ((dish_idx % 4) - 1) * 0.1), 1),
                    )
                )

    return restaurants, items


EXPANDED_RESTAURANTS, EXPANDED_MENU_ITEMS = _build_expanded_catalogue()
EXPANDED_RESTAURANT_MAP = {r.restaurant_id: r for r in EXPANDED_RESTAURANTS}
EXPANDED_MENU_ITEM_MAP = {m.item_id: m for m in EXPANDED_MENU_ITEMS}
