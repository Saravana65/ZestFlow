import { Restaurant } from '@/models';
import { IMAGE_REGISTRY } from '@/data/imageRegistry';
import { catalogueBranches } from './restaurantBranches';
import { catalogueOffers } from './offers';

const branchMap = new Map(catalogueBranches.map((b) => [b.id, b]));
const offerMap = new Map(catalogueOffers.map((o) => [o.id, o]));

type RawRestaurant = Omit<Restaurant, 'imageUrl' | 'galleryImages' | 'branch' | 'offer'> & {
  imageKey: string;
  galleryKeys: string[];
  branchId: string;
  offerId?: string;
};

const RAW_RESTAURANTS: RawRestaurant[] = [
  {
    "id": "rest-saffron-kitchen",
    "brandId": "brand-biryani",
    "name": "Saffron Bowl & Biryani",
    "description": "Fictional demonstration biryani kitchen serving Gachibowli, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Gachibowli",
    "deliveryZoneId": "zone-west-tech",
    "rating": 3.9,
    "ratingCount": 2036,
    "ratingCountLabel": "2.0K+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 29,
    "distanceKm": 1.7,
    "costForTwo": 430,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-freedel",
    "branchId": "branch-rest-saffron-kitchen",
    "isDemoData": true
  },
  {
    "id": "rest-hearth-crust",
    "brandId": "brand-south-indian",
    "name": "Hearth & Crust Woodfire",
    "description": "Fictional demonstration south indian kitchen serving Kondapur, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "Kondapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.1,
    "ratingCount": 2045,
    "ratingCountLabel": "2.0K+",
    "etaMinutesMin": 17,
    "etaMinutesMax": 23,
    "distanceKm": 2.5,
    "costForTwo": 260,
    "minOrderAmount": 129,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "affordable",
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hearth-crust",
    "isDemoData": true
  },
  {
    "id": "rest-dakshin-tiffin",
    "brandId": "brand-north-indian-punjabi",
    "name": "Dakshin Tiffin House",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Madhapur, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Madhapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.7,
    "ratingCount": 904,
    "ratingCountLabel": "904+",
    "etaMinutesMin": 20,
    "etaMinutesMax": 27,
    "distanceKm": 4.2,
    "costForTwo": 300,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-dakshin-tiffin",
    "isDemoData": true
  },
  {
    "id": "rest-wok-momo",
    "brandId": "brand-pizza-continental",
    "name": "Wok & Momo Express",
    "description": "Fictional demonstration pizza & continental kitchen serving HITEC City, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "HITEC City",
    "deliveryZoneId": "zone-west-tech",
    "rating": 3.7,
    "ratingCount": 1122,
    "ratingCountLabel": "1.1K+",
    "etaMinutesMin": 31,
    "etaMinutesMax": 36,
    "distanceKm": 2.7,
    "costForTwo": 460,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-pool25",
    "branchId": "branch-rest-wok-momo",
    "isDemoData": true
  },
  {
    "id": "rest-campus-burger",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Quad Burger & Shakes",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Kukatpally, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Kukatpally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.2,
    "ratingCount": 2751,
    "ratingCountLabel": "2.8K+",
    "etaMinutesMin": 17,
    "etaMinutesMax": 24,
    "distanceKm": 2.4,
    "costForTwo": 260,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "affordable",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-campus-burger",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-006",
    "brandId": "brand-chinese-asian",
    "name": "Lantern Express",
    "description": "Fictional demonstration chinese & asian kitchen serving KPHB, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "KPHB",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4,
    "ratingCount": 2229,
    "ratingCountLabel": "2.2K+",
    "etaMinutesMin": 19,
    "etaMinutesMax": 26,
    "distanceKm": 3.4,
    "costForTwo": 280,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-006",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-007",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Velvet Bakery",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Miyapur, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Miyapur",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4,
    "ratingCount": 1496,
    "ratingCountLabel": "1.5K+",
    "etaMinutesMin": 24,
    "etaMinutesMax": 30,
    "distanceKm": 4,
    "costForTwo": 220,
    "minOrderAmount": 129,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-007",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-008",
    "brandId": "brand-healthy-student-mess",
    "name": "Nutri Mess",
    "description": "Fictional demonstration healthy & student mess kitchen serving Nizampet, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Nizampet",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4,
    "ratingCount": 216,
    "ratingCountLabel": "216+",
    "etaMinutesMin": 22,
    "etaMinutesMax": 29,
    "distanceKm": 3.6,
    "costForTwo": 220,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-008",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-009",
    "brandId": "brand-biryani",
    "name": "Saffron Biryani Darbar",
    "description": "Fictional demonstration biryani kitchen serving Bachupally, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Bachupally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 3.7,
    "ratingCount": 693,
    "ratingCountLabel": "693+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 27,
    "distanceKm": 3.8,
    "costForTwo": 440,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-009",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-010",
    "brandId": "brand-south-indian",
    "name": "Tiffin Bhavan",
    "description": "Fictional demonstration south indian kitchen serving Kompally, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "Kompally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.8,
    "ratingCount": 2280,
    "ratingCountLabel": "2.3K+",
    "etaMinutesMin": 22,
    "etaMinutesMax": 28,
    "distanceKm": 4.9,
    "costForTwo": 210,
    "minOrderAmount": 129,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-010",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-011",
    "brandId": "brand-north-indian-punjabi",
    "name": "Makhani Rasoi",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Ameerpet, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Ameerpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 3.9,
    "ratingCount": 2084,
    "ratingCountLabel": "2.1K+",
    "etaMinutesMin": 20,
    "etaMinutesMax": 25,
    "distanceKm": 4.2,
    "costForTwo": 390,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-011",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-012",
    "brandId": "brand-pizza-continental",
    "name": "Tuscany Pizzeria",
    "description": "Fictional demonstration pizza & continental kitchen serving Begumpet, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Begumpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.5,
    "ratingCount": 2226,
    "ratingCountLabel": "2.2K+",
    "etaMinutesMin": 22,
    "etaMinutesMax": 30,
    "distanceKm": 4.7,
    "costForTwo": 510,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-012",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-013",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Quad Snack Hub",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Jubilee Hills, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Jubilee Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.5,
    "ratingCount": 2032,
    "ratingCountLabel": "2.0K+",
    "etaMinutesMin": 30,
    "etaMinutesMax": 38,
    "distanceKm": 4.2,
    "costForTwo": 210,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-013",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-014",
    "brandId": "brand-chinese-asian",
    "name": "Dragon Kitchen",
    "description": "Fictional demonstration chinese & asian kitchen serving Banjara Hills, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "Banjara Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.5,
    "ratingCount": 2514,
    "ratingCountLabel": "2.5K+",
    "etaMinutesMin": 15,
    "etaMinutesMax": 21,
    "distanceKm": 4.5,
    "costForTwo": 330,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-014",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-015",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Sugar Roasters",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Secunderabad, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Secunderabad",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 4.2,
    "ratingCount": 1962,
    "ratingCountLabel": "2.0K+",
    "etaMinutesMin": 33,
    "etaMinutesMax": 38,
    "distanceKm": 5.7,
    "costForTwo": 160,
    "minOrderAmount": 79,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-015",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-016",
    "brandId": "brand-healthy-student-mess",
    "name": "Vital Greens",
    "description": "Fictional demonstration healthy & student mess kitchen serving Uppal, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Uppal",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 4.5,
    "ratingCount": 2018,
    "ratingCountLabel": "2.0K+",
    "etaMinutesMin": 34,
    "etaMinutesMax": 41,
    "distanceKm": 6.2,
    "costForTwo": 160,
    "minOrderAmount": 79,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable"
    ],
    "hasLivePulseDemo": true,
    "branchId": "branch-rest-hyd-016",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-017",
    "brandId": "brand-biryani",
    "name": "Golconda Handi Kitchen",
    "description": "Fictional demonstration biryani kitchen serving Dilsukhnagar, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Dilsukhnagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.5,
    "ratingCount": 1816,
    "ratingCountLabel": "1.8K+",
    "etaMinutesMin": 27,
    "etaMinutesMax": 35,
    "distanceKm": 5.7,
    "costForTwo": 390,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-017",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-018",
    "brandId": "brand-south-indian",
    "name": "Sri Darshini",
    "description": "Fictional demonstration south indian kitchen serving LB Nagar, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "LB Nagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.4,
    "ratingCount": 1408,
    "ratingCountLabel": "1.4K+",
    "etaMinutesMin": 19,
    "etaMinutesMax": 27,
    "distanceKm": 6,
    "costForTwo": 220,
    "minOrderAmount": 129,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable",
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-018",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-019",
    "brandId": "brand-north-indian-punjabi",
    "name": "Tandoor Junction",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Mehdipatnam, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Mehdipatnam",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 3.9,
    "ratingCount": 414,
    "ratingCountLabel": "414+",
    "etaMinutesMin": 29,
    "etaMinutesMax": 35,
    "distanceKm": 4.2,
    "costForTwo": 340,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": false,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [],
    "hasLivePulseDemo": true,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-019",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-020",
    "brandId": "brand-pizza-continental",
    "name": "Napoli Kitchen",
    "description": "Fictional demonstration pizza & continental kitchen serving Charminar, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Charminar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.2,
    "ratingCount": 1121,
    "ratingCountLabel": "1.1K+",
    "etaMinutesMin": 32,
    "etaMinutesMax": 37,
    "distanceKm": 5.9,
    "costForTwo": 370,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-020",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-021",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Smash Bites",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Gachibowli, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Gachibowli",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.4,
    "ratingCount": 523,
    "ratingCountLabel": "523+",
    "etaMinutesMin": 28,
    "etaMinutesMax": 35,
    "distanceKm": 2.5,
    "costForTwo": 310,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-021",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-022",
    "brandId": "brand-chinese-asian",
    "name": "Noodle House",
    "description": "Fictional demonstration chinese & asian kitchen serving Kondapur, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "Kondapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 3.9,
    "ratingCount": 1897,
    "ratingCountLabel": "1.9K+",
    "etaMinutesMin": 22,
    "etaMinutesMax": 29,
    "distanceKm": 3.2,
    "costForTwo": 260,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "branchId": "branch-rest-hyd-022",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-023",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Bean Patisserie",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Madhapur, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Madhapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.4,
    "ratingCount": 2407,
    "ratingCountLabel": "2.4K+",
    "etaMinutesMin": 31,
    "etaMinutesMax": 36,
    "distanceKm": 3.4,
    "costForTwo": 150,
    "minOrderAmount": 79,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-023",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-024",
    "brandId": "brand-healthy-student-mess",
    "name": "Bowl Fuel",
    "description": "Fictional demonstration healthy & student mess kitchen serving HITEC City, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "HITEC City",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4,
    "ratingCount": 698,
    "ratingCountLabel": "698+",
    "etaMinutesMin": 29,
    "etaMinutesMax": 37,
    "distanceKm": 2.9,
    "costForTwo": 250,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-024",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-025",
    "brandId": "brand-biryani",
    "name": "Deccan Dum House",
    "description": "Fictional demonstration biryani kitchen serving Kukatpally, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Kukatpally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.3,
    "ratingCount": 898,
    "ratingCountLabel": "898+",
    "etaMinutesMin": 19,
    "etaMinutesMax": 24,
    "distanceKm": 3.1,
    "costForTwo": 330,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-025",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-026",
    "brandId": "brand-south-indian",
    "name": "Udupi Tiffin House",
    "description": "Fictional demonstration south indian kitchen serving KPHB, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "KPHB",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.6,
    "ratingCount": 1657,
    "ratingCountLabel": "1.7K+",
    "etaMinutesMin": 15,
    "etaMinutesMax": 22,
    "distanceKm": 3.5,
    "costForTwo": 230,
    "minOrderAmount": 129,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-026",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-027",
    "brandId": "brand-north-indian-punjabi",
    "name": "Pind Haveli",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Miyapur, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Miyapur",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.2,
    "ratingCount": 201,
    "ratingCountLabel": "201+",
    "etaMinutesMin": 22,
    "etaMinutesMax": 27,
    "distanceKm": 3.2,
    "costForTwo": 440,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-027",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-028",
    "brandId": "brand-pizza-continental",
    "name": "Crust Woodfire",
    "description": "Fictional demonstration pizza & continental kitchen serving Nizampet, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Nizampet",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.3,
    "ratingCount": 864,
    "ratingCountLabel": "864+",
    "etaMinutesMin": 18,
    "etaMinutesMax": 23,
    "distanceKm": 3.1,
    "costForTwo": 410,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-028",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-029",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Crunch Burger Club",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Bachupally, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Bachupally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.6,
    "ratingCount": 2363,
    "ratingCountLabel": "2.4K+",
    "etaMinutesMin": 33,
    "etaMinutesMax": 40,
    "distanceKm": 4,
    "costForTwo": 250,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-029",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-030",
    "brandId": "brand-chinese-asian",
    "name": "Wok Bowl",
    "description": "Fictional demonstration chinese & asian kitchen serving Kompally, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "Kompally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.2,
    "ratingCount": 1471,
    "ratingCountLabel": "1.5K+",
    "etaMinutesMin": 31,
    "etaMinutesMax": 38,
    "distanceKm": 4.7,
    "costForTwo": 190,
    "minOrderAmount": 79,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-030",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-031",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Cocoa Roasters",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Ameerpet, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Ameerpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.1,
    "ratingCount": 412,
    "ratingCountLabel": "412+",
    "etaMinutesMin": 18,
    "etaMinutesMax": 23,
    "distanceKm": 4.6,
    "costForTwo": 250,
    "minOrderAmount": 129,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-031",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-032",
    "brandId": "brand-healthy-student-mess",
    "name": "Campus Greens",
    "description": "Fictional demonstration healthy & student mess kitchen serving Begumpet, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Begumpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.5,
    "ratingCount": 600,
    "ratingCountLabel": "600+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 26,
    "distanceKm": 5.1,
    "costForTwo": 250,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-032",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-033",
    "brandId": "brand-biryani",
    "name": "Royal Handi Kitchen",
    "description": "Fictional demonstration biryani kitchen serving Jubilee Hills, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Jubilee Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.5,
    "ratingCount": 802,
    "ratingCountLabel": "802+",
    "etaMinutesMin": 20,
    "etaMinutesMax": 28,
    "distanceKm": 4.3,
    "costForTwo": 360,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-033",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-034",
    "brandId": "brand-south-indian",
    "name": "Kaveri Darshini",
    "description": "Fictional demonstration south indian kitchen serving Banjara Hills, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "Banjara Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.2,
    "ratingCount": 1617,
    "ratingCountLabel": "1.6K+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 26,
    "distanceKm": 5,
    "costForTwo": 200,
    "minOrderAmount": 79,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-034",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-035",
    "brandId": "brand-north-indian-punjabi",
    "name": "Kesar Express",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Secunderabad, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Secunderabad",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 4.7,
    "ratingCount": 1563,
    "ratingCountLabel": "1.6K+",
    "etaMinutesMin": 18,
    "etaMinutesMax": 23,
    "distanceKm": 6,
    "costForTwo": 320,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-035",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-036",
    "brandId": "brand-pizza-continental",
    "name": "Hearth Bakehouse",
    "description": "Fictional demonstration pizza & continental kitchen serving Uppal, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Uppal",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 4.2,
    "ratingCount": 1691,
    "ratingCountLabel": "1.7K+",
    "etaMinutesMin": 34,
    "etaMinutesMax": 41,
    "distanceKm": 5.9,
    "costForTwo": 490,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-036",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-037",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Grill Bites",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Dilsukhnagar, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Dilsukhnagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.4,
    "ratingCount": 2524,
    "ratingCountLabel": "2.5K+",
    "etaMinutesMin": 22,
    "etaMinutesMax": 29,
    "distanceKm": 5.8,
    "costForTwo": 240,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-037",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-038",
    "brandId": "brand-chinese-asian",
    "name": "Bamboo House",
    "description": "Fictional demonstration chinese & asian kitchen serving LB Nagar, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "LB Nagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4,
    "ratingCount": 1917,
    "ratingCountLabel": "1.9K+",
    "etaMinutesMin": 29,
    "etaMinutesMax": 35,
    "distanceKm": 6,
    "costForTwo": 300,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": false,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-038",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-039",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Brew Patisserie",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Mehdipatnam, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Mehdipatnam",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.4,
    "ratingCount": 600,
    "ratingCountLabel": "600+",
    "etaMinutesMin": 34,
    "etaMinutesMax": 41,
    "distanceKm": 5.1,
    "costForTwo": 150,
    "minOrderAmount": 79,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-039",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-040",
    "brandId": "brand-healthy-student-mess",
    "name": "Clean Fuel",
    "description": "Fictional demonstration healthy & student mess kitchen serving Charminar, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Charminar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4,
    "ratingCount": 2506,
    "ratingCountLabel": "2.5K+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 28,
    "distanceKm": 6.6,
    "costForTwo": 200,
    "minOrderAmount": 79,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable"
    ],
    "hasLivePulseDemo": true,
    "branchId": "branch-rest-hyd-040",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-041",
    "brandId": "brand-biryani",
    "name": "Charminar Spice Bowl",
    "description": "Fictional demonstration biryani kitchen serving Gachibowli, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Gachibowli",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.5,
    "ratingCount": 978,
    "ratingCountLabel": "978+",
    "etaMinutesMin": 29,
    "etaMinutesMax": 34,
    "distanceKm": 2.3,
    "costForTwo": 300,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-041",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-042",
    "brandId": "brand-south-indian",
    "name": "Dakshin Cafe",
    "description": "Fictional demonstration south indian kitchen serving Kondapur, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "Kondapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.3,
    "ratingCount": 2621,
    "ratingCountLabel": "2.6K+",
    "etaMinutesMin": 30,
    "etaMinutesMax": 38,
    "distanceKm": 2.9,
    "costForTwo": 210,
    "minOrderAmount": 129,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-042",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-043",
    "brandId": "brand-north-indian-punjabi",
    "name": "Amritsar Haveli",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Madhapur, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Madhapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.7,
    "ratingCount": 718,
    "ratingCountLabel": "718+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 29,
    "distanceKm": 3.2,
    "costForTwo": 430,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-043",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-044",
    "brandId": "brand-pizza-continental",
    "name": "Oven Woodfire",
    "description": "Fictional demonstration pizza & continental kitchen serving HITEC City, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "HITEC City",
    "deliveryZoneId": "zone-west-tech",
    "rating": 3.9,
    "ratingCount": 982,
    "ratingCountLabel": "982+",
    "etaMinutesMin": 23,
    "etaMinutesMax": 28,
    "distanceKm": 3,
    "costForTwo": 390,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-044",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-045",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Street Burger Club",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Kukatpally, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Kukatpally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.7,
    "ratingCount": 446,
    "ratingCountLabel": "446+",
    "etaMinutesMin": 34,
    "etaMinutesMax": 41,
    "distanceKm": 2.8,
    "costForTwo": 320,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-045",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-046",
    "brandId": "brand-chinese-asian",
    "name": "Red Chili Express",
    "description": "Fictional demonstration chinese & asian kitchen serving KPHB, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "KPHB",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.7,
    "ratingCount": 1579,
    "ratingCountLabel": "1.6K+",
    "etaMinutesMin": 31,
    "etaMinutesMax": 37,
    "distanceKm": 3.2,
    "costForTwo": 200,
    "minOrderAmount": 79,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-046",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-047",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Cream Creamery",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Miyapur, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Miyapur",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.7,
    "ratingCount": 2412,
    "ratingCountLabel": "2.4K+",
    "etaMinutesMin": 23,
    "etaMinutesMax": 29,
    "distanceKm": 3.7,
    "costForTwo": 240,
    "minOrderAmount": 129,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-047",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-048",
    "brandId": "brand-healthy-student-mess",
    "name": "Green Kitchen",
    "description": "Fictional demonstration healthy & student mess kitchen serving Nizampet, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Nizampet",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4,
    "ratingCount": 471,
    "ratingCountLabel": "471+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 28,
    "distanceKm": 3.3,
    "costForTwo": 280,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-048",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-049",
    "brandId": "brand-biryani",
    "name": "Nizami Biryani Darbar",
    "description": "Fictional demonstration biryani kitchen serving Bachupally, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Bachupally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.4,
    "ratingCount": 893,
    "ratingCountLabel": "893+",
    "etaMinutesMin": 16,
    "etaMinutesMax": 22,
    "distanceKm": 4,
    "costForTwo": 310,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-049",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-050",
    "brandId": "brand-south-indian",
    "name": "Madras Bhavan",
    "description": "Fictional demonstration south indian kitchen serving Kompally, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "Kompally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.7,
    "ratingCount": 1158,
    "ratingCountLabel": "1.2K+",
    "etaMinutesMin": 27,
    "etaMinutesMax": 33,
    "distanceKm": 4.3,
    "costForTwo": 170,
    "minOrderAmount": 79,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-050",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-051",
    "brandId": "brand-north-indian-punjabi",
    "name": "Dhaba Rasoi",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Ameerpet, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Ameerpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.3,
    "ratingCount": 1513,
    "ratingCountLabel": "1.5K+",
    "etaMinutesMin": 23,
    "etaMinutesMax": 31,
    "distanceKm": 4.4,
    "costForTwo": 260,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-051",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-052",
    "brandId": "brand-pizza-continental",
    "name": "Basil Pizzeria",
    "description": "Fictional demonstration pizza & continental kitchen serving Begumpet, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Begumpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.1,
    "ratingCount": 691,
    "ratingCountLabel": "691+",
    "etaMinutesMin": 18,
    "etaMinutesMax": 25,
    "distanceKm": 4.4,
    "costForTwo": 490,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-052",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-053",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Urban Wrap Co.",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Jubilee Hills, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Jubilee Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 3.7,
    "ratingCount": 2725,
    "ratingCountLabel": "2.7K+",
    "etaMinutesMin": 34,
    "etaMinutesMax": 41,
    "distanceKm": 4.3,
    "costForTwo": 290,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-053",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-054",
    "brandId": "brand-chinese-asian",
    "name": "Bamboo House — Banjara Hills",
    "description": "Fictional demonstration chinese & asian kitchen serving Banjara Hills, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "Banjara Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.8,
    "ratingCount": 667,
    "ratingCountLabel": "667+",
    "etaMinutesMin": 15,
    "etaMinutesMax": 23,
    "distanceKm": 4.3,
    "costForTwo": 220,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-054",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-055",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Sugar Patisserie",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Secunderabad, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Secunderabad",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 4.1,
    "ratingCount": 1593,
    "ratingCountLabel": "1.6K+",
    "etaMinutesMin": 23,
    "etaMinutesMax": 31,
    "distanceKm": 5.2,
    "costForTwo": 230,
    "minOrderAmount": 129,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-055",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-056",
    "brandId": "brand-healthy-student-mess",
    "name": "Vital Fuel",
    "description": "Fictional demonstration healthy & student mess kitchen serving Uppal, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Uppal",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 4.1,
    "ratingCount": 1507,
    "ratingCountLabel": "1.5K+",
    "etaMinutesMin": 32,
    "etaMinutesMax": 39,
    "distanceKm": 5.8,
    "costForTwo": 180,
    "minOrderAmount": 79,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-056",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-057",
    "brandId": "brand-biryani",
    "name": "Golconda Spice Bowl",
    "description": "Fictional demonstration biryani kitchen serving Dilsukhnagar, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Dilsukhnagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 3.7,
    "ratingCount": 2445,
    "ratingCountLabel": "2.4K+",
    "etaMinutesMin": 15,
    "etaMinutesMax": 22,
    "distanceKm": 5.2,
    "costForTwo": 390,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": false,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-057",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-058",
    "brandId": "brand-south-indian",
    "name": "Sri Cafe",
    "description": "Fictional demonstration south indian kitchen serving LB Nagar, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "LB Nagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.3,
    "ratingCount": 2201,
    "ratingCountLabel": "2.2K+",
    "etaMinutesMin": 33,
    "etaMinutesMax": 40,
    "distanceKm": 6.3,
    "costForTwo": 260,
    "minOrderAmount": 129,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-058",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-059",
    "brandId": "brand-north-indian-punjabi",
    "name": "Amritsar Haveli — Mehdipatnam",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Mehdipatnam, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Mehdipatnam",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.6,
    "ratingCount": 1434,
    "ratingCountLabel": "1.4K+",
    "etaMinutesMin": 15,
    "etaMinutesMax": 20,
    "distanceKm": 3.9,
    "costForTwo": 420,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-059",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-060",
    "brandId": "brand-pizza-continental",
    "name": "Oven Woodfire — Charminar",
    "description": "Fictional demonstration pizza & continental kitchen serving Charminar, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Charminar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.7,
    "ratingCount": 601,
    "ratingCountLabel": "601+",
    "etaMinutesMin": 17,
    "etaMinutesMax": 24,
    "distanceKm": 6.2,
    "costForTwo": 440,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-060",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-061",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Smash Burger Club",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Gachibowli, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Gachibowli",
    "deliveryZoneId": "zone-west-tech",
    "rating": 3.8,
    "ratingCount": 228,
    "ratingCountLabel": "228+",
    "etaMinutesMin": 30,
    "etaMinutesMax": 35,
    "distanceKm": 1.6,
    "costForTwo": 210,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-061",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-062",
    "brandId": "brand-chinese-asian",
    "name": "Noodle Express",
    "description": "Fictional demonstration chinese & asian kitchen serving Kondapur, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "Kondapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.5,
    "ratingCount": 1220,
    "ratingCountLabel": "1.2K+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 28,
    "distanceKm": 2.9,
    "costForTwo": 270,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-062",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-063",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Bean Creamery",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Madhapur, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Madhapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.7,
    "ratingCount": 2319,
    "ratingCountLabel": "2.3K+",
    "etaMinutesMin": 23,
    "etaMinutesMax": 30,
    "distanceKm": 3.7,
    "costForTwo": 190,
    "minOrderAmount": 79,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-063",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-064",
    "brandId": "brand-healthy-student-mess",
    "name": "Bowl Kitchen",
    "description": "Fictional demonstration healthy & student mess kitchen serving HITEC City, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "HITEC City",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.4,
    "ratingCount": 969,
    "ratingCountLabel": "969+",
    "etaMinutesMin": 28,
    "etaMinutesMax": 36,
    "distanceKm": 2.9,
    "costForTwo": 210,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-064",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-065",
    "brandId": "brand-biryani",
    "name": "Nizami Biryani Darbar — Kukatpally",
    "description": "Fictional demonstration biryani kitchen serving Kukatpally, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Kukatpally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.1,
    "ratingCount": 2081,
    "ratingCountLabel": "2.1K+",
    "etaMinutesMin": 24,
    "etaMinutesMax": 29,
    "distanceKm": 1.9,
    "costForTwo": 420,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-065",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-066",
    "brandId": "brand-south-indian",
    "name": "Madras Bhavan — KPHB",
    "description": "Fictional demonstration south indian kitchen serving KPHB, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "KPHB",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.4,
    "ratingCount": 1512,
    "ratingCountLabel": "1.5K+",
    "etaMinutesMin": 14,
    "etaMinutesMax": 20,
    "distanceKm": 2.4,
    "costForTwo": 230,
    "minOrderAmount": 129,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-066",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-067",
    "brandId": "brand-north-indian-punjabi",
    "name": "Pind Rasoi",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Miyapur, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Miyapur",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.4,
    "ratingCount": 299,
    "ratingCountLabel": "299+",
    "etaMinutesMin": 20,
    "etaMinutesMax": 25,
    "distanceKm": 4.3,
    "costForTwo": 370,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "quick_delivery"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-067",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-068",
    "brandId": "brand-pizza-continental",
    "name": "Crust Pizzeria",
    "description": "Fictional demonstration pizza & continental kitchen serving Nizampet, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Nizampet",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.1,
    "ratingCount": 1166,
    "ratingCountLabel": "1.2K+",
    "etaMinutesMin": 24,
    "etaMinutesMax": 30,
    "distanceKm": 2.7,
    "costForTwo": 370,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-068",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-069",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Crunch Wrap Co.",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Bachupally, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Bachupally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 3.7,
    "ratingCount": 699,
    "ratingCountLabel": "699+",
    "etaMinutesMin": 29,
    "etaMinutesMax": 36,
    "distanceKm": 4.2,
    "costForTwo": 210,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-069",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-070",
    "brandId": "brand-chinese-asian",
    "name": "Lantern Bowl",
    "description": "Fictional demonstration chinese & asian kitchen serving Kompally, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "Kompally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.7,
    "ratingCount": 1382,
    "ratingCountLabel": "1.4K+",
    "etaMinutesMin": 18,
    "etaMinutesMax": 26,
    "distanceKm": 4.9,
    "costForTwo": 200,
    "minOrderAmount": 79,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-070",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-071",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Cocoa Roasters — Ameerpet",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Ameerpet, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Ameerpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 3.8,
    "ratingCount": 1667,
    "ratingCountLabel": "1.7K+",
    "etaMinutesMin": 19,
    "etaMinutesMax": 27,
    "distanceKm": 3.9,
    "costForTwo": 200,
    "minOrderAmount": 79,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-071",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-072",
    "brandId": "brand-healthy-student-mess",
    "name": "Campus Greens — Begumpet",
    "description": "Fictional demonstration healthy & student mess kitchen serving Begumpet, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Begumpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.3,
    "ratingCount": 1943,
    "ratingCountLabel": "1.9K+",
    "etaMinutesMin": 34,
    "etaMinutesMax": 39,
    "distanceKm": 5.4,
    "costForTwo": 200,
    "minOrderAmount": 79,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-072",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-073",
    "brandId": "brand-biryani",
    "name": "Saffron Handi Kitchen",
    "description": "Fictional demonstration biryani kitchen serving Jubilee Hills, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Jubilee Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 3.7,
    "ratingCount": 2720,
    "ratingCountLabel": "2.7K+",
    "etaMinutesMin": 15,
    "etaMinutesMax": 23,
    "distanceKm": 3.9,
    "costForTwo": 360,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-073",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-074",
    "brandId": "brand-south-indian",
    "name": "Tiffin Darshini",
    "description": "Fictional demonstration south indian kitchen serving Banjara Hills, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "Banjara Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 3.7,
    "ratingCount": 597,
    "ratingCountLabel": "597+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 29,
    "distanceKm": 4.5,
    "costForTwo": 160,
    "minOrderAmount": 79,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-074",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-075",
    "brandId": "brand-north-indian-punjabi",
    "name": "Makhani Express",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Secunderabad, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Secunderabad",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 4.2,
    "ratingCount": 1884,
    "ratingCountLabel": "1.9K+",
    "etaMinutesMin": 27,
    "etaMinutesMax": 35,
    "distanceKm": 5.5,
    "costForTwo": 400,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [],
    "hasLivePulseDemo": false,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-075",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-076",
    "brandId": "brand-pizza-continental",
    "name": "Tuscany Bakehouse",
    "description": "Fictional demonstration pizza & continental kitchen serving Uppal, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Uppal",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 4,
    "ratingCount": 137,
    "ratingCountLabel": "137+",
    "etaMinutesMin": 17,
    "etaMinutesMax": 24,
    "distanceKm": 5.4,
    "costForTwo": 320,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": false,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "branchId": "branch-rest-hyd-076",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-077",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Grill Bites — Dilsukhnagar",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Dilsukhnagar, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Dilsukhnagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.3,
    "ratingCount": 2119,
    "ratingCountLabel": "2.1K+",
    "etaMinutesMin": 19,
    "etaMinutesMax": 27,
    "distanceKm": 5.9,
    "costForTwo": 300,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-077",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-078",
    "brandId": "brand-chinese-asian",
    "name": "Bamboo House — LB Nagar",
    "description": "Fictional demonstration chinese & asian kitchen serving LB Nagar, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "LB Nagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.2,
    "ratingCount": 2682,
    "ratingCountLabel": "2.7K+",
    "etaMinutesMin": 26,
    "etaMinutesMax": 34,
    "distanceKm": 5.5,
    "costForTwo": 270,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-078",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-079",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Brew Creamery — Mehdipatnam",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Mehdipatnam, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Mehdipatnam",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.2,
    "ratingCount": 1938,
    "ratingCountLabel": "1.9K+",
    "etaMinutesMin": 34,
    "etaMinutesMax": 39,
    "distanceKm": 3.7,
    "costForTwo": 260,
    "minOrderAmount": 129,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-079",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-080",
    "brandId": "brand-healthy-student-mess",
    "name": "Clean Kitchen — Charminar",
    "description": "Fictional demonstration healthy & student mess kitchen serving Charminar, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Charminar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.5,
    "ratingCount": 1437,
    "ratingCountLabel": "1.4K+",
    "etaMinutesMin": 22,
    "etaMinutesMax": 28,
    "distanceKm": 6.1,
    "costForTwo": 210,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-080",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-081",
    "brandId": "brand-biryani",
    "name": "Charminar Dum House — Gachibowli",
    "description": "Fictional demonstration biryani kitchen serving Gachibowli, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Gachibowli",
    "deliveryZoneId": "zone-west-tech",
    "rating": 3.8,
    "ratingCount": 165,
    "ratingCountLabel": "165+",
    "etaMinutesMin": 29,
    "etaMinutesMax": 34,
    "distanceKm": 2,
    "costForTwo": 380,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-zest50",
    "branchId": "branch-rest-hyd-081",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-082",
    "brandId": "brand-south-indian",
    "name": "Dakshin Tiffin House — Kondapur",
    "description": "Fictional demonstration south indian kitchen serving Kondapur, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "Kondapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.1,
    "ratingCount": 2123,
    "ratingCountLabel": "2.1K+",
    "etaMinutesMin": 26,
    "etaMinutesMax": 32,
    "distanceKm": 2.9,
    "costForTwo": 230,
    "minOrderAmount": 129,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "affordable"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-082",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-083",
    "brandId": "brand-north-indian-punjabi",
    "name": "Amritsar Haveli — Madhapur",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Madhapur, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Madhapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.3,
    "ratingCount": 654,
    "ratingCountLabel": "654+",
    "etaMinutesMin": 17,
    "etaMinutesMax": 23,
    "distanceKm": 3.5,
    "costForTwo": 360,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-083",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-084",
    "brandId": "brand-pizza-continental",
    "name": "Oven Woodfire — HITEC City",
    "description": "Fictional demonstration pizza & continental kitchen serving HITEC City, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "HITEC City",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.1,
    "ratingCount": 721,
    "ratingCountLabel": "721+",
    "etaMinutesMin": 25,
    "etaMinutesMax": 31,
    "distanceKm": 3,
    "costForTwo": 570,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-084",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-085",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Street Wrap Co. — Kukatpally",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Kukatpally, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Kukatpally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.7,
    "ratingCount": 575,
    "ratingCountLabel": "575+",
    "etaMinutesMin": 24,
    "etaMinutesMax": 29,
    "distanceKm": 2.5,
    "costForTwo": 220,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "branchId": "branch-rest-hyd-085",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-086",
    "brandId": "brand-chinese-asian",
    "name": "Red Chili Bowl — KPHB",
    "description": "Fictional demonstration chinese & asian kitchen serving KPHB, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "KPHB",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4,
    "ratingCount": 1453,
    "ratingCountLabel": "1.5K+",
    "etaMinutesMin": 34,
    "etaMinutesMax": 42,
    "distanceKm": 3.2,
    "costForTwo": 250,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-086",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-087",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Cream Bakery — Miyapur",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Miyapur, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Miyapur",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4,
    "ratingCount": 1952,
    "ratingCountLabel": "2.0K+",
    "etaMinutesMin": 21,
    "etaMinutesMax": 28,
    "distanceKm": 4.2,
    "costForTwo": 280,
    "minOrderAmount": 129,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-087",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-088",
    "brandId": "brand-healthy-student-mess",
    "name": "Green Mess — Nizampet",
    "description": "Fictional demonstration healthy & student mess kitchen serving Nizampet, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Nizampet",
    "deliveryZoneId": "zone-north-campus",
    "rating": 3.9,
    "ratingCount": 668,
    "ratingCountLabel": "668+",
    "etaMinutesMin": 32,
    "etaMinutesMax": 40,
    "distanceKm": 3.1,
    "costForTwo": 260,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable"
    ],
    "hasLivePulseDemo": true,
    "branchId": "branch-rest-hyd-088",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-089",
    "brandId": "brand-biryani",
    "name": "Nizami Biryani Darbar — Bachupally",
    "description": "Fictional demonstration biryani kitchen serving Bachupally, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Bachupally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.2,
    "ratingCount": 1223,
    "ratingCountLabel": "1.2K+",
    "etaMinutesMin": 33,
    "etaMinutesMax": 39,
    "distanceKm": 3.7,
    "costForTwo": 380,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-089",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-090",
    "brandId": "brand-south-indian",
    "name": "Madras Bhavan — Kompally",
    "description": "Fictional demonstration south indian kitchen serving Kompally, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "Kompally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4.6,
    "ratingCount": 2540,
    "ratingCountLabel": "2.5K+",
    "etaMinutesMin": 28,
    "etaMinutesMax": 33,
    "distanceKm": 5.5,
    "costForTwo": 150,
    "minOrderAmount": 79,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-090",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-091",
    "brandId": "brand-north-indian-punjabi",
    "name": "Dhaba Express — Ameerpet",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Ameerpet, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Ameerpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.5,
    "ratingCount": 2565,
    "ratingCountLabel": "2.6K+",
    "etaMinutesMin": 25,
    "etaMinutesMax": 32,
    "distanceKm": 5.2,
    "costForTwo": 340,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-091",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-092",
    "brandId": "brand-pizza-continental",
    "name": "Basil Bakehouse — Begumpet",
    "description": "Fictional demonstration pizza & continental kitchen serving Begumpet, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Begumpet",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.2,
    "ratingCount": 1499,
    "ratingCountLabel": "1.5K+",
    "etaMinutesMin": 15,
    "etaMinutesMax": 21,
    "distanceKm": 4.6,
    "costForTwo": 550,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-092",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-093",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Urban Snack Hub — Jubilee Hills",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Jubilee Hills, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Jubilee Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 4.5,
    "ratingCount": 2331,
    "ratingCountLabel": "2.3K+",
    "etaMinutesMin": 33,
    "etaMinutesMax": 38,
    "distanceKm": 4.5,
    "costForTwo": 250,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-093",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-094",
    "brandId": "brand-chinese-asian",
    "name": "Wok Kitchen — Banjara Hills",
    "description": "Fictional demonstration chinese & asian kitchen serving Banjara Hills, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "Banjara Hills",
    "deliveryZoneId": "zone-central-city",
    "rating": 3.8,
    "ratingCount": 2167,
    "ratingCountLabel": "2.2K+",
    "etaMinutesMin": 17,
    "etaMinutesMax": 22,
    "distanceKm": 5,
    "costForTwo": 210,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "branchId": "branch-rest-hyd-094",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-095",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Cocoa Roasters — Secunderabad",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Secunderabad, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Secunderabad",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 3.9,
    "ratingCount": 1626,
    "ratingCountLabel": "1.6K+",
    "etaMinutesMin": 30,
    "etaMinutesMax": 35,
    "distanceKm": 5.7,
    "costForTwo": 140,
    "minOrderAmount": 79,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": false,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-095",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-096",
    "brandId": "brand-healthy-student-mess",
    "name": "Campus Greens — Uppal",
    "description": "Fictional demonstration healthy & student mess kitchen serving Uppal, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "Uppal",
    "deliveryZoneId": "zone-east-corridor",
    "rating": 4.1,
    "ratingCount": 1857,
    "ratingCountLabel": "1.9K+",
    "etaMinutesMin": 26,
    "etaMinutesMax": 33,
    "distanceKm": 5.9,
    "costForTwo": 210,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-096",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-097",
    "brandId": "brand-biryani",
    "name": "Royal Spice Bowl — Dilsukhnagar",
    "description": "Fictional demonstration biryani kitchen serving Dilsukhnagar, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Dilsukhnagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 3.7,
    "ratingCount": 1177,
    "ratingCountLabel": "1.2K+",
    "etaMinutesMin": 14,
    "etaMinutesMax": 22,
    "distanceKm": 4.7,
    "costForTwo": 390,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "branchId": "branch-rest-hyd-097",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-098",
    "brandId": "brand-south-indian",
    "name": "Kaveri Cafe — LB Nagar",
    "description": "Fictional demonstration south indian kitchen serving LB Nagar, Hyderabad.",
    "cuisines": [
      "South Indian",
      "Breakfast",
      "Filter Coffee"
    ],
    "foodCategories": [
      "dosa",
      "idli",
      "south-indian",
      "breakfast",
      "coffee"
    ],
    "locality": "LB Nagar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.6,
    "ratingCount": 1160,
    "ratingCountLabel": "1.2K+",
    "etaMinutesMin": 34,
    "etaMinutesMax": 39,
    "distanceKm": 5.8,
    "costForTwo": 240,
    "minOrderAmount": 129,
    "imageKey": "img-rest-dakshin-dosa",
    "galleryKeys": [
      "img-rest-dakshin-dosa"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-098",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-099",
    "brandId": "brand-north-indian-punjabi",
    "name": "Kesar Junction — Mehdipatnam",
    "description": "Fictional demonstration north indian & punjabi kitchen serving Mehdipatnam, Hyderabad.",
    "cuisines": [
      "North Indian",
      "Punjabi",
      "Thali"
    ],
    "foodCategories": [
      "north-indian",
      "punjabi",
      "thali",
      "rolls"
    ],
    "locality": "Mehdipatnam",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.4,
    "ratingCount": 2018,
    "ratingCountLabel": "2.0K+",
    "etaMinutesMin": 14,
    "etaMinutesMax": 22,
    "distanceKm": 4.3,
    "costForTwo": 320,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "23:00",
      "slots": [
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "quick_delivery"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-099",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-100",
    "brandId": "brand-pizza-continental",
    "name": "Hearth Kitchen — Charminar",
    "description": "Fictional demonstration pizza & continental kitchen serving Charminar, Hyderabad.",
    "cuisines": [
      "Pizzas",
      "Pasta",
      "Continental"
    ],
    "foodCategories": [
      "pizza",
      "pasta",
      "sandwiches"
    ],
    "locality": "Charminar",
    "deliveryZoneId": "zone-south-heritage",
    "rating": 4.8,
    "ratingCount": 2588,
    "ratingCountLabel": "2.6K+",
    "etaMinutesMin": 29,
    "etaMinutesMax": 36,
    "distanceKm": 5.8,
    "costForTwo": 320,
    "minOrderAmount": 129,
    "imageKey": "img-rest-hearth-pizza",
    "galleryKeys": [
      "img-rest-hearth-pizza"
    ],
    "isVegOnly": false,
    "isPromoted": true,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": false,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "branchId": "branch-rest-hyd-100",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-101",
    "brandId": "brand-burgers-shawarma-fast-food",
    "name": "Grill Bites — Gachibowli",
    "description": "Fictional demonstration burgers, shawarma & fast food kitchen serving Gachibowli, Hyderabad.",
    "cuisines": [
      "Burgers",
      "Fast Food",
      "Shawarma",
      "Rolls"
    ],
    "foodCategories": [
      "burger",
      "shawarma",
      "rolls",
      "sandwiches",
      "fried-chicken"
    ],
    "locality": "Gachibowli",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.2,
    "ratingCount": 743,
    "ratingCountLabel": "743+",
    "etaMinutesMin": 26,
    "etaMinutesMax": 34,
    "distanceKm": 1.9,
    "costForTwo": 220,
    "minOrderAmount": 129,
    "imageKey": "img-food-double-burger",
    "galleryKeys": [
      "img-food-double-burger"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-101",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-102",
    "brandId": "brand-chinese-asian",
    "name": "Bamboo House — Kondapur",
    "description": "Fictional demonstration chinese & asian kitchen serving Kondapur, Hyderabad.",
    "cuisines": [
      "Chinese",
      "Momos",
      "Street Food"
    ],
    "foodCategories": [
      "chinese",
      "momos",
      "street-food"
    ],
    "locality": "Kondapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.5,
    "ratingCount": 1520,
    "ratingCountLabel": "1.5K+",
    "etaMinutesMin": 16,
    "etaMinutesMax": 21,
    "distanceKm": 3.7,
    "costForTwo": 230,
    "minOrderAmount": 129,
    "imageKey": "img-rest-wok-express",
    "galleryKeys": [
      "img-rest-wok-express"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "branchId": "branch-rest-hyd-102",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-103",
    "brandId": "brand-desserts-bakery-cafe",
    "name": "Brew Creamery — Madhapur",
    "description": "Fictional demonstration desserts, bakery & cafe kitchen serving Madhapur, Hyderabad.",
    "cuisines": [
      "Desserts",
      "Bakery",
      "Ice Cream",
      "Coffee",
      "Tea",
      "Juices"
    ],
    "foodCategories": [
      "desserts",
      "ice-cream",
      "cakes",
      "bakery",
      "tea",
      "coffee",
      "juices"
    ],
    "locality": "Madhapur",
    "deliveryZoneId": "zone-west-tech",
    "rating": 3.9,
    "ratingCount": 1247,
    "ratingCountLabel": "1.2K+",
    "etaMinutesMin": 22,
    "etaMinutesMax": 28,
    "distanceKm": 3.7,
    "costForTwo": 200,
    "minOrderAmount": 79,
    "imageKey": "img-food-choco-lava",
    "galleryKeys": [
      "img-food-choco-lava"
    ],
    "isVegOnly": true,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "02:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "affordable",
      "late_night"
    ],
    "hasLivePulseDemo": true,
    "offerId": "off-freedel",
    "branchId": "branch-rest-hyd-103",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-104",
    "brandId": "brand-healthy-student-mess",
    "name": "Clean Kitchen — HITEC City",
    "description": "Fictional demonstration healthy & student mess kitchen serving HITEC City, Hyderabad.",
    "cuisines": [
      "Healthy Food",
      "Protein Meals",
      "Student Mess"
    ],
    "foodCategories": [
      "healthy-meals",
      "protein-meals",
      "thali"
    ],
    "locality": "HITEC City",
    "deliveryZoneId": "zone-west-tech",
    "rating": 4.3,
    "ratingCount": 484,
    "ratingCountLabel": "484+",
    "etaMinutesMin": 30,
    "etaMinutesMax": 35,
    "distanceKm": 3.5,
    "costForTwo": 230,
    "minOrderAmount": 129,
    "imageKey": "img-banner-campus-lunch",
    "galleryKeys": [
      "img-banner-campus-lunch"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "07:00",
      "closesAt": "23:00",
      "slots": [
        "breakfast",
        "lunch",
        "dinner"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "top_rated",
      "campus_popular",
      "affordable"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-pool25",
    "branchId": "branch-rest-hyd-104",
    "isDemoData": true
  },
  {
    "id": "rest-hyd-105",
    "brandId": "brand-biryani",
    "name": "Charminar Dum House — Kukatpally",
    "description": "Fictional demonstration biryani kitchen serving Kukatpally, Hyderabad.",
    "cuisines": [
      "Biryani",
      "North Indian",
      "Kebabs"
    ],
    "foodCategories": [
      "biryani",
      "north-indian",
      "family-meals"
    ],
    "locality": "Kukatpally",
    "deliveryZoneId": "zone-north-campus",
    "rating": 4,
    "ratingCount": 1864,
    "ratingCountLabel": "1.9K+",
    "etaMinutesMin": 18,
    "etaMinutesMax": 26,
    "distanceKm": 2.9,
    "costForTwo": 430,
    "minOrderAmount": 129,
    "imageKey": "img-rest-saffron-biryani",
    "galleryKeys": [
      "img-rest-saffron-biryani"
    ],
    "isVegOnly": false,
    "isPromoted": false,
    "isAvailable": true,
    "operatingHours": {
      "opensAt": "11:00",
      "closesAt": "02:00",
      "slots": [
        "lunch",
        "dinner",
        "late_night"
      ]
    },
    "campusDeliveryEligible": true,
    "dataProvenance": "fictional_demo",
    "tags": [
      "campus_popular",
      "quick_delivery",
      "late_night"
    ],
    "hasLivePulseDemo": false,
    "offerId": "off-student40",
    "branchId": "branch-rest-hyd-105",
    "isDemoData": true
  }
];

export const catalogueRestaurants: Restaurant[] = RAW_RESTAURANTS.map((raw) => ({
  ...raw,
  imageUrl: IMAGE_REGISTRY[raw.imageKey]?.asset ?? IMAGE_REGISTRY['img-banner-campus-lunch'].asset,
  galleryImages: raw.galleryKeys.map((k) => IMAGE_REGISTRY[k]?.asset ?? IMAGE_REGISTRY['img-banner-campus-lunch'].asset),
  branch: branchMap.get(raw.branchId)!,
  offer: raw.offerId ? offerMap.get(raw.offerId) : undefined,
}));
