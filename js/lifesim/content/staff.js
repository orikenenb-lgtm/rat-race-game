// מסלול חיים — chapter 5 ("עובדים"): the numbers and the Hebrew words of employment. DATA ONLY.
// GAME ASSUMPTIONS ("הנחת סימולציה" — a plain version of how it usually goes, never a statement about the law or advice):
//   - the wage is a gross monthly wage; the employer adds ONE plain percentage on top (pension, national insurance and the like)
//   - the first `trialMonths` are a trial: either side can end it at once, nothing is owed except the wage already earned
//   - after the trial a notice of `noticeMonths` month, and (if the employer ends it, or an unpaid wage makes the employee leave,
//     or the business is closed under the owner) a severance of one gross month for every full year served — from `severanceFrom` months on
//   - a wage that is not paid on its day is a breach: a late-payment addition on what was missing, the employee's trust falls,
//     and after `quitLate` months in a row the employee leaves
// The employment is a contract of kind 'employment' (sim/contracts.js, schema 7); the monthly payroll is sim/staff.js.
export const STAFF = Object.freeze({
  slots: Object.freeze({
    f: Object.freeze({ person: 'staffa', role: 'junior', model: 'employee-f', wageMulBp: 10000, wageMin: 3200, boostBp: 2000, feeShekels: 1800, title: 'עובדת במשרה חלקית' }),
    m: Object.freeze({ person: 'staffb', role: 'key', model: 'employee-m', wageMulBp: 19000, wageMin: 6000, boostBp: 4200, feeShekels: 3200, title: 'מנהל משמרות עם ניסיון' }),
  }),
  employerBp: 2000,            // the employer's extra percentage on top of the gross wage
  trialMonths: 3, trialBoostBp: 5000, noticeMonths: 1,
  severanceFrom: 12,           // months of service from which a severance is owed (one gross month for each full year)
  lateBp: 1000,                // the late-payment addition on the part of a wage that was not paid (charged with the next wage)
  quitLate: 2,                 // unpaid wage months in a row after which the employee leaves
  absentBp: 900,               // chance of an absent month (a draw fixed by the seed, the employee and the month)
  quitMoraleMax: 1, quitBp: 3000,
  moraleStart: 3, moraleMax: 5,
  keyDipBp: [1200, 800, 400],  // turnover lost in the three months after the experienced employee has gone
  absentKeyDipBp: 400,         // turnover lost in a month the experienced employee is away
  raiseBp: 1000,
  stall: Object.freeze({ id: 'stall5', price: 7500, rev: 13500, cogsBp: 5800, rent: 1800, wages: 2400, other: 600 }),   // ₪, start price level
  absentWhy: Object.freeze(['חופש', 'מילואים', 'סיבה אישית']),
  maxActive: 2,
  maxHires: 2, rehireWait: 2,   // a slot can be hired again after its person left (at most `maxHires` times in a life, `rehireWait` months after the end) — a fee is paid every time, so a loop never makes money
});
/** The Hebrew words. A text with a {g:…} token reaches the screen through lang.render. */
export const WORDS = Object.freeze({
  title: 'צוות',
  role: Object.freeze({ junior: 'עובדת במשרה חלקית', key: 'מנהל משמרות' }),
  status: Object.freeze({ active: 'עובד', trial: 'בתקופת ניסיון', ending: 'בהודעה מראש', ended: 'סיים' }),
  end: Object.freeze({ quit: 'ההעסקה הסתיימה ביוזמת העובד', dismissed: 'ההעסקה הסתיימה ביוזמתך', unpaid: 'ההעסקה הסתיימה אחרי משכורת שלא שולמה', trial: 'ההעסקה הסתיימה בתקופת הניסיון', asset: 'העסק נסגר, וההעסקה הסתיימה איתו' }),
  late: 'משכורת שלא שולמה בזמן: תוספת הלנה על מה שחסר, והעובד מאבד אמון',
  assumption: 'הנחת סימולציה',
});
