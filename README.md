# MRB World 🏡🌾

A cozy town-building and farming game for Android. Grow crops, raise animals, run factories, deliver orders and expand your island into the town of your dreams.

**Download:** [`dist/MRB-World-v1.0.0.apk`](dist/MRB-World-v1.0.0.apk). Requires Android 7.0 or newer. Enable *Install unknown apps* for your browser or file manager, then open the APK.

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
  js/data.js               Items, crops, recipes, buildings, quests, balance
  js/game.js               Game state and rules, save/load
  js/sprites.js            Procedural isometric art (all art is drawn in code)
  js/render.js             Camera, terrain, depth-sorted drawing, effects
  js/input.js              Touch/mouse: tap, drag-harvest, pan, pinch
  js/ui.js                 HUD, shop, panels, popovers, placement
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
