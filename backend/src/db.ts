import pg from 'pg';
import { config } from './config.ts';

// A PostgreSQL alapból szövegként adja vissza a numeric típust, a date
// típust pedig JavaScript Date objektummá alakítaná (helyi éjfélre, ami
// időzóna-eltolódást okozhat). Ezért:
//   • date    → marad '2027-04-12' formátumú szöveg
//   • numeric → szám (a numeric(12,2) pénzösszegek megjelenítésre pontosak)
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (value) => Number.parseFloat(value));

/**
 * Kapcsolatkészlet (pool): néhány nyitva tartott adatbázis-kapcsolat, amelyet
 * a kérések felváltva használnak. Lekérdezés: `await pool.query(sql, [paraméterek])`.
 * A paramétereket mindig $1, $2 … helyőrzővel adjuk át, soha nem
 * szövegösszefűzéssel – így nem lehet SQL-befecskendezéses támadást végrehajtani.
 */
export const pool = new pg.Pool({ connectionString: config.databaseUrl });
