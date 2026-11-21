-- =====================================================================
--  Itinera – adatbázisséma (1. vázlat)
--  Cél-adatbázis: PostgreSQL 16+ (a 18-as verzión is fut)
--
--  Futtatás:  psql -d itinera -f 01_schema.sql
--             psql -d itinera -f 02_torzsadatok.sql
--
--  A tervezési döntések indoklása a README.md-ben olvasható.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
--  0. Segédfüggvény: updated_at automatikus frissítése
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- =====================================================================
--  1. TÖRZSADAT-TÁBLÁK (kódlisták)
--     A mockup konstansai (TRIP_TYPES, ACTIVITY_CATEGORIES stb.) kerülnek
--     ide. Az elsődleges kulcs a mockupban is használt rövid kód, így a
--     külső kulcsok olvashatók maradnak (pl. category = 'food').
-- =====================================================================

CREATE TABLE currencies (
  code        char(3)      PRIMARY KEY,           -- ISO 4217, pl. 'EUR'
  name        varchar(40)  NOT NULL,              -- 'Euró'
  symbol      varchar(5)   NOT NULL,              -- '€'
  decimals    smallint     NOT NULL DEFAULT 2 CHECK (decimals BETWEEN 0 AND 3)
);

-- Tájékoztató árfolyamok a több pénznemű összesítésekhez (irányadó: HUF).
CREATE TABLE exchange_rates (
  currency_code char(3)       NOT NULL REFERENCES currencies (code),
  valid_from    date          NOT NULL,
  rate_to_huf   numeric(12,4) NOT NULL CHECK (rate_to_huf > 0),
  PRIMARY KEY (currency_code, valid_from)
);

CREATE TABLE trip_types (
  code   varchar(20) PRIMARY KEY,
  label  varchar(40) NOT NULL
);

CREATE TABLE activity_categories (
  code   varchar(20) PRIMARY KEY,
  label  varchar(40) NOT NULL,
  icon   varchar(30)
);

CREATE TABLE expense_categories (
  code   varchar(20) PRIMARY KEY,
  label  varchar(40) NOT NULL,
  icon   varchar(30)
);

CREATE TABLE transport_types (
  code   varchar(20) PRIMARY KEY,
  label  varchar(40) NOT NULL,
  icon   varchar(30)
);

CREATE TABLE packing_groups (
  code        varchar(20) PRIMARY KEY,
  label       varchar(40) NOT NULL,
  sort_order  smallint    NOT NULL DEFAULT 0
);

CREATE TABLE travel_styles (
  code   varchar(20) PRIMARY KEY,
  label  varchar(40) NOT NULL
);

CREATE TABLE paces (
  code         varchar(20) PRIMARY KEY,
  label        varchar(40) NOT NULL,
  description  varchar(80)
);

CREATE TABLE interests (
  code   varchar(20) PRIMARY KEY,
  label  varchar(40) NOT NULL
);


-- =====================================================================
--  2. FELHASZNÁLÓK ÉS AZONOSÍTÁS
-- =====================================================================

CREATE TABLE users (
  id                 uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  email              varchar(254) NOT NULL,
  password_hash      varchar(255) NOT NULL,          -- bcrypt / argon2 kimenet, soha nem nyers jelszó
  first_name         varchar(30),
  last_name          varchar(30),
  full_name          varchar(60)  NOT NULL,
  home_city          varchar(40),
  default_currency   char(3)      NOT NULL DEFAULT 'HUF' REFERENCES currencies (code),
  travel_style       varchar(20)  REFERENCES travel_styles (code),
  pace               varchar(20)  REFERENCES paces (code),
  theme              varchar(10)  NOT NULL DEFAULT 'system'
                       CHECK (theme IN ('system', 'light', 'dark')),
  -- Értesítési beállítások (profil > Értesítések)
  notify_reminders   boolean      NOT NULL DEFAULT true,
  notify_budget      boolean      NOT NULL DEFAULT true,
  notify_shared      boolean      NOT NULL DEFAULT true,
  notify_newsletter  boolean      NOT NULL DEFAULT false,
  terms_accepted_at  timestamptz  NOT NULL,           -- regisztrációkor kötelező elfogadni
  last_login_at      timestamptz,
  created_at         timestamptz  NOT NULL DEFAULT now(),
  updated_at         timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT users_email_format CHECK (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$')
);
-- Kis- és nagybetűtől független egyediség: Anna@x.hu = anna@x.hu
CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email));
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Felhasználó érdeklődési körei (N:M)
CREATE TABLE user_interests (
  user_id        uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  interest_code  varchar(20) NOT NULL REFERENCES interests (code),
  PRIMARY KEY (user_id, interest_code)
);

