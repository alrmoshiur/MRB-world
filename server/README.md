# MRB World server (PHP + MySQL)

This folder is the online database API for MRB World. The game and the web dashboard talk to `api.php` over HTTPS. The MySQL password stays in `config.php` on your server and is never put in the app.

## Install on Hostinger (or any PHP 8 + MySQL hosting)

1. In hPanel › **Databases › MySQL Databases**, create a database and user (or use an existing one).
2. Copy `config.sample.php` to `config.php` and fill in the database name, user and password (on Hostinger use `localhost` as the host). Set `admin_password_hash` to the hash of your admin password, created with:
   `php -r "echo password_hash('your-password', PASSWORD_DEFAULT);"`
3. Upload this folder to your website, e.g. `public_html/mrbworld/`, using hPanel › **File Manager** (or FTP). Upload `api.php`, `schema.sql`, `index.php`, `.htaccess` and `config.php`.
4. Open `https://yourdomain.com/mrbworld/api.php?action=ping` in a browser. You should see `{"ok":true,...}`. The tables are created automatically on this first call.
5. In the game, go to **Settings › ☁️ Online database** and tap **⚡ Auto connect to database**. The app uses `https://capscanbd.com/mrbworld` by default; if your website address is different, type it in the *Server address* field first.
   - The server creates the game's own profile, made of a **Game ID** (e.g. `mrb-k3p9x2ab`) and a **secret key** (e.g. `CWYC-CAWQ-JTN5-GXKC`), and the live sync starts. No admin password is needed.
   - Write down the Game ID and the key. To load the town on another phone (or after reinstalling), enter both under **⬇️ Load an earlier profile**. The key is not case-sensitive and dashes are optional.
   - Firebase can be connected at the same time; both databases are kept up to date.
6. Open `https://yourdomain.com/mrbworld/` and log in with the admin password.
   - **All profiles** lists every game with its Game ID, town, game date, population, treasury, food, happiness, businesses, creation date and last sync.
   - Open a profile to see its overview, government budget, market, every citizen (tap anyone for the full record: family, job, pay, cash, net worth, land, loans, bonds, personality, life story), businesses, permits, properties, the ledger and the news.
   - Under **⚙️ Profile** you can create a new secret key for a player who lost theirs, or delete a profile.

### Updating from an older version

Upload the new `api.php`, `index.php` and `schema.sql`. The new table and columns are created automatically on the first request. Add these two lines to your `config.php` (optional, these are the defaults):

```php
'open_registration' => true,      // games may create their own profile with ⚡ Auto connect
'registrations_per_day' => 20,    // new profiles allowed per day from one internet address
```

Set `'open_registration' => false` if only you should be able to register games (the app then asks for the admin password).

**Version 5 (app 10.1):** upload `api.php`, `index.php` and `schema.sql` again. The server then:
- keeps the town's **history**, one row per game month, in the new `mrb_history` table, and the website's overview shows charts of population, treasury, businesses and food;
- accepts the app's sync uploads **gzip-compressed**, which means much less mobile data and a lighter server.

Until you upload, the app keeps syncing the old way.

## Tables

| Table | Contents |
|---|---|
| `mrb_towns` | One row per town: name, game date, population, statistics (JSON), saved game state, hashed secret key |
| `mrb_citizens` | Every citizen ever born: name, gender, birth/death, parents, spouse, children, job, education, bank account, balance, earnings, taxes, home, life story |
| `mrb_news` | Town news feed (births, marriages, deaths, house sales…) |
| `mrb_properties` | Every house: type, owner, value, for-sale price, residents |
| `mrb_ledger` | Land sales, house sales, construction, inheritances, vehicles, permit fees |
| `mrb_enterprises` | Citizen-owned businesses: owner, staff, revenue, profit, value |
| `mrb_permits` | Business permit applications and the Mayor's decisions |
| `mrb_history` | One row per game month for each town: game date, population, treasury, happiness, businesses, food needs met, employed |
| `mrb_registrations` | When and from which (hashed) internet address new profiles were created, for the daily limit |

## Security

- Each game gets a random **secret key** (16 characters, 80 bits) when it first connects. Only its SHA-256 hash is stored, so not even the admin can read it, only replace it. Writing to a profile, loading it on another phone and reading its data need the key (or the admin login). The key is never uploaded inside the saved game.
- A new profile can be created without a password, but at most 20 per day from one internet address.
- The whole folder is restricted. The dashboard shows only a login screen until the admin password is entered, and the API refuses to return town data without the admin login or the town's own key.
- Do **not** enable hPanel's "Password protect directory" on this folder: the game app could no longer reach the API. The built-in login protects it instead.
- `.htaccess` blocks direct web access to `config.php` and `schema.sql`.
