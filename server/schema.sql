-- MRB World database schema (MySQL 5.7+ / MariaDB 10.3+).
-- api.php runs this automatically on first use; you can also import it in phpMyAdmin.

CREATE TABLE IF NOT EXISTS mrb_towns (
  id          VARCHAR(24)  NOT NULL PRIMARY KEY,
  name        VARCHAR(80)  NOT NULL,
  token_hash  CHAR(64)     NOT NULL,
  game_month  INT          NOT NULL DEFAULT 0,
  game_date   VARCHAR(20)  NULL,
  population  INT          NOT NULL DEFAULT 0,
  meta        LONGTEXT     NULL,
  state       LONGTEXT     NULL,
  created_at  DATETIME     NOT NULL,
  updated_at  DATETIME     NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mrb_citizens (
  town_id          VARCHAR(24)  NOT NULL,
  cid              INT          NOT NULL,
  first_name       VARCHAR(40)  NOT NULL,
  last_name        VARCHAR(40)  NOT NULL,
  gender           ENUM('male','female') NOT NULL,
  born_month       INT          NOT NULL,
  born_label       VARCHAR(20)  NULL,
  died_month       INT          NULL,
  died_label       VARCHAR(20)  NULL,
  age              INT          NOT NULL DEFAULT 0,
  alive            TINYINT(1)   NOT NULL DEFAULT 1,
  father_id        INT          NULL,
  mother_id        INT          NULL,
  spouse_id        INT          NULL,
  children         TEXT         NULL,
  job              VARCHAR(40)  NULL,
  education        VARCHAR(30)  NULL,
  account_no       VARCHAR(24)  NULL,
  balance          BIGINT       NOT NULL DEFAULT 0,
  earned           BIGINT       NOT NULL DEFAULT 0,
  tax_paid         BIGINT       NOT NULL DEFAULT 0,
  income_last_year BIGINT       NOT NULL DEFAULT 0,
  home             VARCHAR(40)  NULL,
  sim              LONGTEXT     NULL,
  updated_at       DATETIME     NOT NULL,
  wealth_class     VARCHAR(20)  NULL,
  net_worth        BIGINT       NOT NULL DEFAULT 0,
  cash_taka        BIGINT       NOT NULL DEFAULT 0,
  net_worth_taka   BIGINT       NOT NULL DEFAULT 0,
  monthly_pay_taka BIGINT       NOT NULL DEFAULT 0,
  employer         VARCHAR(60)  NULL,
  land_tiles       INT          NOT NULL DEFAULT 0,
  land_value_taka  BIGINT       NOT NULL DEFAULT 0,
  wealth_rank      INT          NULL,
  vehicle          VARCHAR(30)  NULL,
  traits           VARCHAR(40)  NULL,
  wish             VARCHAR(120) NULL,
  activity         VARCHAR(120) NULL,
  mood             INT          NULL,
  PRIMARY KEY (town_id, cid),
  KEY idx_name (town_id, last_name, first_name),
  KEY idx_alive (town_id, alive),
  KEY idx_spouse (town_id, spouse_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mrb_news (
  town_id     VARCHAR(24)  NOT NULL,
  nid         INT          NOT NULL,
  game_month  INT          NOT NULL DEFAULT 0,
  date_label  VARCHAR(20)  NULL,
  type        VARCHAR(16)  NULL,
  text        VARCHAR(400) NOT NULL,
  PRIMARY KEY (town_id, nid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mrb_properties (
  town_id     VARCHAR(24)  NOT NULL,
  pid         INT          NOT NULL,
  type        VARCHAR(30)  NOT NULL,
  owner_id    INT          NULL,
  owner_name  VARCHAR(90)  NULL,
  value       BIGINT       NOT NULL DEFAULT 0,
  for_sale    BIGINT       NOT NULL DEFAULT 0,
  residents   INT          NOT NULL DEFAULT 0,
  capacity    INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (town_id, pid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mrb_ledger (
  town_id     VARCHAR(24)  NOT NULL,
  lid         INT          NOT NULL,
  game_month  INT          NOT NULL DEFAULT 0,
  type        VARCHAR(20)  NOT NULL,
  from_party  VARCHAR(120) NULL,
  to_party    VARCHAR(255) NULL,
  amount      BIGINT       NOT NULL DEFAULT 0,
  note        VARCHAR(200) NULL,
  PRIMARY KEY (town_id, lid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mrb_enterprises (
  town_id           VARCHAR(24)  NOT NULL,
  eid               INT          NOT NULL,
  type              VARCHAR(30)  NOT NULL,
  name              VARCHAR(90)  NOT NULL,
  owner_id          INT          NULL,
  owner_name        VARCHAR(90)  NULL,
  employees         INT          NOT NULL DEFAULT 0,
  revenue_last_year BIGINT       NOT NULL DEFAULT 0,
  profit_last_year  BIGINT       NOT NULL DEFAULT 0,
  value             BIGINT       NOT NULL DEFAULT 0,
  invested          BIGINT       NOT NULL DEFAULT 0,
  founded           VARCHAR(20)  NULL,
  status            VARCHAR(20)  NULL,
  PRIMARY KEY (town_id, eid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mrb_permits (
  town_id         VARCHAR(24)  NOT NULL,
  pid             INT          NOT NULL,
  applicant_id    INT          NULL,
  applicant_name  VARCHAR(90)  NULL,
  type            VARCHAR(30)  NOT NULL,
  name            VARCHAR(90)  NOT NULL,
  investment      BIGINT       NOT NULL DEFAULT 0,
  jobs            INT          NOT NULL DEFAULT 0,
  applied         VARCHAR(20)  NULL,
  status          VARCHAR(20)  NOT NULL,
  PRIMARY KEY (town_id, pid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- v4: rate limit for automatic registration ("auto connect")
CREATE TABLE IF NOT EXISTS mrb_registrations (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  ip_hash    CHAR(64)    NOT NULL,
  town_id    VARCHAR(24) NOT NULL,
  created_at DATETIME    NOT NULL,
  KEY ip (ip_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- v5: the town's history, one row per game month (population, treasury, food …)
CREATE TABLE IF NOT EXISTS mrb_history (
  town_id     VARCHAR(24)  NOT NULL,
  game_month  INT          NOT NULL,
  game_date   VARCHAR(20)  NULL,
  population  INT          NOT NULL DEFAULT 0,
  treasury    BIGINT       NOT NULL DEFAULT 0,
  happiness   INT          NULL,
  businesses  INT          NULL,
  food        INT          NULL,
  employed    INT          NULL,
  created_at  DATETIME     NOT NULL,
  PRIMARY KEY (town_id, game_month)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
