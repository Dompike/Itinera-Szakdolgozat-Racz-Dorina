# Itinera – adatbázisterv

> Állapot: **2. vázlat** (2026. november). A séma a [mockup](../mockup/) adatszerkezetéből indul ki: a prototípus jelenleg a böngésző `localStorage`-ában tárolja az adatokat, ezt váltja ki a relációs adatbázis. A második vázlat óta a séma kezeli a költségek megosztását az útitársak között.

## Fájlok

| Fájl | Tartalom |
| --- | --- |
| [01_schema.sql](01_schema.sql) | Táblák, megszorítások, indexek, triggerek, nézetek |
| [02_torzsadatok.sql](02_torzsadatok.sql) | Kódlisták (pénznemek, kategóriák, típusok stb.) |
| [03_nevek_migracio.sql](03_nevek_migracio.sql) | Meglévő felhasználókhoz a keresztnév és vezetéknév oszlopainak, valamint a refresh-token táblának biztonságos pótlása |
| [08_katalogus_bovites_migracio.sql](08_katalogus_bovites_migracio.sql) | Négy fényképes úti cél felvétele és a hozzájuk tartozó korábbi utazások összekapcsolása |
| [09_utikatalogus_migracio.sql](09_utikatalogus_migracio.sql) | A képes úti célkatalógus bővítése, a korábbi utazások egyértelmű egyezéseinek összekapcsolása |
| [10_kepek_utikatalogus_bovitese.sql](10_kepek_utikatalogus_bovitese.sql) | További úti célok ellenőrzött Wikimedia Commons-fotókkal |
| [11_nepszeru_uticelok_migracio.sql](11_nepszeru_uticelok_migracio.sql) | Népszerű nemzetközi úti célok, természeti és kulturális látnivalók fényképekkel |
| [teszt/](teszt/) | Automatikus sématesztek beágyazott PostgreSQL-lel (PGlite) |
| *03_mintaadatok.sql* | *később: a mockup mintautazásai (Róma, Párizs, Barcelona…)* |

Futtatás egy üres adatbázison:

```bash
createdb itinera
psql -d itinera -f 01_schema.sql
psql -d itinera -f 02_torzsadatok.sql
```

A tesztekhez nem kell PostgreSQL-szerver, csak Node.js:

```bash
cd teszt
npm install
npm test
```

A tesztek ellenőrzik a megszorításokat (pl. hogy a részek összege megegyezik-e a kiadással, és hogy más utazás résztvevője nem lehet-e fizető), a kaszkádolt törlést, valamint az egyenleg- és tartozásnézetek számításait.

A tesztkészlet ezen felül ellenőrzi a refresh tokenek lejáratát, egyediségét és
visszavonását, a fordított utazási és szállásdátumokat, a programok érvényes
napját, a dátumrövidítéskor történő áthelyezést, a koordináták tartományát,
valamint a hibás költségtranzakciók visszagörgetését.

**Adatbázis-kezelő:** PostgreSQL 16+ (a 18-as verzión is fut). Indok: nyílt forráskódú és ingyenes, szigorú megszorítás-kezelést nyújt (`CHECK`, részleges egyedi index, késleltetett ellenőrzés), és natívan ismeri a `uuid` és a `jsonb` típust. Ez utóbbi az AI-válaszok tárolásához hasznos.

## Egyed-kapcsolat diagram

