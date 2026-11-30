// מסלול חיים — entry jobs (brief §11 "עבודה", §20 "שלושה מסלולי תעסוקה"). DATA ONLY. GAME ASSUMPTIONS — see 03-ECONOMY.md §3.
// gross: monthly gross pay in whole ₪ at the start level of prices. hoursWeek feeds the time / energy system (wave 2).
// hireBp: chance per application month in a normal economy. layoffBp: chance per month of losing the job in a normal economy.
// need(person) is expressed as data: {skill: min} and / or edu list; ANY of `needAny` is enough.
export const JOBS = Object.freeze([
  { id: 'service', track: 'service', name: 'עבודה במשמרות — שירות ומכירות', gross: 7200, hoursWeek: 42, hireBp: 7000, layoffBp: 120, raiseBp: 150,
    needAny: null },
  { id: 'trade', track: 'trade', name: 'עוזר טכנאי', title: 'עוזר טכנאי|עוזרת טכנאי', gross: 8400, hoursWeek: 45, hireBp: 5000, layoffBp: 80, raiseBp: 300,
    needAny: [{ skill: 'practical', min: 1 }, { edu: 'tech' }, { conn: 'cousin_trade' }] },
  { id: 'office', track: 'office', name: 'תמיכה טכנית במשרד', gross: 9300, hoursWeek: 42, hireBp: 3500, layoffBp: 70, raiseBp: 350,
    needAny: [{ skill: 'digital', min: 2 }, { edu: 'tech' }, { edu: 'bagrut', skill: 'people', min: 2 }] },
  { id: 'family_firm', track: 'family', name: 'תפקיד זוטר בעסק המשפחתי', gross: 6800, hoursWeek: 48, hireBp: 10000, layoffBp: 20, raiseBp: 200,
    needAny: [{ conn: 'family_firm' }] },
]);
export const jobById = (id) => JOBS.find((j) => j.id === id) || null;
