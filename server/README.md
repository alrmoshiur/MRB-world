# MRB World server (PHP + MySQL)

This folder is the online database API for MRB World. The game and the web dashboard talk to `api.php` over HTTPS. The MySQL password stays in `config.php` on your server and is never put in the app.

## Install on Hostinger (or any PHP 8 + MySQL hosting)

1. In hPanel › **Databases › MySQL Databases**, create a database and user (or use an existing one).
2. Copy `config.sample.php` to `config.php` and fill in the database name, user and password. On Hostinger use `localhost` as the host.
3. Upload this folder to your website, e.g. `public_html/mrbworld/`, using hPanel › **File Manager** (or FTP). Upload `api.php`, `schema.sql`, `index.html`, `.htaccess` and `config.php`.
4. Open `https://yourdomain.com/mrbworld/api.php?action=ping` in a browser. You should see `{"ok":true,...}`. The tables are created automatically on this first call.
5. In the game, go to **Settings › Online database › MRB Server (MySQL)**, enter `https://yourdomain.com/mrbworld` and tap **Connect & upload**.
6. Open `https://yourdomain.com/mrbworld/?town=YOUR-TOWN-ID` to watch the town live.

## Tables

| Table | Contents |
|---|---|
| `mrb_towns` | One row per town: name, game date, population, statistics (JSON), saved game state, hashed secret key |
| `mrb_citizens` | Every citizen ever born: name, gender, birth/death, parents, spouse, children, job, education, bank account, balance, earnings, taxes, home, life story |
| `mrb_news` | Town news feed (births, marriages, deaths, house sales…) |
| `mrb_properties` | Every house: type, owner, value, for-sale price, residents |
| `mrb_ledger` | Land sales, house sales, construction, inheritances |

## Security

- Each town gets a random **secret key** when it first connects. Only its SHA-256 hash is stored. Writing to a town, and exporting it to restore on another phone, requires the key.
- Reading a town (used by the dashboard) needs only its random Town ID.
- `.htaccess` blocks direct web access to `config.php` and `schema.sql`.