```mermaid
erDiagram
    users ||--o{ trips : "tulajdonosa"
    users ||--o{ user_interests : ""
    interests ||--o{ user_interests : ""
    users ||--o{ favorite_destinations : "bakancslista"
    destinations ||--o{ favorite_destinations : ""
    users ||--o{ favorite_trips : "kedvenc"
    trips ||--o{ favorite_trips : ""
    users |o--o{ trip_participants : "fiókja"
    trips ||--|{ trip_participants : "résztvevők"
    users ||--o{ ai_generations : "kér"
    ai_generations |o--o| trips : "ebből készült"
    destinations |o--o{ trips : "úti cél"
    users ||--o{ password_reset_tokens : ""

    trips ||--o{ trip_days : "napcímek"
    trips ||--o{ activities : "programok"
    trips ||--o{ stays : "szállások"
    trips ||--o{ transports : "közlekedés"
    trips ||--o{ expenses : "kiadások"
    trips ||--o{ settlements : "kiegyenlítések"
    trips ||--o{ packing_items : "csomaglista"
    stays |o--o{ expenses : "forrása"
    transports |o--o{ expenses : "forrása"

    trip_participants ||--o{ expenses : "fizette"
    expenses ||--|{ expense_shares : "megosztás"
    trip_participants ||--o{ expense_shares : "része"
    trip_participants ||--o{ settlements : "fizet / kap"

    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar first_name
        varchar last_name
        varchar full_name
        char default_currency FK
        varchar travel_style FK
        varchar pace FK
        varchar theme
        boolean notify_reminders
        timestamptz terms_accepted_at
    }
    trips {
        uuid id PK
        uuid owner_id FK
        varchar name
        varchar destination_name
        uuid destination_id FK
        varchar trip_type FK
        date start_date
        date end_date
        smallint travelers
        numeric budget
        char currency FK
        varchar source
        uuid ai_generation_id FK
        varchar share_token UK
    }
    trip_participants {
        uuid id PK
        uuid trip_id FK
        uuid user_id FK
        varchar display_name
        varchar invited_email
        varchar role
        timestamptz accepted_at
    }
    expenses {
        uuid id PK
        uuid trip_id FK
        varchar title
        varchar category FK
        numeric amount
        date expense_date
        uuid paid_by FK
        varchar split_method
        uuid stay_id FK
        uuid transport_id FK
    }
    expense_shares {
        uuid expense_id PK,FK
        uuid participant_id PK,FK
        uuid trip_id FK
        numeric share_amount
    }
    settlements {
        uuid id PK
        uuid trip_id FK
        uuid from_participant_id FK
        uuid to_participant_id FK
        numeric amount
        date settled_on
    }
    activities {
        uuid id PK
        uuid trip_id FK
        smallint day_number
        time start_time
        smallint duration_min
        varchar title
        varchar location
        varchar category FK
        numeric cost
        boolean is_ai
    }
    stays {
        uuid id PK
        uuid trip_id FK
        varchar name
        date check_in
        date check_out
        varchar booking_ref
        numeric price
    }
    transports {
        uuid id PK
        uuid trip_id FK
        varchar transport_type FK
        varchar scope
        varchar from_place
        varchar to_place
        timestamp depart_at
        timestamp arrive_at
        numeric cost
    }
    packing_items {
        uuid id PK
        uuid trip_id FK
        varchar label
        varchar group_code FK
        boolean is_packed
        boolean is_ai
    }
    trip_days {
        uuid trip_id PK,FK
        smallint day_number PK
        varchar title
    }
    destinations {
        uuid id PK
        varchar slug UK
        varchar name
        varchar country
        numeric avg_daily_cost
    }
    ai_generations {
        uuid id PK
        uuid user_id FK
        varchar prompt
        jsonb request_params
        jsonb response
        varchar status
    }
```

A kódlista-táblák (`currencies`, `exchange_rates`, `trip_types`, `activity_categories`, `expense_categories`, `transport_types`, `packing_groups`, `travel_styles`, `paces`, `interests`) az áttekinthetőség kedvéért nem szerepelnek a diagramon.

## Táblák röviden

**Felhasználók és azonosítás**
- `users`: fiók, profiladatok, utazási preferenciák, megjelenés és értesítési beállítások (a mockup Profil oldala).
- `user_interests`: a felhasználó érdeklődési körei (N:M kapcsolat az `interests` kódlistával).
- `password_reset_tokens`: az „Új jelszó kérése” folyamat egyszer használható, lejáró tokenjei.
- `refresh_tokens`: az „Emlékezz rám” funkcióhoz használt, visszavonható tokenek hash-e és lejárata.

