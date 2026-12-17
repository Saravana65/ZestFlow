import * as fs from 'fs';
import * as path from 'path';

/**
 * Deterministic PRNG (Mulberry32) for reproducible catalogue generation.
 */
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20261215);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
const randInt = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;

const HYDERABAD_LOCALITIES = [
  { name: 'Gachibowli', zoneId: 'zone-west-tech', distBase: 1.8 },
  { name: 'Kondapur', zoneId: 'zone-west-tech', distBase: 2.6 },
  { name: 'Madhapur', zoneId: 'zone-west-tech', distBase: 3.1 },
  { name: 'HITEC City', zoneId: 'zone-west-tech', distBase: 2.9 },
  { name: 'Kukatpally', zoneId: 'zone-north-campus', distBase: 2.2 },
  { name: 'KPHB', zoneId: 'zone-north-campus', distBase: 2.5 },
  { name: 'Miyapur', zoneId: 'zone-north-campus', distBase: 3.4 },
  { name: 'Nizampet', zoneId: 'zone-north-campus', distBase: 2.8 },
  { name: 'Bachupally', zoneId: 'zone-north-campus', distBase: 3.2 },
  { name: 'Kompally', zoneId: 'zone-north-campus', distBase: 4.5 },
  { name: 'Ameerpet', zoneId: 'zone-central-city', distBase: 4.1 },
  { name: 'Begumpet', zoneId: 'zone-central-city', distBase: 4.6 },
  { name: 'Jubilee Hills', zoneId: 'zone-central-city', distBase: 3.7 },
  { name: 'Banjara Hills', zoneId: 'zone-central-city', distBase: 4.2 },
  { name: 'Secunderabad', zoneId: 'zone-east-corridor', distBase: 5.1 },
  { name: 'Uppal', zoneId: 'zone-east-corridor', distBase: 5.4 },
  { name: 'Dilsukhnagar', zoneId: 'zone-south-heritage', distBase: 5.0 },
  { name: 'LB Nagar', zoneId: 'zone-south-heritage', distBase: 5.6 },
  { name: 'Mehdipatnam', zoneId: 'zone-south-heritage', distBase: 4.0 },
  { name: 'Charminar', zoneId: 'zone-south-heritage', distBase: 5.8 },
] as const;

interface ArchetypeTemplate {
  type: string;
  cuisines: string[];
  foodCategories: string[];
  imageKey: string;
  isVegOnly: boolean;
  slots: ('breakfast' | 'lunch' | 'dinner' | 'late_night')[];
  costRange: [number, number];
  prefixes: string[];
  suffixes: string[];
  menuSections: {
    name: string;
    dishes: {
      name: string;
      desc: string;
      category: string;
      diet: 'veg' | 'non_veg' | 'egg';
      priceRange: [number, number];
      serving: string;
      prep: number;
      imageKey: string;
    }[];
  }[];
}

