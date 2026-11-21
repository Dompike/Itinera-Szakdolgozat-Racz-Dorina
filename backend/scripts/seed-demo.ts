import bcrypt from 'bcryptjs';
import { pool } from '../src/db.ts';

const DEMO_EMAIL = 'demo@itinera.hu';
const DEMO_PASSWORD = 'utazas2027';

const trips = [
  ['00000000-0000-4000-8000-000000000001', 'Prágai hosszú hétvége', 'Prága', 'Csehország', 'city', '2026-11-17', '2026-11-20', 2, 180000, 'HUF', 'Rövid városlátogatás Prágában.'],
  ['00000000-0000-4000-8000-000000000002', 'Tavaszi Róma kettesben', 'Róma', 'Olaszország', 'culture', '2027-04-12', '2027-04-17', 2, 1800, 'EUR', 'Római romok, történelem és jó trattoriák.'],
  ['00000000-0000-4000-8000-000000000003', 'Évfordulós hétvége Párizsban', 'Párizs', 'Franciaország', 'romantic', '2027-06-05', '2027-06-09', 2, 1600, 'EUR', 'Évfordulós hosszú hétvége Párizsban.'],
  ['00000000-0000-4000-8000-000000000004', 'Barcelona a barátokkal', 'Barcelona', 'Spanyolország', 'food', '2027-08-20', '2027-08-25', 4, 3200, 'EUR', 'Gasztronómiai városlátogatás barátokkal.'],
  ['00000000-0000-4000-8000-000000000005', 'Amalfi-parti napsütés', 'Amalfi-part', 'Olaszország', 'beach', '2026-05-14', '2026-05-20', 2, 2700, 'EUR', 'Tengerparti pihenés az olasz partvidéken.'],
  ['00000000-0000-4000-8000-000000000006', 'Téli napok Zermattban', 'Svájci Alpok', 'Svájc', 'nature', '2026-02-07', '2026-02-12', 3, 3000, 'CHF', 'Hegyi túrázás és panorámavasutak.'],
] as const;

const pragueActivities = [
  [1, '09:00', 0, 'Séta az Óvárosi téren', 'Staroměstské náměstí', 50.087445, 14.420971],
  [1, '12:30', 1, 'Átkelés a Károly hídon', 'Karlův most', 50.086390, 14.411940],
  [2, '10:00', 0, 'Szent Vitus-székesegyház', 'Katedrála svatého Víta', 50.090864, 14.400571],
  [2, '15:00', 1, 'Séta a Kisoldali téren', 'Malostranské náměstí', 50.088114, 14.404331],
] as const;

