# MRB World 🏡🌾

A cozy town-building and farming game for Android. Grow crops, raise animals, run factories, deliver orders and expand your island into the town of your dreams.

**Download:** [`dist/MRB-World-v6.0.0.apk`](dist/MRB-World-v6.0.0.apk). Requires Android 7.0 or newer. Enable *Install unknown apps* for your browser or file manager, then open the APK.

## What's new in 6.0: citizens build the town

- **Landscape:** the game runs in landscape (either way up). The HUD, side buttons, quest card, news ticker and panels are laid out for a wide, short screen.
- **Citizen-funded development:** wealthy, ambitious citizens pay from their own bank balance to buy new land next to town, lay streets through it and sell the plots to families. Others pay for new streets on unused town land. New land shows on the map as theirs, and plot sales go to their account.
- **More private projects:** besides farms, shops and factories, citizens can now apply to open private mines, schools, clinics, libraries and cinemas, and earn from them. Civic projects are capped by population so the town doesn't fill up with schools.
- **You only give permission:** every project goes to the 📝 Permits Office with the applicant's money, the jobs it creates and what the town receives. A permit that waits **30 minutes** (60 game months) is approved automatically. Applicants save for their project while waiting and don't spend that money on cars or luxuries. If there is no free plot, the applicant also pays for an access road.
- **Families build their own homes:** citizens buy a plot with their own money and build a house. The land price goes to the developer who owns that land, or to the town.
- **Every job is visible:** farmers plough, water and harvest the fields, builders work on every site, miners dig, teachers, doctors, police and firefighters work at their buildings, and factory hands and shopkeepers work at theirs. Fewer people just walk along the roads.

## What's new in 5.0: a town at work

- **Visible work:** citizens are shown doing their jobs: farmers hoeing fields and family farms, builders in hard hats on every construction site, factory hands carrying crates, shopkeepers sweeping and greeting, ranchers with buckets, and children playing in the schoolyard. Each figure is a real citizen (tap for their profile), and coin pop-ups show what they earn.
- **Doors, not vanishing:** walkers come out of their home's door and go into their destination through its door.
- **Find on map:** every profile has a 📍 button that moves the camera to that person and follows them.
- **Premium design:** gardens around homes (lawn, stepping stones, hedges, flowers, mailbox), tiled roofs with ridge caps, framed windows with mullions and sills, panelled doors with steps and lamps, textured asphalt with kerbs, paved sidewalks and edge lines, natural grass, leafy trees.
- **Friendlier HUD:** labelled side buttons, a live town news ticker, a cloud-status dot on Settings, and a one-time "What's new" guide.
- **Online database:** Firebase now also stores enterprises and permits, and the Firebase dashboard shows wealth class, current activity, cars and enterprises. The MySQL server has a 🩺 Test connection button with clear error messages, uses preflight-free requests that work behind strict hosting firewalls, and the admin page explains how to connect when no town exists yet.

## What's new in 4.0: a society that runs itself

- **Personalities:** every citizen has five traits: ambition, thrift, intelligence, sociability and risk-taking. Traits are partly inherited from parents and shape education, spending, saving and career choices.
- **Rich and poor:** five wealth classes (Poor, Working, Middle, Upper middle, Rich) based on net worth (money, houses, businesses, car). Citizens spend according to income, wealth and thrift, and 5% sales tax goes to the town.
- **Cars are bought, not spawned:** citizens buy scooters, city cars, sedans, SUVs or luxury cars when they can afford them. Only owners' cars drive on the roads.
- **Daily life on the map:** citizens commute along real road routes (to work, school or university in the morning, home in the evening, errands during the day), on foot or by their own car. Tap anyone to open their full profile and database record.
- **Private enterprise with permits:** ambitious citizens with savings apply to the Mayor (📝 Permits Office) to open farms, shops and factories. Approved projects are privately owned: they hire staff, pay wages and 15% business tax, earn profit, or go bankrupt and are taken over by the town. Buildings the Mayor builds are government property.
- **Wishes, mood and activity:** each profile shows what the citizen is doing right now, their wish, their mood and their personality.
- **Graphics:** connected roads with lane markings, kerbs, sidewalks and zebra crossings; cast shadows; detailed people (clothes, hair, walking animation, school bags, walking sticks); detailed vehicles with headlights; owner flags and name plates on private businesses; family farms with growing crops.
- **Server:** the restricted admin dashboard requires a password login. Connecting a town from the app needs the admin password once. Enterprises and permits are stored in new MySQL tables.

