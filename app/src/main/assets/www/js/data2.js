/* MRB World — expansion content: Town Hall levels, policies, businesses, more
   factories, houses, community buildings, decorations, animals and achievements. */
'use strict';

Object.assign(ITEMS, {
  sunflower: { name: 'Sunflower', icon: '🌻', kind: 'crop', price: 17, xp: 4 },
  chili:     { name: 'Chili',     icon: '🌶️', kind: 'crop', price: 21, xp: 5 },
  bacon:     { name: 'Bacon',     icon: '🥓', kind: 'animal', price: 30, xp: 5 },
  honey:     { name: 'Honey',     icon: '🍯', kind: 'animal', price: 34, xp: 6 },
  pigFeed:   { name: 'Pig Feed',  icon: '🥬', kind: 'feed', price: 8, xp: 1 },
  hotdog:    { name: 'Hot Dog',   icon: '🌭', kind: 'good', price: 64, xp: 9 },
  sandwich:  { name: 'Sandwich',  icon: '🥪', kind: 'good', price: 86, xp: 11 },
  salsa:     { name: 'Salsa',     icon: '🥣', kind: 'good', price: 70, xp: 9 },
  taco:      { name: 'Taco',      icon: '🌮', kind: 'good', price: 110, xp: 13 },
  oil:       { name: 'Sunflower Oil', icon: '🧴', kind: 'good', price: 58, xp: 7 },
  candle:    { name: 'Candle',    icon: '🕯️', kind: 'good', price: 78, xp: 9 },
  soap:      { name: 'Soap',      icon: '🧼', kind: 'good', price: 105, xp: 12 },
  teddy:     { name: 'Teddy Bear', icon: '🧸', kind: 'good', price: 120, xp: 13 },
  gift:      { name: 'Gift Box',  icon: '🎁', kind: 'good', price: 260, xp: 24 },
  gem:       { name: 'Gem',       icon: '💎', kind: 'special', price: 0, xp: 5 },
});

Object.assign(CROPS, {
  sunflower: { time: 660, cost: 8, level: 9 },
  chili:     { time: 780, cost: 10, level: 10 },
});

Object.assign(ANIMALS, {
  pig: { name: 'Pig', icon: '🐖', feed: 'pigFeed', product: 'bacon', time: 300 },
  bee: { name: 'Bee', icon: '🐝', feed: 'sunflower', product: 'honey', time: 360 },
});

RECIPES.feedmill.push({ out: 'pigFeed', qty: 3, time: 100, in: { corn: 2, potato: 1 }, level: 8 });
Object.assign(RECIPES, {
  mine: [
    { out: 'brick', qty: 1, time: 240, in: {}, coins: 80, level: 6 },
    { out: 'bolt',  qty: 1, time: 240, in: {}, coins: 80, level: 6 },
    { out: 'paint', qty: 1, time: 240, in: {}, coins: 80, level: 6 },
    { out: 'gem',   qty: 2, time: 1500, in: {}, coins: 600, level: 8 },
  ],
  grill: [
    { out: 'hotdog',   qty: 1, time: 240, in: { bread: 1, bacon: 1 }, level: 10 },
    { out: 'sandwich', qty: 1, time: 300, in: { bread: 1, bacon: 1, tomato: 1 }, level: 10 },
    { out: 'salsa',    qty: 1, time: 200, in: { tomato: 2, chili: 1 }, level: 11 },
    { out: 'taco',     qty: 1, time: 360, in: { corn: 2, chili: 1, cheese: 1 }, level: 11 },
  ],
  soapworks: [
    { out: 'oil',    qty: 1, time: 180, in: { sunflower: 3 }, level: 11 },
    { out: 'candle', qty: 1, time: 240, in: { honey: 2 }, level: 11 },
    { out: 'soap',   qty: 1, time: 360, in: { oil: 1, honey: 1 }, level: 12 },
  ],
  toyfactory: [
    { out: 'teddy', qty: 1, time: 420, in: { wool: 2, thread: 1 }, level: 12 },
    { out: 'gift',  qty: 1, time: 600, in: { teddy: 1, candy: 2, shirt: 1 }, level: 13 },
  ],
});

// happiness given by decorations
const DECOR_HAPPY = { tree: 1, pine: 1, bush: 1, flowers: 2, lamp: 2, bench: 2, flagpole: 2, cherry: 3, palm: 3, icecart: 5, fountain: 6, pond: 6, playground: 8, windmill: 8, statue: 10, gazebo: 12, clocktower: 14 };

