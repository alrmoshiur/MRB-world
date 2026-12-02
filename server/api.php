<?php
/**
 * MRB World — town database API (PHP 8 + MySQL/MariaDB).
 *
 * Upload this folder to your web hosting (e.g. public_html/mrbworld/) together with
 * config.php. The game app and the web dashboard talk to this file over HTTPS; the
 * MySQL password never leaves the server.
 *
 *   GET  api.php?action=ping
 *   POST api.php?action=register            {"name":"Town"}           -> {town_id, token}   (auto connect: no password needed)
 *   GET  api.php?action=verify&id=TOWN&key=KEY                        -> is this game ID + secret key valid?
 *   POST api.php?action=sync      (X-Town-Token)  {meta,state,citizens,news,properties,ledger}
 *   GET  api.php?action=town&id=TOWN
 *   GET  api.php?action=citizens&id=TOWN[&q=&filter=alive|dead|all&sort=age|name|balance&limit=&offset=]
 *   GET  api.php?action=citizen&id=TOWN&cid=N
 *   GET  api.php?action=news&id=TOWN[&limit=]
 *   GET  api.php?action=properties&id=TOWN
 *   GET  api.php?action=ledger&id=TOWN[&limit=]
 *   GET  api.php?action=export&id=TOWN   (X-Town-Token)  -> full town for restoring on another device
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, X-Town-Token');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Cache-Control: no-store');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') { http_response_code(204); exit; }

const SCHEMA_VERSION = 5;
$CFG = require __DIR__ . '/config.php';
session_name('mrbadmin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off']);
session_start();

function isAdmin(): bool { return !empty($_SESSION['admin']); }
function checkPassword(string $pw): bool {
    global $CFG;
    $hash = $CFG['admin_password_hash'] ?? '';
    return $hash !== '' && password_verify($pw, $hash);
}
/** Reading a town needs the admin login or that town's secret key. */
function requireRead(string $town): void {
    if (isAdmin()) return;
    $tok = townKey();
    if ($tok) {
        $st = db()->prepare('SELECT token_hash FROM mrb_towns WHERE id = ?');
        $st->execute([$town]);
        $h = $st->fetchColumn();
        if ($h && keyMatches($h, $tok)) return;
    }
    fail('Login required', 401);
}

