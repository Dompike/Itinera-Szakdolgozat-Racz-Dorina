# Itinera – backend (REST API)

Node.js-en futó, TypeScriptben írt Express-szerver. A webes és a későbbi mobilos kliens ezen keresztül éri el az adatbázist.

## Parancsok

| Parancs | Mit csinál |
| --- | --- |
| `npm run dev` | Elindítja a szervert fejlesztői módban. Fájlmentéskor magától újraindul. |
| `npm run typecheck` | Típusellenőrzés futtatás nélkül. |
| `npm run build` | Lefordítja a TypeScriptet JavaScriptre a `dist/` mappába. |
| `npm start` | A lefordított változatot futtatja (éles üzemhez). |
| `npm run db:setup` | Üres adatbázisba betölti a sémát és a törzsadatokat. |
| `npm run db:reset` | **Mindent töröl** az adatbázisból, majd újra betölti. Csak fejlesztéshez! |

## Fogalmak röviden

- **Node.js:** a program, ami a JavaScript- és TypeScript-kódot a szerveren futtatja (a böngészőn kívül).
- **Express:** kis könyvtár, amivel megadható, hogy melyik URL-re érkező kérésre mi történjen.
- **REST API:** a frontend HTTP-kérésekkel kér és küld adatot. A *mit* az URL mondja meg (`/api/trips`), a *mit csináljunk vele* a HTTP-metódus (`GET` = lekérés, `POST` = létrehozás, `PATCH` = módosítás, `DELETE` = törlés). Az adat JSON formátumban utazik.
- **Middleware (köztes réteg):** olyan függvény, ami a kérés és a végpont között fut. Például a `requireAuth` ellenőrzi a bejelentkezést, mielőtt a végpont lefutna.
- **JWT (JSON Web Token):** bejelentkezéskor a szerver ad egy aláírt tokent. A kliens minden további kérésnél elküldi (`Authorization: Bearer <token>`), a szerver pedig az aláírásból tudja, hogy valódi, és kié. A tokent csak a `JWT_SECRET` ismeretében lehet előállítani.
- **zod:** a beérkező adatok ellenőrzése. Leírod, milyen alakú adatot vársz, és a zod hibát dob, ha a kérés nem felel meg neki.

## Fájlok

```
backend/
├── .env.example          minta a környezeti változókhoz (a .env titkos, nem kerül gitbe)
├── package.json          a projekt adatai, függőségei és parancsai
├── tsconfig.json         a TypeScript-fordító beállításai
├── scripts/
│   └── db-setup.ts       az adatbázis létrehozása az adatbazis/ SQL-fájljaiból
└── src/
    ├── server.ts         belépési pont: elindítja a szervert
    ├── app.ts            az Express-alkalmazás: köztes rétegek és útvonalak
    ├── config.ts         beállítások beolvasása a .env fájlból
    ├── db.ts             PostgreSQL-kapcsolat (pool)
    ├── http-error.ts     HttpError: hiba HTTP-állapotkóddal (pl. 404)
    ├── logger.ts         strukturált JSON-naplózás
    ├── validation.ts     közös zod-validációs segéd
    ├── middleware/
    │   ├── auth.ts           JWT-token készítése és ellenőrzése (requireAuth)
    │   ├── cors.ts           engedélyezett böngészőkliensek kezelése
    │   ├── error-handler.ts  központi hibakezelés, egységes { error } válasz
    │   └── request-context.ts kérésazonosító és HTTP-naplózás
    └── routes/
        ├── health.ts     GET /api/health
        ├── auth.ts       regisztráció, bejelentkezés, saját adatok
        └── trips.ts      utazások
```

Egy kérés útja, például `GET /api/trips`:

1. `server.ts` fogadja a kérést.
2. `app.ts` a `/api/trips` előtag alapján a `tripsRouter`-nek adja.
3. `requireAuth` ellenőrzi a tokent. Ha hiányzik vagy érvénytelen, 401-es választ ad.
4. A végpont lekérdezi az adatbázist (`pool.query`), és JSON-ként visszaküldi az eredményt.
5. Ha bárhol hiba történik, az `errorHandler` alakítja válasszá.

## Végpontok

