/* MRB World — static game data: items, crops, buildings, recipes, levels, quests. */
'use strict';

const TW = 64;           // iso tile width (world px)
const TH = 32;           // iso tile height
const MAP = 128;         // map size in tiles (older 48×48 and 80×80 towns are moved to the middle)
const CHUNK = 8;         // expansion chunk size in tiles
const CHUNKS = MAP / CHUNK;

/* ---------- Items ---------- */
// kind: crop | animal | good | feed | material
const ITEMS = {
  // crops
  wheat:      { name: 'Wheat',      icon: '🌾', kind: 'crop', price: 1,  xp: 1 },
  corn:       { name: 'Corn',       icon: '🌽', kind: 'crop', price: 3,  xp: 1 },
  carrot:     { name: 'Carrot',     icon: '🥕', kind: 'crop', price: 5,  xp: 2 },
  sugarcane:  { name: 'Sugarcane',  icon: '🎋', kind: 'crop', price: 7,  xp: 2 },
  cotton:     { name: 'Cotton',     icon: '🌼', kind: 'crop', price: 9,  xp: 3 },
  strawberry: { name: 'Strawberry', icon: '🍓', kind: 'crop', price: 11, xp: 3 },
  tomato:     { name: 'Tomato',     icon: '🍅', kind: 'crop', price: 13, xp: 4 },
  potato:     { name: 'Potato',     icon: '🥔', kind: 'crop', price: 15, xp: 4 },
  pumpkin:    { name: 'Pumpkin',    icon: '🎃', kind: 'crop', price: 19, xp: 5 },
  // animal products
  egg:   { name: 'Egg',  icon: '🥚', kind: 'animal', price: 8,  xp: 2 },
  milk:  { name: 'Milk', icon: '🥛', kind: 'animal', price: 14, xp: 3 },
  wool:  { name: 'Wool', icon: '🧶', kind: 'animal', price: 22, xp: 4 },
  // feed
  chickenFeed: { name: 'Chicken Feed', icon: '🌰', kind: 'feed', price: 2, xp: 1 },
  cowFeed:     { name: 'Cow Feed',     icon: '🌿', kind: 'feed', price: 4, xp: 1 },
  sheepFeed:   { name: 'Sheep Feed',   icon: '🍀', kind: 'feed', price: 6, xp: 1 },
  // goods
  bread:     { name: 'Bread',     icon: '🍞', kind: 'good', price: 6,  xp: 2 },
  cookie:    { name: 'Cookies',   icon: '🍪', kind: 'good', price: 24, xp: 5 },
  croissant: { name: 'Croissant', icon: '🥐', kind: 'good', price: 40, xp: 7 },
  pie:       { name: 'Pumpkin Pie', icon: '🥧', kind: 'good', price: 70, xp: 10 },
  cake:      { name: 'Cake',      icon: '🎂', kind: 'good', price: 90, xp: 12 },
  butter:    { name: 'Butter',    icon: '🧈', kind: 'good', price: 32, xp: 5 },
  cheese:    { name: 'Cheese',    icon: '🧀', kind: 'good', price: 48, xp: 7 },
  icecream:  { name: 'Ice Cream', icon: '🍦', kind: 'good', price: 46, xp: 7 },
  candy:     { name: 'Candy',     icon: '🍬', kind: 'good', price: 18, xp: 4 },
  chocolate: { name: 'Chocolate', icon: '🍫', kind: 'good', price: 36, xp: 6 },
  lollipop:  { name: 'Lollipop',  icon: '🍭', kind: 'good', price: 30, xp: 6 },
  thread:    { name: 'Thread',    icon: '🧵', kind: 'good', price: 22, xp: 4 },
  shirt:     { name: 'T-Shirt',   icon: '👕', kind: 'good', price: 52, xp: 8 },
  scarf:     { name: 'Scarf',     icon: '🧣', kind: 'good', price: 50, xp: 8 },
  sweater:   { name: 'Coat',      icon: '🧥', kind: 'good', price: 84, xp: 11 },
  juice:     { name: 'Berry Juice', icon: '🧃', kind: 'good', price: 28, xp: 5 },
  smoothie:  { name: 'Smoothie',  icon: '🥤', kind: 'good', price: 40, xp: 6 },
  ketchup:   { name: 'Ketchup',   icon: '🥫', kind: 'good', price: 44, xp: 7 },
  popcorn:   { name: 'Popcorn',   icon: '🍿', kind: 'good', price: 14, xp: 3 },
  fries:     { name: 'Fries',     icon: '🍟', kind: 'good', price: 36, xp: 6 },
  pizza:     { name: 'Pizza',     icon: '🍕', kind: 'good', price: 96, xp: 13 },
  burger:    { name: 'Burger',    icon: '🍔', kind: 'good', price: 88, xp: 12 },
  // materials (barn upgrades & land)
  brick: { name: 'Brick', icon: '🧱', kind: 'material', price: 10, xp: 0 },
  bolt:  { name: 'Bolt',  icon: '🔩', kind: 'material', price: 10, xp: 0 },
  paint: { name: 'Paint', icon: '🎨', kind: 'material', price: 10, xp: 0 },
};
const MATERIALS = ['brick', 'bolt', 'paint'];

