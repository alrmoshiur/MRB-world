# MRB World 🏡🌾

A cozy town-building and farming game for Android. Grow crops, raise animals, run factories, deliver orders and expand your island into the town of your dreams.

**Download:** [`dist/MRB-World-v2.0.0.apk`](dist/MRB-World-v2.0.0.apk). Requires Android 7.0 or newer. Enable *Install unknown apps* for your browser or file manager, then open the APK.

## What's new in 2.0

- **Town Hall, the Mayor's home & office:** five upgrade stages (Village Hall, Town Hall, Grand Town Hall, City Hall, Capitol Palace), each with new art and a bigger population limit, treasury and tax rate. Collect taxes from the treasury.
- **Policies:** Farm Subsidies, Industrial Push, Shop Local, Export Deals, Housing Boom, Tax Reform, Green City and Town Festival. Town Hall upgrades unlock more policy slots.
- **Your Mayor** walks around the Town Hall. Customize skin, suit and hat (Crown at Capitol level), and tap the Mayor for a gift every 20 minutes.
- **Happiness:** decorations, services and shops raise happiness, which boosts rent, taxes and shop income.
- **Businesses:** Café, Grocery, Boutique, Restaurant, Grand Hotel, Spa and Toy Store. Stock their shelves from your barn and they keep selling while you're away.
- **More production:** Mine (materials and gems), Grill House, Soap Works, Toy Factory, Pig Farm and Bee Garden, plus new crops (sunflower, chili) and 15 new products.
- **More buildings:** Log Cabin, Townhouse, Modern Home, Mansion and Skyscraper; Library, Museum, Stadium and University; Flag Pole, Cherry Blossom, Playground, Palm Tree, Ice Cream Cart and Clock Tower.
- **Living world:** day/night cycle with glowing windows and street lamps, rain showers that speed up crops, rainbows, cars on roads, sailboats, birds and butterflies.
- **Achievements:** 11 achievements with three tiers each, rewarding coins and gems.
- **Upgraded graphics:** gradient-lit walls, ambient shading, shallow-water shores, new art for every building.

## Features

- **Isometric island town** with drag-to-pan, pinch/wheel zoom, smooth inertia, animated water, clouds, smoke, fountains, windmills and townsfolk walking your roads.
- **Farming:** 9 crops. Tap an empty field to plant, then tap or drag across fields to plant or harvest many at once.
- **Animals:** chicken coops, cow pastures and sheep meadows. Make feed at the Feed Mill, feed the animals, then collect eggs, milk and wool.
- **7 factories, 30+ products:** Bakery, Feed Mill, Dairy, Sweet Shop, Textile Mill, Juice Bar and Fast Food, each with a production queue. You can buy extra queue slots.
- **Order Board:** up to 9 customer orders that pay coins and XP, with occasional materials and gems.
- **Population system:** houses add residents and pay rent; community buildings (School, Fire Station, Police, Hospital, Cinema) raise the population limit; bigger factories need more residents.
- **Construction timers:** buildings take time to construct. You can speed things up with gems.
- **Land expansion:** clear forest plots to grow your island. Clear trees, rocks and stumps for XP and materials.
- **Barn storage:** sell goods, and upgrade capacity with bricks, bolts and paint.
- **Progression:** 50 levels with rewards and unlocks, a guided quest line followed by endless quests, and a 7-day daily gift.
- **Decorations:** trees, flower beds, lamps, benches, fountain, duck pond, windmill, statue and gazebo, plus roads and paths.
- **Edit mode:** move or sell anything. Press and hold any building to move it.
- **Synthesized sound effects and relaxing music.** Sound and music can be switched off separately.
- **Auto-save** to device storage, with offline progress (timers keep running while the app is closed).
- Portrait and landscape layouts, notch-safe HUD, Android back button support.

## Project layout

```
app/src/main/assets/www/   The game (HTML5 canvas + JS, no external dependencies)
  js/data.js, data2.js     Items, crops, recipes, buildings, Town Hall, policies, achievements
  js/game.js               Game state and rules, save/load
  js/systems.js            Town Hall, treasury, policies, happiness, businesses, achievements
  js/sprites.js, sprites2.js  Procedural isometric art (all art is drawn in code)
  js/render.js             Camera, terrain, depth-sorted drawing, effects
  js/world.js              Day/night, weather, traffic, boats, birds, the Mayor
  js/input.js              Touch/mouse: tap, drag-harvest, pan, pinch
  js/ui.js, ui2.js         HUD, shop, panels, Mayor's Office, businesses, achievements
  js/audio.js              WebAudio sound effects and music
app/src/main/java/...      Android WebView host (saves, haptics, immersive mode)
```

## Running in a browser

Open `app/src/main/assets/www/index.html` in Chrome. The whole game runs in the browser, which is handy for quick iteration.

## Building the APK

Requirements: JDK 17+ and the Android SDK (platform 35, build-tools 35).

```bash
echo "sdk.dir=/path/to/android-sdk" > local.properties
./gradlew assembleRelease
# -> app/build/outputs/apk/release/app-release.apk
```

To sign with your own key, create `keystore.properties` in the project root. This file is git-ignored.

```
storeFile=my-release.jks
storePassword=...
keyAlias=...
keyPassword=...
```

If this file is missing, the release build is signed with the local debug key.

## Credits

Font: [Fredoka](https://fonts.google.com/specimen/Fredoka), SIL Open Font License (see `app/src/main/assets/www/fonts/OFL-LICENSE.txt`).
All game art, sound and music are generated procedurally in code.