| Metódus | Útvonal | Bejelentkezés kell? | Leírás |
| --- | --- | --- | --- |
| `GET` | `/api/health` | nem | Fut-e a szerver, és eléri-e az adatbázist |
| `POST` | `/api/auth/register` | nem | Regisztráció: `{ firstName, lastName, email, password, acceptTerms }` → `{ token, user }` |
| `POST` | `/api/auth/login` | nem | Bejelentkezés: `{ email, password, rememberMe }` → `{ token, user }`; a refresh token HttpOnly cookie-ba kerül |
| `POST` | `/api/auth/refresh` | nem | Refresh cookie cseréje új access tokenre |
| `POST` | `/api/auth/logout` | nem | Refresh token visszavonása és cookie törlése |
| `POST` | `/api/auth/password-reset/request` | nem | Visszaállító link kérése e-mailben, a kérés törzse `{ email }` |
| `POST` | `/api/auth/password-reset/confirm` | nem | Jelszó módosítása egyszer használható tokennel, a kérés törzse `{ token, password }` |
| `GET` | `/api/auth/me` | igen | A bejelentkezett felhasználó adatai |
| `PATCH` | `/api/auth/me` | igen | A profil adatainak frissítése |
| `DELETE` | `/api/auth/me` | igen | A fiók végleges törlése jelszó ellenőrzésével |
| `POST` | `/api/auth/password/change` | igen | Jelszó módosítása, aktuális jelszó ellenőrzésével |
| `GET` | `/api/trips` | igen | Saját és megosztott utazások listája, a katalógusbeli úti cél képével |
| `POST` | `/api/trips` | igen | Új utazás létrehozása |
| `POST` | `/api/itineraries/generate` | igen | Leírásból és űrlapadatokból ellenőrzött JSON-útitervet ad vissza |
| `POST` | `/api/trips/generated` | igen | A szerkesztett útiterv mentése a napi programokkal |
| `DELETE` | `/api/trips/:id` | igen | Tulajdonolt utazás törlése |
| `PUT` | `/api/trips/:id/favorite` | igen | Utazás kedvenccé jelölése |
| `DELETE` | `/api/trips/:id/favorite` | igen | Kedvenc utazás jelölésének visszavonása |
| `GET` | `/api/destinations` | igen | Úti cél katalógus a felhasználó kedvenc állapotával |
| `PUT` | `/api/destinations/:slug/favorite` | igen | Úti cél hozzáadása a felhasználó kedvenceihez |
| `DELETE` | `/api/destinations/:slug/favorite` | igen | Úti cél eltávolítása a felhasználó kedvencei közül |

Kipróbálás terminálból (a szervernek futnia kell):

```bash
curl http://localhost:3000/api/health

curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Elek","lastName":"Teszt","email":"teszt@pelda.hu","password":"titkos123","acceptTerms":true}'
```

A VS Code-hoz van kényelmesebb eszköz is erre, például a *REST Client* vagy a *Thunder Client* bővítmény.

Demófiók és mintautazások feltöltése:

```bash
npm run db:demo
```

Bejelentkezés: `demo@itinera.hu` / `utazas2027`. Hat mintautazást tölt fel,
köztük folyamatban lévő, közelgő és befejezett utazásokat.

## AI-útitervgenerálás

