/* =============================================================
   Itinera – kezdőlap tartalma (szövegek, úti célok, minta útitervek)
   A demó szimulált: előre elkészített mintákból áll össze, mint a mockup generátora.
   ============================================================= */

export const NAV_LINKS = [
  { href: '#hogyan', label: 'Hogyan működik' },
  { href: '#funkciok', label: 'Funkciók' },
  { href: '#uticelok', label: 'Úti célok' },
  { href: '#gyik', label: 'GYIK' },
];

export const STEPS = [
  {
    icon: 'edit',
    title: 'Írd le, mire vágysz',
    text: 'Úti cél, időtartam, létszám, keret, vagy csak egy hangulat: „laza, gasztrós hétvége”. Saját szavaiddal, űrlap nélkül.',
    doodle: 'map',
  },
  {
    icon: 'sparkle',
    title: 'Az AI összeállítja',
    text: 'Napi bontású program időpontokkal és helyszínekkel, tempóhoz igazítva, költségbecsléssel együtt.',
    doodle: 'balloon',
  },
  {
    icon: 'checklist',
    title: 'Szerkeszd és indulj',
    text: 'Mozgasd, töröld vagy egészítsd ki a programokat, rögzítsd a foglalásokat, és kövesd a költségeket.',
    doodle: 'suitcase',
  },
];

export const TRAVEL_STYLES = [
  { label: 'Pihenős', icon: 'coffee' },
  { label: 'Kulturális', icon: 'landmark' },
  { label: 'Gasztronómiai', icon: 'utensils' },
  { label: 'Kalandos', icon: 'leaf' },
  { label: 'Romantikus', icon: 'heart' },
];

export const FEATURES = [
  { icon: 'calendar', title: 'Napi útiterv', text: 'Időrendi lista helyszínekkel, időtartammal és megjegyzésekkel. A sorrendet bármikor átrendezheted.', doodle: 'ticket', tone: 1 },
  { icon: 'bed', title: 'Szállás és közlekedés', text: 'Foglalási számok, be- és kijelentkezés, járatok és vonatok, minden egy helyen.', doodle: 'plane', tone: 2 },
  { icon: 'wallet', title: 'Költségvetés', text: 'Rögzítsd a kiadásokat kategóriánként, és lásd, mennyi maradt a keretből. Forint, euró, dollár, font és frank.', doodle: 'coins', tone: 3 },
  { icon: 'map', title: 'Térkép', text: 'A programok helyszínei napi bontásban, a bejárás sorrendjében.', doodle: 'compass', tone: 4 },
  { icon: 'checklist', title: 'Csomaglista', text: 'Kategóriákba rendezett lista, amit pipálgatva készülhetsz az útra.', doodle: 'suitcase', tone: 2 },
  { icon: 'share', title: 'Megosztás és nyomtatás', text: 'Oszd meg az utazást útitársakkal, vagy nyomtasd ki az útitervet papíron is.', doodle: 'heart', tone: 1 },
];

export const FAQ = [
  {
    q: 'Mit tud az AI útitervgenerátor?',
    a: 'A leírásod alapján (úti cél, időtartam, létszám, költségkeret, utazási stílus, érdeklődés és tempó) napi bontású tervet készít időpontokkal, helyszínekkel és költségbecsléssel. Az eredmény kiindulópont: elmentés előtt minden programját szerkesztheted.',
  },
  {
    q: 'Kell regisztrálni a kipróbáláshoz?',
    a: 'Böngészni és a fenti rövid bemutatót kipróbálni fiók nélkül is lehet. A teljes útiterv elkészítéséhez, mentéséhez és szerkesztéséhez, valamint a költségvetéshez, a térképhez és a csomaglistához be kell jelentkezni, vagy létre kell hozni egy fiókot.',
  },
  {
    q: 'Szerkeszthetem a generált útitervet?',
    a: 'Igen. A programokat áthelyezheted, törölheted, újakat adhatsz hozzá, és megadhatod a szállást, a közlekedést és a kiadásokat is.',
  },
  {
    q: 'Milyen pénznemben tervezhetek?',
    a: 'Forintban, euróban, amerikai dollárban, angol fontban és svájci frankban. A több pénznemű összesítések tájékoztató árfolyamokkal számolnak.',
  },
  {
    q: 'Dolgozhatok sötét módban?',
    a: 'Igen, a felület követi a készüléked beállítását, és a fejlécben kézzel is válthatsz világos és sötét megjelenés között.',
  },
];