const ARCHETYPES: ArchetypeTemplate[] = [
  {
    type: 'Biryani',
    cuisines: ['Biryani', 'North Indian', 'Kebabs'],
    foodCategories: ['biryani', 'north-indian', 'family-meals'],
    imageKey: 'img-rest-saffron-biryani',
    isVegOnly: false,
    slots: ['lunch', 'dinner', 'late_night'],
    costRange: [280, 460],
    prefixes: ['Deccan', 'Nizami', 'Saffron', 'Royal', 'Golconda', 'Charminar'],
    suffixes: ['Dum House', 'Biryani Darbar', 'Handi Kitchen', 'Spice Bowl'],
    menuSections: [
      {
        name: 'Biryani',
        dishes: [
          { name: 'Hyderabadi Chicken Dum Biryani', desc: 'Slow-cooked basmati rice with marinated chicken, saffron, and mirchi ka salan.', category: 'Biryani', diet: 'non_veg', priceRange: [219, 289], serving: 'Serves 1', prep: 18, imageKey: 'img-rest-saffron-biryani' },
          { name: 'Mutton Zafrani Dum Biryani', desc: 'Tender mutton pieces layered with aged basmati and caramelized onions.', category: 'Biryani', diet: 'non_veg', priceRange: [299, 389], serving: 'Serves 1', prep: 22, imageKey: 'img-rest-saffron-biryani' },
          { name: 'Chicken 65 Fry Piece Biryani', desc: 'Crispy spiced Chicken 65 tossed over aromatic dum biryani rice.', category: 'Biryani', diet: 'non_veg', priceRange: [239, 309], serving: 'Serves 1', prep: 18, imageKey: 'img-cat-biryani' },
          { name: 'Smoked Paneer Dum Biryani', desc: 'Char-grilled paneer cubes cooked with whole spices and mint raita.', category: 'Biryani', diet: 'veg', priceRange: [189, 249], serving: 'Serves 1', prep: 16, imageKey: 'img-cat-biryani' },
          { name: 'Subz Hyderabadi Veg Biryani', desc: 'Seasonal vegetables and basmati slow-steamed with kewra and saffron.', category: 'Biryani', diet: 'veg', priceRange: [159, 219], serving: 'Serves 1', prep: 15, imageKey: 'img-cat-biryani' },
          { name: 'Double Egg Masala Biryani', desc: 'Spiced boiled eggs folded into fragrant dum biryani rice.', category: 'Biryani', diet: 'egg', priceRange: [169, 219], serving: 'Serves 1', prep: 15, imageKey: 'img-cat-biryani' },
        ],
      },
      {
        name: 'Family Packs',
        dishes: [
          { name: 'Hostel Group Chicken Biryani Pack', desc: 'Generous 4-portion dum biryani handi with salan, raita, and boiled eggs.', category: 'Family Meals', diet: 'non_veg', priceRange: [649, 899], serving: 'Serves 4', prep: 28, imageKey: 'img-banner-biryani-fest' },
          { name: 'Veg Feast Biryani Handi Pack', desc: 'Family-sized paneer & vegetable dum biryani with double raita.', category: 'Family Meals', diet: 'veg', priceRange: [549, 749], serving: 'Serves 4', prep: 25, imageKey: 'img-banner-biryani-fest' },
        ],
      },
      {
        name: 'Starters & Beverages',
        dishes: [
          { name: 'Apollo Chicken Bites', desc: 'Hyderabadi-style tossed chicken strips with curry leaves and green chillies.', category: 'Fried Snacks', diet: 'non_veg', priceRange: [169, 229], serving: '220g', prep: 14, imageKey: 'img-rest-saffron-biryani' },
          { name: 'Mint Chaas Cooler', desc: 'Chilled spiced buttermilk with roasted cumin and fresh mint.', category: 'Beverages', diet: 'veg', priceRange: [39, 69], serving: '300ml', prep: 4, imageKey: 'img-banner-campus-lunch' },
        ],
      },
    ],
  },
  {
    type: 'South Indian',
    cuisines: ['South Indian', 'Breakfast', 'Filter Coffee'],
    foodCategories: ['dosa', 'idli', 'south-indian', 'breakfast', 'coffee'],
    imageKey: 'img-rest-dakshin-dosa',
    isVegOnly: true,
    slots: ['breakfast', 'lunch', 'dinner'],
    costRange: [150, 260],
    prefixes: ['Dakshin', 'Udupi', 'Madras', 'Tiffin', 'Kaveri', 'Sri'],
    suffixes: ['Tiffin House', 'Bhavan', 'Darshini', 'Cafe'],
    menuSections: [
      {
        name: 'Recommended',
        dishes: [
          { name: 'Ghee Roast Masala Dosa', desc: 'Crisp fermented crepe roasted in clarified butter with spiced potato masala.', category: 'Dosa', diet: 'veg', priceRange: [89, 139], serving: '1 Dosa', prep: 10, imageKey: 'img-rest-dakshin-dosa' },
          { name: 'Plain Butter Dosa', desc: 'Golden crispy dosa brushed with salted butter and three chutneys.', category: 'Dosa', diet: 'veg', priceRange: [69, 99], serving: '1 Dosa', prep: 8, imageKey: 'img-cat-dosa' },
          { name: 'Steamed Mallige Idli (3 Pcs)', desc: 'Soft pillowy rice cakes served with piping hot sambar and coconut chutney.', category: 'Idli', diet: 'veg', priceRange: [55, 85], serving: '3 Pcs', prep: 6, imageKey: 'img-rest-dakshin-dosa' },
          { name: 'Medu Vada Duo', desc: 'Crispy lentil fritters paired with ginger chutney and sambar.', category: 'Breakfast', diet: 'veg', priceRange: [59, 89], serving: '2 Pcs', prep: 8, imageKey: 'img-rest-dakshin-dosa' },
        ],
      },
      {
        name: 'Tiffins & Meals',
        dishes: [
          { name: 'Onion Tomato Uttapam', desc: 'Thick savory rice pancake topped with diced onions, tomatoes, and coriander.', category: 'South Indian', diet: 'veg', priceRange: [89, 129], serving: '1 Pc', prep: 11, imageKey: 'img-cat-dosa' },
          { name: 'Ghee Ven Pongal', desc: 'Warm rice and moong dal comfort bowl tempered with black pepper and cashews.', category: 'Breakfast', diet: 'veg', priceRange: [79, 115], serving: '300g', prep: 8, imageKey: 'img-rest-dakshin-dosa' },
          { name: 'Rava Upma & Kesari Combo', desc: 'Semolina upma served with sweet pineapple kesari and chutney.', category: 'Breakfast', diet: 'veg', priceRange: [75, 109], serving: '1 Combo', prep: 8, imageKey: 'img-rest-dakshin-dosa' },
          { name: 'South Indian Mini Meals', desc: 'Steamed rice, sambar, rasam, poriyal, curd, and papad.', category: 'Thali', diet: 'veg', priceRange: [119, 169], serving: '1 Meal', prep: 12, imageKey: 'img-banner-campus-lunch' },
        ],
      },
      {
        name: 'Beverages',
        dishes: [
          { name: 'Madras Filter Coffee', desc: 'Freshly brewed decoction whisked with frothy hot milk.', category: 'Coffee', diet: 'veg', priceRange: [35, 59], serving: '150ml', prep: 4, imageKey: 'img-rest-dakshin-dosa' },
          { name: 'Ginger Elaichi Chai', desc: 'Aromatic milk tea simmered with crushed ginger and cardamom.', category: 'Tea', diet: 'veg', priceRange: [25, 45], serving: '150ml', prep: 4, imageKey: 'img-rest-dakshin-dosa' },
        ],
      },
    ],
  },
  {
    type: 'North Indian & Punjabi',
    cuisines: ['North Indian', 'Punjabi', 'Thali'],
    foodCategories: ['north-indian', 'punjabi', 'thali', 'rolls'],
    imageKey: 'img-banner-campus-lunch',
    isVegOnly: false,
    slots: ['lunch', 'dinner'],
    costRange: [260, 440],
    prefixes: ['Tandoor', 'Amritsar', 'Pind', 'Dhaba', 'Makhani', 'Kesar'],
    suffixes: ['Haveli', 'Rasoi', 'Express', 'Junction'],
    menuSections: [
      {
        name: 'Main Course',
        dishes: [
          { name: 'Classic Butter Chicken', desc: 'Charred tandoori chicken simmered in velvety tomato-butter gravy.', category: 'North Indian', diet: 'non_veg', priceRange: [229, 299], serving: '350g', prep: 18, imageKey: 'img-banner-campus-lunch' },
          { name: 'Paneer Butter Masala', desc: 'Soft cottage cheese cubes in rich cashew-tomato makhani sauce.', category: 'North Indian', diet: 'veg', priceRange: [189, 249], serving: '320g', prep: 15, imageKey: 'img-banner-campus-lunch' },
          { name: '24-Hour Dal Makhani', desc: 'Slow-simmered black lentils finished with cream and fenugreek.', category: 'Punjabi', diet: 'veg', priceRange: [169, 219], serving: '300g', prep: 14, imageKey: 'img-banner-campus-lunch' },
          { name: 'Amritsari Chole Bhature', desc: 'Spiced chickpea curry paired with two fluffy golden bhaturas.', category: 'Punjabi', diet: 'veg', priceRange: [119, 169], serving: '2 Pcs', prep: 12, imageKey: 'img-banner-campus-lunch' },
          { name: 'Homestyle Rajma Chawal Bowl', desc: 'Comforting red kidney bean curry over steamed jeera rice.', category: 'North Indian', diet: 'veg', priceRange: [95, 145], serving: '400g', prep: 10, imageKey: 'img-banner-campus-lunch' },
        ],
      },
      {
        name: 'Indian Breads & Thalis',
        dishes: [
          { name: 'Garlic Butter Naan', desc: 'Clay-oven leavened flatbread brushed with roasted garlic butter.', category: 'North Indian', diet: 'veg', priceRange: [45, 75], serving: '1 Pc', prep: 7, imageKey: 'img-banner-campus-lunch' },
          { name: 'Whole Wheat Tandoori Roti', desc: 'Crisp char-kissed whole wheat roti straight from the tandoor.', category: 'North Indian', diet: 'veg', priceRange: [25, 45], serving: '1 Pc', prep: 6, imageKey: 'img-banner-campus-lunch' },
          { name: 'Student North Indian Thali', desc: 'Paneer curry, dal tadka, jeera rice, 2 rotis, salad, and gulab jamun.', category: 'Thali', diet: 'veg', priceRange: [149, 219], serving: '1 Thali', prep: 15, imageKey: 'img-banner-campus-lunch' },
        ],
      },
      {
        name: 'Desserts',
        dishes: [
          { name: 'Warm Gulab Jamun (2 Pcs)', desc: 'Soft khoya dumplings steeped in cardamom rose syrup.', category: 'Desserts', diet: 'veg', priceRange: [49, 79], serving: '2 Pcs', prep: 5, imageKey: 'img-cat-desserts' },
        ],
      },
    ],
  },
  {
    type: 'Pizza & Continental',
    cuisines: ['Pizzas', 'Pasta', 'Continental'],
    foodCategories: ['pizza', 'pasta', 'sandwiches'],
    imageKey: 'img-rest-hearth-pizza',
    isVegOnly: false,
    slots: ['lunch', 'dinner', 'late_night'],
    costRange: [320, 580],
    prefixes: ['Hearth', 'Napoli', 'Oven', 'Crust', 'Basil', 'Tuscany'],
    suffixes: ['Woodfire', 'Pizzeria', 'Bakehouse', 'Kitchen'],
    menuSections: [
      {
        name: 'Pizzas',
        dishes: [
          { name: 'Classic Margherita Pizza', desc: 'San Marzano tomato sauce, mozzarella, and fresh sweet basil.', category: 'Pizza', diet: 'veg', priceRange: [189, 269], serving: '9 inch', prep: 16, imageKey: 'img-rest-hearth-pizza' },
          { name: 'Farmhouse Veggie Overload', desc: 'Bell peppers, mushrooms, sweet corn, and olives over cheddar-mozzarella.', category: 'Pizza', diet: 'veg', priceRange: [249, 349], serving: '9 inch', prep: 18, imageKey: 'img-cat-pizza' },
          { name: 'Tandoori Paneer Tikka Pizza', desc: 'Smoky paneer chunks, red paprika, and mint drizzle on thin crust.', category: 'Pizza', diet: 'veg', priceRange: [269, 369], serving: '9 inch', prep: 18, imageKey: 'img-cat-pizza' },
          { name: 'BBQ Roasted Chicken Pizza', desc: 'Pulled barbecue chicken, caramelized onions, and smoked mozzarella.', category: 'Pizza', diet: 'non_veg', priceRange: [299, 419], serving: '9 inch', prep: 20, imageKey: 'img-rest-hearth-pizza' },
          { name: 'Pepperoni-Style Chicken Pizza', desc: 'Spiced chicken salami slices baked crisp over rich marinara.', category: 'Pizza', diet: 'non_veg', priceRange: [329, 449], serving: '9 inch', prep: 20, imageKey: 'img-rest-hearth-pizza' },
        ],
      },
      {
        name: 'Pasta & Sides',
        dishes: [
          { name: 'Stuffed Cheese Garlic Bread', desc: 'Warm herbed loaf stuffed with melted mozzarella and jalapenos.', category: 'Pizza', diet: 'veg', priceRange: [119, 159], serving: '4 Pcs', prep: 12, imageKey: 'img-cat-pizza' },
          { name: 'Creamy Alfredo Penne Pasta', desc: 'Penne tossed in roasted garlic parmesan cream sauce with broccoli.', category: 'Pasta', diet: 'veg', priceRange: [189, 249], serving: '320g', prep: 14, imageKey: 'img-rest-hearth-pizza' },
          { name: 'Arrabbiata Spicy Chicken Pasta', desc: 'Chilli-garlic tomato penne topped with grilled chicken strips.', category: 'Pasta', diet: 'non_veg', priceRange: [219, 279], serving: '340g', prep: 15, imageKey: 'img-rest-hearth-pizza' },
        ],
      },
    ],
  },
  {
    type: 'Burgers, Shawarma & Fast Food',
    cuisines: ['Burgers', 'Fast Food', 'Shawarma', 'Rolls'],
    foodCategories: ['burger', 'shawarma', 'rolls', 'sandwiches', 'fried-chicken'],
    imageKey: 'img-food-double-burger',
    isVegOnly: false,
    slots: ['lunch', 'dinner', 'late_night'],
    costRange: [180, 320],
    prefixes: ['Quad', 'Grill', 'Smash', 'Street', 'Crunch', 'Urban'],
    suffixes: ['Burger Club', 'Wrap Co.', 'Snack Hub', 'Bites'],
    menuSections: [
      {
        name: 'Burgers & Sandwiches',
        dishes: [
          { name: 'Double Cheddar Veg Burger', desc: 'Two crisp herb patties with melted cheddar, lettuce, and house sauce.', category: 'Burger', diet: 'veg', priceRange: [119, 169], serving: '1 Burger', prep: 11, imageKey: 'img-food-double-burger' },
          { name: 'Crispy Peri-Peri Chicken Burger', desc: 'Buttermilk fried chicken fillet with peri-peri mayo and slaw.', category: 'Burger', diet: 'non_veg', priceRange: [149, 209], serving: '1 Burger', prep: 12, imageKey: 'img-cat-burger' },
          { name: 'Classic Campus Veg Slider', desc: 'Compact toasted bun slider with crispy veg patty and tangy sauce.', category: 'Burger', diet: 'veg', priceRange: [75, 95], serving: '1 Slider', prep: 8, imageKey: 'img-cat-burger' },
          { name: 'Grilled Bombay Masala Sandwich', desc: 'Three-layer toasted bread with spiced potato, cheese, and mint chutney.', category: 'Sandwiches', diet: 'veg', priceRange: [85, 129], serving: '1 Sandwich', prep: 9, imageKey: 'img-cat-burger' },
        ],
      },
      {
        name: 'Shawarma, Rolls & Sides',
        dishes: [
          { name: 'Lebanese Chicken Shawarma', desc: 'Char-grilled chicken shavings rolled in warm pita with toum garlic sauce.', category: 'Shawarma', diet: 'non_veg', priceRange: [129, 179], serving: '1 Wrap', prep: 10, imageKey: 'img-food-double-burger' },
          { name: 'Paneer Tikka Kathi Roll', desc: 'Flaky paratha wrap filled with tandoori paneer and pickled onions.', category: 'Rolls', diet: 'veg', priceRange: [109, 159], serving: '1 Roll', prep: 10, imageKey: 'img-food-double-burger' },
          { name: 'Salted Peri-Peri Fries', desc: 'Golden shoestring fries dusted with zesty peri-peri spice.', category: 'Fried Snacks', diet: 'veg', priceRange: [79, 119], serving: '150g', prep: 7, imageKey: 'img-cat-burger' },
          { name: 'Crunchy Chicken Nuggets (6 Pcs)', desc: 'Bite-sized crispy chicken nuggets served with smoky BBQ dip.', category: 'Fried Chicken', diet: 'non_veg', priceRange: [119, 169], serving: '6 Pcs', prep: 9, imageKey: 'img-food-double-burger' },
        ],
      },
    ],
  },
  {
    type: 'Chinese & Asian',
    cuisines: ['Chinese', 'Momos', 'Street Food'],
    foodCategories: ['chinese', 'momos', 'street-food'],
    imageKey: 'img-rest-wok-express',
    isVegOnly: false,
    slots: ['lunch', 'dinner', 'late_night'],
    costRange: [190, 340],
    prefixes: ['Wok', 'Dragon', 'Bamboo', 'Noodle', 'Red Chili', 'Lantern'],
    suffixes: ['Express', 'Bowl', 'Kitchen', 'House'],
    menuSections: [
      {
        name: 'Rice and Noodles',
        dishes: [
          { name: 'Veg Street Hakka Noodles', desc: 'High-flame tossed noodles with shredded cabbage, carrots, and soy.', category: 'Chinese', diet: 'veg', priceRange: [129, 179], serving: '350g', prep: 12, imageKey: 'img-rest-wok-express' },
          { name: 'Spicy Schezwan Fried Rice', desc: 'Wok-tossed basmati rice in house-made Sichuan chilli-garlic paste.', category: 'Chinese', diet: 'veg', priceRange: [139, 189], serving: '350g', prep: 12, imageKey: 'img-cat-chinese' },
          { name: 'Chicken Triple Schezwan Noodles', desc: 'Noodles tossed with diced chicken, egg, and crispy toppings.', category: 'Chinese', diet: 'non_veg', priceRange: [179, 239], serving: '400g', prep: 14, imageKey: 'img-rest-wok-express' },
        ],
      },
      {
        name: 'Starters & Momos',
        dishes: [
          { name: 'Veg Manchurian Dry', desc: 'Crispy vegetable dumplings tossed in tangy ginger-garlic soy glaze.', category: 'Chinese', diet: 'veg', priceRange: [119, 169], serving: '8 Pcs', prep: 12, imageKey: 'img-cat-chinese' },
          { name: 'Chilli Chicken Boneless', desc: 'Batter-fried chicken tossed with bell peppers and green chillies.', category: 'Chinese', diet: 'non_veg', priceRange: [169, 229], serving: '240g', prep: 14, imageKey: 'img-rest-wok-express' },
          { name: 'Steamed Veg Momos (6 Pcs)', desc: 'Delicate hand-pleated dumplings served with fiery red tomato chutney.', category: 'Momos', diet: 'veg', priceRange: [79, 119], serving: '6 Pcs', prep: 10, imageKey: 'img-cat-chinese' },
          { name: 'Crispy Veg Spring Rolls', desc: 'Crunchy golden rolls stuffed with glass noodles and julienned veggies.', category: 'Street Food', diet: 'veg', priceRange: [89, 129], serving: '4 Pcs', prep: 9, imageKey: 'img-cat-chinese' },
        ],
      },
    ],
  },
  {
    type: 'Desserts, Bakery & Cafe',
    cuisines: ['Desserts', 'Bakery', 'Ice Cream', 'Coffee', 'Tea', 'Juices'],
    foodCategories: ['desserts', 'ice-cream', 'cakes', 'bakery', 'tea', 'coffee', 'juices'],
    imageKey: 'img-food-choco-lava',
    isVegOnly: true,
    slots: ['breakfast', 'lunch', 'dinner', 'late_night'],
    costRange: [140, 290],
    prefixes: ['Velvet', 'Cocoa', 'Sugar', 'Brew', 'Bean', 'Cream'],
    suffixes: ['Creamery', 'Bakery', 'Roasters', 'Patisserie'],
    menuSections: [
      {
        name: 'Desserts & Cakes',
        dishes: [
          { name: 'Molten Choco Lava Cake', desc: 'Warm dark chocolate cake with a flowing ganache core.', category: 'Cakes', diet: 'veg', priceRange: [89, 139], serving: '1 Cake', prep: 8, imageKey: 'img-food-choco-lava' },
          { name: 'Belgian Dark Chocolate Scoop', desc: 'Rich slow-churned dark chocolate gelato in a crisp waffle cup.', category: 'Ice Cream', diet: 'veg', priceRange: [79, 129], serving: '120ml', prep: 4, imageKey: 'img-cat-desserts' },
          { name: 'Classic Blueberry Cheesecake', desc: 'Creamy baked cheesecake slice topped with blueberry compote.', category: 'Bakery', diet: 'veg', priceRange: [149, 219], serving: '1 Slice', prep: 5, imageKey: 'img-cat-desserts' },
          { name: 'Fudge Walnut Brownie', desc: 'Dense chewy chocolate brownie studded with toasted walnuts.', category: 'Desserts', diet: 'veg', priceRange: [85, 129], serving: '1 Pc', prep: 5, imageKey: 'img-food-choco-lava' },
          { name: 'Saffron Rasmalai (2 Pcs)', desc: 'Chilled cottage cheese patties soaked in saffron-pistachio milk.', category: 'Desserts', diet: 'veg', priceRange: [79, 119], serving: '2 Pcs', prep: 4, imageKey: 'img-cat-desserts' },
        ],
      },
      {
        name: 'Beverages & Shakes',
        dishes: [
          { name: 'Hazelnut Cold Coffee', desc: 'Chilled espresso blended with milk, ice cream, and roasted hazelnut.', category: 'Coffee', diet: 'veg', priceRange: [99, 149], serving: '300ml', prep: 5, imageKey: 'img-food-choco-lava' },
          { name: 'Oreo Thick Milkshake', desc: 'Creamy vanilla shake blended with crushed chocolate cookies.', category: 'Beverages', diet: 'veg', priceRange: [109, 159], serving: '320ml', prep: 5, imageKey: 'img-cat-desserts' },
          { name: 'Fresh Watermelon Mint Juice', desc: 'Cold-pressed seasonal watermelon with a hint of lime and mint.', category: 'Juices', diet: 'veg', priceRange: [59, 95], serving: '300ml', prep: 5, imageKey: 'img-banner-campus-lunch' },
          { name: 'Kulhad Masala Chai', desc: 'Slow-brewed Assam tea infused with ginger, cloves, and cardamom.', category: 'Tea', diet: 'veg', priceRange: [29, 55], serving: '150ml', prep: 4, imageKey: 'img-banner-campus-lunch' },
        ],
      },
    ],
  },
  {
    type: 'Healthy & Student Mess',
    cuisines: ['Healthy Food', 'Protein Meals', 'Student Mess'],
    foodCategories: ['healthy-meals', 'protein-meals', 'thali'],
    imageKey: 'img-banner-campus-lunch',
    isVegOnly: false,
    slots: ['breakfast', 'lunch', 'dinner'],
    costRange: [150, 280],
    prefixes: ['Green', 'Nutri', 'Campus', 'Vital', 'Clean', 'Bowl'],
    suffixes: ['Kitchen', 'Mess', 'Greens', 'Fuel'],
    menuSections: [
      {
        name: 'Healthy & Protein Bowls',
        dishes: [
          { name: 'Herb Quinoa & Chickpea Bowl', desc: 'Steamed quinoa, roasted chickpeas, cucumber, and lemon-tahini dressing.', category: 'Healthy Meals', diet: 'veg', priceRange: [149, 209], serving: '360g', prep: 10, imageKey: 'img-banner-campus-lunch' },
          { name: 'Grilled Chicken Protein Box', desc: 'Charred chicken breast, brown rice, steamed broccoli, and mint yogurt.', category: 'Protein Meals', diet: 'non_veg', priceRange: [179, 249], serving: '380g', prep: 12, imageKey: 'img-banner-campus-lunch' },
          { name: 'Budget Student Mini Meal', desc: 'Dal tadka, seasonal sabzi, 2 chapatis, and steamed rice.', category: 'Thali', diet: 'veg', priceRange: [79, 98], serving: '1 Box', prep: 10, imageKey: 'img-banner-campus-lunch' },
          { name: 'Egg Bhurji & Chapati Box', desc: 'Spiced scrambled eggs with 3 whole wheat chapatis and onion salad.', category: 'Protein Meals', diet: 'egg', priceRange: [89, 129], serving: '1 Box', prep: 10, imageKey: 'img-banner-campus-lunch' },
          { name: 'Sprouts & Pomegranate Salad', desc: 'Crunchy moong sprouts tossed with chaat masala, lime, and pomegranate.', category: 'Healthy Meals', diet: 'veg', priceRange: [69, 95], serving: '220g', prep: 6, imageKey: 'img-banner-campus-lunch' },
        ],
      },
    ],
  },
];

