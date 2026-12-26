BEGIN;

-- További úti célok a Wikipédia szócikkeiből, fényképekkel a Wikimedia Commonsból.
-- A forrásfájlok, szerzők és licencek az alkalmazás fotókredit-oldalán szerepelnek.
INSERT INTO destinations (slug, name, country, image_ref, image_alt, latitude, longitude)
SELECT entry.slug, entry.name, entry.country, entry.image_ref, entry.image_alt, entry.latitude, entry.longitude
FROM (VALUES
    ('abu-simbel', 'Abu Szimbel', 'Egyiptom', 'https://upload.wikimedia.org/wikipedia/commons/b/b5/Ramsis%2C_Aswan_Governorate%2C_Egypt_-_panoramio.jpg', 'Az Abu Szimbel-i sziklatemplom homlokzata', 22.33694, 31.62556),
    ('alhambra', 'Alhambra', 'Spanyolország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Dawn_Charles_V_Palace_Alhambra_Granada_Andalusia_Spain.jpg/1280px-Dawn_Charles_V_Palace_Alhambra_Granada_Andalusia_Spain.jpg', 'V. Károly palotája a granadai Alhambrában', 37.17750, -3.59000),
    ('almaty', 'Almati', 'Kazahsztán', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Almaty_K%C3%B6k_T%C3%B6be.jpg/960px-Almaty_K%C3%B6k_T%C3%B6be.jpg', 'Almati látképe a Köktöbe dombról', 43.233, 76.950),
    ('alula', 'Al-Ula', 'Szaúd-Arábia', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Al_Ula_%286748577917%29.jpg/960px-Al_Ula_%286748577917%29.jpg', 'Al-Ula a környező sziklás hegyekkel', 26.6089, 37.9236),
    ('amritsar', 'Amritszár', 'India', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Golden_Temple_Amritsar_Gurudwara_%28cropped%29.jpg/960px-Golden_Temple_Amritsar_Gurudwara_%28cropped%29.jpg', 'Az amritszári Aranytemplom', 31.64, 74.86),
    ('annapurna', 'Annapurna', 'Nepál', 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/South_Face_of_Annapurna_I_%28Main%29.jpg/960px-South_Face_of_Annapurna_I_%28Main%29.jpg', 'Az Annapurna I déli oldala', 28.59611, 83.82028),
    ('aqaba', 'Akaba', 'Jordánia', 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/AQABA_2.png/960px-AQABA_2.png', 'Akaba – fénykép', 29.53194, 35.00556),
    ('arches-national-park', 'Arches Nemzeti Park', 'Amerikai Egyesült Államok', 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Delicate_arch_sunset.jpg/960px-Delicate_arch_sunset.jpg', 'A Delicate Arch sziklaív napnyugtakor', 38.72806, -109.54000),
    ('borobudur', 'Borobudur', 'Indonézia', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/Borobudur_in_the_Afternoon.jpg/960px-Borobudur_in_the_Afternoon.jpg', 'Borobudur buddhista templomegyüttese', -7.608, 110.204),
    ('canaima', 'Canaima Nemzeti Park', 'Venezuela', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Wadakapiapo_Yuruani_tepuy_2010.jpg/1280px-Wadakapiapo_Yuruani_tepuy_2010.jpg', 'Canaima Nemzeti Park – fénykép', 6.167, -62.500),
    ('chateau-de-chambord', 'Chambord-i kastély', 'Franciaország', 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Ch%C3%A2teau_de_Chambord%2C_fa%C3%A7ade_nord.jpg/960px-Ch%C3%A2teau_de_Chambord%2C_fa%C3%A7ade_nord.jpg', 'A Chambord-i kastély északi homlokzata', 47.61611, 1.51722),
    ('chengdu', 'Csengtu', 'Kína', 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/雪山下的成都市天际线_Chengdu_skyline_with_snow_capped_mountains.jpg/960px-雪山下的成都市天际线_Chengdu_skyline_with_snow_capped_mountains.jpg', 'Csengtu – fénykép', 30.66000, 104.06333),
    ('chichen-itza', 'Chichén Itzá', 'Mexikó', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Kukulcan%2C_Chich%C3%A9n_Itz%C3%A1.jpg/960px-Kukulcan%2C_Chich%C3%A9n_Itz%C3%A1.jpg', 'Kukulcán temploma Chichén Itzában', 20.68306, -88.56861),
    ('chillon', 'Chillon vára', 'Svájc', 'https://upload.wikimedia.org/wikipedia/commons/4/48/001_Chateau_de_Chillon_and_Dents_du_Midi_Photo_by_Giles_Laurent.jpg', 'Chillon vára a Genfi-tó partján', 46.41417, 6.92750),
    ('colombo', 'Colombo', 'Srí Lanka', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Colombo_city_skyline_at_night.png/960px-Colombo_city_skyline_at_night.png', 'Colombo esti városképe', 6.93444, 79.84278),
    ('corvin-castle', 'Vajdahunyadi vár', 'Románia', 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/34/Corvin_Castle%2C_Hunedoara_%28April_2026%29.jpg/960px-Corvin_Castle%2C_Hunedoara_%28April_2026%29.jpg', 'A Vajdahunyadi vár kívülről', 45.74917, 22.88833),
    ('dahab', 'Dahab', 'Egyiptom', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Dahab_panorama.jpg/960px-Dahab_panorama.jpg', 'Dahab – fénykép', 28.49306, 34.50472),
    ('dead-sea', 'Holt-tenger', 'Jordánia', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Dead_Sea_beach_00.JPG/960px-Dead_Sea_beach_00.JPG', 'A Holt-tenger partja', 31.500, 35.500),
    ('easter-island', 'Húsvét-sziget', 'Chile', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Moai_in_Ahu_Tongariki.jpg/960px-Moai_in_Ahu_Tongariki.jpg', 'Moai szobrok Ahu Tongarikinél', -27.12, -109.35),
    ('epidaurus', 'Epidaurosz', 'Görögország', 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/66/20190511_172_epidaure.jpg/960px-20190511_172_epidaure.jpg', 'Epidaurosz – fénykép', 37.59778, 23.07444),
    ('galapagos', 'Galápagos-szigetek', 'Ecuador', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Bartolom%C3%A9_Island_Pinnacle_Rock.jpg/960px-Bartolom%C3%A9_Island_Pinnacle_Rock.jpg', 'A Pinnacle Rock szikla a galápagosi Bartolomé-szigeten', -0.500, -90.500),
    ('geghard', 'Geghard kolostor', 'Örményország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7b/Monasterio_de_Geghard,_Armenia,_2016-10-02,_DD_63.jpg/960px-Monasterio_de_Geghard,_Armenia,_2016-10-02,_DD_63.jpg', 'Geghard kolostor – fénykép', 40.140425, 44.818511),
    ('giza', 'Gíza', 'Egyiptom', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/Pyramids_of_the_Giza_Necropolis.jpg/960px-Pyramids_of_the_Giza_Necropolis.jpg', 'A gízai piramisok', 29.97611, 31.13278),
    ('gobustan', 'Gobusztán Nemzeti Park', 'Azerbajdzsán', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Qobustan_giri%C5%9F_qayas%C4%B1_2026_%281%29.jpg/960px-Qobustan_giri%C5%9F_qayas%C4%B1_2026_%281%29.jpg', 'Gobusztán Nemzeti Park – fénykép', 40.12500, 49.37500),
    ('gran-canaria', 'Gran Canaria', 'Spanyolország', 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/A_view_of_the_landscape_surrounding_Roque_Nublo%2C_Gran_Canaria_%2852757923344%29.jpg/960px-A_view_of_the_landscape_surrounding_Roque_Nublo%2C_Gran_Canaria_%2852757923344%29.jpg', 'A Roque Nublo környéki hegyvidék Gran Canarián', 27.967, -15.600),
    ('great-barrier-reef', 'Nagy-korallzátony', 'Ausztrália', 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/The_Great_Barrier_Reef%2C_Australia.jpg/960px-The_Great_Barrier_Reef%2C_Australia.jpg', 'A Nagy-korallzátony műholdfelvételen', -16.4, 145.8),
    ('great-wall-of-china', 'Kínai nagy fal', 'Kína', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/1_Great_Wall_of_China.jpg/960px-1_Great_Wall_of_China.jpg', 'A kínai nagy fal Csin-san-ling szakasza', 40.43139, 116.56444),
    ('gros-morne', 'Gros Morne Nemzeti Park', 'Kanada', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Western_Brook_Pond_Newfoundland_Canada_DSC_6405.jpg/960px-Western_Brook_Pond_Newfoundland_Canada_DSC_6405.jpg', 'A Western Brook Pond a Gros Morne Nemzeti Parkban', 49.68944, -57.73806),
    ('hajduszoboszlo', 'Hajdúszoboszló', 'Magyarország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Badeanlage%2C_%27Hungarospa%27%2C_2025_Hajd%C3%BAszoboszl%C3%B3.jpg/330px-Badeanlage%2C_%27Hungarospa%27%2C_2025_Hajd%C3%BAszoboszl%C3%B3.jpg', 'A hajdúszoboszlói Hungarospa fürdő', 47.44361, 21.38944),
    ('hoi-an', 'Hội An', 'Vietnam', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Hoi_An_Ancient_Town.jpg/960px-Hoi_An_Ancient_Town.jpg', 'Hội An – fénykép', 15.8800, 108.3380),
    ('huangshan', 'Huangsan', 'Kína', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Huangshan_pic_4.jpg/960px-Huangshan_pic_4.jpg', 'Huangsan – fénykép', 30.12500, 118.16667),
    ('hurghada', 'Hurghada', 'Egyiptom', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Hurghada_Hotels_R03.jpg/500px-Hurghada_Hotels_R03.jpg', 'Hurghada – fénykép', 27.25778, 33.81167),
    ('jerash', 'Dzseras', 'Jordánia', 'https://upload.wikimedia.org/wikipedia/commons/5/51/Oval_Plaza_%28Forum_Romanum%2C_Gerasa_-_Jerash%2C_Jordan%29_-_%D8%B3%D8%A7%D8%AD%D8%A9_%D8%A7%D9%84%D9%86%D8%AF%D9%88%D8%A9%2C_%D8%AC%D8%B1%D8%B4.jpg', 'A dzserasi római fórum ovális tere', 32.28056, 35.89722),
    ('khao-sok', 'Khao Sok Nemzeti Park', 'Thaiföld', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d2/1022_KhaoSokNationalPark_2.jpg/960px-1022_KhaoSokNationalPark_2.jpg', 'Khao Sok Nemzeti Park – fénykép', 8.93667, 98.53028),
    ('kilimanjaro', 'Kilimandzsáró', 'Tanzánia', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/Mount_kilimanjaro.jpg/960px-Mount_kilimanjaro.jpg', 'Kilimandzsáró – fénykép', -3.07583, 37.35333),
    ('ko-tao', 'Ko Tao', 'Thaiföld', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Ban_Mae_Haad_Ko_Tao.jpg/960px-Ban_Mae_Haad_Ko_Tao.jpg', 'A Ban Mae Haad-öböl Ko Tao szigetén', 10.09000, 99.83806),
    ('kota-kinabalu', 'Kota Kinabalu', 'Malajzia', 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/Panoramic_view_of_Kota_Kinabalu_City.jpg/960px-Panoramic_view_of_Kota_Kinabalu_City.jpg', 'Kota Kinabalu – fénykép', 5.97500, 116.07250),
    ('male', 'Malé', 'Maldív-szigetek', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Mal%C3%A9.jpg/960px-Mal%C3%A9.jpg', 'Malé – fénykép', 4.17528, 73.50889),
    ('marsa-alam', 'Marsa Alam', 'Egyiptom', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Carnelia_Beach%2C_Marsa_Alam_%282232052889%29.jpg/960px-Carnelia_Beach%2C_Marsa_Alam_%282232052889%29.jpg', 'A Carnelia strand Marsa Alamnál', 25.067, 34.900),
    ('mecca', 'Mekka', 'Szaúd-Arábia', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Great_Mosque_of_Mecca1.jpg/330px-Great_Mosque_of_Mecca1.jpg', 'Mekka – fénykép', 21.42250, 39.82333),
    ('medina', 'Medina', 'Szaúd-Arábia', 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0e/Al-Masjid_An-Nabawi_%28Bird%27s_Eye_View%29.jpg/960px-Al-Masjid_An-Nabawi_%28Bird%27s_Eye_View%29.jpg', 'A Próféta mecsete Medinában felülnézetből', 24.47000, 39.61000),
    ('muscat', 'Maszkat', 'Omán', 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d8/N%C3%A1b%C5%99e%C5%BE%C3%AD_Matry.jpg/960px-N%C3%A1b%C5%99e%C5%BE%C3%AD_Matry.jpg', 'Mutrah tengerparti sétánya Maszkatban', 23.58889, 58.40833),
    ('nagoya', 'Nagoja', 'Japán', 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0c/Nagoya_Station_-_View_from_the_Main_Building_in_Nagoya_Campus_of_Aichi_University_2022-6-29.jpg/960px-Nagoya_Station_-_View_from_the_Main_Building_in_Nagoya_Campus_of_Aichi_University_2022-6-29.jpg', 'Nagoja – fénykép', 35.183, 136.900),
    ('nassau', 'Nassau', 'Bahama-szigetek', 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/88/Nassau%2C_Bahamas_aerial_view_%28cropped%29.jpg/960px-Nassau%2C_Bahamas_aerial_view_%28cropped%29.jpg', 'Nassau – fénykép', 25.07806, -77.33861),
    ('neuschwanstein', 'Neuschwanstein kastély', 'Németország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Aerial_image_of_Neuschwanstein_Castle_%28view_from_the_northwest%29.jpg/960px-Aerial_image_of_Neuschwanstein_Castle_%28view_from_the_northwest%29.jpg', 'A Neuschwanstein kastély légi felvételen', 47.55750, 10.74944),
    ('niagara-falls', 'Niagara-vízesés', 'Kanada', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Niagara_Falls%2C_Sept_2019.jpg/960px-Niagara_Falls%2C_Sept_2019.jpg', 'A Niagara három vízesése a kanadai oldalról', 43.0799, -79.0747),
    ('nizwa', 'Nizva', 'Omán', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Nizwa_%287%29.jpg/960px-Nizwa_%287%29.jpg', 'Nizva – fénykép', 22.933, 57.533),
    ('olbia', 'Olbia', 'Olaszország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/Aerial_view_of_Olbia.jpg/1280px-Aerial_view_of_Olbia.jpg', 'Olbia – fénykép', 40.917, 9.500),
    ('palawan', 'Palawan', 'Fülöp-szigetek', 'https://upload.wikimedia.org/wikipedia/commons/1/13/Kayangan_Lake%2C_Coron_-_Palawan.jpg', 'A Kayangan-tó a palawani Coron-szigeten', 10, 118.83),
    ('pannonhalma', 'Pannonhalmi Főapátság', 'Magyarország', 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9f/Nyalka%2C_pannonhalmi_f%C5%91ap%C3%A1ts%C3%A1g_l%C3%A1tk%C3%A9pe.jpg/960px-Nyalka%2C_pannonhalmi_f%C5%91ap%C3%A1ts%C3%A1g_l%C3%A1tk%C3%A9pe.jpg', 'A Pannonhalmi Főapátság látképe Nyalkáról', 47.55278, 17.76111),
    ('phi-phi-islands', 'Phi Phi-szigetek', 'Thaiföld', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Maya_beach_tropical_paradise%2C_Koh_Phi_Phi_Leh%2C_Thailand.jpg/960px-Maya_beach_tropical_paradise%2C_Koh_Phi_Phi_Leh%2C_Thailand.jpg', 'A Maya-öböl partja Phi Phi Le szigetén', 7.73333, 98.76667),
    ('positano', 'Positano', 'Olaszország', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Positano_2024.jpg/960px-Positano_2024.jpg', 'Positano házai a tengerpart fölött', 40.633, 14.483),
    ('riyadh', 'Rijád', 'Szaúd-Arábia', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/20/Riyadh_Skyline.jpg/960px-Riyadh_Skyline.jpg', 'Rijád – fénykép', 24.6383, 46.715),
    ('saimaa', 'Saimaa-tó', 'Finnország', 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fd/Lake_Saimaa_aerial.jpg/960px-Lake_Saimaa_aerial.jpg', 'Saimaa-tó – fénykép', 61.250, 28.250),
    ('salalah', 'Szalála', 'Omán', 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Dunst_Oman_scan0322_-_Burj_al_Nahda.jpg/960px-Dunst_Oman_scan0322_-_Burj_al_Nahda.jpg', 'Szalála – fénykép', 17.01972, 54.08972),
    ('salar-de-uyuni', 'Uyuni-sósivatag', 'Bolívia', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Salar_de_Uyuni-Bolivia.jpg/960px-Salar_de_Uyuni-Bolivia.jpg', 'Az Uyuni-sósivatag tája', -20.1337750, -67.4891333),
    ('san-juan', 'San Juan', 'Puerto Rico', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/San_Juan_Puerto_Rico_%2833519972611%29.jpg/330px-San_Juan_Puerto_Rico_%2833519972611%29.jpg', 'San Juan – fénykép', 18.40639, -66.06389),
    ('saqqara', 'Szakkara', 'Egyiptom', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Saqqara_pyramid_ver_2.jpg/960px-Saqqara_pyramid_ver_2.jpg', 'A szakkarai lépcsős piramis', 29.87111, 31.21639),
    ('seoraksan', 'Szorakszan Nemzeti Park', 'Dél-Korea', 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Seoraksan_National_Park_panorama_7.jpg/960px-Seoraksan_National_Park_panorama_7.jpg', 'Szorakszan Nemzeti Park – fénykép', 38.125, 128.416),
    ('skye', 'Skye-sziget', 'Egyesült Királyság', 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1e/Quiraing%2C_Isle_of_Skye%2C_Panorama.jpg/960px-Quiraing%2C_Isle_of_Skye%2C_Panorama.jpg', 'A Quiraing hegyvidéke a Skye-szigeten', 57.30, -6.35),
    ('stonehenge', 'Stonehenge', 'Egyesült Királyság', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/Stonehenge2007_07_30.jpg/960px-Stonehenge2007_07_30.jpg', 'Stonehenge kőköre', 51.17889, -1.82611),
    ('varadero', 'Varadero', 'Kuba', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Aerial_photo_of_Varadero_16.JPG/330px-Aerial_photo_of_Varadero_16.JPG', 'Varadero – fénykép', 23.13944, -81.28611),
    ('vatican-city', 'Vatikánváros', 'Vatikán', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Saint_Peter_Square%2C_Vatican_City%2C_Rome%2C_Italy.jpg/960px-Saint_Peter_Square%2C_Vatican_City%2C_Rome%2C_Italy.jpg', 'A Szent Péter tér a Vatikánban', 41.90250, 12.45250),
    ('victoria-falls', 'Viktória-vízesés', 'Zimbabwe', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Victoria_Falls_-_VicFalls3452.jpg/960px-Victoria_Falls_-_VicFalls3452.jpg', 'A Viktória-vízesés légi felvételen', -17.92444, 25.85667),
    ('white-cliffs-of-dover', 'Doveri fehér sziklák', 'Egyesült Királyság', 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/White_Cliffs_of_Dover_02.JPG/960px-White_Cliffs_of_Dover_02.JPG', 'Dover fehér sziklái', 51.10778, 1.27861)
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
