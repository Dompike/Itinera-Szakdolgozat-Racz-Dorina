-- =====================================================================
--  Itinera – törzsadatok (kódlisták)
--  Forrás: a mockup/script.js konstansai. A 01_schema.sql után futtatandó.
-- =====================================================================

BEGIN;

INSERT INTO currencies (code, name, symbol, decimals) VALUES
  ('HUF', 'Forint',           'Ft',  0),
  ('EUR', 'Euró',             '€',   2),
  ('USD', 'Amerikai dollár',  '$',   2),
  ('GBP', 'Angol font',       '£',   2),
  ('CHF', 'Svájci frank',     'CHF', 2);

-- Tájékoztató, rögzített árfolyamok (mockup: RATES_TO_HUF)
INSERT INTO exchange_rates (currency_code, valid_from, rate_to_huf) VALUES
  ('HUF', '2026-01-01',   1),
  ('EUR', '2026-01-01', 395),
  ('USD', '2026-01-01', 365),
  ('GBP', '2026-01-01', 465),
  ('CHF', '2026-01-01', 420);

INSERT INTO trip_types (code, label) VALUES
  ('city',     'Városlátogatás'),
  ('culture',  'Kulturális körút'),
  ('beach',    'Tengerparti pihenés'),
  ('nature',   'Természet és túrázás'),
  ('food',     'Gasztronómiai utazás'),
  ('romantic', 'Romantikus kiruccanás'),
  ('family',   'Családi nyaralás'),
  ('business', 'Üzleti út');

INSERT INTO activity_categories (code, label, icon) VALUES
  ('sight',     'Látnivaló',        'camera'),
  ('culture',   'Múzeum, kultúra',  'landmark'),
  ('food',      'Étkezés',          'utensils'),
  ('rest',      'Pihenés',          'coffee'),
  ('transport', 'Közlekedés',       'train'),
  ('nature',    'Természet',        'leaf'),
  ('shopping',  'Vásárlás',         'bag');

INSERT INTO expense_categories (code, label, icon) VALUES
  ('stay',      'Szállás',               'bed'),
  ('transport', 'Közlekedés',            'plane'),
  ('food',      'Étkezés',               'utensils'),
  ('tickets',   'Programok és belépők',  'ticket'),
  ('shopping',  'Vásárlás',              'bag'),
  ('other',     'Egyéb',                 'wallet');

INSERT INTO transport_types (code, label, icon) VALUES
  ('flight', 'Repülő',           'plane'),
  ('train',  'Vonat',            'train'),
  ('bus',    'Busz',             'bus'),
  ('car',    'Autó',             'car'),
  ('ferry',  'Komp, hajó',       'ship'),
  ('local',  'Tömegközlekedés',  'bus');

INSERT INTO packing_groups (code, label, sort_order) VALUES
  ('docs',       'Dokumentumok',            1),
  ('clothes',    'Ruházat',                 2),
  ('toiletries', 'Tisztálkodás, egészség',  3),
  ('tech',       'Elektronika',             4),
  ('other',      'Egyéb',                   5);

INSERT INTO travel_styles (code, label) VALUES
  ('relax',     'Pihenős'),
  ('culture',   'Kulturális'),
  ('food',      'Gasztronómiai'),
  ('adventure', 'Kalandos'),
  ('romantic',  'Romantikus');

INSERT INTO paces (code, label, description) VALUES
  ('relaxed',  'Laza',              'Napi 2–3 program, sok szabadidő'),
  ('balanced', 'Kiegyensúlyozott',  'Napi 3–4 program, szünetekkel'),
  ('intense',  'Intenzív',          'Napi 5–6 program, korai kezdés');

INSERT INTO interests (code, label) VALUES
  ('history',      'Történelem'),
  ('art',          'Múzeumok, művészet'),
  ('food',         'Gasztronómia'),
  ('hidden',       'Kevésbé turistás helyek'),
  ('architecture', 'Építészet'),
  ('nature',       'Természet, túrázás'),
  ('beach',        'Tengerpart'),
  ('shopping',     'Vásárlás'),
  ('nightlife',    'Éjszakai élet'),
  ('photo',        'Fotózás');

COMMIT;
