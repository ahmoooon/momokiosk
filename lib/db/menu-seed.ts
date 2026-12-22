/**
 * Big Buns menu, from MoMo's published menu (March 2026,
 * https://stayatmomos.com/wp-content/uploads/2026/03/menu.pdf). Names are
 * title-cased; descriptions are the published ingredient lists joined with
 * " · ". Only "(v)" becomes the vegetarian tag: no halal, allergen or calorie
 * claims. Alcohol is listed but counter-only (M5 spec §5.1).
 */
export const MENU_CATEGORIES = [
  'burgers',
  'toasties',
  'hotdogs',
  'pasta',
  'sides',
  'milkshakes',
  'coffee',
  'soft_drinks',
  'juices',
  'mocktails',
  'beer',
  'cocktails',
  'xl_cocktails',
  'wine',
  'liquor',
] as const;
export type MenuCategory = (typeof MENU_CATEGORIES)[number];

export type SeedMenuItem = {
  code: string;
  category: MenuCategory;
  name: string;
  description: string;
  price_myr: number;
  dietary: 'vegetarian'[];
  counter_only: boolean;
  photo_url: string | null;
  photo_credit: string | null;
  sort_order: number;
};

export const PHOTO_CREDIT = "Photo: MoMo's menu";
export const MENU_PHOTOS = [
  'classic-beef',
  'taiwanese-chicken',
  'beef-bacon',
  'chicken-satay',
  'kimchi',
  'beef-rendang',
  'egg-mayo-garlic-mushroom',
  'egg-mayo',
  'garlic-mushroom',
  'spicy-relish',
  'garlic-cereal',
  'beef-bolognese',
  'chicken-alfredo',
  'smoked-duck-aglio-olio',
  'aglio-olio',
  'milkshakes',
].map((p) => `/menu/${p}.jpg`);

const COUNTER_ONLY = new Set<MenuCategory>(['beer', 'cocktails', 'xl_cocktails', 'wine', 'liquor']);

type Row = [code: string, name: string, price: number, opts?: { veg?: boolean; photo?: string; desc?: string[] }];

function category(cat: MenuCategory, rows: Row[]): SeedMenuItem[] {
  return rows.map(([code, name, price, o = {}], i) => ({
    code,
    category: cat,
    name,
    description: (o.desc ?? []).join(' · '),
    price_myr: price,
    dietary: o.veg ? ['vegetarian'] : [],
    counter_only: COUNTER_ONLY.has(cat),
    photo_url: o.photo ? `/menu/${o.photo}.jpg` : null,
    photo_credit: o.photo ? PHOTO_CREDIT : null,
    sort_order: i + 1,
  }));
}

const glassAndBottle = (code: string, name: string, glass: number, bottle: number, desc?: string[]): Row[] => [
  [`${code}-glass`, `${name} (glass)`, glass, { desc }],
  [`${code}-bottle`, `${name} (bottle)`, bottle, { desc }],
];

const shake = ['milkshakes'] as const;