/* ---------- Crops ---------- */
const CROPS = {
  wheat:      { time: 30,  cost: 0,  level: 1 },
  corn:       { time: 60,  cost: 1,  level: 1 },
  carrot:     { time: 120, cost: 2,  level: 2 },
  sugarcane:  { time: 240, cost: 3,  level: 4 },
  cotton:     { time: 300, cost: 4,  level: 5 },
  strawberry: { time: 360, cost: 5,  level: 6 },
  tomato:     { time: 480, cost: 6,  level: 7 },
  potato:     { time: 600, cost: 7,  level: 7 },
  pumpkin:    { time: 900, cost: 9,  level: 8 },
};
const CROP_YIELD = 2;

/* ---------- Animals ---------- */
const ANIMALS = {
  chicken: { name: 'Chicken', icon: '🐔', feed: 'chickenFeed', product: 'egg',  time: 60 },
  cow:     { name: 'Cow',     icon: '🐄', feed: 'cowFeed',     product: 'milk', time: 150 },
  sheep:   { name: 'Sheep',   icon: '🐑', feed: 'sheepFeed',   product: 'wool', time: 240 },
};

/* ---------- Recipes (by factory) ---------- */
// out: item, qty: output count, time: seconds, in: {item: n}, level
const RECIPES = {
  feedmill: [
    { out: 'chickenFeed', qty: 3, time: 40,  in: { wheat: 2, corn: 1 }, level: 2 },
    { out: 'cowFeed',     qty: 3, time: 60,  in: { corn: 2, carrot: 1 }, level: 3 },
    { out: 'sheepFeed',   qty: 3, time: 90,  in: { wheat: 2, sugarcane: 1 }, level: 5 },
  ],
  bakery: [
    { out: 'bread',     qty: 1, time: 45,  in: { wheat: 3 }, level: 1 },
    { out: 'cookie',    qty: 1, time: 150, in: { wheat: 2, egg: 2 }, level: 3 },
    { out: 'croissant', qty: 1, time: 240, in: { wheat: 2, butter: 1 }, level: 5 },
    { out: 'pie',       qty: 1, time: 420, in: { pumpkin: 2, wheat: 2, egg: 1 }, level: 8 },
    { out: 'cake',      qty: 1, time: 480, in: { wheat: 2, egg: 2, milk: 1, strawberry: 1 }, level: 9 },
  ],
  dairy: [
    { out: 'butter',   qty: 1, time: 120, in: { milk: 2 }, level: 3 },
    { out: 'cheese',   qty: 1, time: 200, in: { milk: 3 }, level: 4 },
    { out: 'icecream', qty: 1, time: 240, in: { milk: 2, strawberry: 1 }, level: 6 },
  ],
  sweets: [
    { out: 'candy',     qty: 1, time: 90,  in: { sugarcane: 2 }, level: 4 },
    { out: 'chocolate', qty: 1, time: 180, in: { milk: 1, sugarcane: 2 }, level: 5 },
    { out: 'lollipop',  qty: 1, time: 150, in: { sugarcane: 1, strawberry: 1 }, level: 6 },
  ],
  textile: [
    { out: 'thread',  qty: 1, time: 120, in: { cotton: 2 }, level: 5 },
    { out: 'shirt',   qty: 1, time: 240, in: { thread: 2 }, level: 5 },
    { out: 'scarf',   qty: 1, time: 240, in: { wool: 2 }, level: 6 },
    { out: 'sweater', qty: 1, time: 360, in: { wool: 2, thread: 1 }, level: 7 },
  ],
  juicebar: [
    { out: 'juice',    qty: 1, time: 120, in: { strawberry: 2 }, level: 6 },
    { out: 'smoothie', qty: 1, time: 180, in: { strawberry: 1, milk: 1 }, level: 6 },
    { out: 'ketchup',  qty: 1, time: 240, in: { tomato: 3 }, level: 7 },
  ],
  fastfood: [
    { out: 'popcorn', qty: 1, time: 60,  in: { corn: 3 }, level: 7 },
    { out: 'fries',   qty: 1, time: 150, in: { potato: 2 }, level: 7 },
    { out: 'burger',  qty: 1, time: 360, in: { bread: 1, cheese: 1, tomato: 1 }, level: 8 },
    { out: 'pizza',   qty: 1, time: 420, in: { bread: 1, cheese: 1, tomato: 2 }, level: 9 },
  ],
};

