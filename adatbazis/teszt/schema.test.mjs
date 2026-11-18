import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const db = new PGlite();
await db.exec(readFileSync(`${dir}/01_schema.sql`, 'utf8'));
await db.exec(readFileSync(`${dir}/02_torzsadatok.sql`, 'utf8'));
console.log('Séma + törzsadatok betöltve');

const one = async (sql, p) => (await db.query(sql, p)).rows[0];
const rows = async (sql, p) => (await db.query(sql, p)).rows;
let failures = 0;
const check = (label, ok) => { console.log(`${ok ? 'OK  ' : 'HIBA'} ${label}`); if (!ok) failures++; };
const expectError = async (label, fn) => {
  try { await fn(); check(label + ' (hibát kellett volna dobnia)', false); }
  catch (e) { check(`${label} → ${e.message.split('\n')[0]}`, true); }
};

const mkUser = (email, name, firstName = name.split(' ').at(-1), lastName = name.split(' ')[0]) => one(
  `INSERT INTO users (email, password_hash, first_name, last_name, full_name, terms_accepted_at)
   VALUES ($1, 'x', $2, $3, $4, now()) RETURNING id`,
  [email, firstName, lastName, name]);
const A = (await mkUser('dorina@pelda.hu', 'Rácz Dorina')).id;
const B = (await mkUser('lilla@pelda.hu', 'Szabó Lilla')).id;
const C = (await mkUser('mark@pelda.hu', 'Tóth Márk')).id;

await expectError('E-mail kis-nagybetű egyediség', () => mkUser('Dorina@Pelda.hu', 'Másik'));

const refreshToken = await one(
  `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, remember_me)
   VALUES ($1, repeat('a', 64), now() + interval '30 days', true) RETURNING id, remember_me`, [A]);
check('Refresh token hash menthető', Boolean(refreshToken.id));
check('Refresh token emlékezési beállítása menthető', refreshToken.remember_me === true);
await expectError('Refresh token hash egyedisége', () => db.query(
  `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
   VALUES ($1, repeat('a', 64), now() + interval '30 days')`, [A]));
await expectError('Lejárt refresh token tiltva', () => db.query(
  `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
   VALUES ($1, repeat('b', 64), now() - interval '1 minute')`, [A]));
await db.query(`UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1`, [refreshToken.id]);
check('Refresh token visszavonható',
  (await one(`SELECT revoked_at IS NOT NULL AS revoked FROM refresh_tokens WHERE id = $1`, [refreshToken.id])).revoked);

const trip = (await one(
  `INSERT INTO trips (owner_id, name, destination_name, start_date, end_date, travelers, budget, currency)
   VALUES ($1, 'Barcelona a barátokkal', 'Barcelona', '2027-08-20', '2027-08-25', 4, 3200, 'EUR') RETURNING id`, [A])).id;
await expectError('Utazás fordított dátumokkal tiltva', () => db.query(
  `INSERT INTO trips (owner_id, name, destination_name, start_date, end_date, currency)
   VALUES ($1, 'Hibás út', 'Barcelona', '2027-08-25', '2027-08-20', 'EUR')`, [A]));

const owner = await one(`SELECT id, role, display_name FROM trip_participants WHERE trip_id = $1`, [trip]);
check(`Tulajdonos automatikusan résztvevő (${owner.display_name}, ${owner.role})`, owner.role === 'owner');
const pA = owner.id;
const addP = (user, name, email, role) => one(
  `INSERT INTO trip_participants (trip_id, user_id, display_name, invited_email, role, accepted_at)
   VALUES ($1, $2, $3, $4, $5, CASE WHEN $2::uuid IS NOT NULL THEN now() END) RETURNING id`, [trip, user, name, email, role]);
const pB = (await addP(B, 'Szabó Lilla', 'lilla@pelda.hu', 'editor')).id;
const pC = (await addP(C, 'Tóth Márk', 'mark@pelda.hu', 'viewer')).id;
const pD = (await addP(null, 'Kiss Kata', null, 'guest')).id;
await expectError('Második tulajdonos tiltva', () => addP(null, 'X', 'x@pelda.hu', 'owner'));
await expectError('Editor e-mail és fiók nélkül tiltva', () => addP(null, 'Y', null, 'editor'));