// Preserve existing 5 Phase 1-4 restaurant IDs first, then generate 100 more = 105 total!
const LEGACY_RESTAURANT_IDS = [
  'rest-saffron-kitchen',
  'rest-hearth-crust',
  'rest-dakshin-tiffin',
  'rest-wok-momo',
  'rest-campus-burger',
];

const DELIVERY_ZONES = [
  { id: 'zone-west-tech', name: 'West Tech Corridor (Demo)', city: 'Hyderabad', localities: ['Gachibowli', 'Kondapur', 'Madhapur', 'HITEC City'], estimatedServiceable: true, isDemoData: true },
  { id: 'zone-north-campus', name: 'North Campus Belt (Demo)', city: 'Hyderabad', localities: ['Kukatpally', 'KPHB', 'Miyapur', 'Nizampet', 'Bachupally', 'Kompally'], estimatedServiceable: true, isDemoData: true },
  { id: 'zone-central-city', name: 'Central Hyderabad (Demo)', city: 'Hyderabad', localities: ['Ameerpet', 'Begumpet', 'Jubilee Hills', 'Banjara Hills'], estimatedServiceable: true, isDemoData: true },
  { id: 'zone-east-corridor', name: 'East Corridor (Demo)', city: 'Hyderabad', localities: ['Secunderabad', 'Uppal'], estimatedServiceable: false, isDemoData: true },
  { id: 'zone-south-heritage', name: 'South & Heritage Zone (Demo)', city: 'Hyderabad', localities: ['Dilsukhnagar', 'LB Nagar', 'Mehdipatnam', 'Charminar'], estimatedServiceable: false, isDemoData: true },
];

