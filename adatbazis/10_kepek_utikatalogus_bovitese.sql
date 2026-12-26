BEGIN;

-- További úti célok a Wikipédia szócikkeiből, fényképekkel a Wikimedia Commonsból.
-- A forrásfájlok, szerzők és licencek az alkalmazás fotókredit-oldalán szerepelnek.
INSERT INTO destinations (slug, name, country, image_ref, image_alt, latitude, longitude)
SELECT entry.slug, entry.name, entry.country, entry.image_ref, entry.image_alt, entry.latitude, entry.longitude
FROM (VALUES
    ('cegled', 'Cegléd', 'Magyarország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Cegled_Calvinist_great_church.jpg/960px-Cegled_Calvinist_great_church.jpg', 'Cegléd református nagytemploma', 47.17433, 19.80200),
    ('gmunden', 'Gmunden', 'Ausztria', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Gmunden_-_Ortsansicht.JPG/960px-Gmunden_-_Ortsansicht.JPG', 'Gmunden a Traunsee partján', 47.91806, 13.79944),
    ('humenne', 'Homonna', 'Szlovákia', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Humenn%C3%A9%2C_centrum_m%C4%9Bsta.jpg/960px-Humenn%C3%A9%2C_centrum_m%C4%9Bsta.jpg', 'Homonna városközpontja', 48.935833, 21.906667),
    ('kamnik', 'Kamnik', 'Szlovénia', 'https://upload.wikimedia.org/wikipedia/commons/f/fc/Kamnik_002_%286805804681%29.jpg', 'Kamnik – fénykép', 46.2257472, 14.6119833),
    ('klodzko', 'Kłodzko', 'Lengyelország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/2024_Szko%C5%82a_Podstawowa_Nr_1_w_K%C5%82odzku_%2813%29.jpg/960px-2024_Szko%C5%82a_Podstawowa_Nr_1_w_K%C5%82odzku_%2813%29.jpg', 'A kłodzkói 1. számú általános iskola épülete', 50.4386, 16.655),
    ('knin', 'Knin', 'Horvátország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/City_of_Knin.jpg/960px-City_of_Knin.jpg', 'Knin látképe', 44.04, 16.20),
    ('kratovo', 'Kratovo', 'Észak-Macedónia', 'https://upload.wikimedia.org/wikipedia/commons/b/b7/Kratovo-panorama.jpg', 'Kratovo panorámája', 42.067, 22.183),
    ('legnica', 'Legnica', 'Lengyelország', 'https://upload.wikimedia.org/wikipedia/commons/5/5a/Legnica_-_Stary_Ratusz_na_legnickim_rynku_%28cropped%29.jpg', 'A régi városháza Legnica főterén', 51.20833, 16.16028),
    ('osijek', 'Eszék', 'Horvátország', 'https://upload.wikimedia.org/wikipedia/commons/4/44/IMG_0919_Z-1252.jpg', 'Eszék – fénykép', 45.551, 18.694),
    ('prachatice', 'Prachatice', 'Csehország', 'https://upload.wikimedia.org/wikipedia/commons/c/c5/Town_hall_in_Prachatice_in_2011_%283%29.JPG', 'Prachatice városháza', 49.01306, 13.99750),
    ('primosten', 'Primošten', 'Horvátország', 'https://upload.wikimedia.org/wikipedia/commons/d/df/Aerial_image_of_Primo%C5%A1ten_%28view_from_the_southeast%29.jpg', 'Primošten félszigete felülnézetből', 43.58750, 15.92639),
    ('ptuj', 'Ptuj', 'Szlovénia', 'https://upload.wikimedia.org/wikipedia/commons/0/09/View_of_Ptuj_Castle_01.jpg', 'A ptuj-i vár látképe', 46.41944, 15.86944),
    ('rovigo', 'Rovigo', 'Olaszország', 'https://upload.wikimedia.org/wikipedia/commons/7/7f/Piazza_vittorio_emanuele_rovigo.jpg', 'A Piazza Vittorio Emanuele Rovigóban', 45.07028, 11.79056),
    ('ruzomberok', 'Rózsahegy', 'Szlovákia', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Radnica_Ru%C5%BEomberok.jpg/500px-Radnica_Ru%C5%BEomberok.jpg', 'A rózsahegyi városháza', 49.078611, 19.308333),
    ('steyr', 'Steyr', 'Ausztria', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Blick_ueber_die_Steyrer_Altstadt.jpg/500px-Blick_ueber_die_Steyrer_Altstadt.jpg', 'Steyr óvárosának látképe', 48.033, 14.417),
    ('trnava', 'Nagyszombat', 'Szlovákia', 'https://upload.wikimedia.org/wikipedia/commons/9/9b/Troji%C4%8Dn%C3%A9_n%C3%A1mestie.jpg', 'A nagyszombati Szentháromság tér', 48.37750, 17.58833),
    ('vrsac', 'Versec', 'Szerbia', 'https://upload.wikimedia.org/wikipedia/commons/c/cd/Panorama_of_Vr%C5%A1ac.jpg', 'Versec panorámája', 45.116886, 21.300706),
    ('zamosc', 'Zamość', 'Lengyelország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Zamojski_ratusz_2.jpg/500px-Zamojski_ratusz_2.jpg', 'A zamośći városháza', 50.71667, 23.25278)
) AS entry(slug, name, country, image_ref, image_alt, latitude, longitude)
WHERE NOT EXISTS (
  SELECT 1 FROM destinations d
  WHERE lower(btrim(d.name)) = lower(entry.name) AND lower(btrim(d.country)) = lower(entry.country)
)
ON CONFLICT (slug) DO NOTHING;

WITH unique_matches AS (
  SELECT t.id AS trip_id, (array_agg(d.id))[1] AS destination_id
  FROM trips t
  JOIN destinations d ON lower(btrim(t.destination_name)) = lower(btrim(d.name))
     AND (NULLIF(btrim(t.country), '') IS NULL OR lower(btrim(t.country)) = lower(btrim(d.country)))
  WHERE t.destination_id IS NULL AND NULLIF(btrim(d.image_ref), '') IS NOT NULL
  GROUP BY t.id
  HAVING count(*) = 1
)
UPDATE trips t SET destination_id = m.destination_id
FROM unique_matches m
WHERE t.id = m.trip_id AND t.destination_id IS NULL;

COMMIT;