Object.assign(BUILDINGS, {
  // farm
  pigsty:  { name: 'Pig Farm', cat: 'farm', w: 3, h: 3, cost: 3200, level: 8, xp: 34, build: 120, animal: 'pig', desc: 'Feed pigs to get bacon.' },
  apiary:  { name: 'Bee Garden', cat: 'farm', w: 3, h: 3, cost: 4200, level: 9, xp: 40, build: 150, animal: 'bee', desc: 'Bees turn sunflowers into honey.' },
  // factories
  mine:       { name: 'Mine', cat: 'factory', w: 3, h: 3, cost: 3000, level: 6, needPop: 80, xp: 36, build: 120, desc: 'Digs up bricks, bolts, paint and gems!' },
  grill:      { name: 'Grill House', cat: 'factory', w: 3, h: 3, cost: 7500, level: 10, needPop: 170, xp: 60, build: 150, desc: 'Hot dogs, sandwiches, tacos.' },
  soapworks:  { name: 'Soap Works', cat: 'factory', w: 3, h: 3, cost: 9500, level: 11, needPop: 200, xp: 70, build: 180, desc: 'Oil, candles and soap.' },
  toyfactory: { name: 'Toy Factory', cat: 'factory', w: 3, h: 3, cost: 12000, level: 12, needPop: 240, xp: 80, build: 210, desc: 'Teddy bears and gift boxes.' },
  // houses
  cabin:      { name: 'Log Cabin', cat: 'house', w: 2, h: 2, cost: 220, costGrow: 60, level: 2, pop: 10, xp: 6, build: 10, desc: '+10 residents. Pays rent.' },
  townhouse:  { name: 'Townhouse', cat: 'house', w: 2, h: 2, cost: 700, costGrow: 120, level: 4, pop: 18, xp: 12, build: 30, desc: '+18 residents. Pays rent.' },
  modern:     { name: 'Modern Home', cat: 'house', w: 2, h: 2, cost: 4200, costGrow: 500, level: 9, pop: 45, xp: 30, build: 90, desc: '+45 residents. Pays rent.' },
  mansion:    { name: 'Mansion', cat: 'house', w: 2, h: 2, cost: 7500, costGrow: 800, level: 11, pop: 65, xp: 40, build: 120, desc: '+65 residents. Pays rent.' },
  skyscraper: { name: 'Skyscraper', cat: 'house', w: 2, h: 2, cost: 14000, costGrow: 1500, level: 13, pop: 110, xp: 60, build: 180, desc: '+110 residents. Pays rent.' },
  // community
  library:    { name: 'Library', cat: 'community', w: 3, h: 3, cost: 4500, level: 7, cap: 80, xp: 40, build: 120, desc: 'Population limit +80.' },
  museum:     { name: 'Museum', cat: 'community', w: 3, h: 3, cost: 8500, level: 10, cap: 110, xp: 55, build: 150, desc: 'Population limit +110.' },
  stadium:    { name: 'Stadium', cat: 'community', w: 3, h: 3, cost: 13000, level: 12, cap: 150, xp: 70, build: 200, desc: 'Population limit +150.' },
  university: { name: 'University', cat: 'community', w: 3, h: 3, cost: 19000, level: 14, cap: 200, xp: 90, build: 240, desc: 'Population limit +200.' },
  // businesses: sell goods from your barn over time
  cafe:       { name: 'Café', cat: 'business', w: 2, h: 2, cost: 700, level: 3, needPop: 30, xp: 15, build: 30, desc: 'Sells baked goods & drinks.',
                biz: { accepts: ['bread', 'cookie', 'croissant', 'milk', 'icecream', 'smoothie', 'juice', 'cake', 'pie'], sell: 18, cap: 400 } },
  grocery:    { name: 'Grocery', cat: 'business', w: 2, h: 2, cost: 1300, level: 4, needPop: 50, xp: 20, build: 45, desc: 'Sells fresh farm produce.',
                biz: { accepts: ['wheat', 'corn', 'carrot', 'sugarcane', 'strawberry', 'tomato', 'potato', 'pumpkin', 'egg', 'milk', 'sunflower', 'chili'], sell: 12, cap: 500 } },
  boutique:   { name: 'Boutique', cat: 'business', w: 2, h: 2, cost: 3000, level: 6, needPop: 90, xp: 30, build: 60, desc: 'Sells fashionable clothes.',
                biz: { accepts: ['thread', 'shirt', 'scarf', 'sweater', 'wool'], sell: 28, cap: 900 } },
  restaurant: { name: 'Restaurant', cat: 'business', w: 3, h: 3, cost: 6000, level: 8, needPop: 150, xp: 45, build: 120, desc: 'Serves tasty meals.',
                biz: { accepts: ['popcorn', 'fries', 'burger', 'pizza', 'ketchup', 'hotdog', 'sandwich', 'salsa', 'taco', 'cheese'], sell: 24, cap: 1500 } },
  hotel:      { name: 'Grand Hotel', cat: 'business', w: 3, h: 3, cost: 9000, level: 10, needPop: 180, xp: 60, build: 180, desc: 'Tourists pay to stay. Loves a happy town!',
                biz: { tourism: 40, cap: 2000 } },
  spa:        { name: 'Spa', cat: 'business', w: 2, h: 2, cost: 10000, level: 11, needPop: 220, xp: 60, build: 150, desc: 'Sells soaps, oils and candles.',
                biz: { accepts: ['oil', 'candle', 'soap', 'honey'], sell: 32, cap: 1800 } },
  toystore:   { name: 'Toy Store', cat: 'business', w: 2, h: 2, cost: 13000, level: 12, needPop: 260, xp: 70, build: 180, desc: 'Sells toys, sweets and gifts.',
                biz: { accepts: ['teddy', 'gift', 'candy', 'lollipop', 'chocolate'], sell: 38, cap: 2600 } },
  // decor
  flagpole:   { name: 'Flag Pole', cat: 'decor', w: 1, h: 1, cost: 50, level: 2, xp: 2, desc: 'Fly the town colours.' },
  cherry:     { name: 'Cherry Blossom', cat: 'decor', w: 1, h: 1, cost: 70, level: 4, xp: 2, desc: 'Pretty pink petals.' },
  playground: { name: 'Playground', cat: 'decor', w: 2, h: 2, cost: 900, level: 5, xp: 12, desc: 'Kids love it! Big happiness boost.' },
  palm:       { name: 'Palm Tree', cat: 'decor', w: 1, h: 1, cost: 90, level: 6, xp: 2, desc: 'A touch of the tropics.' },
  icecart:    { name: 'Ice Cream Cart', cat: 'decor', w: 1, h: 1, cost: 400, level: 6, xp: 6, desc: 'Sweet treats for everyone.' },
  clocktower: { name: 'Clock Tower', cat: 'decor', w: 2, h: 2, cost: 30, gems: true, level: 9, xp: 50, desc: 'A landmark for your town.' },
});
for (const k in DECOR_HAPPY) if (BUILDINGS[k]) BUILDINGS[k].happy = DECOR_HAPPY[k];

