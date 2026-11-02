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
    ├── middleware/
    │   ├── auth.ts           JWT-token készítése és ellenőrzése (requireAuth)
    │   └── error-handler.ts  központi hibakezelés, egységes { error } válasz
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
| `POST` | `/api/auth/register` | nem | Regisztráció: `{ fullName, email, password, acceptTerms }` → `{ token, user }` |
| `POST` | `/api/auth/login` | nem | Bejelentkezés: `{ email, password }` → `{ token, user }` |
| `GET` | `/api/auth/me` | igen | A bejelentkezett felhasználó adatai |
| `GET` | `/api/trips` | igen | Saját és megosztott utazások listája |

Kipróbálás terminálból (a szervernek futnia kell):

```bash
curl http://localhost:3000/api/health

curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"fullName":"Teszt Elek","email":"teszt@pelda.hu","password":"titkos123","acceptTerms":true}'
```

A VS Code-hoz van kényelmesebb eszköz is erre, például a *REST Client* vagy a *Thunder Client* bővítmény.

## Konvenciók

- **Az adatbázisban `snake_case`, a JSON-ban `camelCase`.** Az átalakítás az SQL-ben történik (`start_date AS "startDate"`), így a TypeScript-kliens megszokott neveket kap.
- **SQL-paraméterek mindig `$1`, `$2` helyőrzővel kerülnek a lekérdezésbe**, soha nem szövegösszefűzéssel. Ez véd az SQL-befecskendezés ellen.
- **Az importokban `.ts` kiterjesztés szerepel** (`import { pool } from './db.ts'`). Fordításkor a TypeScript `.js`-re cseréli.
- **Async végpontokban nem kell `try/catch`.** Az Express 5 a dobott hibát magától továbbadja a hibakezelőnek.