/* Úti célok (a mockup törzsadataiból): kép (Unsplash), leírás, szezon, napi átlagköltség fejenként (EUR) */
export const DESTINATIONS = {
  rome: {
    name: 'Róma', country: 'Olaszország', img: '1552832230-c0197dd311b5', alt: 'A Colosseum alkonyatkor',
    tagline: 'Ókori romok, római tészta, esti piazzák', season: 'április–június, szeptember–október', daily: 140,
    match: /\b(rom(a|aba|aban|abol|at|ai|aig|ara)|rome)\b/,
    days: 5,
    intro: 'Róma rétegesen mutatja meg magát: az ókori romok mellett hangulatos negyedek és családi trattoriák várnak.',
    style: { icon: 'landmark', label: 'Kulturális' }, pace: 'Kiegyensúlyozott',
    interests: ['Történelem', 'Gasztronómia', 'Kevésbé turistás helyek'],
    plan: [
      { title: 'Érkezés és Centro Storico', items: [
        { t: '14:00', title: 'Bejelentkezés a szállásra', place: 'Centro Storico', cat: 'rest' },
        { t: '16:00', title: 'Séta: Campo de’ Fiori és Piazza Navona', place: 'Piazza Navona', cat: 'sight' },
        { t: '19:30', title: 'Vacsora egy családi trattoriában', place: 'Piazza del Fico', cat: 'food', cost: 70 },
      ] },
      { title: 'Ókori Róma', items: [
        { t: '08:30', title: 'Colosseum, időpontos belépővel', place: 'Piazza del Colosseo', cat: 'sight', cost: 36 },
        { t: '11:15', title: 'Forum Romanum és Palatinus-domb', place: 'Via della Salara Vecchia', cat: 'sight' },
        { t: '13:30', title: 'Ebéd Montiban', place: 'Via della Madonna dei Monti', cat: 'food', cost: 56 },
        { t: '15:30', title: 'Kapitóliumi Múzeumok', place: 'Piazza del Campidoglio', cat: 'culture', cost: 32 },
      ] },
    ],
  },
  paris: {
    name: 'Párizs', country: 'Franciaország', img: '1502602898657-3e91760cbb34', alt: 'Az Eiffel-torony a Szajna felől',
    tagline: 'Múzeumok, bisztrók, szajnai séták', season: 'április–június, szeptember', daily: 170,
    match: /\b(parizs\w*|paris)\b/,
    days: 4,
    intro: 'Párizsban a nagy múzeumok és a kis bisztrók egyformán fontosak: a terv mindkettőnek hagy időt.',
    style: { icon: 'heart', label: 'Romantikus' }, pace: 'Laza',
    interests: ['Múzeumok, művészet', 'Gasztronómia', 'Építészet'],
    plan: [
      { title: 'Le Marais', items: [
        { t: '13:00', title: 'RER B a reptérről a belvárosba', place: 'Charles de Gaulle (CDG)', cat: 'transport', cost: 23 },
        { t: '16:00', title: 'Le Marais és a Place des Vosges', place: 'Place des Vosges', cat: 'sight' },
        { t: '20:00', title: 'Vacsora egy marais-i bisztróban', place: 'Rue Vieille du Temple', cat: 'food', cost: 90 },
      ] },
      { title: 'Louvre és a Szajna', items: [
        { t: '09:00', title: 'Louvre, a nagy klasszikusok', place: 'Rue de Rivoli', cat: 'culture', cost: 44 },
        { t: '13:00', title: 'Piknik a Tuileriákban', place: 'Jardin des Tuileries', cat: 'food', cost: 24 },
        { t: '15:30', title: 'Musée de l’Orangerie', place: 'Jardin des Tuileries', cat: 'culture', cost: 25 },
        { t: '20:30', title: 'Szajna-hajózás naplementekor', place: 'Port de la Bourdonnais', cat: 'sight', cost: 36 },
      ] },
    ],
  },
  barcelona: {
    name: 'Barcelona', country: 'Spanyolország', img: '1583422409516-2895a77efded', alt: 'Az Eixample negyed és a Sagrada Família felülről',
    tagline: 'Gaudí, tapas és tengerpart', season: 'május–június, szeptember', daily: 130,
    match: /\bbarcelon\w*/,
    days: 6,
    intro: 'Barcelona egyszerre nagyváros és tengerparti üdülőhely: Gaudí épületei után a strand és a tapasbárok következnek.',
    style: { icon: 'utensils', label: 'Gasztronómiai' }, pace: 'Kiegyensúlyozott',
    interests: ['Gasztronómia', 'Tengerpart', 'Éjszakai élet'],
    plan: [
      { title: 'Gòtic negyed és tapas', items: [
        { t: '10:00', title: 'Séta a Barri Gòtic sikátoraiban', place: 'Barri Gòtic', cat: 'sight' },
        { t: '13:00', title: 'Piaci ebéd, tapas a pultnál', place: 'La Boqueria', cat: 'food', cost: 40 },
        { t: '17:00', title: 'Pihenő a Ciutadella parkban', place: 'Parc de la Ciutadella', cat: 'rest' },
        { t: '21:00', title: 'Tapas-kör El Bornban', place: 'El Born', cat: 'food', cost: 55 },
      ] },
      { title: 'Gaudí napja', items: [
        { t: '09:30', title: 'Sagrada Família, időpontos belépővel', place: 'Carrer de Mallorca', cat: 'sight', cost: 33 },
        { t: '12:30', title: 'Ebéd Gràciában', place: 'Gràcia', cat: 'food', cost: 35 },
        { t: '15:30', title: 'Park Güell', place: 'Park Güell', cat: 'nature', cost: 14 },
        { t: '20:30', title: 'Vacsora az Eixample negyedben', place: 'Eixample', cat: 'food', cost: 60 },
      ] },
    ],
  },
  lisbon: {
    name: 'Lisszabon', country: 'Portugália', img: '1585208798174-6cedd86e019a', alt: 'Sárga villamos Lisszabon belvárosában',
    tagline: 'Villamosok, fado és pastel de nata', season: 'március–június, szeptember–október', daily: 110,
    match: /\b(lisszabon\w*|lisbon\w*|lisboa)/,
    days: 4,
    intro: 'Lisszabon dombos, kanyargós és barátságos: a terv a villamosvonalakat és a kilátópontokat is kihasználja.',
    style: { icon: 'camera', label: 'Fotós' }, pace: 'Laza',
    interests: ['Fotózás', 'Kevésbé turistás helyek', 'Gasztronómia'],
    plan: [
      { title: 'Alfama és Graça', items: [
        { t: '09:30', title: 'Villamosút Alfama felé', place: '28-as villamos', cat: 'transport', cost: 3 },
        { t: '11:30', title: 'Kilátó a város felett', place: 'Miradouro da Senhora do Monte', cat: 'sight' },
        { t: '13:30', title: 'Ebéd egy helyi tascában', place: 'Graça', cat: 'food', cost: 18 },
        { t: '17:30', title: 'Naplemente a tetőkön', place: 'Alfama', cat: 'sight' },
      ] },
      { title: 'Belém és LX Factory', items: [
        { t: '10:00', title: 'Jerónimos-kolostor', place: 'Belém', cat: 'culture', cost: 12 },
        { t: '11:45', title: 'Pastel de nata a forrásnál', place: 'Belém', cat: 'food', cost: 4 },
        { t: '14:30', title: 'LX Factory, műhelyek és boltok', place: 'LX Factory', cat: 'shopping' },
        { t: '20:00', title: 'Fado-vacsora Alfamában', place: 'Alfama', cat: 'food', cost: 40 },
      ] },
    ],
  },
  alps: {
    name: 'Svájci Alpok', country: 'Svájc', img: '1506905925346-21bda4d32df4', alt: 'Hegycsúcsok a ködtenger felett Zermatt közelében',
    tagline: 'Gleccserek, panorámavasutak, túraösvények', season: 'július–szeptember, december–március', daily: 230,
    match: /\b(alpok\w*|alpesi|alps|zermatt\w*|svajc\w*|matterhorn)/,
    days: 5,
    intro: 'Zermatt környékén az időjárás diktál: a kilátós programokat a reggeli órákra tettük, amikor a legtisztább az ég.',
    style: { icon: 'leaf', label: 'Kalandos' }, pace: 'Intenzív',
    interests: ['Természet, túrázás', 'Fotózás'],
    plan: [
      { title: 'Zermatt és Gornergrat', items: [
        { t: '09:00', title: 'Fogaskerekű a Gornergratra', place: 'Zermatt', cat: 'transport', cost: 70 },
        { t: '11:00', title: 'Túra a Riffelsee-hez, a Matterhorn tükörképéért', place: 'Riffelsee', cat: 'nature' },
        { t: '14:00', title: 'Ebéd egy hegyi vendéglőben', place: 'Riffelalp', cat: 'food', cost: 35 },
        { t: '17:30', title: 'Pihenő és vacsora a faluban', place: 'Zermatt', cat: 'rest' },
      ] },
      { title: 'Öt tó túra', items: [
        { t: '08:00', title: 'Felvonó Sunneggába', place: 'Sunnegga', cat: 'transport', cost: 25 },
        { t: '09:00', title: 'Öt tó túra (5-Seenweg)', place: 'Sunnegga–Zermatt', cat: 'nature' },
        { t: '13:00', title: 'Piknik az egyik tónál', place: 'Grindjisee', cat: 'food', cost: 20 },
        { t: '18:30', title: 'Vacsora és pihenés', place: 'Zermatt', cat: 'food', cost: 50 },
      ] },
    ],
  },
  santorini: {
    name: 'Szantorini', country: 'Görögország', img: '1570077188670-e3a8d69ac5ff', alt: 'Oia fehér házai naplementekor',
    tagline: 'Kalderapanoráma és vulkanikus strandok', season: 'május–október', daily: 160,
    match: /\b(szantorin\w*|santorin\w*)/,
    days: 5,
    intro: 'Szantorinin a naplemente a nap fő eseménye: a délutánokat ehhez igazítottuk.',
    style: { icon: 'coffee', label: 'Pihenős' }, pace: 'Laza',
    interests: ['Tengerpart', 'Fotózás', 'Építészet'],
    plan: [
      { title: 'Fira és Imerovigli', items: [
        { t: '10:00', title: 'Séta Firától Imerovigliig a kaldera szélén', place: 'Kaldera-ösvény', cat: 'sight' },
        { t: '13:30', title: 'Ebéd tengerre néző tavernában', place: 'Imerovigli', cat: 'food', cost: 35 },
        { t: '16:00', title: 'Pihenő a szálláson', place: 'Imerovigli', cat: 'rest' },
        { t: '19:30', title: 'Naplemente a Skaros-szikláról', place: 'Skaros', cat: 'sight' },
      ] },
      { title: 'Oia', items: [
        { t: '09:00', title: 'Oia reggel, kevés turistával', place: 'Oia', cat: 'sight' },
        { t: '12:00', title: 'Fürdés az Ammoudi-öbölben', place: 'Ammoudi', cat: 'nature' },
        { t: '14:00', title: 'Halas ebéd a kikötőben', place: 'Ammoudi', cat: 'food', cost: 40 },
        { t: '19:45', title: 'Naplemente Oiában', place: 'Oia', cat: 'sight' },
      ] },
    ],
  },
};