SHOP_TABS.splice(3, 0, { id: 'business', name: 'Business', icon: '🏪' });

/* ---------- Town Hall (the Mayor's residence & office) ---------- */
const TOWNHALL = [
  { name: 'Village Hall', cap: 30, tax: 1.0, treasury: 300, policies: 0 },
  { name: 'Town Hall', cap: 60, tax: 1.3, treasury: 700, policies: 1, req: { level: 3, coins: 1200, brick: 2, bolt: 2, paint: 2 }, build: 90 },
  { name: 'Grand Town Hall', cap: 100, tax: 1.6, treasury: 1500, policies: 2, req: { level: 6, coins: 4500, brick: 5, bolt: 5, paint: 5 }, build: 240 },
  { name: 'City Hall', cap: 150, tax: 2.0, treasury: 3000, policies: 3, req: { level: 9, coins: 11000, brick: 8, bolt: 8, paint: 8 }, build: 480 },
  { name: 'Capitol Palace', cap: 220, tax: 2.6, treasury: 6000, policies: 4, req: { level: 12, coins: 24000, brick: 12, bolt: 12, paint: 12 }, build: 900 },
];

const POLICIES = {
  farm:     { name: 'Farm Subsidies', icon: '🚜', desc: 'Crops grow 20% faster.' },
  industry: { name: 'Industrial Push', icon: '🏭', desc: 'Factories & mine work 15% faster.' },
  commerce: { name: 'Shop Local', icon: '🛍️', desc: 'Businesses earn 25% more.' },
  export:   { name: 'Export Deals', icon: '🚢', desc: 'Orders pay 20% more coins.' },
  housing:  { name: 'Housing Boom', icon: '🏘️', desc: 'Rent from houses +30%.' },
  tax:      { name: 'Tax Reform', icon: '💰', desc: 'Treasury income +40%, but happiness −10.' },
  green:    { name: 'Green City', icon: '🌳', desc: 'Happiness +15.' },
  festival: { name: 'Town Festival', icon: '🎉', desc: 'Happiness +8 and +10% XP.' },
};

