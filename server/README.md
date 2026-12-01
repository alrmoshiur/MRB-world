# MRB World server (PHP + MySQL)

This folder is the online database API for MRB World. The game and the web dashboard talk to `api.php` over HTTPS. The MySQL password stays in `config.php` on your server and is never put in the app.

## Install on Hostinger (or any PHP 8 + MySQL hosting)

1. In hPanel › **Databases › MySQL Databases**, create a database and user (or use an existing one).
2. Copy `config.sample.php` to `config.php` and fill in the database name, user and password (on Hostinger use `localhost` as the host). Set `admin_password_hash` to the hash of your admin password, created with:
   `php -r "echo password_hash('your-password', PASSWORD_DEFAULT);"`
3. Upload this folder to your website, e.g. `public_html/mrbworld/`, using hPanel › **File Manager** (or FTP). Upload `api.php`, `schema.sql`, `index.php`, `.htaccess` and `config.php`.
4. Open `https://yourdomain.com/mrbworld/api.php?action=ping` in a browser. You should see `{"ok":true,...}`. The tables are created automatically on this first call.
5. In the game, go to **Settings › Online database › MRB Server (MySQL)**. Enter `https://yourdomain.com/mrbworld` and the admin password, then tap **Connect & upload**. The password is only needed once, to register the town.
6. Open `https://yourdomain.com/mrbworld/` and log in with the admin password to watch every town live: citizens, enterprises, permits, properties and the ledger.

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

## Security

- Each town gets a random **secret key** when it first connects. Only its SHA-256 hash is stored. Writing to a town, and exporting it to restore on another phone, requires the key.
- The whole folder is restricted. The dashboard shows only a login screen until the admin password is entered, and the API refuses to return town data without the admin login or the town's own key.
- Do **not** enable hPanel's "Password protect directory" on this folder: the game app could no longer reach the API. The built-in login protects it instead.
- `.htaccess` blocks direct web access to `config.php` and `schema.sql`.