**Utazások és résztvevők**
- `trips`: az utazás alapadatai (utazásűrlap), a megjegyzések, a forrás (saját vagy AI) és a megosztási link tokenje.
- `trip_participants`: az utazás résztvevői, köztük a tulajdonos, a meghívott útitársak és a fiók nélküli vendégek.
- `favorite_trips`: a „Kedvenc utazásaim” lista.
- `trip_days`: a napok opcionális címe (pl. „2. nap – Ókori Róma”).

**Az utazás elemei**
- `activities`: a napi útiterv programjai.
- `stays`: a szállások.
- `transports`: a közlekedés, odajutás vagy helyi szakasz.
- `packing_items`: a csomaglista.

**Költségek és megosztásuk**
- `expenses`: a kiadások, mindegyiknél rögzítve, ki fizette és hogyan oszlik meg.
- `expense_shares`: ki mennyit visel az egyes kiadásokból.
- `settlements`: kiegyenlítések, vagyis amikor egy útitárs visszafizeti a tartozását.

**Inspiráció és AI**
- `destinations`: az úti cél katalógus (mockup: `DESTINATIONS`).
- `favorite_destinations`: a bakancslista.
- `ai_generations`: az AI-útitervgenerálás naplója (kérés, válasz, modell, tokenszám).

**Nézetek**
- `trip_overview`: az utazás a származtatott adatokkal együtt (napok száma, státusz, elköltött összeg).
- `user_trip_access`: ki melyik utazáshoz milyen joggal fér hozzá.
- `participant_balances`: résztvevőnkénti egyenleg (mennyit fizetett, mennyi a része, mennyit egyenlített ki).
- `participant_debts`: ki kinek mennyivel tartozik, páronként nettósítva.

## Költségmegosztás

A modell a népszerű költségmegosztó alkalmazások logikáját követi.

1. **Ki vesz részt?** A `trip_participants` tábla minden olyan személyt tartalmaz, aki fizethet vagy viselhet költséget. Ez a tulajdonos, a meghívott útitársak (szerkesztő vagy megtekintő joggal) és a `guest` szerepkörű vendégek, akiknek nincs fiókjuk. Ha például egy 4 fős utazás egyik tagja nem regisztrált, név szerint hozzáadható, és a költségekben ugyanúgy szerepel. A hozzáférési jog és a költségviselés független egymástól: a csak megtekintő útitárs is fizethet és tartozhat.
2. **Ki fizette?** Minden kiadásnak pontosan egy fizetője van (`expenses.paid_by`).
3. **Hogyan oszlik meg?** Az `expense_shares` tábla tárolja, kinek mennyi a része. Két elosztási mód van (`split_method`):
   - `equal`: egyenlően a kiválasztott résztvevők között, például felezve. A részeket a backend számolja ki. A kerekítésből adódó maradékot (pl. 100 € / 3 = 33,33 + 33,33 + 33,34) az egyik résztvevő kapja.
   - `exact`: egyedi összegek résztvevőnként (pl. 70 € + 30 €).
   A felület mindkét esetben tárolt összegekkel dolgozik, így a lekérdezéseknek nem kell újraszámolniuk a felosztást.
4. **Ki mennyivel tartozik?**
   - Egyenleg (`participant_balances`): `kifizetett − saját rész + adott kiegyenlítés − kapott kiegyenlítés`. A pozitív egyenlegű résztvevőnek tartoznak, a negatív egyenlegű tartozik. Egy utazáson belül az egyenlegek összege mindig 0.
   - Páronkénti tartozás (`participant_debts`): minden kiadásnál a nem fizető résztvevő a saját részével tartozik a fizetőnek. Az ellentétes irányú tartozások kioltják egymást.
5. **Kiegyenlítés:** a visszafizetés egy `settlements` sor (ki, kinek, mennyit, mikor), ami csökkenti a tartozást.

Példa (a tesztek is ezt ellenőrzik): Dorina kifizet egy 120 €-s vacsorát, amit négyfelé osztanak. Lilla kifizet 100 € belépőt, amiből Dorina része 70 €, Lilláé 30 €. Az egyenlegek: Dorina +20, Lilla +40, Márk −30, Kata −30. A tartozások: Dorina tartozik Lillának 40-nel, Márk és Kata pedig Dorinának 30-30-cal.

