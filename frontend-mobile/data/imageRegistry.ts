import { ImageAssetSource } from '@/models';

export interface ImageRegistryEntry {
  imageId: string;
  asset: ImageAssetSource;
  foodCategory: string;
  supportedDishTypes: string[];
  sourceType: 'ai_generated_prototype';
  license: string;
  attributionRequired: boolean;
  isIllustrative: true;
}

/**
 * Centralized static Metro-compatible image asset registry.
 * All entries are locally bundled for offline hackathon demonstrations.
 */
export const IMAGE_REGISTRY: Record<string, ImageRegistryEntry> = {
  'img-banner-campus-lunch': {
    imageId: 'img-banner-campus-lunch',
    asset: require('@/assets/images/banners/campus-lunch.jpg'),
    foodCategory: 'thali',
    supportedDishTypes: ['thali', 'north-indian', 'lunch-combo'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-banner-biryani-fest': {
    imageId: 'img-banner-biryani-fest',
    asset: require('@/assets/images/banners/biryani-fest.jpg'),
    foodCategory: 'biryani',
    supportedDishTypes: ['biryani', 'dum-biryani', 'family-pack'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-banner-pizza-night': {
    imageId: 'img-banner-pizza-night',
    asset: require('@/assets/images/banners/pizza-night.jpg'),
    foodCategory: 'pizza',
    supportedDishTypes: ['pizza', 'margherita', 'farmhouse'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-rest-saffron-biryani': {
    imageId: 'img-rest-saffron-biryani',
    asset: require('@/assets/images/restaurants/saffron-biryani.jpg'),
    foodCategory: 'biryani',
    supportedDishTypes: ['biryani', 'mughlai', 'north-indian', 'punjabi'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-rest-hearth-pizza': {
    imageId: 'img-rest-hearth-pizza',
    asset: require('@/assets/images/restaurants/hearth-pizza.jpg'),
    foodCategory: 'pizza',
    supportedDishTypes: ['pizza', 'italian', 'pasta', 'continental'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-rest-dakshin-dosa': {
    imageId: 'img-rest-dakshin-dosa',
    asset: require('@/assets/images/restaurants/dakshin-dosa.jpg'),
    foodCategory: 'dosa',
    supportedDishTypes: ['dosa', 'idli', 'south-indian', 'breakfast'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-rest-wok-express': {
    imageId: 'img-rest-wok-express',
    asset: require('@/assets/images/restaurants/wok-express.jpg'),
    foodCategory: 'chinese',
    supportedDishTypes: ['chinese', 'noodles', 'momos', 'fried-rice'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-biryani': {
    imageId: 'img-cat-biryani',
    asset: require('@/assets/images/categories/biryani.jpg'),
    foodCategory: 'biryani',
    supportedDishTypes: ['biryani', 'rice'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-pizza': {
    imageId: 'img-cat-pizza',
    asset: require('@/assets/images/categories/pizza.jpg'),
    foodCategory: 'pizza',
    supportedDishTypes: ['pizza'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-burger': {
    imageId: 'img-cat-burger',
    asset: require('@/assets/images/categories/burger.jpg'),
    foodCategory: 'burger',
    supportedDishTypes: ['burger', 'fast-food', 'sandwiches', 'rolls'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-dosa': {
    imageId: 'img-cat-dosa',
    asset: require('@/assets/images/categories/dosa.jpg'),
    foodCategory: 'dosa',
    supportedDishTypes: ['dosa', 'south-indian', 'breakfast'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-chinese': {
    imageId: 'img-cat-chinese',
    asset: require('@/assets/images/categories/chinese.jpg'),
    foodCategory: 'chinese',
    supportedDishTypes: ['chinese', 'momos', 'noodles'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-desserts': {
    imageId: 'img-cat-desserts',
    asset: require('@/assets/images/categories/desserts.jpg'),
    foodCategory: 'desserts',
    supportedDishTypes: ['desserts', 'ice-cream', 'cakes', 'bakery', 'sweets'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-food-double-burger': {
    imageId: 'img-food-double-burger',
    asset: require('@/assets/images/food/double-burger.jpg'),
    foodCategory: 'burger',
    supportedDishTypes: ['burger', 'sliders', 'fast-food'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-food-choco-lava': {
    imageId: 'img-food-choco-lava',
    asset: require('@/assets/images/food/choco-lava.jpg'),
    foodCategory: 'desserts',
    supportedDishTypes: ['desserts', 'cakes', 'ice-cream', 'brownies'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-idli': {
    imageId: 'img-cat-idli',
    asset: require('@/assets/images/categories/idli.jpg'),
    foodCategory: 'idli',
    supportedDishTypes: ['idli', 'vada', 'south-indian'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-rolls': {
    imageId: 'img-cat-rolls',
    asset: require('@/assets/images/categories/rolls.jpg'),
    foodCategory: 'rolls',
    supportedDishTypes: ['rolls', 'kathi-roll', 'wraps'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-north-indian': {
    imageId: 'img-cat-north-indian',
    asset: require('@/assets/images/categories/north-indian.jpg'),
    foodCategory: 'north-indian',
    supportedDishTypes: ['north-indian', 'paneer', 'naan', 'curry'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-south-indian': {
    imageId: 'img-cat-south-indian',
    asset: require('@/assets/images/categories/south-indian.jpg'),
    foodCategory: 'south-indian',
    supportedDishTypes: ['south-indian', 'tiffin', 'vada', 'pongal'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-punjabi': {
    imageId: 'img-cat-punjabi',
    asset: require('@/assets/images/categories/punjabi.jpg'),
    foodCategory: 'punjabi',
    supportedDishTypes: ['punjabi', 'chole-bhature', 'kulcha'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-sandwiches': {
    imageId: 'img-cat-sandwiches',
    asset: require('@/assets/images/categories/sandwiches.jpg'),
    foodCategory: 'sandwiches',
    supportedDishTypes: ['sandwiches', 'club-sandwich', 'toast'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-fried-chicken': {
    imageId: 'img-cat-fried-chicken',
    asset: require('@/assets/images/categories/fried-chicken.jpg'),
    foodCategory: 'fried-chicken',
    supportedDishTypes: ['fried-chicken', 'wings', 'crispy-chicken'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-ice-cream': {
    imageId: 'img-cat-ice-cream',
    asset: require('@/assets/images/categories/ice-cream.jpg'),
    foodCategory: 'ice-cream',
    supportedDishTypes: ['ice-cream', 'gelato', 'sundae'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-cakes': {
    imageId: 'img-cat-cakes',
    asset: require('@/assets/images/categories/cakes.jpg'),
    foodCategory: 'cakes',
    supportedDishTypes: ['cakes', 'pastry', 'truffle'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-tea': {
    imageId: 'img-cat-tea',
    asset: require('@/assets/images/categories/tea.jpg'),
    foodCategory: 'tea',
    supportedDishTypes: ['tea', 'chai', 'beverages'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-pasta': {
    imageId: 'img-cat-pasta',
    asset: require('@/assets/images/categories/pasta.jpg'),
    foodCategory: 'pasta',
    supportedDishTypes: ['pasta', 'alfredo', 'italian'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-fried-snacks': {
    imageId: 'img-cat-fried-snacks',
    asset: require('@/assets/images/categories/fried-snacks.jpg'),
    foodCategory: 'fried-snacks',
    supportedDishTypes: ['fried-snacks', 'samosa', 'fries', 'snacks'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
  'img-cat-family-meals': {
    imageId: 'img-cat-family-meals',
    asset: require('@/assets/images/categories/family-meals.jpg'),
    foodCategory: 'family-meals',
    supportedDishTypes: ['family-meals', 'combo', 'platter'],
    sourceType: 'ai_generated_prototype',
    license: 'Royalty-free prototype asset',
    attributionRequired: false,
    isIllustrative: true,
  },
};

export const IMAGE_REGISTRY_LIST: ImageRegistryEntry[] = Object.values(IMAGE_REGISTRY);

/**
 * Resolves an appropriate bundled representative photo by cuisine/category key
 * without ever pairing unrelated dishes (e.g. pizza for dosa).
 */
export function resolveRepresentativeAsset(key: string): ImageAssetSource {
  const normalized = key.toLowerCase();
  if (normalized.includes('family')) {
    return IMAGE_REGISTRY['img-cat-family-meals'].asset;
  }
  if (normalized.includes('biryani')) {
    return IMAGE_REGISTRY['img-rest-saffron-biryani'].asset;
  }
  if (normalized.includes('punjabi')) {
    return IMAGE_REGISTRY['img-cat-punjabi'].asset;
  }
  if (normalized.includes('north') || normalized.includes('thali') || normalized.includes('paneer')) {
    return IMAGE_REGISTRY['img-cat-north-indian'].asset;
  }
  if (normalized.includes('pasta')) {
    return IMAGE_REGISTRY['img-cat-pasta'].asset;
  }
  if (normalized.includes('pizza') || normalized.includes('continental')) {
    return IMAGE_REGISTRY['img-rest-hearth-pizza'].asset;
  }
  if (normalized.includes('idli')) {
    return IMAGE_REGISTRY['img-cat-idli'].asset;
  }
  if (normalized.includes('south') || normalized.includes('breakfast')) {
    return IMAGE_REGISTRY['img-cat-south-indian'].asset;
  }
  if (normalized.includes('dosa')) {
    return IMAGE_REGISTRY['img-rest-dakshin-dosa'].asset;
  }
  if (normalized.includes('chinese') || normalized.includes('momo') || normalized.includes('noodle')) {
    return IMAGE_REGISTRY['img-rest-wok-express'].asset;
  }
  if (normalized.includes('fried chicken') || normalized.includes('fried-chicken')) {
    return IMAGE_REGISTRY['img-cat-fried-chicken'].asset;
  }
  if (normalized.includes('sandwich')) {
    return IMAGE_REGISTRY['img-cat-sandwiches'].asset;
  }
  if (normalized.includes('roll') || normalized.includes('shawarma')) {
    return IMAGE_REGISTRY['img-cat-rolls'].asset;
  }
  if (normalized.includes('snack') || normalized.includes('fries') || normalized.includes('samosa') || normalized.includes('street')) {
    return IMAGE_REGISTRY['img-cat-fried-snacks'].asset;
  }
  if (normalized.includes('burger') || normalized.includes('fast')) {
    return IMAGE_REGISTRY['img-food-double-burger'].asset;
  }
  if (normalized.includes('ice')) {
    return IMAGE_REGISTRY['img-cat-ice-cream'].asset;
  }
  if (normalized.includes('cake') || normalized.includes('bakery')) {
    return IMAGE_REGISTRY['img-cat-cakes'].asset;
  }
  if (normalized.includes('tea') || normalized.includes('chai') || normalized.includes('cafe') || normalized.includes('coffee')) {
    return IMAGE_REGISTRY['img-cat-tea'].asset;
  }
  if (normalized.includes('dessert') || normalized.includes('sweet')) {
    return IMAGE_REGISTRY['img-food-choco-lava'].asset;
  }
  return IMAGE_REGISTRY['img-banner-campus-lunch'].asset;
}