const OFFERS = [
  { id: 'off-zest50', code: 'DEMO50', title: '50% OFF up to ₹100', subtitle: 'Demo offer on orders above ₹199', discountType: 'percentage', discountValue: 50, maxDiscount: 100, minOrderAmount: 199, badgeText: '50% OFF UPTO ₹100', isDemoData: true },
  { id: 'off-pool25', code: 'POOL25', title: 'FLAT ₹60 OFF', subtitle: 'Demo campus pool discount above ₹249', discountType: 'flat', discountValue: 60, minOrderAmount: 249, badgeText: 'FLAT ₹60 OFF', isDemoData: true },
  { id: 'off-freedel', code: 'FREEDEL', title: 'FREE DELIVERY', subtitle: 'Demo zero delivery fee for hostel drop', discountType: 'free_delivery', discountValue: 0, minOrderAmount: 149, badgeText: 'FREE DELIVERY', isDemoData: true },
  { id: 'off-student40', code: 'CAMPUS40', title: 'FLAT ₹40 OFF', subtitle: 'Demo student meal offer above ₹149', discountType: 'flat', discountValue: 40, minOrderAmount: 149, badgeText: 'FLAT ₹40 OFF', isDemoData: true },
];

function generate() {
  const restaurants: Record<string, unknown>[] = [];
  const branches: Record<string, unknown>[] = [];
  const menuCategories: Record<string, unknown>[] = [];
  const foodItems: Record<string, unknown>[] = [];
  const usedNames = new Set<string>();

  const totalRestaurants = 105;

  for (let i = 0; i < totalRestaurants; i += 1) {
    const isLegacy = i < LEGACY_RESTAURANT_IDS.length;
    const id = isLegacy
      ? LEGACY_RESTAURANT_IDS[i]
      : `rest-hyd-${String(i + 1).padStart(3, '0')}`;

    const archetype = ARCHETYPES[i % ARCHETYPES.length];
    const localityObj = HYDERABAD_LOCALITIES[i % HYDERABAD_LOCALITIES.length];

    let name = '';
    if (i === 0) name = 'Saffron Bowl & Biryani';
    else if (i === 1) name = 'Hearth & Crust Woodfire';
    else if (i === 2) name = 'Dakshin Tiffin House';
    else if (i === 3) name = 'Wok & Momo Express';
    else if (i === 4) name = 'Quad Burger & Shakes';
    else {
      let attempt = 0;
      do {
        const p = archetype.prefixes[(i + attempt) % archetype.prefixes.length];
        const s = archetype.suffixes[(Math.floor(i / 6) + attempt) % archetype.suffixes.length];
        name = attempt > 2 ? `${p} ${s} — ${localityObj.name}` : `${p} ${s}`;
        attempt += 1;
      } while (usedNames.has(name));
    }
    usedNames.add(name);

    const branchId = `branch-${id}`;
    const etaMin = randInt(14, 34);
    const etaMax = etaMin + randInt(5, 8);
    const distanceKm = Number((localityObj.distBase + (rng() * 1.4 - 0.3)).toFixed(1));
    const rating = Number((3.7 + rng() * 1.1).toFixed(1));
    const ratingCount = randInt(80, 2800);
    const costForTwo = Math.round(randInt(archetype.costRange[0], archetype.costRange[1]) / 10) * 10;
    const isAvailable = i % 19 !== 18; // ~95% open, ~5% closed for schedule diversity
    const supportsCampusPool = localityObj.zoneId === 'zone-west-tech' || localityObj.zoneId === 'zone-north-campus';
    const hasOffer = rng() > 0.25;
    const offer = hasOffer ? pick(OFFERS) : undefined;

    const tags: string[] = [];
    if (rating >= 4.3) tags.push('top_rated');
    if (supportsCampusPool && rating >= 4.0) tags.push('campus_popular');
    if (costForTwo <= 260) tags.push('affordable');
    if (etaMin <= 20) tags.push('quick_delivery');
    if (archetype.slots.includes('late_night')) tags.push('late_night');

    branches.push({
      id: branchId,
      restaurantId: id,
      branchName: localityObj.name,
      locality: localityObj.name,
      address: `${randInt(10, 240)} Main Road, ${localityObj.name}, Hyderabad (Demo)`,
      deliveryZoneId: localityObj.zoneId,
      distanceKm,
      etaMinutesMin: etaMin,
      etaMinutesMax: etaMax,
      isOpen: isAvailable,
      supportsCampusPool,
    });

    restaurants.push({
      id,
      brandId: `brand-${archetype.type.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name,
      description: `Fictional demonstration ${archetype.type.toLowerCase()} kitchen serving ${localityObj.name}, Hyderabad.`,
      cuisines: archetype.cuisines,
      foodCategories: archetype.foodCategories,
      locality: localityObj.name,
      deliveryZoneId: localityObj.zoneId,
      rating,
      ratingCount,
      ratingCountLabel: ratingCount >= 1000 ? `${(ratingCount / 1000).toFixed(1)}K+` : `${ratingCount}+`,
      etaMinutesMin: etaMin,
      etaMinutesMax: etaMax,
      distanceKm,
      costForTwo,
      minOrderAmount: costForTwo <= 200 ? 79 : 129,
      imageKey: archetype.imageKey,
      galleryKeys: [archetype.imageKey],
      isVegOnly: archetype.isVegOnly,
      isPromoted: i % 11 === 0,
      isAvailable,
      operatingHours: {
        opensAt: archetype.slots.includes('breakfast') ? '07:00' : '11:00',
        closesAt: archetype.slots.includes('late_night') ? '02:00' : '23:00',
        slots: archetype.slots,
      },
      campusDeliveryEligible: supportsCampusPool,
      dataProvenance: 'fictional_demo',
      tags,
      hasLivePulseDemo: i % 3 === 0,
      offerId: offer?.id,
      branchId,
      isDemoData: true,
    });

    // Generate structured menu categories + 10-12 items per restaurant
    let sectionOrder = 1;
    for (const section of archetype.menuSections) {
      const catId = `mcat-${id}-${sectionOrder}`;
      menuCategories.push({
        id: catId,
        restaurantId: id,
        name: section.name,
        sortOrder: sectionOrder,
        itemCount: section.dishes.length,
      });

      for (let dIdx = 0; dIdx < section.dishes.length; dIdx += 1) {
        const dish = section.dishes[dIdx];
        const itemId = `item-${id}-${sectionOrder}-${dIdx + 1}`;
        const price = randInt(dish.priceRange[0], dish.priceRange[1]);
        const hasDiscount = rng() > 0.68;
        const originalPrice = hasDiscount ? price + randInt(20, 60) : undefined;
        const statusRoll = rng();
        const availabilityStatus = !isAvailable
          ? 'temporarily_unavailable'
          : statusRoll > 0.96
            ? 'sold_out'
            : statusRoll > 0.92
              ? 'temporarily_unavailable'
              : 'available';

        foodItems.push({
          id: itemId,
          restaurantId: id,
          restaurantName: name,
          categoryId: catId,
          name: dish.name,
          description: dish.desc,
          foodCategory: dish.category,
          cuisine: archetype.cuisines[0],
          price,
          originalPrice,
          servingSize: dish.serving,
          portionDescription: `${dish.serving} • Demo portion`,
          dietaryType: dish.diet,
          rating: Number((3.9 + rng() * 0.9).toFixed(1)),
          ratingCount: randInt(25, 480),
          isBestseller: dIdx === 0,
          customizationAvailable: sectionOrder <= 2,
          addOnAvailable: rng() > 0.5,
          isAvailable: availabilityStatus === 'available',
          availabilityStatus,
          imageKey: dish.imageKey,
          caloriesLabel: `${randInt(240, 760)} kcal`,
          preparationMinutes: dish.prep,
          freshnessProfile: {
            optimalWindowMinutes: randInt(20, 45),
            packagingStyle: dish.category === 'Beverages' ? 'Spill-proof cup' : 'Insulated box',
          },
          dataSource: 'fictional_demo',
          isDemoData: true,
        });
      }

      sectionOrder += 1;
    }

    // Add 1-2 extra regional/snack specials per restaurant so total items comfortably exceed 1,050+
    const extraCatId = `mcat-${id}-${sectionOrder}`;
    const extraDishes = [
      {
        name: `${localityObj.name} Special Combo Box`,
        desc: `Chef-curated demonstration combo from ${name} (${localityObj.name}).`,
        category: archetype.foodCategories[0] ?? 'Specials',
        diet: archetype.isVegOnly ? 'veg' : ('non_veg' as const),
        price: randInt(129, 199),
        serving: '1 Combo',
        prep: 14,
        imageKey: archetype.imageKey,
      },
      {
        name: 'Student Pocket Snack Pack',
        desc: 'Compact value snack portion crafted for campus breaks (demo price).',
        category: 'Snacks',
        diet: 'veg' as const,
        price: randInt(59, 95),
        serving: '1 Pack',
        prep: 8,
        imageKey: archetype.imageKey,
      },
    ];

    menuCategories.push({
      id: extraCatId,
      restaurantId: id,
      name: 'Combos & Student Picks',
      sortOrder: sectionOrder,
      itemCount: extraDishes.length,
    });

    extraDishes.forEach((extra, eIdx) => {
      foodItems.push({
        id: `item-${id}-extra-${eIdx + 1}`,
        restaurantId: id,
        restaurantName: name,
        categoryId: extraCatId,
        name: extra.name,
        description: extra.desc,
        foodCategory: extra.category,
        cuisine: archetype.cuisines[0],
        price: extra.price,
        servingSize: extra.serving,
        portionDescription: `${extra.serving} • Demo portion`,
        dietaryType: extra.diet,
        rating: Number((4.0 + rng() * 0.7).toFixed(1)),
        ratingCount: randInt(30, 260),
        isBestseller: eIdx === 0,
        customizationAvailable: false,
        addOnAvailable: true,
        isAvailable: isAvailable,
        availabilityStatus: isAvailable ? 'available' : 'temporarily_unavailable',
        imageKey: extra.imageKey,
        caloriesLabel: `${randInt(260, 620)} kcal`,
        preparationMinutes: extra.prep,
        freshnessProfile: {
          optimalWindowMinutes: 30,
          packagingStyle: 'Tamper-evident kraft pack',
        },
        dataSource: 'fictional_demo',
        isDemoData: true,
      });
    });
  }

  const outDir = path.resolve(__dirname, '..', 'data', 'catalogue');
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(
    path.join(outDir, 'deliveryZones.ts'),
    `import { DeliveryZone } from '@/models';\n\nexport const catalogueDeliveryZones: DeliveryZone[] = ${JSON.stringify(DELIVERY_ZONES, null, 2)};\n`,
  );

  fs.writeFileSync(
    path.join(outDir, 'offers.ts'),
    `import { Offer } from '@/models';\n\nexport const catalogueOffers: Offer[] = ${JSON.stringify(OFFERS, null, 2)};\n`,
  );

  fs.writeFileSync(
    path.join(outDir, 'restaurantBranches.ts'),
    `import { RestaurantBranch } from '@/models';\n\nexport const catalogueBranches: RestaurantBranch[] = ${JSON.stringify(branches, null, 2)};\n`,
  );

  fs.writeFileSync(
    path.join(outDir, 'menuCategories.ts'),
    `import { MenuCategory } from '@/models';\n\nexport const catalogueMenuCategories: MenuCategory[] = ${JSON.stringify(menuCategories, null, 2)};\n`,
  );

  // Hydrate imageUrl & branch & offer at module load using static IMAGE_REGISTRY references
  fs.writeFileSync(
    path.join(outDir, 'restaurants.ts'),
    `import { Restaurant } from '@/models';\nimport { IMAGE_REGISTRY } from '@/data/imageRegistry';\nimport { catalogueBranches } from './restaurantBranches';\nimport { catalogueOffers } from './offers';\n\nconst branchMap = new Map(catalogueBranches.map((b) => [b.id, b]));\nconst offerMap = new Map(catalogueOffers.map((o) => [o.id, o]));\n\ntype RawRestaurant = Omit<Restaurant, 'imageUrl' | 'galleryImages' | 'branch' | 'offer'> & {\n  imageKey: string;\n  galleryKeys: string[];\n  branchId: string;\n  offerId?: string;\n};\n\nconst RAW_RESTAURANTS: RawRestaurant[] = ${JSON.stringify(restaurants, null, 2)};\n\nexport const catalogueRestaurants: Restaurant[] = RAW_RESTAURANTS.map((raw) => ({\n  ...raw,\n  imageUrl: IMAGE_REGISTRY[raw.imageKey]?.asset ?? IMAGE_REGISTRY['img-banner-campus-lunch'].asset,\n  galleryImages: raw.galleryKeys.map((k) => IMAGE_REGISTRY[k]?.asset ?? IMAGE_REGISTRY['img-banner-campus-lunch'].asset),\n  branch: branchMap.get(raw.branchId)!,\n  offer: raw.offerId ? offerMap.get(raw.offerId) : undefined,\n}));\n`,
  );

  fs.writeFileSync(
    path.join(outDir, 'foodItems.ts'),
    `import { FoodItem } from '@/models';\nimport { IMAGE_REGISTRY } from '@/data/imageRegistry';\n\ntype RawFoodItem = Omit<FoodItem, 'imageUrl'> & { imageKey: string };\n\nconst RAW_FOOD_ITEMS: RawFoodItem[] = ${JSON.stringify(foodItems, null, 2)};\n\nexport const catalogueFoodItems: FoodItem[] = RAW_FOOD_ITEMS.map((raw) => ({\n  ...raw,\n  imageUrl: IMAGE_REGISTRY[raw.imageKey]?.asset ?? IMAGE_REGISTRY['img-banner-campus-lunch'].asset,\n}));\n`,
  );

  const vegCount = foodItems.filter((f) => f.dietaryType === 'veg').length;
  const nonVegCount = foodItems.filter((f) => f.dietaryType === 'non_veg').length;
  const eggCount = foodItems.filter((f) => f.dietaryType === 'egg').length;

  const metadata = {
    generatedAtIso: '2026-12-15T21:30:00Z',
    seed: 20261215,
    totalRestaurants: restaurants.length,
    totalBrands: new Set(restaurants.map((r) => r.name)).size,
    totalBranches: branches.length,
    totalFoodItems: foodItems.length,
    totalMenuCategories: menuCategories.length,
    vegFoodItems: vegCount,
    nonVegFoodItems: nonVegCount,
    eggFoodItems: eggCount,
    localitiesCovered: HYDERABAD_LOCALITIES.length,
    deliveryZonesCount: DELIVERY_ZONES.length,
    provenance: 'Deterministic fictional demonstration catalogue generated via scripts/generateCatalogue.ts',
  };

  fs.writeFileSync(
    path.join(outDir, 'catalogueMetadata.ts'),
    `export const CATALOGUE_METADATA = ${JSON.stringify(metadata, null, 2)} as const;\n`,
  );

  fs.writeFileSync(
    path.join(outDir, 'index.ts'),
    `export * from './catalogueMetadata';\nexport * from './deliveryZones';\nexport * from './foodItems';\nexport * from './menuCategories';\nexport * from './offers';\nexport * from './restaurantBranches';\nexport * from './restaurants';\n`,
  );

  console.log('Generated catalogue:', JSON.stringify(metadata, null, 2));
}

generate();