/* ---------- Buildings ---------- */
// cat: farm | factory | house | community | decor | road | special
// w,h footprint; cost coins (or gems); level unlock; pop (houses) / cap (community)
// needPop: population required to build; build: construction seconds; style: sprite style
const BUILDINGS = {
  // farming
  field:    { name: 'Field', cat: 'farm', w: 1, h: 1, cost: 10, costGrow: 6, level: 1, xp: 1, desc: 'Grow crops here.' },
  coop:     { name: 'Chicken Coop', cat: 'farm', w: 3, h: 3, cost: 220, level: 2, xp: 10, build: 20, animal: 'chicken', desc: 'Feed chickens to get eggs.' },
  cowshed:  { name: 'Cow Pasture', cat: 'farm', w: 3, h: 3, cost: 600, level: 3, xp: 18, build: 40, animal: 'cow', desc: 'Feed cows to get milk.' },
  sheepfold:{ name: 'Sheep Meadow', cat: 'farm', w: 3, h: 3, cost: 1400, level: 5, xp: 26, build: 60, animal: 'sheep', desc: 'Feed sheep to get wool.' },
  // factories
  bakery:   { name: 'Bakery', cat: 'factory', w: 3, h: 3, cost: 120, level: 1, needPop: 10, xp: 8, build: 10, style: 'bakery', desc: 'Bread, cookies and cakes.' },
  feedmill: { name: 'Feed Mill', cat: 'factory', w: 3, h: 3, cost: 260, level: 2, needPop: 20, xp: 12, build: 20, style: 'feedmill', desc: 'Animal feed from crops.' },
  dairy:    { name: 'Dairy', cat: 'factory', w: 3, h: 3, cost: 900, level: 3, needPop: 40, xp: 20, build: 45, style: 'dairy', desc: 'Butter, cheese, ice cream.' },
  sweets:   { name: 'Sweet Shop', cat: 'factory', w: 3, h: 3, cost: 1500, level: 4, needPop: 55, xp: 26, build: 60, style: 'sweets', desc: 'Candy and chocolate.' },
  textile:  { name: 'Textile Mill', cat: 'factory', w: 3, h: 3, cost: 2600, level: 5, needPop: 75, xp: 34, build: 90, style: 'textile', desc: 'Thread, shirts, scarves.' },
  juicebar: { name: 'Juice Bar', cat: 'factory', w: 3, h: 3, cost: 3400, level: 6, needPop: 95, xp: 40, build: 100, style: 'juicebar', desc: 'Juices and ketchup.' },
  fastfood: { name: 'Fast Food', cat: 'factory', w: 3, h: 3, cost: 5200, level: 7, needPop: 120, xp: 50, build: 120, style: 'fastfood', desc: 'Popcorn, fries, burgers.' },
  // houses
  cottage:  { name: 'Cottage', cat: 'house', w: 2, h: 2, cost: 80, costGrow: 30, level: 1, pop: 6, xp: 4, build: 5, style: 'cottage', desc: '+6 residents. Pays rent.' },
  bungalow: { name: 'Bungalow', cat: 'house', w: 2, h: 2, cost: 380, costGrow: 80, level: 3, pop: 14, xp: 9, build: 20, style: 'bungalow', desc: '+14 residents. Pays rent.' },
  villa:    { name: 'Villa', cat: 'house', w: 2, h: 2, cost: 1100, costGrow: 200, level: 5, pop: 24, xp: 16, build: 40, style: 'villa', desc: '+24 residents. Pays rent.' },
  tower:    { name: 'Apartments', cat: 'house', w: 2, h: 2, cost: 2800, costGrow: 400, level: 7, pop: 40, xp: 25, build: 80, style: 'tower', desc: '+40 residents. Pays rent.' },
  // community (raise population cap)
  townhall: { name: 'Town Hall', cat: 'special', w: 3, h: 3, cost: 0, level: 1, cap: 30, xp: 0, style: 'townhall', desc: 'Heart of your town. Population limit +30.' },
  school:   { name: 'School', cat: 'community', w: 3, h: 3, cost: 450, level: 2, cap: 30, xp: 12, build: 20, style: 'school', desc: 'Population limit +30.' },
  firehouse:{ name: 'Fire Station', cat: 'community', w: 3, h: 3, cost: 1200, level: 4, cap: 45, xp: 20, build: 45, style: 'firehouse', desc: 'Population limit +45.' },
  police:   { name: 'Police Station', cat: 'community', w: 3, h: 3, cost: 2100, level: 5, cap: 55, xp: 28, build: 60, style: 'police', desc: 'Population limit +55.' },
  hospital: { name: 'Hospital', cat: 'community', w: 3, h: 3, cost: 3500, level: 6, cap: 70, xp: 36, build: 90, style: 'hospital', desc: 'Population limit +70.' },
  cinema:   { name: 'Cinema', cat: 'community', w: 3, h: 3, cost: 6000, level: 8, cap: 100, xp: 50, build: 120, style: 'cinema', desc: 'Population limit +100.' },
  // special (pre-placed)
  barn:     { name: 'Barn', cat: 'special', w: 3, h: 3, cost: 0, level: 1, xp: 0, style: 'barn', desc: 'Stores your crops and goods.' },
  orders:   { name: 'Order Board', cat: 'special', w: 3, h: 2, cost: 0, level: 1, xp: 0, style: 'orders', desc: 'Deliver goods to earn coins.' },
  // decorations
  road:     { name: 'Road', cat: 'road', w: 1, h: 1, cost: 5, level: 1, xp: 0, desc: 'Citizens love to stroll on roads.' },
  path:     { name: 'Stone Path', cat: 'road', w: 1, h: 1, cost: 8, level: 2, xp: 0, desc: 'A cosy cobblestone path.' },
  tree:     { name: 'Oak Tree', cat: 'decor', w: 1, h: 1, cost: 15, level: 1, xp: 1, desc: 'Shady and green.' },
  pine:     { name: 'Pine Tree', cat: 'decor', w: 1, h: 1, cost: 20, level: 1, xp: 1, desc: 'Evergreen beauty.' },
  flowers:  { name: 'Flower Bed', cat: 'decor', w: 1, h: 1, cost: 25, level: 1, xp: 1, desc: 'Colourful tulips.' },
  bush:     { name: 'Hedge', cat: 'decor', w: 1, h: 1, cost: 12, level: 1, xp: 1, desc: 'A neat trimmed hedge.' },
  lamp:     { name: 'Street Lamp', cat: 'decor', w: 1, h: 1, cost: 40, level: 2, xp: 2, desc: 'Lights up the night.' },
  bench:    { name: 'Bench', cat: 'decor', w: 1, h: 1, cost: 60, level: 3, xp: 2, desc: 'Take a seat!' },
  fountain: { name: 'Fountain', cat: 'decor', w: 2, h: 2, cost: 300, level: 3, xp: 8, desc: 'A sparkling town fountain.' },
  pond:     { name: 'Duck Pond', cat: 'decor', w: 2, h: 2, cost: 450, level: 4, xp: 10, desc: 'Quack!' },
  statue:   { name: 'Mayor Statue', cat: 'decor', w: 2, h: 2, cost: 12, gems: true, level: 5, xp: 30, desc: 'Celebrate the Mayor (that is you).' },
  windmill: { name: 'Windmill', cat: 'decor', w: 2, h: 2, cost: 1200, level: 6, xp: 20, desc: 'A charming old windmill.' },
  gazebo:   { name: 'Gazebo', cat: 'decor', w: 2, h: 2, cost: 20, gems: true, level: 7, xp: 40, desc: 'Lovely for summer evenings.' },
};