Az útitervgenerátor a Groq Chat Completions API-t hívja a szerverről, szigorú
JSON-sémával. A [Groq Console API Keys oldalán](https://console.groq.com/keys)
hozz létre egy kulcsot a Free csomagban. A kulcsot `GROQ_API_KEY` néven a
helyi backend `.env` fájlban vagy a szerver titokkezelőjében add meg, majd
indítsd újra a backendet. Az alapértelmezett modell az `openai/gpt-oss-120b`.
A `GROQ_MODEL` változóval adható meg másik, szigorú JSON-sémát támogató Groq-modell.

A végpont `{ plan }` objektumot ad vissza a napi programokkal és a
költségbecslés részösszegeivel. A generálás csak előnézetet készít. A felhasználó
a **Mentés utazásként** művelettel rögzíti a szerkesztett eredményt.
A Groq az utazási leírást és az űrlap preferenciáit kapja meg.
Hiányzó API-kulcsnál a végpont 503-at, a Groq kvótájának kimerülésekor 429-et ad.

[Groq Structured Outputs](https://console.groq.com/docs/structured-outputs)

## Konvenciók

- **Az adatbázisban `snake_case`, a JSON-ban `camelCase`.** Az átalakítás az SQL-ben történik (`start_date AS "startDate"`), így a TypeScript-kliens megszokott neveket kap.
- **SQL-paraméterek mindig `$1`, `$2` helyőrzővel kerülnek a lekérdezésbe**, soha nem szövegösszefűzéssel. Ez véd az SQL-befecskendezés ellen.
- **Az importokban `.ts` kiterjesztés szerepel** (`import { pool } from './db.ts'`). Fordításkor a TypeScript `.js`-re cseréli.
- **Async végpontokban nem kell `try/catch`.** Az Express 5 a dobott hibát magától továbbadja a hibakezelőnek.
- **Környezeti konfiguráció.** A szerver induláskor ellenőrzi a portot, adatbázis-URL-t, JWT-titkot, CORS-eredeteket és futási környezetet; hibás konfigurációval nem indul el.
- **Kérésnaplózás.** Minden válasz kap `X-Request-Id` azonosítót, és a szerver strukturált JSON-bejegyzést ír a metódusról, útvonalról, státuszról és válaszidőről.
- **CORS.** Csak a `CORS_ORIGINS` értékében felsorolt kliensek engedélyezettek; a preflight kérésekre a szerver explicit választ ad.
- **Validáció.** A kérés törzsét a `parseBody` közös segéd ellenőrzi zod-sémával, a hibás mezők egységes JSON-válaszban jelennek meg.
- **Hitelesítési tokenek.** Az access JWT rövid élettartamú. A refresh token csak SHA-256 hash formában kerül az adatbázisba, HttpOnly cookie-ban utazik, forgatáskor visszavonjuk, kijelentkezéskor pedig szintén visszavonjuk.
- **Jelszó-visszaállítás.** A visszaállító tokenből csak a hash kerül az adatbázisba; a kérés végpontja nem árulja el, létezik-e a megadott e-mail-cím. E-mail-küldő szolgáltatás későbbi feladat.


### Megosztott útitervek

Meglévő adatbázison az `npm run db:setup` telepíti a megosztási migrációt.
A tulajdonos az útiterv részleteinél hozhat létre linket. A címzett a
`/shared.html` oldalt nyitja meg, a link tokenje a cím töredékében van.
Éles kiszolgáláskor a build mindkét HTML-belépési pontját és az `/api` útvonalat
is elérhetővé kell tenni.

A tulajdonosi végpont a `/api/trips/:tripId/share`, az olvasási végpont a
`/api/shared/:token`. A `POST /api/shared/:token/copy` bejelentkezést igényel,
és a pillanatnyilag engedélyezett útitervadatokból készít saját példányt.
A költségösszegzés a megosztott oldalon a rögzített kiadások kategóriánkénti
összegét mutatja. A teljes költségkeret külön kapcsolóval osztható meg. A kiadási tételek és a fizetők adatai a forrásfiókban maradnak.

### Napi programtérkép

A bejelentkezést és az utazás olvasási jogát ellenőrző
`GET /api/trips/:tripId/map/:dayNumber` végpont a napi programokhoz tartozó
pontokat és a szomszédos programok közötti gyalogos szakaszokat adja vissza.
A mentett koordinátákat és a helyszínként beírt `szélesség, hosszúság` alakú
pontokat közvetlenül használja. A szöveges helyszíneket a város környékén keresi.

Alapértelmezésben a [Photon nyilvános szervere](https://github.com/komoot/photon#demo-server)
kapja a helykereséshez szükséges neveket és címeket, a
[FOSSGIS gyalogos OSRM szervere](https://routing.openstreetmap.de/about.html) pedig
az útvonalhoz szükséges koordinátákat. A backend folyamatonként ütemezi és
gyorsítótárazza a kéréseket. A nyilvános szolgáltatások kis forgalmú használatra
valók. Éles, nagyobb forgalomhoz az `.env.example` fájlban szereplő
`MAP_GEOCODER_URL` és `MAP_WALKING_ROUTE_URL` változókkal saját végpontok
állíthatók be. A webes kliensben az alaptérkép és forrásmegjelölése a
`VITE_MAP_TILE_URL` és `VITE_MAP_TILE_ATTRIBUTION` változókkal állítható.

## E-mailes jelszó-visszaállítás

A backend `.env` fájljában állítsd be a `PASSWORD_RESET_URL`, `RESEND_API_KEY` és `PASSWORD_RESET_FROM` változókat. A `PASSWORD_RESET_URL` a webes alkalmazás nyitócíme, helyben például `http://localhost:5173/`, éles környezetben HTTPS-cím. A feladó a Resendben hitelesített domainről küldjön. A beállítások mintája a `.env.example` fájlban található.

A link egy óráig érvényes. Sikeres visszaállításkor a fiók korábbi visszaállító linkjei és frissítő tokenjei érvénytelenné válnak. A backend fiókonként kétpercenként küldhet új linket. A Resend küldési hibái a backend naplójában jelennek meg.