## Tervezési döntések

1. **UUID elsődleges kulcsok.** Az azonosítók megjelennek az URL-ben (`#/trips/:id`). Az egymás utáni egész számokból kitalálható lenne a többi felhasználó utazásának azonosítója, a UUID-ból nem. A kliens is generálhat azonosítót, ami később az offline működéshez jól jöhet.
2. **Kódlista-táblák ENUM helyett.** A kategóriák, típusok és pénznemek külön táblában vannak, a rövid kód (pl. `'food'`) az elsődleges kulcs. Így új érték migráció nélkül, egy `INSERT`-tel felvehető, a címke és az ikon is tárolható, és a külső kulcsok olvashatók maradnak. A néhány értékű, ritkán változó mezők (`role`, `scope`, `source`, `theme`, `split_method`) egyszerű `CHECK` megszorítást kaptak.
3. **Az utazás státusza nem tárolt adat.** A közelgő, folyamatban lévő és befejezett státusz a dátumokból és a mai napból adódik. Ha eltárolnánk, naponta frissíteni kellene. A `trip_overview` nézet számolja ki a napok számával és az elköltött összeggel együtt. Ugyanezért az egyenlegeket és a tartozásokat sem tároljuk, hanem nézetek számolják.
4. **A programok a nap sorszámára hivatkoznak** (`day_number`), nem dátumra. Ha az utazás eltolódik, a napi beosztás megmarad, ahogy a mockupban is. A napok címe külön táblában van (`trip_days`), és csak a címmel rendelkező napokhoz tartozik sor.
5. **Összegek az utazás pénznemében.** Programköltség, szállásár, jegyár, kiadás és kiegyenlítés egyaránt a `trips.currency` pénznemében értendő, így a költségmegosztásban nem kell pénzt váltani. A több utazást összesítő nézetek (pl. a „Költségvetés röviden” panel) az `exchange_rates` tábla alapján váltanak át a felhasználó alapértelmezett pénznemére. A pénzösszegek típusa `numeric(12,2)`, mert a lebegőpontos szám kerekítési hibát okozna.
6. **A közlekedés időpontjai időzóna nélküliek** (`timestamp`). A jegyeken helyi idő szerepel (BUD 09:35 → FCO 11:30), a felhasználó is így viszi be. Ha időzónával tárolnánk, a megjelenítéskor mindkét helyszín időzónáját ismerni kellene. A rendszeridőpontok (`created_at` stb.) viszont `timestamptz` típusúak.
7. **Egy tábla a résztvevőknek.** A hozzáférés és a költségmegosztás ugyanazokra a személyekre vonatkozik, ezért egy táblában vannak (`trip_participants`). Egy személy egy sor, akár van fiókja, akár nincs. A meghívott még nem feltétlenül regisztrált, ezért a `user_id` csak elfogadáskor töltődik ki, addig az `invited_email` azonosítja. A tulajdonos a `trips.owner_id` mezőben is szerepel, mert így a fióktörlés kaszkádolhat. A tulajdonos résztvevői sorát a `trips_add_owner` trigger hozza létre, egy részleges egyedi index pedig biztosítja, hogy utazásonként legfeljebb egy tulajdonos legyen.
8. **Résztvevő csak a saját utazásában szerepelhet.** A kiadás fizetője, a részek és a kiegyenlítések összetett külső kulccsal (`trip_id, participant_id`) hivatkoznak a résztvevőre. Így az adatbázis szintjén kizárt, hogy egy kiadást egy másik utazás résztvevője fizessen. Ezek a kulcsok késleltetettek (`DEFERRABLE INITIALLY DEFERRED`), különben az utazás törlésekor a kaszkád sorrendjétől függően hibát dobnának.
9. **A részek összege mindig egyenlő a kiadás összegével.** Ez táblák közötti feltétel, ezért `CHECK` helyett késleltetett constraint trigger ellenőrzi a tranzakció végén. Így a kiadás és a részei egy tranzakcióban, tetszőleges sorrendben menthetők. Ha valaki módosítja az összeget, de a részeket nem igazítja hozzá, a mentés hibával elutasul.
10. **A pénzügyi adatok megmaradnak.** Kiadással rendelkező résztvevő nem törölhető. Fióktörléskor a résztvevő `user_id` mezője `NULL` lesz, de a neve megmarad, így a többiek elszámolása nem sérül.
11. **A kedvenc jelölés felhasználónként tárolódik.** A mockupban ez az utazás egy mezője (`favorite`), de egy megosztott utazás az egyik útitársnak kedvence lehet, a másiknak nem. Ezért kapcsolótábla lett belőle (`favorite_trips`).
12. **A kiadások forrása visszakövethető.** Szállás vagy közlekedés felvételekor a mockup felkínálja, hogy az ár bekerüljön a kiadások közé. Az így keletkezett kiadás a `stay_id` vagy a `transport_id` mezőben hivatkozik a forrására, egyszerre legfeljebb egyre. Ha a forrást töröljük, a kiadás megmarad, mert a pénzt már kifizették. Ilyenkor a backend alapértelmezésként azt a résztvevőt teszi meg fizetőnek, aki a tételt felvette, és a résztvevők között egyenlően osztja szét a költséget.
13. **Az AI-adatok `jsonb`-ben.** A generálási kérés paramétereit és a modell válaszát pillanatképként, egyben tároljuk. Ezekre nem kell relációs lekérdezést futtatni, a szerkezetük pedig a promptok fejlesztésével változhat. Mentéskor a válaszból rendes `activities` sorok jönnek létre (`is_ai = true`), a `trips.ai_generation_id` pedig visszamutat a forrásra. Az adatkezelési tájékoztatónak megfelelően a `request_params` nem tartalmaz személyes azonosító adatot.
14. **Kaszkádolt törlés.** Utazás törlésekor minden eleme törlődik. Fiók törlésekor a felhasználó saját utazásai és személyes adatai törlődnek (GDPR). A más utazásaiban általa létrehozott elemeknél a `created_by` mező `NULL` lesz.
15. **Kis- és nagybetűtől független e-mail-cím.** A `lower(email)` kifejezésen egyedi index van, így az `Anna@pelda.hu` és az `anna@pelda.hu` nem regisztrálható kétszer.
16. **Nincs változásnapló.** Az utazások módosításainak történetét nem tároljuk.