const SHOP_TABS = [
  { id: 'farm', name: 'Farming', icon: '🌾' },
  { id: 'factory', name: 'Factories', icon: '🏭' },
  { id: 'house', name: 'Houses', icon: '🏠' },
  { id: 'community', name: 'Community', icon: '🏫' },
  { id: 'decor', name: 'Decor', icon: '🌳' },
  { id: 'road', name: 'Roads', icon: '🛣️' },
];

/* ---------- Obstacles ---------- */
const OBSTACLES = {
  oldtree: { name: 'Old Tree', cost: 25, xp: 2 },
  rock:    { name: 'Boulder', cost: 60, xp: 3 },
  stump:   { name: 'Stump', cost: 15, xp: 1 },
  shrub:   { name: 'Wild Bush', cost: 10, xp: 1 },
};

/* ---------- Progression ---------- */
function xpForLevel(lv) { // xp needed to go from lv -> lv+1
  return Math.round(25 * Math.pow(lv, 1.55) + 15 * lv);
}
const MAX_LEVEL = 50;
const BARN_BASE = 80;
const BARN_STEP = 30;
const RENT_TIME = 180; // seconds between rent collections

function levelReward(lv) {
  return { coins: 50 + lv * 40, gems: lv % 5 === 0 ? 10 : 3 };
}

