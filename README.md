# Itinera

AI-támogatott utazástervező webalkalmazás. Szakdolgozat: *Intelligens utazástervező rendszer fejlesztése nagy nyelvi modellek alkalmazásával* (Rácz Dorina).

**[Az éles Itinera megnyitása](https://itinera-oomd.onrender.com/)**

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