try {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const existing = await pool.query('SELECT id FROM users WHERE lower(email) = lower($1)', [DEMO_EMAIL]);
  let userId: string;
  if (existing.rows[0]) {
    userId = existing.rows[0].id;
    await pool.query(
      `UPDATE users SET password_hash=$1, first_name='Dorina', last_name='Rácz',
       full_name='Rácz Dorina', home_city='Budapest', default_currency='HUF', updated_at=now()
       WHERE id=$2`,
      [passwordHash, userId],
    );
  } else {
    const inserted = await pool.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, full_name, terms_accepted_at, home_city, default_currency)
       VALUES ($1,$2,'Dorina','Rácz','Rácz Dorina',now(),'Budapest','HUF')
       RETURNING id`,
      [DEMO_EMAIL, passwordHash],
    );
    userId = inserted.rows[0].id;
  }

  for (const trip of trips) {
    const [id, name, destinationName, country, tripType, startDate, endDate, travelers, budget, currency, description] = trip;
    await pool.query(
      `INSERT INTO trips (id, owner_id, name, destination_name, country, trip_type, start_date, end_date, travelers, budget, currency, description, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'manual')
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         destination_name = EXCLUDED.destination_name,
         country = EXCLUDED.country,
         trip_type = EXCLUDED.trip_type,
         start_date = EXCLUDED.start_date,
         end_date = EXCLUDED.end_date,
         travelers = EXCLUDED.travelers,
         budget = EXCLUDED.budget,
         currency = EXCLUDED.currency,
         description = EXCLUDED.description,
         updated_at = now()`,
      [id, userId, name, destinationName, country, tripType, startDate, endDate, travelers, budget, currency, description],
    );

    await pool.query(`UPDATE trips SET destination_id = d.id
      FROM destinations d
      WHERE trips.id = $1 AND d.name = $2`, [id, destinationName]);

    await pool.query(`DELETE FROM activities WHERE trip_id = $1`, [id]);
    await pool.query(`DELETE FROM stays WHERE trip_id = $1`, [id]);
    await pool.query(`DELETE FROM transports WHERE trip_id = $1`, [id]);
    await pool.query(`DELETE FROM packing_items WHERE trip_id = $1`, [id]);
    await pool.query(`DELETE FROM trip_days WHERE trip_id = $1`, [id]);

    await pool.query(
      `INSERT INTO trip_days (trip_id, day_number, title)
       VALUES ($1,1,'Érkezés és felfedezés'), ($1,2,'Kulturális látnivalók')`,
      [id],
    );
    if (destinationName === 'Prága') {
      for (const activity of pragueActivities) {
        await pool.query(
          `INSERT INTO activities (trip_id, day_number, start_time, sort_order, title, location, latitude, longitude)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [id, ...activity],
        );
      }
    } else {
      await pool.query(
        `INSERT INTO activities (trip_id, day_number, start_time, duration_min, sort_order, title, location, category, cost, note, is_ai)
         VALUES
           ($1,1,'09:00',90,0,$2,$3,'sight',0,'A nap kezdete friss indulással.',false),
           ($1,1,'12:30',75,1,'Helyi ebéd',$3,'food',25,NULL,false),
           ($1,2,'10:00',120,0,'Fő látnivaló látogatása',$3,'culture',30,NULL,false),
           ($1,2,'15:00',90,1,'Sétálóút és fotózás',$3,'sight',0,NULL,false)`,
        [id, `${destinationName} fő látnivalója`, destinationName],
      );
    }
    await pool.query(
      `INSERT INTO stays (trip_id, name, address, check_in, check_out, booking_ref, price, notes)
       VALUES ($1,$2,$3,$4,$5,'DEMO-BOOKING',450,'Minta szállásfoglalás a részletes nézethez.')`,
      [id, `${destinationName} belvárosi szállás`, `${destinationName} belvárosa`, startDate, endDate],
    );
    await pool.query(
      `INSERT INTO transports (trip_id, transport_type, scope, from_place, to_place, depart_at, arrive_at, booking_ref, cost, notes)
       VALUES
         ($1,'flight','journey','Budapest',$2,$3,$4,'BUD-DEMO',300,'Odajutás'),
         ($1,'flight','journey',$2,'Budapest',$5,$6,'HUN-DEMO',300,'Hazautazás')`,
      [id, destinationName, `${startDate}T09:00:00`, `${startDate}T12:00:00`, `${endDate}T16:00:00`, `${endDate}T19:00:00`],
    );
    await pool.query(
      `INSERT INTO packing_items (trip_id, label, group_code, is_packed, is_ai, sort_order)
       VALUES
         ($1,'Útlevél vagy személyi igazolvány','docs',true,false,0),
         ($1,'Töltő és powerbank','tech',false,false,1),
         ($1,'Kényelmes cipő','clothes',false,false,2),
         ($1,'Napról napra szükséges gyógyszerek','toiletries',false,false,3),
         ($1,'Útikalauz','other',false,true,4)`,
      [id],
    );
  }

  await pool.query(
    `INSERT INTO favorite_trips (user_id, trip_id)
     VALUES ($1, '00000000-0000-4000-8000-000000000002'),
            ($1, '00000000-0000-4000-8000-000000000005')
     ON CONFLICT DO NOTHING`,
    [userId],
  );

  console.log(`Demófiók előkészítve: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
} finally {
  await pool.end();
}