const DAILY_REWARDS = [
  { coins: 100 }, { coins: 150 }, { gems: 3 }, { coins: 300 }, { brick: 2, bolt: 2, paint: 2 }, { coins: 500 }, { gems: 10 },
];

/* ---------- Quests ---------- */
// type: harvest|produce|collect|build|orders|level|expand|clear|plant|sell|rent
const QUEST_SCRIPT = [
  { t: 'harvest', item: 'wheat', n: 4, text: 'Harvest 4 Wheat', tip: 'Tap a field with ripe wheat. Drag across several fields to harvest them all!', r: { coins: 40, xp: 10 } },
  { t: 'plant', item: 'wheat', n: 6, text: 'Plant 6 Wheat', tip: 'Tap an empty field, pick Wheat, then tap or drag over more fields.', r: { coins: 30, xp: 10 } },
  { t: 'produce', item: 'bread', n: 2, text: 'Bake 2 Bread', tip: 'Tap the Bakery and add Bread to the queue.', r: { coins: 60, xp: 15 } },
  { t: 'orders', n: 2, text: 'Deliver 2 Orders', tip: 'Tap the Order Board and deliver goods you have.', r: { coins: 80, xp: 20, gems: 2 } },
  { t: 'build', item: 'cottage', n: 1, text: 'Build a Cottage', tip: 'Open the Shop › Houses. More residents means bigger factories!', r: { coins: 60, xp: 15 } },
  { t: 'rent', n: 1, text: 'Collect Rent', tip: 'Houses pay rent. Tap the coin bubble above a house.', r: { coins: 40, xp: 10 } },
  { t: 'build', item: 'field', n: 3, text: 'Build 3 more Fields', tip: 'Shop › Farming › Field.', r: { coins: 50, xp: 15 } },
  { t: 'level', n: 2, text: 'Reach Level 2', tip: 'Earn XP from harvests, production and orders.', r: { coins: 100, gems: 3 } },
  { t: 'build', item: 'feedmill', n: 1, text: 'Build a Feed Mill', tip: 'Shop › Factories. Needs 20 residents.', r: { coins: 100, xp: 20 } },
  { t: 'build', item: 'coop', n: 1, text: 'Build a Chicken Coop', tip: 'Shop › Farming.', r: { coins: 100, xp: 20 } },
  { t: 'produce', item: 'chickenFeed', n: 3, text: 'Make Chicken Feed', tip: 'Feed Mill: 2 Wheat + 1 Corn.', r: { coins: 60, xp: 15 } },
  { t: 'collect', item: 'egg', n: 3, text: 'Collect 3 Eggs', tip: 'Tap the coop to feed chickens, then again to collect eggs.', r: { coins: 80, xp: 20 } },
  { t: 'clear', n: 3, text: 'Clear 3 Obstacles', tip: 'Tap trees, rocks or bushes on your land to clear them.', r: { coins: 50, xp: 15, brick: 1 } },
  { t: 'build', item: 'school', n: 1, text: 'Build a School', tip: 'Community buildings raise the population limit.', r: { coins: 150, xp: 25 } },
  { t: 'expand', n: 1, text: 'Expand Your Land', tip: 'Tap a locked forest area with a price sign.', r: { coins: 200, xp: 30, gems: 5 } },
  { t: 'level', n: 4, text: 'Reach Level 4', tip: 'Keep growing your town!', r: { coins: 200, gems: 5 } },
];