const access = await rows(`SELECT role FROM user_trip_access WHERE trip_id = $1 ORDER BY role`, [trip]);
check(`Hozzáférés: ${access.map((r) => r.role).join(', ')} (vendég nincs benne)`, access.length === 3);

const activity = (await one(
  `INSERT INTO activities (trip_id, day_number, start_time, title, location)
   VALUES ($1, 6, '10:00', 'Utolsó program', 'Barcelona') RETURNING id`, [trip])).id;
await expectError('Érvénytelen programnap tiltva', () => db.query(
  `INSERT INTO activities (trip_id, day_number, start_time, title, location)
   VALUES ($1, 7, '10:00', 'Hibás program', 'Barcelona')`, [trip]));
await db.query(`UPDATE trips SET end_date = '2027-08-22' WHERE id = $1`, [trip]);
check('Rövidítéskor program az utolsó napra kerül',
  (await one(`SELECT day_number FROM activities WHERE id = $1`, [activity])).day_number === 3);

// Kiadás 1: Dorina fizet 120-at, négyfelé osztva
await db.transaction(async (tx) => {
  const e = (await tx.query(`INSERT INTO expenses (trip_id, title, category, amount, expense_date, paid_by)
    VALUES ($1, 'Vacsora', 'food', 120, '2027-08-20', $2) RETURNING id`, [trip, pA])).rows[0].id;
  for (const p of [pA, pB, pC, pD])
    await tx.query(`INSERT INTO expense_shares (expense_id, trip_id, participant_id, share_amount) VALUES ($1, $2, $3, 30)`, [e, trip, p]);
});
// Kiadás 2: Lilla fizet 100-at, egyedi elosztás: Dorina 70, Lilla 30
await db.transaction(async (tx) => {
  const e = (await tx.query(`INSERT INTO expenses (trip_id, title, category, amount, expense_date, paid_by, split_method)
    VALUES ($1, 'Sagrada Família jegyek', 'tickets', 100, '2027-08-21', $2, 'exact') RETURNING id`, [trip, pB])).rows[0].id;
  await tx.query(`INSERT INTO expense_shares (expense_id, trip_id, participant_id, share_amount) VALUES ($1, $2, $3, 70), ($1, $2, $4, 30)`, [e, trip, pA, pB]);
});
check('Két érvényes kiadás mentve', (await one(`SELECT count(*)::int n FROM expenses`)).n === 2);

await expectError('Részek összege ≠ kiadás összege', () => db.transaction(async (tx) => {
  const e = (await tx.query(`INSERT INTO expenses (trip_id, title, amount, expense_date, paid_by)
    VALUES ($1, 'Rossz', 50, '2027-08-21', $2) RETURNING id`, [trip, pA])).rows[0].id;
  await tx.query(`INSERT INTO expense_shares (expense_id, trip_id, participant_id, share_amount) VALUES ($1, $2, $3, 20)`, [e, trip, pA]);
}));
await expectError('Kiadás részek nélkül', () => db.query(
  `INSERT INTO expenses (trip_id, title, amount, expense_date, paid_by) VALUES ($1, 'Üres', 10, '2027-08-21', $2)`, [trip, pA]));
await expectError('Összeg módosítása a részek igazítása nélkül', () => db.query(`UPDATE expenses SET amount = 130 WHERE title = 'Vacsora'`));
check('Sikertelen kiadás tranzakciója visszagördült',
  (await one(`SELECT count(*)::int AS count FROM expenses WHERE title IN ('Rossz', 'Üres')`)).count === 0);

await expectError('Szállás fordított dátumokkal tiltva', () => db.query(
  `INSERT INTO stays (trip_id, name, check_in, check_out) VALUES ($1, 'Hibás szállás', '2027-08-25', '2027-08-20')`, [trip]));
await expectError('Koordináta tartományon kívül tiltva', () => db.query(
  `INSERT INTO activities (trip_id, day_number, start_time, title, location, latitude)
   VALUES ($1, 1, '12:00', 'Hibás hely', 'Barcelona', 91)`, [trip]));