## Megfeleltetés a mockuppal

| Mockup (`localStorage`) | Adatbázis |
| --- | --- |
| `state.accounts[]` + `state.profile` | `users`, `user_interests` |
| `profile.notifications.{reminders,budget,shared,newsletter}` | `users.notify_*` |
| `state.trips[]` | `trips` |
| `trip.destKey` | `trips.destination_id` → `destinations.slug` |
| `trip.favorite` | `favorite_trips` (felhasználónként) |
| `trip.dayTitles{}` | `trip_days` |
| `trip.activities[]` (`day`, `time`, `duration`, `order`) | `activities` (`day_number`, `start_time`, `duration_min`, `sort_order`) |
| `trip.stays[]` (`checkIn`, `checkOut`, `ref`) | `stays` (`check_in`, `check_out`, `booking_ref`) |
| `trip.transports[]` (`from`, `to`, `depart`, `arrive`) | `transports` (`from_place`, `to_place`, `depart_at`, `arrive_at`) |
| `trip.expenses[]` | `expenses` + `expense_shares` (új: fizető és megosztás) |
| *nincs a mockupban* | `settlements`, `participant_balances`, `participant_debts` |
| `trip.packing[]` (`group`, `done`, `ai`) | `packing_items` (`group_code`, `is_packed`, `is_ai`) |
| `trip.shared[]` (`name`, `email`, `role`) | `trip_participants` |
| `state.favorites[]` | `favorite_destinations` |
| `ui.genDraft` (generált, még nem mentett terv) | `ai_generations` |
| konstansok (`TRIP_TYPES`, `CURRENCIES`, `RATES_TO_HUF` …) | kódlista-táblák, `exchange_rates` |
| `tripStatus()`, `tripSpent()`, `tripDayCount()` | `trip_overview` nézet |