function out($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function fail(string $msg, int $code = 400): void { out(['ok' => false, 'error' => $msg], $code); }

function db(): PDO {
    static $pdo = null;
    global $CFG;
    if ($pdo) return $pdo;
    $hosts = is_array($CFG['db_host']) ? $CFG['db_host'] : [$CFG['db_host']];
    $last = null;
    foreach ($hosts as $h) {
        try {
            $pdo = new PDO("mysql:host={$h};port=" . ($CFG['db_port'] ?? 3306) . ";dbname={$CFG['db_name']};charset=utf8mb4",
                $CFG['db_user'], $CFG['db_pass'], [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                    PDO::ATTR_TIMEOUT => 8,
                ]);
            return $pdo;
        } catch (PDOException $e) { $last = $e; $pdo = null; }
    }
    fail('Database connection failed. Check config.php. (' . ($last ? $last->getCode() : '?') . ')', 500);
}

function install(): void {
    $flag = __DIR__ . '/.installed_v' . SCHEMA_VERSION;
    if (file_exists($flag)) return;
    $pdo = db();
    $sql = preg_replace('/^\s*--.*$/m', '', file_get_contents(__DIR__ . '/schema.sql'));
    try {
        foreach (array_filter(array_map('trim', explode(';', $sql))) as $stmt) {
            if (stripos($stmt, 'CREATE TABLE') === 0) $pdo->exec($stmt);
        }
        // v2 columns (added to older installs)
        $have = array_column($pdo->query('SHOW COLUMNS FROM mrb_citizens')->fetchAll(), 'Field');
        $add = ['wealth_class' => 'VARCHAR(20) NULL', 'net_worth' => 'BIGINT NOT NULL DEFAULT 0', 'vehicle' => 'VARCHAR(30) NULL',
                'traits' => 'VARCHAR(40) NULL', 'wish' => 'VARCHAR(120) NULL', 'activity' => 'VARCHAR(120) NULL', 'mood' => 'INT NULL',
                // v3: money in taka, land ownership, wealth rank
                'cash_taka' => 'BIGINT NOT NULL DEFAULT 0', 'net_worth_taka' => 'BIGINT NOT NULL DEFAULT 0', 'monthly_pay_taka' => 'BIGINT NOT NULL DEFAULT 0',
                'employer' => 'VARCHAR(60) NULL', 'land_tiles' => 'INT NOT NULL DEFAULT 0', 'land_value_taka' => 'BIGINT NOT NULL DEFAULT 0', 'wealth_rank' => 'INT NULL'];
        foreach ($add as $col => $def) if (!in_array($col, $have, true)) $pdo->exec("ALTER TABLE mrb_citizens ADD COLUMN $col $def");
    } catch (PDOException $e) {
        fail('Could not create tables: ' . $e->getMessage(), 500);
    }
    @file_put_contents($flag, date('c'));
}

/** The town key may come as a header, a query parameter or inside the JSON body (avoids CORS preflights). */
function townKey(): string {
    static $k = null;
    if ($k !== null) return $k;
    $k = (string)($_SERVER['HTTP_X_TOWN_TOKEN'] ?? ($_GET['key'] ?? ''));
    if ($k === '' && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        $d = json_decode(rawInput(), true);
        if (is_array($d) && isset($d['_key'])) $k = (string)$d['_key'];
    }
    return $k;
}
/** the request body, read once; the app may send it gzip-compressed (?gz=1) */
function rawInput(): string {
    static $raw = null;
    if ($raw !== null) return $raw;
    $raw = file_get_contents('php://input') ?: '';
    if (!empty($_GET['gz']) && $raw !== '') {
        $dec = @gzdecode($raw);
        if ($dec === false) fail('Could not read the compressed data', 400);
        if (strlen($dec) > 48 * 1024 * 1024) fail('Request too large', 413);
        $raw = $dec;
    }
    return $raw;
}
function body(): array {
    $raw = rawInput();
    if (strlen($raw) > 24 * 1024 * 1024) fail('Request too large', 413);
    $d = json_decode($raw, true);
    if (!is_array($d)) fail('Invalid JSON body');
    return $d;
}
function townId(): string {
    $id = strtolower(trim((string)($_GET['id'] ?? '')));
    if (!preg_match('/^[a-z0-9-]{6,24}$/', $id)) fail('Invalid town id');
    return $id;
}
/** secret keys are typed by people: ignore case, spaces and dashes (old long hex keys still work) */
function normKey(string $k): string { return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $k)); }
function keyMatches(string $hash, string $tok): bool {
    if ($tok === '') return false;
    return hash_equals($hash, hash('sha256', normKey($tok))) || hash_equals($hash, hash('sha256', $tok));
}
function newKey(): string {
    $a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; $k = '';
    for ($i = 0; $i < 16; $i++) $k .= $a[random_int(0, strlen($a) - 1)];
    return implode('-', str_split($k, 4));
}
function newTownId(): string {
    $a = 'abcdefghjkmnpqrstuvwxyz23456789';
    do { $id = 'mrb-'; for ($i = 0; $i < 8; $i++) $id .= $a[random_int(0, strlen($a) - 1)];
         $st = db()->prepare('SELECT 1 FROM mrb_towns WHERE id = ?'); $st->execute([$id]); } while ($st->fetchColumn());
    return $id;
}
function requireToken(string $town): array {
    $tok = townKey();
    $st = db()->prepare('SELECT * FROM mrb_towns WHERE id = ?');
    $st->execute([$town]);
    $row = $st->fetch();
    if (!$row) fail('Game ID not found', 404);
    if (!keyMatches($row['token_hash'], $tok)) { usleep(400000); fail('Wrong secret key for this Game ID', 403); }
    return $row;
}
function s($v, int $max) { return $v === null ? null : mb_substr((string)$v, 0, $max); }
function i($v) { return $v === null || $v === '' ? null : (int)round((float)$v); }

install();
$action = $_GET['action'] ?? 'ping';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

