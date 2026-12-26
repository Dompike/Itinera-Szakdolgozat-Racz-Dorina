/**
 * Az adatbázis létrehozása az adatbazis/ mappa SQL-fájljaiból.
 *
 *   npm run db:setup   → üres adatbázisba betölti a sémát és a törzsadatokat
 *   npm run db:reset   → MINDENT töröl, majd újra betölti (csak fejlesztéshez!)
 */
import { readFile } from 'node:fs/promises';
import { pool } from '../src/db.ts';

const SQL_FILES = ['01_schema.sql', '02_torzsadatok.sql', '03_nevek_migracio.sql', '04_megosztas_migracio.sql', '05_koltsegarany_migracio.sql', '06_dokumentumok_migracio.sql', '07_megosztott_koltsegkeret_migracio.sql', '08_katalogus_bovites_migracio.sql', '09_utikatalogus_migracio.sql', '10_kepek_utikatalogus_bovitese.sql', '11_nepszeru_uticelok_migracio.sql'];
const sqlDir = new URL('../../adatbazis/', import.meta.url);
const reset = process.argv.includes('--reset');

try {
  if (reset) {
    console.log('Az összes tábla és adat törlése…');
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  } else {
    const { rows } = await pool.query(`SELECT to_regclass('public.users') IS NOT NULL AS exists`);
    if (rows[0].exists) {
      console.log('Az adatbázis már létezik. Migrációk ellenőrzése…');
      for (const file of SQL_FILES.slice(2)) {
        await pool.query(await readFile(new URL(file, sqlDir), 'utf8'));
      }
      console.log('A séma aktuális.');
      process.exit(0);
    }
  }

  for (const file of SQL_FILES) {
    console.log(`Betöltés: ${file}`);
    await pool.query(await readFile(new URL(file, sqlDir), 'utf8'));
  }
  console.log('Kész: az adatbázis használatra kész.');
} catch (err) {
  console.error('Hiba az adatbázis létrehozásakor:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