const fmt = (rs) => rs.map((r) => `${r.display_name}: ${Number(r.balance)}`).join(' | ');
const nameOf = { [pA]: 'Dorina', [pB]: 'Lilla', [pC]: 'Márk', [pD]: 'Kata' };
const bal = async () => rows(`SELECT display_name, balance FROM participant_balances WHERE trip_id = $1 ORDER BY display_name`, [trip]);
const debts = async () => (await rows(`SELECT debtor_id, creditor_id, amount FROM participant_debts WHERE trip_id = $1`, [trip]))
  .map((d) => `${nameOf[d.debtor_id]}→${nameOf[d.creditor_id]} ${Number(d.amount)}`).sort();

let b = await bal();
console.log('     Egyenlegek:', fmt(b));
check('Egyenlegek: Dorina +20, Lilla +40, Márk −30, Kata −30',
  fmt(b) === 'Kiss Kata: -30 | Rácz Dorina: 20 | Szabó Lilla: 40 | Tóth Márk: -30');
let d = await debts();
console.log('     Tartozások:', d.join(', '));
check('Tartozások: Dorina→Lilla 40, Kata→Dorina 30, Márk→Dorina 30',
  d.join(',') === 'Dorina→Lilla 40,Kata→Dorina 30,Márk→Dorina 30');

await db.query(`INSERT INTO settlements (trip_id, from_participant_id, to_participant_id, amount) VALUES ($1, $2, $3, 30)`, [trip, pC, pA]);
b = await bal(); d = await debts();
console.log('     Márk kiegyenlít 30-at →', fmt(b), '|', d.join(', '));
check('Kiegyenlítés után Márk 0, Dorina −10', fmt(b) === 'Kiss Kata: -30 | Rácz Dorina: -10 | Szabó Lilla: 40 | Tóth Márk: 0');
check('Kiegyenlítés után Márk nem tartozik', !d.some((x) => x.startsWith('Márk')));
check('Egyenlegek összege 0', b.reduce((s, r) => s + Number(r.balance), 0) === 0);

await expectError('Önmagának fizetés tiltva', () => db.query(
  `INSERT INTO settlements (trip_id, from_participant_id, to_participant_id, amount) VALUES ($1, $2, $2, 5)`, [trip, pA]));

// Másik utazás résztvevője nem lehet fizető
const trip2 = (await one(`INSERT INTO trips (owner_id, name, destination_name, start_date, end_date, currency)
  VALUES ($1, 'Prága', 'Prága', '2027-01-01', '2027-01-03', 'HUF') RETURNING id`, [B])).id;
const pB2 = (await one(`SELECT id FROM trip_participants WHERE trip_id = $1`, [trip2])).id;
await expectError('Más utazás résztvevője nem fizethet', () => db.transaction(async (tx) => {
  const e = (await tx.query(`INSERT INTO expenses (trip_id, title, amount, expense_date, paid_by)
    VALUES ($1, 'Csalás', 10, '2027-08-21', $2) RETURNING id`, [trip, pB2])).rows[0].id;
  await tx.query(`INSERT INTO expense_shares (expense_id, trip_id, participant_id, share_amount) VALUES ($1, $2, $3, 10)`, [e, trip, pA]);
}));

await expectError('Kiadással rendelkező résztvevő nem törölhető', () => db.query(`DELETE FROM trip_participants WHERE id = $1`, [pB]));

// Fióktörlés: Márk adatai a költségekben megmaradnak névvel
await db.query(`DELETE FROM users WHERE id = $1`, [C]);
const pc = await one(`SELECT user_id, display_name FROM trip_participants WHERE id = $1`, [pC]);
check('Fióktörlés után a résztvevő neve megmarad, user_id NULL', pc.user_id === null && pc.display_name === 'Tóth Márk');

// Utazás törlése kaszkádol
await db.query(`DELETE FROM trips WHERE id = $1`, [trip]);
const left = await one(`SELECT (SELECT count(*) FROM expenses)::int e, (SELECT count(*) FROM expense_shares)::int s,
  (SELECT count(*) FROM settlements)::int st, (SELECT count(*) FROM trip_participants WHERE trip_id = $1)::int p`, [trip]);
check(`Utazás törlése mindent visz (${JSON.stringify(left)})`, left.e + left.s + left.st + left.p === 0);

const ov = await one(`SELECT day_count, status, total_spent FROM trip_overview WHERE id = $1`, [trip2]);
check(`trip_overview működik (${JSON.stringify(ov)})`, ov.day_count === 3);

console.log(failures ? `\n${failures} HIBA` : '\nMinden teszt sikeres');
process.exit(failures ? 1 : 0);