/* Kategóriák ikonja és neve (a mockup ACTIVITY_CATEGORIES-éhez igazítva) */
export const CATEGORIES = {
  sight: { label: 'Látnivaló', icon: 'camera' },
  culture: { label: 'Múzeum, kultúra', icon: 'landmark' },
  food: { label: 'Étkezés', icon: 'utensils' },
  rest: { label: 'Pihenés', icon: 'coffee' },
  transport: { label: 'Közlekedés', icon: 'train' },
  nature: { label: 'Természet', icon: 'leaf' },
  shopping: { label: 'Vásárlás', icon: 'bag' },
};

/* Minta-leírások a bemutatóhoz */
export const DEFAULT_PROMPT =
  'Tervezz nekem egy ötnapos római utazást két főre, közepes költségkerettel. Szeretjük a történelmet, a hangulatos éttermeket és a kevésbé turistás helyeket.';

export const SAMPLE_PROMPTS = [
  { key: 'rome', label: 'Történelmi Róma', prompt: DEFAULT_PROMPT },
  { key: 'paris', label: 'Romantikus Párizs', prompt: 'Romantikus, négynapos párizsi hétvége kettesben júniusban. Szeretjük a múzeumokat és a jó bisztrókat, a tempó legyen laza.' },
  { key: 'barcelona', label: 'Gasztro Barcelona', prompt: 'Hatnapos gasztrotúra Barcelonában négy főre augusztusban. Tapas, piacok, egy kis tengerpart és éjszakai élet is férjen bele.' },
  { key: 'alps', label: 'Aktív Alpok', prompt: 'Aktív, ötnapos kirándulás a svájci Alpokba három főre. Túrázás, kilátópontok, intenzív tempó, magasabb költségkerettel.' },
  { key: 'lisbon', label: 'Lisszabon kevésből', prompt: 'Olcsó, négynapos lisszaboni utazás egyedül tavasszal. Rejtett helyek, fotózás és helyi ételek érdekelnek.' },
];

