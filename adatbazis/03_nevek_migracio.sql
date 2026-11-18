BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS first_name varchar(30),
  ADD COLUMN IF NOT EXISTS last_name varchar(30);

UPDATE users
SET
  first_name = CASE
    WHEN position(' ' in btrim(full_name)) > 0
      THEN btrim(substr(full_name, position(' ' in btrim(full_name)) + 1))
    ELSE btrim(full_name)
  END,
  last_name = CASE
    WHEN position(' ' in btrim(full_name)) > 0
      THEN btrim(substr(full_name, 1, position(' ' in btrim(full_name)) - 1))
    ELSE NULL
  END
WHERE first_name IS NULL OR last_name IS NULL;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id            uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash    char(64)     NOT NULL UNIQUE,
  expires_at    timestamptz NOT NULL,
  remember_me   boolean      NOT NULL DEFAULT false,
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  CONSTRAINT refresh_tokens_expiry_ok CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS refresh_tokens_user_idx ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS refresh_tokens_active_idx ON refresh_tokens (user_id, expires_at)
  WHERE revoked_at IS NULL;

INSERT INTO destinations (slug, name, country, tagline, best_season, avg_daily_cost, cost_currency, image_ref, image_alt)
VALUES
  ('amalfi', 'Amalfi-part', 'Olaszország', 'Citromligetek, panorámautak, kristálytiszta víz', 'május–június, szeptember', 140, 'EUR', 'https://images.unsplash.com/photo-1612698093158-e07ac200d44e', 'Amalfi-parti panoráma'),
  ('lisbon', 'Lisszabon', 'Portugália', 'Villamosok, fado és pastel de nata', 'március–június, szeptember–október', 110, 'EUR', 'https://images.unsplash.com/photo-1585208798174-6cedd86e019a', 'Lisszaboni utcai kép'),
  ('santorini', 'Szantorini', 'Görögország', 'Kalderapanoráma és vulkanikus strandok', 'május–október', 160, 'EUR', 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff', 'Szantorini Oia'),
  ('swiss-alps', 'Svájci Alpok', 'Svájc', 'Gleccserek, panorámavasutak, túraösvények', 'július–szeptember, december–március', 230, 'EUR', 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4', 'Svájci alpesi táj'),
  ('rome', 'Róma', 'Olaszország', 'Ókori romok, római tészta, esti piazzák', 'április–június, szeptember–október', 140, 'EUR', 'https://images.unsplash.com/photo-1552832230-c0197dd311b5', 'A Colosseum alkonyatkor'),
  ('paris', 'Párizs', 'Franciaország', 'Múzeumok, bisztrók, szajnai séták', 'április–június, szeptember', 170, 'EUR', 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34', 'Az Eiffel-torony'),
  ('barcelona', 'Barcelona', 'Spanyolország', 'Gaudí, tapas és tengerpart', 'május–június, szeptember', 130, 'EUR', 'https://images.unsplash.com/photo-1583422409516-2895a77efded', 'Barcelona látképe')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  country = EXCLUDED.country,
  tagline = EXCLUDED.tagline,
  best_season = EXCLUDED.best_season,
  avg_daily_cost = EXCLUDED.avg_daily_cost,
  cost_currency = EXCLUDED.cost_currency,
  image_ref = EXCLUDED.image_ref,
  image_alt = EXCLUDED.image_alt;

COMMIT;