const MAYOR_OPTIONS = {
  skin: ['#f5d0a9', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'],
  suit: ['#2c3e66', '#7a1f3d', '#1f6b4a', '#4a4a4a', '#8e5b2b', '#5b3fa0'],
  hat: [
    { id: 'top', name: 'Top Hat', th: 1 }, { id: 'cap', name: 'Cap', th: 1 }, { id: 'none', name: 'No Hat', th: 1 },
    { id: 'cowboy', name: 'Cowboy', th: 2 }, { id: 'beret', name: 'Beret', th: 3 }, { id: 'crown', name: 'Crown', th: 5 },
  ],
};

/* ---------- Achievements ---------- */
const ACHIEVEMENTS = [
  { id: 'harvest', name: 'Green Thumb', icon: '🌾', stat: 'harvested', tiers: [50, 300, 1500], what: 'crops harvested' },
  { id: 'produce', name: 'Industrialist', icon: '🏭', stat: 'produced', tiers: [25, 150, 800], what: 'goods produced' },
  { id: 'orders', name: 'Trusted Supplier', icon: '📋', stat: 'orders', tiers: [10, 60, 250], what: 'orders delivered' },
  { id: 'pop', name: 'Growing Town', icon: '😊', stat: 'population', tiers: [50, 250, 600], what: 'residents' },
  { id: 'build', name: 'Architect', icon: '🏗️', stat: 'built', tiers: [10, 40, 120], what: 'buildings built' },
  { id: 'clear', name: 'Lumberjack', icon: '🪓', stat: 'cleared', tiers: [10, 40, 120], what: 'obstacles cleared' },
  { id: 'expand', name: 'Explorer', icon: '🗺️', stat: 'expansions', tiers: [2, 6, 15], what: 'land expansions' },
  { id: 'biz', name: 'Tycoon', icon: '🏪', stat: 'sales', tiers: [25, 200, 1000], what: 'items sold in shops' },
  { id: 'coins', name: 'Rich Mayor', icon: '💰', stat: 'earned', tiers: [5000, 50000, 250000], what: 'coins earned' },
  { id: 'hall', name: 'Head of State', icon: '🏛️', stat: 'thlv', tiers: [2, 3, 5], what: 'Town Hall level' },
  { id: 'happy', name: 'Joyful Town', icon: '😄', stat: 'happiness', tiers: [60, 80, 95], what: 'happiness' },
];
const ACH_REWARDS = [{ coins: 250, gems: 3 }, { coins: 1500, gems: 8 }, { coins: 6000, gems: 20 }];

QUEST_SCRIPT.push(
  { t: 'tax', n: 1, text: 'Collect Town Taxes', tip: 'Tap the Town Hall — the Mayor’s office — and collect the treasury.', r: { coins: 80, xp: 20 } },
  { t: 'build', item: 'cafe', n: 1, text: 'Open a Café', tip: 'Shop › Business. Shops sell goods from your barn for coins.', r: { coins: 200, xp: 30, gems: 2 } },
  { t: 'stock', n: 5, text: 'Stock 5 Goods in Shops', tip: 'Tap your Café and add bread or cookies.', r: { coins: 150, xp: 25 } },
  { t: 'thup', n: 1, text: 'Upgrade the Town Hall', tip: 'Mayor’s office › Upgrade. Needs building materials.', r: { coins: 300, xp: 60, gems: 5 } },
  { t: 'policy', n: 1, text: 'Enact a Policy', tip: 'Mayor’s office › Policies.', r: { coins: 200, xp: 30 } },
  { t: 'level', n: 6, text: 'Reach Level 6', tip: 'Unlocks the Mine and Grand Town Hall.', r: { coins: 400, gems: 5 } },
);