-- Elfelejtett jelszó: egyszer használható, lejáró token (csak a hash-e tárolódik)
CREATE TABLE password_reset_tokens (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash  char(64)    NOT NULL UNIQUE,            -- SHA-256 hex
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_reset_tokens_user_idx ON password_reset_tokens (user_id);

-- Refresh tokenek: csak a token hash-e kerül az adatbázisba, így egy
-- adatbázis-kiszivárgás önmagában nem teszi használhatóvá a tokeneket.
CREATE TABLE refresh_tokens (
  id            uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash    char(64)     NOT NULL UNIQUE,
  expires_at    timestamptz  NOT NULL,
  remember_me   boolean      NOT NULL DEFAULT false,
  revoked_at    timestamptz,
  created_at    timestamptz  NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  CONSTRAINT refresh_tokens_expiry_ok CHECK (expires_at > created_at)
);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);
CREATE INDEX refresh_tokens_active_idx ON refresh_tokens (user_id, expires_at)
  WHERE revoked_at IS NULL;


-- =====================================================================
--  3. ÚTI CÉLOK (inspiráció, bakancslista)
-- =====================================================================

CREATE TABLE destinations (
  id               uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             varchar(40)   NOT NULL UNIQUE,     -- 'rome' (mockup: destKey)
  name             varchar(80)   NOT NULL,            -- 'Róma'
  country          varchar(80)   NOT NULL,
  tagline          varchar(120),
  description      text,
  best_season      varchar(80),                       -- 'április–június, szeptember–október'
  avg_daily_cost   numeric(10,2) CHECK (avg_daily_cost >= 0),
  cost_currency    char(3)       REFERENCES currencies (code),
  image_ref        varchar(255),                      -- kép azonosítója / URL-je
  image_alt        varchar(160),
  latitude         numeric(9,6)  CHECK (latitude  BETWEEN -90  AND 90),
  longitude        numeric(9,6)  CHECK (longitude BETWEEN -180 AND 180),
  CONSTRAINT destinations_cost_has_currency
    CHECK (avg_daily_cost IS NULL OR cost_currency IS NOT NULL)
);

-- Bakancslista: a felhasználó kedvenc úti céljai
CREATE TABLE favorite_destinations (
  user_id         uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  destination_id  uuid        NOT NULL REFERENCES destinations (id) ON DELETE CASCADE,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, destination_id)
);


-- =====================================================================
--  4. AI-ÚTITERVGENERÁLÁS NAPLÓJA
--     Minden generálási kérés egy sor. Ha a felhasználó elmenti az
--     eredményt, abból utazás lesz (trips.ai_generation_id).
-- =====================================================================

CREATE TABLE ai_generations (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  prompt          varchar(600),                       -- a szabad szöveges leírás
  request_params  jsonb       NOT NULL,               -- úti cél, dátumok, létszám, keret, stílus, tempó, érdeklődés
  response        jsonb,                              -- a modell strukturált válasza (napok, programok, becslés)
  model           varchar(60),
  status          varchar(12) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'succeeded', 'failed')),
  error_message   text,
  input_tokens    integer     CHECK (input_tokens  >= 0),
  output_tokens   integer     CHECK (output_tokens >= 0),
  created_at      timestamptz NOT NULL DEFAULT now(),
  completed_at    timestamptz
);
CREATE INDEX ai_generations_user_idx ON ai_generations (user_id, created_at DESC);


-- =====================================================================
--  5. UTAZÁSOK
-- =====================================================================