// Endless quests generated after the script ends
function makeRandomQuest(level, rng) {
  const crops = Object.keys(CROPS).filter(c => CROPS[c].level <= level);
  const goods = [];
  for (const f in RECIPES) for (const r of RECIPES[f]) if (r.level <= level) goods.push(r.out);
  const pick = a => a[Math.floor(rng() * a.length)];
  const roll = rng();
  if (roll < 0.35) {
    const c = pick(crops); const n = 6 + Math.floor(rng() * 8) + level;
    return { t: 'harvest', item: c, n, text: `Harvest ${n} ${ITEMS[c].name}`, tip: 'Plant lots of fields!', r: { coins: n * (ITEMS[c].price + 3), xp: n * 2 } };
  } else if (roll < 0.65 && goods.length) {
    const g = pick(goods); const n = 2 + Math.floor(rng() * 3);
    return { t: 'produce', item: g, n, text: `Make ${n} ${ITEMS[g].name}`, tip: 'Use your factories.', r: { coins: Math.round(n * ITEMS[g].price * 0.8 + 30), xp: n * ITEMS[g].xp * 2 } };
  } else if (roll < 0.85) {
    const n = 3 + Math.floor(rng() * 4);
    return { t: 'orders', n, text: `Deliver ${n} Orders`, tip: 'Check the Order Board.', r: { coins: 60 * n, xp: 12 * n, gems: rng() < 0.3 ? 2 : 0 } };
  }
  const n = 2 + Math.floor(rng() * 3);
  return { t: 'clear', n, text: `Clear ${n} Obstacles`, tip: 'Expand to find more!', r: { coins: 40 * n, xp: 6 * n, bolt: 1 } };
}

const TOWN_NAMES = ['Sunnyvale', 'Maple Bay', 'Honeybrook', 'Clover Hill', 'Pebble Creek', 'Willow Glen', 'Berry Fields'];
