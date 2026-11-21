BEGIN;

INSERT INTO destinations (slug, name, country, tagline, best_season, image_ref, image_alt, latitude, longitude)
VALUES
  ('dolomites', 'Dolomitok', 'Olaszország', 'Sziklacsúcsok, hegyi tavak és téli panorámák', 'június–szeptember, december–március', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Tre_Cime_di_Lavaredo_in_winter_%282023%29.jpg/1280px-Tre_Cime_di_Lavaredo_in_winter_%282023%29.jpg', 'A Tre Cime di Lavaredo havas csúcsai a Dolomitokban', 46.6180, 12.3020),
  ('hallstatt', 'Hallstatt', 'Ausztria', 'Tóparti házak a Dachstein lábánál', 'május–szeptember', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Panoramic_view_of_Hallstatt_village_and_shoreline_from_lake.jpg/1280px-Panoramic_view_of_Hallstatt_village_and_shoreline_from_lake.jpg', 'Hallstatt tóparti házai és az őket övező hegyek', 47.5622, 13.6493),
  ('high-tatras', 'Magas-Tátra', 'Szlovákia', 'Hegyi tavak, fenyvesek és sziklás csúcsok', 'június–szeptember, december–március', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/High_Tatras_%28%C5%A0trbsk%C3%A9_pleso%29.JPG/1280px-High_Tatras_%28%C5%A0trbsk%C3%A9_pleso%29.JPG', 'A Csorba-tó és a Magas-Tátra hegycsúcsai', 49.1225, 20.0583),
  ('plitvice', 'Plitvicei-tavak', 'Horvátország', 'Türkiz tavak és vízesések erdei ösvényekkel', 'április–június, szeptember–október', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Waterfall_in_Plitvice_Lakes_National_Park._Croatia.jpg/1280px-Waterfall_in_Plitvice_Lakes_National_Park._Croatia.jpg', 'Vízesés a Plitvicei-tavak Nemzeti Parkban', 44.8800, 15.6160)
ON CONFLICT (slug) DO NOTHING;

WITH names(slug, name) AS (
  VALUES ('dolomites', 'dolomitok'), ('dolomites', 'dolomiti'), ('dolomites', 'dolomites'),
         ('hallstatt', 'hallstatt'), ('high-tatras', 'magas-tátra'), ('high-tatras', 'magas-tatra'),
         ('plitvice', 'plitvicei-tavak'), ('plitvice', 'plitvicei tavak'), ('plitvice', 'plitvice')
)
UPDATE trips t SET destination_id = d.id
FROM names n JOIN destinations d ON d.slug = n.slug
WHERE t.destination_id IS NULL
  AND lower(btrim(t.destination_name)) = n.name
  AND (NULLIF(btrim(t.country), '') IS NULL OR lower(btrim(t.country)) = lower(d.country));

COMMIT;