CREATE TABLE trips (
  id                uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id          uuid          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name              varchar(80)   NOT NULL,
  destination_name  varchar(80)   NOT NULL,           -- szabad szöveg, pl. 'Róma'
  country           varchar(80),
  destination_id    uuid          REFERENCES destinations (id) ON DELETE SET NULL,  -- ha katalógusbeli
  trip_type         varchar(20)   NOT NULL DEFAULT 'city' REFERENCES trip_types (code),
  start_date        date          NOT NULL,
  end_date          date          NOT NULL,
  travelers         smallint      NOT NULL DEFAULT 1 CHECK (travelers BETWEEN 1 AND 20),
  budget            numeric(12,2) NOT NULL DEFAULT 0 CHECK (budget >= 0),
  currency          char(3)       NOT NULL REFERENCES currencies (code),
  description       varchar(400),
  notes             text,                              -- „Fontos megjegyzések”
  source            varchar(10)   NOT NULL DEFAULT 'manual'
                      CHECK (source IN ('manual', 'ai')),
  ai_generation_id  uuid          UNIQUE REFERENCES ai_generations (id) ON DELETE SET NULL,
  share_token       varchar(64)   UNIQUE,              -- megosztási link (NULL = nincs link)
  created_at        timestamptz   NOT NULL DEFAULT now(),
  updated_at        timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT trips_dates_ok CHECK (end_date >= start_date)
);
CREATE INDEX trips_owner_idx ON trips (owner_id, start_date);
CREATE TRIGGER trips_updated_at BEFORE UPDATE ON trips
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Az utazás résztvevői. Egy sor egy személy, aki
--   • hozzáférhet az utazáshoz (owner / editor / viewer), és/vagy
--   • részt vesz a költségek megosztásában.
-- A 'guest' szerepkörű résztvevőnek nincs fiókja és hozzáférése, csak a
-- költségmegosztáshoz kell (pl. a 4 fős utazás 4. tagja, aki nem
-- regisztrált). A meghívott még nem feltétlenül regisztrált felhasználó,
-- ezért a user_id csak elfogadáskor (vagy regisztrációkor) töltődik ki.
-- A tulajdonos sorát a trips_add_owner trigger hozza létre.
CREATE TABLE trip_participants (
  id             uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id        uuid         NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  user_id        uuid         REFERENCES users (id) ON DELETE SET NULL,  -- fióktörlés után a költségadatok maradnak
  display_name   varchar(60)  NOT NULL,
  invited_email  varchar(254),
  role           varchar(10)  NOT NULL CHECK (role IN ('owner', 'editor', 'viewer', 'guest')),
  invited_by     uuid         REFERENCES users (id) ON DELETE SET NULL,
  invited_at     timestamptz  NOT NULL DEFAULT now(),
  accepted_at    timestamptz,
  -- A kiadások és kiegyenlítések összetett külső kulcsa erre hivatkozik,
  -- így egy kiadás csak a saját utazásának résztvevőire mutathat.
  CONSTRAINT trip_participants_trip_id_uq UNIQUE (trip_id, id),
  CONSTRAINT trip_participants_email_lower CHECK (invited_email = lower(invited_email)),
  CONSTRAINT trip_participants_access_needs_identity
    CHECK (role = 'guest' OR user_id IS NOT NULL OR invited_email IS NOT NULL)
);
CREATE UNIQUE INDEX trip_participants_trip_user_uq  ON trip_participants (trip_id, user_id)       WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX trip_participants_trip_email_uq ON trip_participants (trip_id, invited_email) WHERE invited_email IS NOT NULL;
CREATE UNIQUE INDEX trip_participants_one_owner_uq  ON trip_participants (trip_id)                WHERE role = 'owner';
CREATE INDEX trip_participants_user_idx ON trip_participants (user_id);

-- Új utazásnál a tulajdonos automatikusan résztvevő lesz.
CREATE OR REPLACE FUNCTION trips_add_owner() RETURNS trigger AS $$
BEGIN
  INSERT INTO trip_participants (trip_id, user_id, display_name, role, accepted_at)
  SELECT NEW.id, u.id, u.full_name, 'owner', now()
  FROM users u
  WHERE u.id = NEW.owner_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trips_add_owner AFTER INSERT ON trips
  FOR EACH ROW EXECUTE FUNCTION trips_add_owner();