/* Példa-utazás az „Betekintés” szakaszhoz (a mockup Róma-mintájából) */
export const PREVIEW_TRIP = {
  name: 'Tavaszi Róma kettesben',
  dates: '2027. április 12–17.',
  budget: 1800,
  day: {
    title: '2. nap · Ókori Róma',
    items: [
      { t: '08:30', title: 'Colosseum, időpontos belépővel', place: 'Piazza del Colosseo', cat: 'sight', cost: 36 },
      { t: '11:15', title: 'Forum Romanum és Palatinus-domb', place: 'Via della Salara Vecchia 5', cat: 'sight' },
      { t: '13:30', title: 'Ebéd Montiban', place: 'Via della Madonna dei Monti 9', cat: 'food', cost: 56 },
      { t: '15:30', title: 'Kapitóliumi Múzeumok', place: 'Piazza del Campidoglio', cat: 'culture', cost: 32 },
      { t: '19:30', title: 'Aperitivo a Monti negyedben', place: 'Piazza della Madonna dei Monti', cat: 'food', cost: 40 },
    ],
  },
  expenses: [
    { label: 'Közlekedés', icon: 'plane', amount: 292 },
    { label: 'Szállás', icon: 'bed', amount: 282 },
    { label: 'Programok és belépők', icon: 'ticket', amount: 280 },
    { label: 'Egyéb', icon: 'wallet', amount: 24 },
  ],
  packing: [
    { label: 'Személyi igazolvány', done: true },
    { label: 'Repülőjegyek (applikációban)', done: true },
    { label: 'Könnyű dzseki', done: true },
    { label: 'Kényelmes sétacipő', done: false },
    { label: 'Kendő a templomokhoz', done: false },
    { label: 'Naptej', done: false },
    { label: 'Powerbank', done: false },
  ],
};