switch ($action) {

case 'ping':
    db();
    out(['ok' => true, 'service' => 'MRB World API', 'schema' => SCHEMA_VERSION, 'time' => date('c')]);

case 'login': {
    if ($method !== 'POST') fail('POST required', 405);
    $d = body();
    if (!checkPassword((string)($d['password'] ?? ''))) { sleep(1); fail('Wrong password', 403); }
    session_regenerate_id(true);
    $_SESSION['admin'] = true;
    out(['ok' => true]);
}

case 'logout':
    $_SESSION = [];
    session_destroy();
    out(['ok' => true]);

case 'me':
    out(['ok' => true, 'admin' => isAdmin()]);

case 'towns': {
    if (!isAdmin()) fail('Login required', 401);
    $rows = db()->query('SELECT id, name, game_date, population, updated_at FROM mrb_towns ORDER BY updated_at DESC')->fetchAll();
    out(['ok' => true, 'towns' => $rows]);
}

case 'register': {
    if ($method !== 'POST') fail('POST required', 405);
    $d = body();
    $open = $CFG['open_registration'] ?? true;
    if (!$open && !isAdmin() && !checkPassword((string)($d['password'] ?? ''))) { sleep(1); fail('Registration needs the admin password', 403); }
    // at most 20 new game profiles per day from one internet address
    $ip = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|mrb');
    $pdo = db();
    $pdo->prepare('DELETE FROM mrb_registrations WHERE created_at < ?')->execute([gmdate('Y-m-d H:i:s', time() - 86400)]);
    $c = $pdo->prepare('SELECT COUNT(*) FROM mrb_registrations WHERE ip_hash = ?'); $c->execute([$ip]);
    if (!isAdmin() && (int)$c->fetchColumn() >= ($CFG['registrations_per_day'] ?? 20)) fail('Too many new profiles from this connection today. Try again tomorrow.', 429);
    $name = trim(s($d['name'] ?? 'My Town', 80) ?? 'My Town') ?: 'My Town';
    $id = newTownId();
    $token = newKey();
    $now = gmdate('Y-m-d H:i:s');
    $pdo->prepare('INSERT INTO mrb_towns (id, name, token_hash, created_at, updated_at) VALUES (?,?,?,?,?)')
        ->execute([$id, $name, hash('sha256', normKey($token)), $now, $now]);
    $pdo->prepare('INSERT INTO mrb_registrations (ip_hash, town_id, created_at) VALUES (?,?,?)')->execute([$ip, $id, $now]);
    out(['ok' => true, 'town_id' => $id, 'token' => $token]);
}

case 'verify': {
    $town = townId();
    $row = requireToken($town);
    $c = db()->prepare('SELECT COUNT(*) total, SUM(alive) living FROM mrb_citizens WHERE town_id=?'); $c->execute([$town]);
    $r = $c->fetch();
    out(['ok' => true, 'id' => $row['id'], 'name' => $row['name'], 'date' => $row['game_date'], 'population' => (int)$row['population'], 'citizens' => (int)$r['total'],
        'updated' => $row['updated_at'], 'hasState' => !empty($row['state'])]);
}

case 'admin_towns': {
    if (!isAdmin()) fail('Login required', 401);
    $rows = db()->query('SELECT t.id, t.name, t.game_date, t.game_month, t.population, t.meta, t.created_at, t.updated_at,
        (SELECT COUNT(*) FROM mrb_citizens c WHERE c.town_id = t.id) records FROM mrb_towns t ORDER BY t.updated_at DESC')->fetchAll();
    foreach ($rows as &$r) {
        $m = $r['meta'] ? json_decode($r['meta'], true) : [];
        $r['summary'] = ['treasuryTaka' => $m['treasuryTaka'] ?? null, 'happiness' => $m['happiness'] ?? null, 'level' => $m['level'] ?? null,
            'food' => $m['market']['foodNeedsMet'] ?? null, 'enterprises' => $m['enterprises'] ?? null, 'wealth' => $m['wealth'] ?? null];
        unset($r['meta']);
    }
    out(['ok' => true, 'towns' => $rows]);
}

case 'admin_rekey': {
    if (!isAdmin()) fail('Login required', 401);
    if ($method !== 'POST') fail('POST required', 405);
    $town = townId();
    $token = newKey();
    db()->prepare('UPDATE mrb_towns SET token_hash = ? WHERE id = ?')->execute([hash('sha256', normKey($token)), $town]);
    out(['ok' => true, 'town_id' => $town, 'token' => $token]);
}

case 'admin_delete': {
    if (!isAdmin()) fail('Login required', 401);
    if ($method !== 'POST') fail('POST required', 405);
    $town = townId();
    $pdo = db();
    foreach (['mrb_citizens', 'mrb_news', 'mrb_properties', 'mrb_ledger', 'mrb_enterprises', 'mrb_permits', 'mrb_history'] as $t) $pdo->prepare("DELETE FROM $t WHERE town_id = ?")->execute([$town]);
    $pdo->prepare('DELETE FROM mrb_towns WHERE id = ?')->execute([$town]);
    out(['ok' => true]);
}

case 'sync': {
    if ($method !== 'POST') fail('POST required', 405);
    $town = townId();
    requireToken($town);
    $d = body();
    $pdo = db();
    $now = gmdate('Y-m-d H:i:s');
    $pdo->beginTransaction();
    try {
        if (isset($d['meta']) && is_array($d['meta'])) {
            $m = $d['meta'];
            $pdo->prepare('UPDATE mrb_towns SET name=?, game_month=?, game_date=?, population=?, meta=?, updated_at=? WHERE id=?')
                ->execute([s($m['town'] ?? 'My Town', 80), i($m['month'] ?? 0), s($m['date'] ?? '', 20), i($m['population'] ?? 0),
                    json_encode($m, JSON_UNESCAPED_UNICODE), $now, $town]);
            if (isset($m['month'])) {
                $pdo->prepare('INSERT IGNORE INTO mrb_history (town_id,game_month,game_date,population,treasury,happiness,businesses,food,employed,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
                    ->execute([$town, i($m['month']), s($m['date'] ?? '', 20), i($m['population'] ?? 0), i($m['treasuryTaka'] ?? 0), i($m['happiness'] ?? null),
                        i($m['enterprises'] ?? null), isset($m['market']['foodNeedsMet']) ? i($m['market']['foodNeedsMet']) : null, i($m['employed'] ?? null), $now]);
            }
        }
        if (isset($d['state']) && is_string($d['state'])) {
            $pdo->prepare('UPDATE mrb_towns SET state=? WHERE id=?')->execute([$d['state'], $town]);
        }
        $n = 0;
        if (!empty($d['citizens']) && is_array($d['citizens'])) {
            $st = $pdo->prepare('INSERT INTO mrb_citizens
                (town_id,cid,first_name,last_name,gender,born_month,born_label,died_month,died_label,age,alive,father_id,mother_id,spouse_id,children,
                 job,education,account_no,balance,earned,tax_paid,income_last_year,home,sim,updated_at,
                 wealth_class,net_worth,vehicle,traits,wish,activity,mood,
                 cash_taka,net_worth_taka,monthly_pay_taka,employer,land_tiles,land_value_taka,wealth_rank)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                ON DUPLICATE KEY UPDATE first_name=VALUES(first_name),last_name=VALUES(last_name),gender=VALUES(gender),born_month=VALUES(born_month),
                 born_label=VALUES(born_label),died_month=VALUES(died_month),died_label=VALUES(died_label),age=VALUES(age),alive=VALUES(alive),
                 father_id=VALUES(father_id),mother_id=VALUES(mother_id),spouse_id=VALUES(spouse_id),children=VALUES(children),job=VALUES(job),
                 education=VALUES(education),account_no=VALUES(account_no),balance=VALUES(balance),earned=VALUES(earned),tax_paid=VALUES(tax_paid),
                 income_last_year=VALUES(income_last_year),home=VALUES(home),sim=VALUES(sim),updated_at=VALUES(updated_at),
                 wealth_class=VALUES(wealth_class),net_worth=VALUES(net_worth),vehicle=VALUES(vehicle),traits=VALUES(traits),wish=VALUES(wish),
                 activity=VALUES(activity),mood=VALUES(mood),cash_taka=VALUES(cash_taka),net_worth_taka=VALUES(net_worth_taka),
                 monthly_pay_taka=VALUES(monthly_pay_taka),employer=VALUES(employer),land_tiles=VALUES(land_tiles),land_value_taka=VALUES(land_value_taka),
                 wealth_rank=VALUES(wealth_rank)');
            foreach ($d['citizens'] as $c) {
                if (!is_array($c) || !isset($c['id'])) continue;
                $st->execute([$town, i($c['id']), s($c['first'] ?? '', 40), s($c['last'] ?? '', 40), ($c['gender'] ?? '') === 'male' ? 'male' : 'female',
                    i($c['bornMonth'] ?? 0), s($c['born'] ?? '', 20), isset($c['sim']['dead']) ? i($c['sim']['dead']) : null, s($c['died'] ?? null, 20),
                    i($c['age'] ?? 0), !empty($c['alive']) ? 1 : 0, i($c['father'] ?? null), i($c['mother'] ?? null), i($c['spouse'] ?? null),
                    json_encode($c['children'] ?? []), s($c['job'] ?? null, 40), s($c['education'] ?? '', 30), s($c['account'] ?? '', 24),
                    i($c['balance'] ?? 0), i($c['earned'] ?? 0), i($c['taxPaid'] ?? 0), i($c['incomeLastYear'] ?? 0), s($c['home'] ?? null, 40),
                    json_encode($c['sim'] ?? null, JSON_UNESCAPED_UNICODE), $now,
                    s($c['wealthClass'] ?? null, 20), i($c['netWorth'] ?? 0), s($c['vehicle'] ?? null, 30), s($c['traits'] ?? null, 40),
                    s($c['wish'] ?? null, 120), s($c['activity'] ?? null, 120), i($c['mood'] ?? null),
                    i($c['cashTaka'] ?? 0), i($c['netWorthTaka'] ?? 0), i($c['monthlyPayTaka'] ?? 0), s($c['employer'] ?? null, 60),
                    i($c['landTiles'] ?? 0), i($c['landValueTaka'] ?? 0), i($c['wealthRank'] ?? null)]);
                $n++;
            }
        }
        if (!empty($d['news']) && is_array($d['news'])) {
            $st = $pdo->prepare('INSERT IGNORE INTO mrb_news (town_id,nid,game_month,date_label,type,text) VALUES (?,?,?,?,?,?)');
            foreach ($d['news'] as $x) $st->execute([$town, i($x['id']), i($x['month'] ?? 0), s($x['date'] ?? '', 20), s($x['type'] ?? '', 16), s($x['text'] ?? '', 400)]);
        }
        if (isset($d['properties']) && is_array($d['properties'])) {
            $pdo->prepare('DELETE FROM mrb_properties WHERE town_id=?')->execute([$town]);
            $st = $pdo->prepare('INSERT INTO mrb_properties (town_id,pid,type,owner_id,owner_name,value,for_sale,residents,capacity) VALUES (?,?,?,?,?,?,?,?,?)');
            foreach ($d['properties'] as $x) $st->execute([$town, i($x['id']), s($x['type'] ?? '', 30), i($x['ownerId'] ?? null), s($x['owner'] ?? '', 90),
                i($x['value'] ?? 0), i($x['forSale'] ?? 0), i($x['residents'] ?? 0), i($x['capacity'] ?? 0)]);
        }
        if (isset($d['enterprises']) && is_array($d['enterprises'])) {
            $pdo->prepare('DELETE FROM mrb_enterprises WHERE town_id=?')->execute([$town]);
            $st = $pdo->prepare('INSERT INTO mrb_enterprises (town_id,eid,type,name,owner_id,owner_name,employees,revenue_last_year,profit_last_year,value,invested,founded,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
            foreach ($d['enterprises'] as $x) $st->execute([$town, i($x['id']), s($x['type'] ?? '', 30), s($x['name'] ?? '', 90), i($x['ownerId'] ?? null), s($x['owner'] ?? '', 90),
                i($x['employees'] ?? 0), i($x['revenue'] ?? 0), i($x['profit'] ?? 0), i($x['value'] ?? 0), i($x['invested'] ?? 0), s($x['founded'] ?? '', 20), s($x['status'] ?? '', 20)]);
        }
        if (!empty($d['permits']) && is_array($d['permits'])) {
            $st = $pdo->prepare('INSERT INTO mrb_permits (town_id,pid,applicant_id,applicant_name,type,name,investment,jobs,applied,status) VALUES (?,?,?,?,?,?,?,?,?,?)
                ON DUPLICATE KEY UPDATE status=VALUES(status)');
            foreach ($d['permits'] as $x) $st->execute([$town, i($x['id']), i($x['by'] ?? null), s($x['applicant'] ?? '', 90), s($x['type'] ?? '', 30), s($x['name'] ?? '', 90),
                i($x['investment'] ?? 0), i($x['jobs'] ?? 0), s($x['applied'] ?? '', 20), s($x['status'] ?? '', 20)]);
        }
        if (!empty($d['ledger']) && is_array($d['ledger'])) {
            $st = $pdo->prepare('INSERT IGNORE INTO mrb_ledger (town_id,lid,game_month,type,from_party,to_party,amount,note) VALUES (?,?,?,?,?,?,?,?)');
            foreach ($d['ledger'] as $x) $st->execute([$town, i($x['id']), i($x['month'] ?? 0), s($x['type'] ?? '', 20), s($x['from'] ?? '', 120),
                s($x['to'] ?? '', 255), i($x['amount'] ?? 0), s($x['note'] ?? '', 200)]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        fail('Sync failed: ' . $e->getMessage(), 500);
    }
    out(['ok' => true, 'citizens' => $n, 'time' => $now]);
}

case 'history': {
    $town = townId();
    requireRead($town);
    $st = db()->prepare('SELECT game_month,game_date,population,treasury,happiness,businesses,food,employed FROM mrb_history WHERE town_id=? ORDER BY game_month');
    $st->execute([$town]);
    $rows = $st->fetchAll();
    // at most 400 points for the charts
    $n = count($rows);
    if ($n > 400) { $step = $n / 400; $out = []; for ($k = 0; $k < 400; $k++) $out[] = $rows[(int)floor($k * $step)]; $out[] = $rows[$n - 1]; $rows = $out; }
    out(['ok' => true, 'history' => $rows, 'total' => $n]);
}

case 'town': {
    $town = townId();
    requireRead($town);
    $st = db()->prepare('SELECT id,name,game_month,game_date,population,meta,created_at,updated_at FROM mrb_towns WHERE id=?');
    $st->execute([$town]);
    $row = $st->fetch();
    if (!$row) fail('Town not found', 404);
    $row['meta'] = $row['meta'] ? json_decode($row['meta'], true) : null;
    $c = db()->prepare('SELECT COUNT(*) total, SUM(alive) living FROM mrb_citizens WHERE town_id=?');
    $c->execute([$town]);
    $row['records'] = $c->fetch();
    out(['ok' => true, 'town' => $row]);
}

case 'citizens': {
    $town = townId();
    requireRead($town);
    $where = ['town_id = ?']; $args = [$town];
    $f = $_GET['filter'] ?? 'alive';
    if ($f === 'alive') $where[] = 'alive = 1'; elseif ($f === 'dead') $where[] = 'alive = 0';
    if (!empty($_GET['q'])) { $where[] = "(CONCAT(first_name,' ',last_name) LIKE ? OR account_no LIKE ?)"; $q = '%' . $_GET['q'] . '%'; $args[] = $q; $args[] = $q; }
    $order = ['age' => 'born_month ASC', 'young' => 'born_month DESC', 'name' => 'last_name, first_name', 'balance' => 'balance DESC', 'wealth' => 'net_worth DESC', 'land' => 'land_tiles DESC', 'rank' => 'wealth_rank IS NULL, wealth_rank ASC'][$_GET['sort'] ?? 'age'] ?? 'born_month ASC';
    $limit = max(1, min(5000, (int)($_GET['limit'] ?? 500)));
    $offset = max(0, (int)($_GET['offset'] ?? 0));
    $st = db()->prepare('SELECT cid id, first_name first, last_name last, gender, born_label born, died_label died, age, alive, father_id father, mother_id mother,
        spouse_id spouse, job, education, account_no account, balance, earned, tax_paid taxPaid, income_last_year incomeLastYear, home,
        wealth_class wealthClass, net_worth netWorth, vehicle, wish, activity, mood,
        cash_taka cashTaka, net_worth_taka netWorthTaka, monthly_pay_taka monthlyPayTaka, employer, land_tiles landTiles, land_value_taka landValueTaka, wealth_rank wealthRank
        FROM mrb_citizens WHERE ' . implode(' AND ', $where) . " ORDER BY $order LIMIT $limit OFFSET $offset");
    $st->execute($args);
    out(['ok' => true, 'citizens' => $st->fetchAll()]);
}

case 'citizen': {
    $town = townId();
    requireRead($town);
    $st = db()->prepare('SELECT * FROM mrb_citizens WHERE town_id=? AND cid=?');
    $st->execute([$town, (int)($_GET['cid'] ?? 0)]);
    $c = $st->fetch();
    if (!$c) fail('Citizen not found', 404);
    $c['children'] = json_decode($c['children'] ?: '[]', true);
    $sim = json_decode($c['sim'] ?: 'null', true);
    $c['story'] = $sim['ev'] ?? [];
    $c['full'] = $sim && !empty($sim['full']) ? array_intersect_key($sim, array_flip(['fed', 'spentM', 'loan', 'bond', 'plan', 'self', 'ben', 'estate', 'pay'])) : null;
    unset($c['sim'], $c['town_id']);
    $ids = array_filter(array_merge([$c['father_id'], $c['mother_id'], $c['spouse_id']], $c['children']));
    $names = [];
    if ($ids) {
        $in = implode(',', array_fill(0, count($ids), '?'));
        $q = db()->prepare("SELECT cid, CONCAT(first_name,' ',last_name) name, age, alive FROM mrb_citizens WHERE town_id=? AND cid IN ($in)");
        $q->execute(array_merge([$town], array_values($ids)));
        foreach ($q->fetchAll() as $r) $names[$r['cid']] = $r;
    }
    $c['relatives'] = $names;
    out(['ok' => true, 'citizen' => $c]);
}

case 'news': {
    $town = townId();
    requireRead($town);
    $limit = max(1, min(500, (int)($_GET['limit'] ?? 100)));
    $st = db()->prepare("SELECT nid id, date_label date, type, text FROM mrb_news WHERE town_id=? ORDER BY nid DESC LIMIT $limit");
    $st->execute([$town]);
    out(['ok' => true, 'news' => $st->fetchAll()]);
}

case 'properties': {
    $town = townId();
    requireRead($town);
    $st = db()->prepare('SELECT pid id, type, owner_id ownerId, owner_name owner, value, for_sale forSale, residents, capacity FROM mrb_properties WHERE town_id=? ORDER BY pid');
    $st->execute([$town]);
    out(['ok' => true, 'properties' => $st->fetchAll()]);
}

case 'ledger': {
    $town = townId();
    requireRead($town);
    $limit = max(1, min(1000, (int)($_GET['limit'] ?? 100)));
    $st = db()->prepare("SELECT lid id, game_month month, type, from_party `from`, to_party `to`, amount, note FROM mrb_ledger WHERE town_id=? ORDER BY lid DESC LIMIT $limit");
    $st->execute([$town]);
    out(['ok' => true, 'ledger' => $st->fetchAll()]);
}

case 'enterprises': {
    $town = townId();
    requireRead($town);
    $st = db()->prepare('SELECT eid id, type, name, owner_id ownerId, owner_name owner, employees, revenue_last_year revenue, profit_last_year profit, value, invested, founded, status FROM mrb_enterprises WHERE town_id=? ORDER BY value DESC');
    $st->execute([$town]);
    out(['ok' => true, 'enterprises' => $st->fetchAll()]);
}

case 'permits': {
    $town = townId();
    requireRead($town);
    $st = db()->prepare('SELECT pid id, applicant_id applicantId, applicant_name applicant, type, name, investment, jobs, applied, status FROM mrb_permits WHERE town_id=? ORDER BY pid DESC LIMIT 200');
    $st->execute([$town]);
    out(['ok' => true, 'permits' => $st->fetchAll()]);
}

case 'export': {
    $town = townId();
    $row = requireToken($town);
    $st = db()->prepare('SELECT * FROM mrb_citizens WHERE town_id=?');
    $st->execute([$town]);
    $cits = [];
    foreach ($st->fetchAll() as $c) {
        $cits[] = ['id' => (int)$c['cid'], 'first' => $c['first_name'], 'last' => $c['last_name'], 'gender' => $c['gender'], 'bornMonth' => (int)$c['born_month'],
            'age' => (int)$c['age'], 'alive' => (bool)$c['alive'], 'father' => $c['father_id'] === null ? null : (int)$c['father_id'],
            'mother' => $c['mother_id'] === null ? null : (int)$c['mother_id'], 'spouse' => $c['spouse_id'] === null ? null : (int)$c['spouse_id'],
            'children' => json_decode($c['children'] ?: '[]', true), 'job' => $c['job'], 'education' => $c['education'], 'account' => $c['account_no'],
            'balance' => (int)$c['balance'], 'earned' => (int)$c['earned'], 'taxPaid' => (int)$c['tax_paid'], 'incomeLastYear' => (int)$c['income_last_year'],
            'home' => $c['home'], 'sim' => json_decode($c['sim'] ?: 'null', true)];
    }
    out(['ok' => true, 'name' => $row['name'], 'state' => $row['state'], 'citizens' => $cits]);
}

default:
    fail('Unknown action', 404);
}