export const MENU_SEED: SeedMenuItem[] = [
  ...category('burgers', [
    ['classic-beef', 'Classic Beef', 25, { photo: 'classic-beef', desc: ['grilled beef', 'american cheese', 'lettuce', 'caramelised onions', 'gherkins'] }],
    ['taiwanese-chicken', 'Taiwanese Chicken', 22, { photo: 'taiwanese-chicken', desc: ['fried chicken', 'smoked paprika aioli', 'slaw', 'thai basil'] }],
    ['beef-bacon', 'Beef Bacon', 28, { photo: 'beef-bacon', desc: ['grilled beef', 'beef bacon', 'american cheese', 'potato rosti', 'chili jam'] }],
    ['chicken-satay', 'Chicken Satay', 22, { photo: 'chicken-satay', desc: ['grilled chicken', 'peanut sauce', 'grated carrot', 'cucumber', 'pickled shallots'] }],
  ]),
  ...category('toasties', [
    ['kimchi', 'Kimchi', 22, { veg: true, photo: 'kimchi', desc: ['kimchi', 'mozzarella', 'cheddar', 'american cheese'] }],
    ['beef-rendang', 'Beef Rendang', 28, { photo: 'beef-rendang', desc: ['pulled beef rendang', 'red sambal aioli', 'mozzarella', 'cheddar', 'american cheese'] }],
    ['egg-mayo', 'Egg Mayo', 22, { veg: true, photo: 'egg-mayo', desc: ['egg mayo', 'mozzarella', 'cheddar', 'american cheese'] }],
    ['garlic-mushroom', 'Garlic Mushroom', 22, { veg: true, photo: 'garlic-mushroom', desc: ['sauteed mushrooms', 'green sambal aioli', 'mozzarella', 'cheddar', 'american cheese'] }],
  ]),
  ...category('hotdogs', [
    ['spicy-relish', 'Spicy Relish', 15, { photo: 'spicy-relish', desc: ['butter-toasted bun', 'dijon mayonnaise', 'chicken hotdog', 'melted cheese', 'spicy relish'] }],
    ['garlic-cereal', 'Garlic Cereal', 15, { photo: 'garlic-cereal', desc: ['butter-toasted bun', 'dijon mayonnaise', 'chicken hotdog', 'melted cheese', 'crispy garlic breadcrumbs'] }],
  ]),
  ...category('pasta', [
    ['beef-bolognese', 'Beef Bolognese', 22, { photo: 'beef-bolognese', desc: ['beef bolognese', 'pasta', 'parmesan cheese', 'garlic bread'] }],
    ['chicken-alfredo', 'Chicken Alfredo', 22, { photo: 'chicken-alfredo', desc: ['grill chicken', 'carbonara', 'pasta', 'parsley', 'garlic bread'] }],
    ['smoked-duck-aglio-olio', 'Smoked Duck Aglio Olio', 24, { photo: 'smoked-duck-aglio-olio', desc: ['smoked duck', 'pasta', 'sundried tomato', 'parsley', 'garlic bread'] }],
    ['aglio-olio', 'Aglio Olio', 18, { veg: true, photo: 'aglio-olio', desc: ['pasta', 'sundried tomato', 'parsley', 'garlic bread'] }],
  ]),
  ...category('sides', [
    ['taiwanese-popcorn-chicken', 'Taiwanese Popcorn Chicken', 18],
    ['mozzarella-sticks', 'Mozzarella Sticks', 18, { veg: true }],
    ['onion-rings', 'Onion Rings', 15, { veg: true }],
    ['chicken-wings', 'Chicken Wings', 18],
    ['spiced-fries', 'Spiced Fries', 12, { veg: true }],
    ['fries', 'Fries', 10, { veg: true }],
  ]),
  ...category('milkshakes', [
    ['sweet-cream', 'Sweet Cream', 18, { photo: shake[0], desc: ['vanilla ice cream', 'corn', 'salted peanut brittle', 'fresh yarra milk'] }],
    ['chunky-monkey', 'Chunky Monkey', 18, { photo: shake[0], desc: ['chocolate ice cream', 'vanilla ice cream', 'banana', 'peanut butter', 'brownies bits', 'peanut crumble', 'fresh yarra milk'] }],
    ['sunshine-shake', 'Sunshine Shake', 18, { photo: shake[0], desc: ['mango', 'coconut ice cream', 'palm sugar syrup', 'coconut crumble', 'pineapple', 'fresh yarra milk'] }],
  ]),
  ...category('coffee', [
    ['espresso', 'Espresso', 8],
    ['double-espresso', 'Double Espresso', 10],
    ['long-black', 'Long Black', 12],
    ['cappuccino', 'Cappuccino', 12],
    ['latte', 'Latte', 12],
    ['flat-white', 'Flat White', 12],
    ['hot-chocolate', 'Hot Chocolate', 12],
    ['mocha', 'Mocha', 14],
    ['english-breakfast', 'English Breakfast', 10],
    ['green-tea', 'Green Tea', 10],
    ['chamomile', 'Chamomile', 10],
  ]),
  ...category('soft_drinks', [
    ['cola', 'Cola', 8],
    ['sprite', 'Sprite', 8],
    ['tonic-water', 'Tonic Water', 8],
    ['ginger-ale', 'Ginger Ale', 8],
    ['soda-water', 'Soda Water', 8],
  ]),
  ...category('juices', [
    ['orange-juice', 'Orange Juice', 15],
    ['apple-juice', 'Apple Juice', 15],
  ]),
  ...category('mocktails', [
    ['earl-grey-berry-iced-tea', 'Earl Grey Berry Iced Tea', 15],
    ['virgin-mojito', 'Virgin Mojito', 15],
  ]),
  ...category('beer', [
    ['tiger', 'Tiger', 24],
    ['heineken', 'Heineken', 26],
    ['guinness', 'Guinness', 26],
    ['corona', 'Corona', 28],
    ['kirin-ichiban', 'Kirin Ichiban', 29],
    ['apple-fox', 'Apple Fox', 25],
  ]),
  ...category('cocktails', [
    ['pisco-sour', 'Pisco Sour', 35, { desc: ['pisco', 'lemon juice', 'sugar syrup', 'egg'] }],
    ['caipirinha', 'Caipirinha', 35, { desc: ['cachaca', 'homemade apple soda', 'brown sugar'] }],
    ['margarita', 'Margarita', 35, { desc: ['tequila', 'cointreau', 'sugar syrup', 'lemon juice'] }],
    ['mojito', 'Mojito', 35, { desc: ['rum', 'mint leave', 'lime juice', 'sugar syrup', 'soda water'] }],
  ]),
  ...category('xl_cocktails', [
    ['momo-island', 'MoMo Island (1 litre)', 95, { desc: ['tequila', 'gin', 'rum', 'cointreau', 'vodka', 'coca-cola'] }],
    ['red-sangria', 'Red Sangria (1 litre)', 85, { desc: ['red wine', 'rum', 'passion fruit', 'sugar syrup', 'orange juice'] }],
    ['white-sangria', 'White Sangria (1 litre)', 85, { desc: ['white wine', 'rum', 'elderflower syrup', 'lemongrass syrup', 'orange juice', 'lemon juice'] }],
  ]),
  ...category('wine', [
    ...glassAndBottle('el-molino-sauvignon-blanc', 'El Molino Sauvignon Blanc', 25, 120),
    ...glassAndBottle('el-molino-merlot', 'El Molino Merlot', 25, 120),
  ]),
  ...category('liquor', [
    ...glassAndBottle('absolut-blue-vodka', 'Absolut Blue Vodka', 20, 300),
    ...glassAndBottle('gordons-gin', "Gordon's Gin", 20, 300),
    ...glassAndBottle('famous-grouse-whiskey', 'Famous Grouse Whiskey', 20, 300),
    ...glassAndBottle('bacardi-rum', 'Bacardi Rum', 20, 300),
    ...glassAndBottle('sierra-reposado-tequila', 'Sierra Reposado Tequila', 20, 300),
  ]),
];

export const BIG_BUNS_SETTINGS_SEED = {
  opens_at: '12:00',
  closes_at: '22:30',
  promo: 'Enjoy complimentary fries and a drink with every burger, toastie or hotdog order at lunch.',
};
