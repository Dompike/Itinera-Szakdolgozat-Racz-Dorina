# Itinera

AI-támogatott utazástervező webalkalmazás. Szakdolgozat: *Intelligens utazástervező rendszer fejlesztése nagy nyelvi modellek alkalmazásával* (Rácz Dorina).

**[Az éles Itinera megnyitása](https://itinera-oomd.onrender.com/)**

A projekt állapotát a [közös teendőlista](#közös-teendőlista) követi.

## A projekt felépítése

| Mappa | Tartalom | Technológia |
| --- | --- | --- |
| [mockup/](mockup/) | Kattintható prototípus, adatbázis nélkül | HTML, CSS, JavaScript |
| [adatbazis/](adatbazis/) | Adatbázisterv, SQL-séma, sématesztek | PostgreSQL |
| [backend/](backend/) | REST API szerver | Node.js, Express, TypeScript |
| [web/](web/) | Webes kliens | React 19, TypeScript, Tailwind CSS, Vite |
| *mobile/* | *később: mobilalkalmazás* | *React Native* |

```
Böngésző (web/)  ──HTTP/JSON──▶  backend/  ──SQL──▶  PostgreSQL (adatbazis/)
Mobil (később)   ──HTTP/JSON──▶      │
                                     └──▶  nagy nyelvi modell (AI-útitervgenerálás)
```

## Első indítás

Ezeket csak egyszer kell elvégezni.

### 1. PostgreSQL telepítése

A legegyszerűbb megoldás macOS-en a **Postgres.app** (ingyenes):

1. Töltsd le a [postgresapp.com](https://postgresapp.com) oldalról, és húzd az Alkalmazások mappába.
2. Indítsd el, majd kattints az **Initialize** gombra. Ezzel elindul egy PostgreSQL-szerver a gépeden (port: 5432).
3. Hozd létre az alkalmazás adatbázisát:
   ```bash
   /Applications/Postgres.app/Contents/Versions/latest/bin/createdb itinera
   ```

### 2. Csomagok telepítése és az adatbázis feltöltése

```bash
cd backend
npm install
cp .env.example .env     # ha még nincs .env fájl; utána állítsd be benne a JWT_SECRET-et
npm run db:setup         # betölti az adatbazis/ mappa sémáját és törzsadatait

cd ../web
npm install
```

## Fejlesztés közben

Két terminálablak kell, mert a backend és a frontend külön program:

```bash
# 1. terminál
cd backend
npm run dev              # http://localhost:3000, a kód mentésekor magától újraindul

# 2. terminál
cd web
npm run dev              # http://localhost:5173, ezt nyisd meg a böngészőben
```

Ha a kezdőoldalon mindkét sor „Működik”, akkor a frontend, a backend és az adatbázis is rendben összekapcsolódott.

Részletes magyarázat: [backend/README.md](backend/README.md) és [web/README.md](web/README.md).

## Közös teendőlista

Feladatot akkor jelölj késznek, ha a változtatás elkészült, és a hozzá tartozó ellenőrzés sikeres volt.

### Befejezendő funkciók

- [x] Jelszó-visszaállítás lejáró, egyszer használható e-mailes linkkel. [E-mail-küldés beállítása](backend/README.md#e-mailes-jelszó-visszaállítás)
- [ ] Döntés az értesítésekről. Bekötni a küldést, vagy a profilfelületen jelezni, hogy a funkció később érkezik.
- [ ] Ahol van adat, napi költségbecslést adni a katalógushoz. A többi úti célnál megjeleníteni, hogy nincs becslés.

### Felhasználói folyamatok ellenőrzése

- [x] Éles demófiók belépése és a hat mintautazás betöltése.
- [ ] Regisztráció, kijelentkezés, „Emlékezz rám”, lejárt munkamenet és profilmentés.
- [ ] Kézi utazás létrehozása, dátumok és programok szerkesztése, mentés ellenőrzése frissítés után és törlés.
- [ ] Éles Groq-generálás és mentés rövid és többnapos utakkal, eltérő költségkeretekkel. Hibás válasz, időtúllépés és használati limit kezelése.
- [ ] Katalóguskeresés magyar névvel, ékezet nélkül és ország szerint. Kedvencek, képbetöltés, tartalék megjelenés és korábban mentett dolomitos utazás.
- [ ] Napi programtérkép és gyalogos útvonal, szállás és közlekedés szerkesztése, valamint a csomaglista mentése. Ismeretlen helyszínek és térképszolgáltatási hibák kezelése.
- [ ] Költségmegosztás egyenlően, pontos összeggel és arányosan. Kerekítés, több pénznem, tartozás rendezése és összesítők frissülése.
- [ ] Dokumentum feltöltése, letöltése és törlése. Méret- és típuskorlátok, valamint a privát fájlok jogosultságai.
- [ ] Konkrét útiterv megosztása két fiókkal és kijelentkezve. Megtekintési és szerkesztési jogok, másolás és hozzáférés visszavonása.
- [ ] Fő folyamatok ellenőrzése mobilon, asztali böngészőben és billentyűzettel. Betöltési, üres és hibaállapotok.

### Telepítés és leadás

- [x] Render és Neon beállítása. Nyilvános kezdőlap, megosztási oldal és az API adatbázis-kapcsolatának ellenőrzése.
- [x] Az 573 úti cél betöltése friss sémába és a katalógusmigráció ismételt futtatásának ellenőrzése.
- [ ] Tiszta klónból megismételni a teljes telepítést. Meglévő adatbázis másolatán ellenőrizni, hogy a migrációk megőrzik az utazásokat.
- [ ] Szerveroldali korlátok a bejelentkezéshez és Groq-hívásokhoz. Naplózás, mentés és visszaállítás ellenőrzése az adatbázissal és a dokumentumokkal együtt.
- [ ] GitHub Actions a frontend buildhez, a backend típusellenőrzéshez és az adatbázisteszthez. Regressziós tesztek a generált útiterv mentésére, a megosztási jogokra és a költségmegosztásra.
- [ ] Telepítési leírás véglegesítése a Groq-konfigurációval és a migrációkkal. Végigjátszható bemutató a regisztrációtól a mentett és megosztott útitervig.