-- Kedvenc utazások – felhasználónként, mert egy megosztott utazás az
-- egyik útitársnak kedvenc lehet, a másiknak nem.
CREATE TABLE favorite_trips (
  user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  trip_id     uuid        NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, trip_id)
);

-- A napok opcionális címe (mockup: dayTitles). Csak a címmel rendelkező
-- napokhoz tartozik sor; a programok a nap sorszámára hivatkoznak.
CREATE TABLE trip_days (
  trip_id     uuid        NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  day_number  smallint    NOT NULL CHECK (day_number >= 1),
  title       varchar(80) NOT NULL,
  PRIMARY KEY (trip_id, day_number)
);


-- =====================================================================
--  6. AZ UTAZÁS ELEMEI
--     Minden összeg az utazás pénznemében értendő (trips.currency).
-- =====================================================================

-- Napi útiterv programjai
CREATE TABLE activities (
  id            uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id       uuid          NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  day_number    smallint      NOT NULL CHECK (day_number >= 1),
  start_time    time          NOT NULL,
  duration_min  smallint      NOT NULL DEFAULT 60 CHECK (duration_min BETWEEN 15 AND 1440),
  sort_order    smallint      NOT NULL DEFAULT 0,     -- azonos kezdési idő esetén (drag & drop)
  title         varchar(100)  NOT NULL,
  location      varchar(150)  NOT NULL,
  category      varchar(20)   NOT NULL DEFAULT 'sight' REFERENCES activity_categories (code),
  cost          numeric(12,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  note          text,
  latitude      numeric(9,6)  CHECK (latitude  BETWEEN -90  AND 90),
  longitude     numeric(9,6)  CHECK (longitude BETWEEN -180 AND 180),
  is_ai         boolean       NOT NULL DEFAULT false,
  created_by    uuid          REFERENCES users (id) ON DELETE SET NULL,
  created_at    timestamptz   NOT NULL DEFAULT now(),
  updated_at    timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX activities_trip_day_idx ON activities (trip_id, day_number, start_time, sort_order);
CREATE TRIGGER activities_updated_at BEFORE UPDATE ON activities
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A program csak az utazás tényleges napjaira kerülhet.
CREATE OR REPLACE FUNCTION check_activity_day_number() RETURNS trigger AS $$
DECLARE
  v_day_count smallint;
BEGIN
  SELECT (end_date - start_date + 1)::smallint
    INTO v_day_count
    FROM trips
   WHERE id = NEW.trip_id;

  IF NOT FOUND OR NEW.day_number > v_day_count THEN
    RAISE EXCEPTION 'A program napja (%) kívül esik az utazás napjain (%).',
      NEW.day_number, COALESCE(v_day_count::text, 'ismeretlen')
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER activities_day_number_chk
  BEFORE INSERT OR UPDATE OF trip_id, day_number ON activities
  FOR EACH ROW EXECUTE FUNCTION check_activity_day_number();

-- Dátumrövidítéskor az érvénytelen napokra került programokat az utolsó
-- érvényes napra helyezzük át. A kliens ezt külön figyelmeztetésként jelzi.
CREATE OR REPLACE FUNCTION move_activities_after_trip_date_change() RETURNS trigger AS $$
DECLARE
  v_day_count smallint := (NEW.end_date - NEW.start_date + 1)::smallint;
BEGIN
  IF NEW.end_date < OLD.end_date OR NEW.start_date > OLD.start_date THEN
    UPDATE activities
       SET day_number = v_day_count
     WHERE trip_id = NEW.id
       AND day_number > v_day_count;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trips_move_invalid_activities
  AFTER UPDATE OF start_date, end_date ON trips
  FOR EACH ROW EXECUTE FUNCTION move_activities_after_trip_date_change();

-- Szállások
CREATE TABLE stays (
  id           uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id      uuid          NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  name         varchar(100)  NOT NULL,
  address      varchar(200),
  check_in     date          NOT NULL,
  check_out    date          NOT NULL,
  booking_ref  varchar(60),
  price        numeric(12,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  notes        text,
  latitude     numeric(9,6)  CHECK (latitude  BETWEEN -90  AND 90),
  longitude    numeric(9,6)  CHECK (longitude BETWEEN -180 AND 180),
  created_at   timestamptz   NOT NULL DEFAULT now(),
  updated_at   timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT stays_dates_ok CHECK (check_out >= check_in)
);
CREATE INDEX stays_trip_idx ON stays (trip_id, check_in);
CREATE TRIGGER stays_updated_at BEFORE UPDATE ON stays
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Közlekedés (odajutás / hazaút, illetve helyi közlekedés)
-- Az időpontok az adott helyszín helyi idejében értendők, időzóna nélkül,
-- ahogy a jegyen is szerepelnek (pl. BUD 09:35 → FCO 11:30).
CREATE TABLE transports (
  id              uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id         uuid          NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  transport_type  varchar(20)   NOT NULL REFERENCES transport_types (code),
  scope           varchar(10)   NOT NULL DEFAULT 'journey'
                    CHECK (scope IN ('journey', 'local')),
  from_place      varchar(120)  NOT NULL,
  to_place        varchar(120)  NOT NULL,
  depart_at       timestamp     NOT NULL,
  arrive_at       timestamp,
  booking_ref     varchar(60),                        -- foglalási vagy járatszám
  cost            numeric(12,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  notes           text,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_at      timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX transports_trip_idx ON transports (trip_id, depart_at);
CREATE TRIGGER transports_updated_at BEFORE UPDATE ON transports
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Kiadások. Szállás vagy közlekedés felvételekor a „kerüljön be a
-- kiadások közé” opcióval automatikusan keletkezhet; ilyenkor a kiadás
-- hivatkozik a forrására (legfeljebb egyre).
-- Minden kiadást egy résztvevő fizet ki (paid_by), és a résztvevők között
-- oszlik meg (expense_shares).
CREATE TABLE expenses (
  id            uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id       uuid          NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  title         varchar(100)  NOT NULL,
  category      varchar(20)   NOT NULL DEFAULT 'other' REFERENCES expense_categories (code),
  amount        numeric(12,2) NOT NULL CHECK (amount >= 0),
  expense_date  date          NOT NULL,
  note          text,
  paid_by       uuid          NOT NULL,                -- trip_participants.id
  split_method  varchar(10)   NOT NULL DEFAULT 'equal'
                  CONSTRAINT expenses_split_method_check CHECK (split_method IN ('equal', 'exact', 'ratio')),
  stay_id       uuid          REFERENCES stays (id)      ON DELETE SET NULL,
  transport_id  uuid          REFERENCES transports (id) ON DELETE SET NULL,
  created_by    uuid          REFERENCES users (id)      ON DELETE SET NULL,
  created_at    timestamptz   NOT NULL DEFAULT now(),
  updated_at    timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT expenses_trip_id_uq UNIQUE (trip_id, id),
  CONSTRAINT expenses_single_source CHECK (num_nonnulls(stay_id, transport_id) <= 1),
  -- A fizető csak ugyanennek az utazásnak a résztvevője lehet. Amíg van
  -- kiadása, a résztvevő nem törölhető. A résztvevőre mutató kulcsok
  -- késleltetettek (a tranzakció végén ellenőrzöttek), különben az utazás
  -- kaszkádolt törlésekor a sorrendtől függően hibát dobnának.
  CONSTRAINT expenses_paid_by_fk FOREIGN KEY (trip_id, paid_by)
    REFERENCES trip_participants (trip_id, id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX expenses_trip_idx ON expenses (trip_id, expense_date);
CREATE INDEX expenses_paid_by_idx ON expenses (paid_by);
CREATE TRIGGER expenses_updated_at BEFORE UPDATE ON expenses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Ki mennyit visel egy kiadásból. Egyenlő elosztásnál (split_method =
-- 'equal') a backend számolja ki a részeket, a kerekítésből adódó
-- maradékot (pl. 100 / 3) az első résztvevőhöz adja. A részek összege
-- mindig megegyezik a kiadás összegével (lásd a lenti triggert).
CREATE TABLE expense_shares (
  expense_id      uuid          NOT NULL,
  trip_id         uuid          NOT NULL,
  participant_id  uuid          NOT NULL,
  share_amount    numeric(12,2) NOT NULL CHECK (share_amount >= 0),
  ratio_weight    integer       CHECK (ratio_weight BETWEEN 1 AND 1000000),
  PRIMARY KEY (expense_id, participant_id),
  CONSTRAINT expense_shares_expense_fk FOREIGN KEY (trip_id, expense_id)
    REFERENCES expenses (trip_id, id) ON DELETE CASCADE,
  CONSTRAINT expense_shares_participant_fk FOREIGN KEY (trip_id, participant_id)
    REFERENCES trip_participants (trip_id, id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX expense_shares_participant_idx ON expense_shares (participant_id);

-- A részek összegének ellenőrzése. Táblák közötti feltétel, ezért nem
-- CHECK, hanem késleltetett (DEFERRED) constraint trigger: a tranzakció
-- végén fut, így a kiadás és a részei tetszőleges sorrendben menthetők.
CREATE OR REPLACE FUNCTION check_expense_shares_sum() RETURNS trigger AS $$
DECLARE
  v_expense_id uuid;
  v_amount     numeric(12,2);
  v_sum        numeric(12,2);
  v_count      integer;
BEGIN
  IF TG_TABLE_NAME = 'expenses' THEN
    v_expense_id := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN
    v_expense_id := OLD.expense_id;
  ELSE
    v_expense_id := NEW.expense_id;
  END IF;

  SELECT amount INTO v_amount FROM expenses WHERE id = v_expense_id;
  IF NOT FOUND THEN
    RETURN NULL;                                     -- a kiadást közben törölték
  END IF;

  SELECT COALESCE(SUM(share_amount), 0), COUNT(*)
    INTO v_sum, v_count
    FROM expense_shares
   WHERE expense_id = v_expense_id;

  IF v_count = 0 OR v_sum <> v_amount THEN
    RAISE EXCEPTION 'A kiadás (%) részeinek összege (%) nem egyezik az összeggel (%).',
      v_expense_id, v_sum, v_amount
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER expenses_shares_sum_chk
  AFTER INSERT OR UPDATE OF amount ON expenses
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_expense_shares_sum();

CREATE CONSTRAINT TRIGGER expense_shares_sum_chk
  AFTER INSERT OR UPDATE OR DELETE ON expense_shares
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_expense_shares_sum();

-- Kiegyenlítések: amikor egy útitárs visszafizeti a tartozását.
-- from_participant fizetett to_participant-nak.
CREATE TABLE settlements (
  id                   uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id              uuid          NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  from_participant_id  uuid          NOT NULL,
  to_participant_id    uuid          NOT NULL,
  amount               numeric(12,2) NOT NULL CHECK (amount > 0),
  settled_on           date          NOT NULL DEFAULT current_date,
  note                 varchar(200),
  created_by           uuid          REFERENCES users (id) ON DELETE SET NULL,
  created_at           timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT settlements_distinct_parties CHECK (from_participant_id <> to_participant_id),
  CONSTRAINT settlements_from_fk FOREIGN KEY (trip_id, from_participant_id)
    REFERENCES trip_participants (trip_id, id) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT settlements_to_fk FOREIGN KEY (trip_id, to_participant_id)
    REFERENCES trip_participants (trip_id, id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX settlements_trip_idx ON settlements (trip_id, settled_on);

-- Csomaglista
CREATE TABLE packing_items (
  id          uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id     uuid         NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  label       varchar(100) NOT NULL,
  group_code  varchar(20)  NOT NULL DEFAULT 'other' REFERENCES packing_groups (code),
  is_packed   boolean      NOT NULL DEFAULT false,
  is_ai       boolean      NOT NULL DEFAULT false,    -- AI-javaslatból került a listára
  sort_order  smallint     NOT NULL DEFAULT 0,
  created_at  timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX packing_items_trip_idx ON packing_items (trip_id, group_code, sort_order);


-- =====================================================================
--  7. NÉZETEK
--     Az utazás státusza, hossza és elköltött összege származtatott adat,
--     ezért nem tároljuk, hanem lekérdezéskor számoljuk.
-- =====================================================================

CREATE VIEW trip_overview AS
SELECT
  t.*,
  (t.end_date - t.start_date + 1)                   AS day_count,
  CASE
    WHEN current_date < t.start_date THEN 'upcoming'
    WHEN current_date > t.end_date   THEN 'completed'
    ELSE 'ongoing'
  END                                               AS status,
  COALESCE(e.total_spent, 0)                        AS total_spent
FROM trips t
LEFT JOIN (
  SELECT trip_id, SUM(amount) AS total_spent
  FROM expenses
  GROUP BY trip_id
) e ON e.trip_id = t.id;

-- Egy felhasználó által elérhető utazások (saját + vele megosztott), a
-- jogosultsággal együtt. A backend minden lekérdezésnél ezen keresztül
-- ellenőrizheti a hozzáférést.
CREATE VIEW user_trip_access AS
SELECT p.user_id, p.trip_id, p.id AS participant_id, p.role
FROM trip_participants p
WHERE p.user_id IS NOT NULL
  AND p.accepted_at IS NOT NULL
  AND p.role <> 'guest';

-- Résztvevőnkénti egyenleg egy utazáson belül.
--   balance > 0: neki tartoznak a többiek
--   balance < 0: ő tartozik
-- balance = kifizetett − saját rész + általa adott kiegyenlítés − kapott kiegyenlítés
CREATE VIEW participant_balances AS
SELECT
  p.trip_id,
  p.id                              AS participant_id,
  p.display_name,
  COALESCE(paid.total, 0)           AS paid_total,
  COALESCE(owed.total, 0)           AS share_total,
  COALESCE(s_out.total, 0)          AS settled_out,
  COALESCE(s_in.total, 0)           AS settled_in,
  COALESCE(paid.total, 0) - COALESCE(owed.total, 0)
    + COALESCE(s_out.total, 0) - COALESCE(s_in.total, 0) AS balance
FROM trip_participants p
LEFT JOIN (SELECT paid_by, SUM(amount) AS total FROM expenses GROUP BY paid_by) paid
       ON paid.paid_by = p.id
LEFT JOIN (SELECT participant_id, SUM(share_amount) AS total FROM expense_shares GROUP BY participant_id) owed
       ON owed.participant_id = p.id
LEFT JOIN (SELECT from_participant_id, SUM(amount) AS total FROM settlements GROUP BY from_participant_id) s_out
       ON s_out.from_participant_id = p.id
LEFT JOIN (SELECT to_participant_id, SUM(amount) AS total FROM settlements GROUP BY to_participant_id) s_in
       ON s_in.to_participant_id = p.id;

-- Ki kinek mennyivel tartozik, páronként nettósítva.
-- Minden kiadásnál a nem fizető résztvevő a saját részével tartozik a
-- fizetőnek; a kiegyenlítés ezt csökkenti. Az A→B és B→A tartozások
-- kioltják egymást, így párosonként legfeljebb egy sor marad.
CREATE VIEW participant_debts AS
WITH raw AS (
  SELECT e.trip_id, s.participant_id AS debtor_id, e.paid_by AS creditor_id, s.share_amount AS amount
  FROM expense_shares s
  JOIN expenses e ON e.id = s.expense_id
  WHERE s.participant_id <> e.paid_by
  UNION ALL
  -- a kiegyenlítés olyan, mintha a kapó tartozna a fizetőnek
  SELECT trip_id, to_participant_id, from_participant_id, amount
  FROM settlements
),
net AS (
  SELECT
    trip_id,
    LEAST(debtor_id, creditor_id)    AS a_id,
    GREATEST(debtor_id, creditor_id) AS b_id,
    SUM(CASE WHEN debtor_id < creditor_id THEN amount ELSE -amount END) AS a_owes_b
  FROM raw
  GROUP BY trip_id, LEAST(debtor_id, creditor_id), GREATEST(debtor_id, creditor_id)
)
SELECT
  trip_id,
  CASE WHEN a_owes_b > 0 THEN a_id ELSE b_id END AS debtor_id,
  CASE WHEN a_owes_b > 0 THEN b_id ELSE a_id END AS creditor_id,
  abs(a_owes_b)                                  AS amount
FROM net
WHERE a_owes_b <> 0;

COMMIT;