A mockupban még nincs felület a költségmegosztáshoz (fizető kiválasztása, elosztás, egyenlegek). Ezt a Költségvetés fülön kell majd megtervezni.

## Döntések és nyitott kérdések

Az első megvalósítási döntések 2026 novemberében rögzítve:

- **Hitelesítés:** rövid élettartamú access JWT és adatbázisban tárolt, csak hash formában elmentett refresh token készül. Az „Emlékezz rám” opció a refresh token lejárati idejét szabályozza. A kijelentkezés a refresh tokent visszavonja.
- **Utazási dátumok módosítása:** ha az utazás rövidítése miatt program kerül érvénytelen napra, a backend az utolsó érvényes napra helyezi át, és a kliens figyelmezteti a felhasználót.
- **Tartozások:** az első verzió a `participant_debts` páronként nettósított eredményét jeleníti meg. A további utalásminimalizálás későbbi fejlesztés.
- **Kiadások:** egy kiadásnak egy fizetője van. Több fizető esetén az összeget több külön kiadásként kell rögzíteni.
- **Értesítések:** az első verzió a profil értesítési beállításait tárolja, de tényleges e-mail- vagy push-küldés nem készül.
- **Térképes helyszínek:** a mentett koordináták opcionálisak. A napi programtérkép a szöveges helyszíneket a backend helykereső szolgáltatásával oldja fel.
- **Árfolyamok:** az összesítés a kézzel karbantartott, adatbázisban tárolt árfolyamokat használja; külső napi frissítés későbbi bővítés.
- **Úti cél képei:** a katalógus külső kép-URL-t vagy képazonosítót tárol, saját képfeltöltés az első verzióban nincs.

- [x] **Backend-keretrendszer.** A tématerv rögzíti a technológiákat: a backend TypeScript, REST API és PostgreSQL, a webes kliens React 19 + TypeScript + Tailwind CSS, a mobilkliens React Native. A TypeScript-backend Node.js futtatókörnyezetben, Express keretrendszerrel készül (lásd [backend/](../backend/)). Ezt érdemes a témavezetővel is egyeztetni.
- [x] **JWT és „Emlékezz rám”.** Access JWT + hash-elt refresh token; a refresh token visszavonható kijelentkezéskor.
- [x] **Programszám-ellenőrzés.** A backend ellenőrzi a `day_number` értékét, dátumrövidítéskor pedig az érvénytelen napok programjait az utolsó érvényes napra helyezi át.
- [x] **Tartozások egyszerűsítése.** Az első verzió páronként nettósít; további egyszerűsítő algoritmus később készülhet.
- [x] **Egy kiadás, több fizető?** Az első verzió egy kiadáshoz egy fizetőt kezel; több fizető külön kiadásokkal rögzíthető.
- [x] **Értesítések küldése.** Az első verzió csak a beállításokat tárolja, tényleges értesítésküldés későbbi feladat.
- [x] **Térkép-koordináták.** A koordináták opcionálisak, a szöveges helyszínek térképes feloldása a backend feladata.
- [x] **Árfolyamok.** Az első verzió kézzel karbantartott, rögzített árfolyamokat használ.
- [x] **Az úti cél katalógus tartalma.** A képek külső URL-ként vagy képazonosítóként szerepelnek; saját feltöltés nem készül.

### A véglegesítés megvalósított elemei

- A refresh tokenekhez elkészült a `refresh_tokens` tábla, felhasználónkénti és aktív token indexszel, valamint visszavonási időponttal.
- Az `activities.day_number` értékét trigger ellenőrzi az utazás tényleges napjainak száma alapján.
- Utazás rövidítésekor az érvénytelen napokra került programokat a séma automatikusan az utolsó érvényes napra helyezi.
- A PGlite-sématesztek lefedik a refresh token mentését, egyediségét és visszavonását, továbbá a programnap ellenőrzését és a dátumrövidítés viselkedését.