## What's new in 3.1: your own MySQL database

The town can now sync live to your own **MySQL** database through a small PHP API (`server/`) that you host next to your website. See [`server/README.md`](server/README.md) to install it. In the game: Settings › Online database › **MRB Server (MySQL)**. Data is stored in tables for towns, citizens, news, properties and the ledger. The web dashboard at `https://yourdomain.com/mrbworld/?town=ID` reads directly from MySQL. Firebase is still available as an alternative.

## What's new in 3.0: living citizens

Every resident is a real person stored in a database, with a name, family, job, bank account and home. The town runs itself; the Mayor (you) builds and develops it.

- **Four founders:** the town starts with 2 men and 2 women. Everyone after them is born in town.
- **Timescale:** 1 game month = 30 s, so 1 year = 6 min, adulthood (20 years) = 2 h, and an 80-year lifespan = 8 h. Life expectancy is about 80 years (+2 with a Hospital).
- **Marriage:** people marry at about 20, to someone of the opposite sex who isn't a close relative (parents, siblings, half-siblings, aunts and uncles are ruled out; cousins are allowed).
- **Children:** couples want 10–15 children. Births slow down when the home is crowded.
- **Growing up:** children go to School (6–17) and University (18–21), which raises wages. Adults work at your farms, factories, shops and public buildings, and retire at 65.
- **Money:** every citizen has a bank account. They receive wages, pay income tax (10%) and property tax into the Town Hall treasury, pay living costs and rent, and earn interest. When someone dies, their money and houses go to their spouse or children.
- **Housing:** newlyweds rent town housing, buy houses for sale from other citizens, or buy land from the town and build their own home (land sales pay the Mayor). Use **Residential Zones** to choose where they may build.
- **Registry:** search and filter every citizen. See households, a census with an age pyramid and population history, a news feed, and a land and property ledger. Each citizen has a profile with family links, job, bank details, home and life story. Tap a person walking on the map to open their profile.
- **Database:** citizens are stored in an on-device database (IndexedDB) and can sync live to your own **Firebase Realtime Database** (Settings › Cloud database). A Town ID lets you load the same town on another device.
- **Web dashboard:** `web/dashboard.html` shows the live town (statistics, citizens, family links, news) in any browser.
- **Offline time:** the simulation runs on the device. When you reopen the app it simulates the time you were away, up to 1 real day.
- **New policies:** Open Borders (immigrants) and Child Benefit.

### Connecting the cloud database (free Firebase plan)

1. Create a project at console.firebase.google.com.
2. Build › Realtime Database › Create database.
3. Build › Authentication › Sign-in method › enable **Anonymous**.
4. Realtime Database › Rules:
   ```json
   { "rules": { "towns": { "$town": { ".read": "auth != null", ".write": "auth != null" } } } }
   ```
5. In the game: Settings › Cloud database. Enter the database URL and the Web API key (Project settings), then tap **Connect**.
6. To view the town live, open `web/dashboard.html` in a browser and enter the same URL, key and Town ID.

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
  js/life.js               Citizen life simulation: births, marriages, deaths, jobs, money, housing
  js/db.js                 IndexedDB storage + Firebase Realtime Database sync
  js/sprites.js, sprites2.js  Procedural isometric art (all art is drawn in code)
  js/render.js             Camera, terrain, depth-sorted drawing, effects
  js/commute.js, workers.js  Commuting citizens & cars, visible work scenes, roads
  js/art3.js               Premium art: windows, doors, roofs, gardens, grass, asphalt
  js/world.js              Day/night, weather, traffic, boats, birds, the Mayor
  js/input.js              Touch/mouse: tap, drag-harvest, pan, pinch
  js/ui.js, ui2.js, ui3.js HUD, shop, panels, Mayor's Office, citizens registry & profiles, cloud
  js/audio.js              WebAudio sound effects and music
app/src/main/java/...      Android WebView host (secure origin, saves, haptics, immersive mode)
web/dashboard.html         Live web dashboard for a town in Firebase
server/                    PHP + MySQL API and live dashboard (upload to your hosting)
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
