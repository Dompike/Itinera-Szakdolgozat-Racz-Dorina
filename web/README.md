# Itinera – webes kliens

React 19 + TypeScript + Tailwind CSS, Vite-tal létrehozva (`npm create vite@latest`, React + TypeScript sablon).

## Parancsok

| Parancs | Mit csinál |
| --- | --- |
| `npm run dev` | Fejlesztői szerver a http://localhost:5173 címen. Mentéskor azonnal frissül a böngészőben. |
| `npm run build` | Típusellenőrzés, majd éles változat készítése a `dist/` mappába. |
| `npm run preview` | Az elkészült `dist/` kipróbálása. |
| `npm run lint` | Kódellenőrzés (oxlint): gyakori hibák és rossz minták keresése. |

## Fogalmak röviden

- **React-komponens:** egy függvény, ami a felület egy darabját adja vissza JSX-ben (HTML-szerű szintaxis a JavaScriptben). Példa: `App`, `StatusRow`.
- **Props:** a komponensnek kívülről átadott adatok, például `<StatusRow label="Backend" state="ok" />`.
- **Állapot (`useState`):** a komponens saját, változó adata. Ha megváltozik, a React újrarajzolja a komponenst.
- **`useEffect`:** kód, ami a megjelenítés után fut, például adatlekérés az oldal betöltésekor.
- **Vite:** fejlesztői szerver és build-eszköz. Lefordítja a TypeScriptet és a JSX-et, és mentéskor frissíti az oldalt.
- **Tailwind CSS:** kész, kis CSS-osztályokból állítod össze a megjelenést közvetlenül a JSX-ben (`className="rounded-2xl bg-surface p-6"`), külön CSS-fájl írása nélkül.
- **Proxy:** a `vite.config.ts` beállítja, hogy a `/api` kezdetű kéréseket a Vite továbbadja a backendnek (`localhost:3000`). Így a frontend kódjában elég `/api/health`-et írni.

## Fájlok

```
web/
├── index.html            az egyetlen HTML-oldal; a React a <div id="root"> elembe rajzol
├── package.json          függőségek és parancsok
├── vite.config.ts        Vite-beállítások: React, Tailwind, /api proxy
├── tsconfig*.json        TypeScript-beállítások (alkalmazás + Vite-konfiguráció)
├── .oxlintrc.json        a kódellenőrző beállításai
├── public/
│   └── favicon.svg       az oldal ikonja (iránytű, a mockupból)
└── src/
    ├── main.tsx          belépési pont: elindítja a Reactet
    ├── App.tsx           alkalmazásváz, hash-navigáció és dashboard
    ├── index.css         reszponzív alkalmazásstílus a mockup palettájával
    ├── landing/          nyilvános vendégkezdőoldal és AI-bemutató komponensei
    └── api/
        ├── client.ts     apiFetch(): közös függvény a backend hívásához, tokenkezelés
        └── health.ts     a GET /api/health hívása és a válasz típusa
```

## Navigáció és alkalmazásváz

Az első alkalmazásváz a böngésző hash-ét használja navigációra, így külön
routerfüggőség nélkül működik:

| Hash | Nézet |
| --- | --- |
| `#/dashboard` | Áttekintés |
| `#/trips` | Utazásaim |
| `#/generate` | Útiterv generálása |
| `#/budget` | Költségvetés |
| `#/map` | Térkép |
| `#/destinations` | Úticélok |
| `#/profile` | Profil és beállítások |

A shell tartalmazza a reszponzív oldalsávot, mobilmenüt, felső navigációt,
profil-linket, téma-váltást, üres állapotokat és a dashboard rendszerállapot
ellenőrzését. A további nézetek helyén ideiglenes, egyértelmű üres állapot
jelenik meg, amelyet a későbbi funkciófeladatok töltenek fel.

Bejelentkezés nélkül a `#/dashboard` a `src/landing/` alatt található nyilvános
kezdőoldalt jeleníti meg. Az AI-bemutató előre elkészített mintákból vendégként
is ad rövid előnézetet; a teljes útiterv mentéséhez és az alkalmazásfunkciókhoz
bejelentkezés vagy regisztráció szükséges.

## Színek és betűtípusok

Az `src/index.css` `@theme` blokkja a mockup palettáját adja meg Tailwind-színként. Így például a `bg-primary`, a `text-accent` vagy a `border-line` osztály ugyanazt a színt jelenti, mint a mockupban. A betűtípus a mockupéval egyezik: `font-sans` = Figtree, `font-display` = Fraunces.

## Új API-hívás hozzáadása

1. Az `src/api/` mappában hozz létre egy fájlt (pl. `trips.ts`).
2. Írd le a válasz típusát a backend válasza alapján.
3. Készíts egy függvényt, ami az `apiFetch`-et hívja:

```ts
import { apiFetch } from './client.ts';

export type Trip = {
  id: string;
  name: string;
  destinationName: string;
  startDate: string;
  endDate: string;
  status: 'upcoming' | 'ongoing' | 'completed';
  // …
};

export async function getTrips(): Promise<Trip[]> {
  const { trips } = await apiFetch<{ trips: Trip[] }>('/api/trips');
  return trips;
}
```
