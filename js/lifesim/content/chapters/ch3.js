// מסלול חיים — chapter 3 ("מעבר לים"): the counted goals. DATA ONLY (rules: sim/chapters.js).
// What is NEW: a second country and a second currency. A flat abroad is priced, rented and repaired in euro; every
// payment and every receipt is converted at the rate of that day with a spread, so the same rent is worth a different
// amount each month, and it can only be run through a local agent. And one source of income is no longer enough: the
// chapter counts months in which money came from two different sources.
// RULES ≤ 3 (lives that started before the review of work/life-globe): six goals, five needed — a salary ALONE reaches 4
// and needs one more source of income.
// RULES ≥ 4 (brief §20: a chapter can be completed by DEPTH in one track): a seventh goal, `depth`, and six of seven are
// needed. A life that goes deep in ONE track — a career to its top with a certificate or two years in a senior position,
// a shop that has run two years and ended a year of months with a profit, or two years of rent from a tenant — reaches lead + depth + sources (by its
// `strong` alternative: one source of income that carries the household 1.2 times over for a year) + the three held goals
// = 6 of 7 without ever buying a property; a life that spreads out (a flat abroad, two sources) reaches 6 without the depth.
// A goal that carries `rules: n` exists only for a life on rules ≥ n; a field ending in `4` is read only on rules ≥ 4,
// one ending in `5` only on rules ≥ 5.
export const CHAPTER3_GOALS = Object.freeze([
  { id: 'lead', kind: 'lead', tracks: ['career', 'business'], keep: 'once', level: 3, months: 6,
    text: 'אחריות על אחרים: דרגה 3 בעבודה, או שישה חודשים שבהם נכס או עסק שלך נוהל בידי מישהו אחר והשאיר רווח' },
  { id: 'abroad', kind: 'abroad', tracks: ['assets'], keep: 'once', months: 6,
    text: 'שישה חודשים שבהם שוכר שילם על נכס שלך במדינה שנייה' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6,
    strong4: { months: 12, bp: 12000 },
    text: 'שישה חודשים שבכל אחד מהם הגיעה הכנסה משני מקורות שונים לפחות: משכורת, עסק, שכר דירה',
    text4: 'הכנסה שלא עומדת על רגל אחת חלשה: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, שכר דירה) — או 12 חודשים שבהם ההכנסה מעבודה או מעסק לבדה כיסתה את כל הוצאות החודש פי 1.2' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 4, propMonths: 3,
    text: 'כרית ביטחון: ארבעה חודשי הוצאות בחשבון, ועוד שלושה חודשי עלויות קבועות לכל נכס — בלי מינוס' },
  { id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 12, regain: 3,
    text: '12 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  // RULES ≥ 5 (03-ECONOMY §19.3, §20): fifteen months of outgo instead of nine — nine was passed by almost every life that
  // was not in trouble. ONE source of truth: the number (`months` / `months5`) is also the number in the sentence —
  // `{months}` is written from it by sim/chapters.js (`words` gives the Hebrew spelling where there is one).
  // RULES ≥ 5 after the integration (03-ECONOMY §23): a month is what the household itself costs (housing and living — not
  // the family's help or debt payments), never less than a room in a shared flat; the growth is also at least the net worth
  // the chapter opened with (`baseBp5`: the goal is relative to the player's own starting point); family money that arrived
  // during the chapter is not growth. [life-tune] 14 → 16 months (03-ECONOMY §26, balance-log §10: the human-like styles
  // completed chapter 3 in 53–85 % with a middle background; the sentence takes the number from `months5`).
  { id: 'grow', kind: 'grow', r6: { months5: 6, baseBp5: 1000, words: { 6: 'שישה' }, text5: 'השווי הנקי גדל מאז שהפרק נפתח בשישה חודשי הוצאות, ולא פחות מ־10% ממה שהיה כשהפרק נפתח' }, tracks: ['assets', 'career'], keep: 'held', months: 9, months5: 16, words: { 9: 'תשעה', 14: '־14', 15: '־15' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 10000,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח',
    text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
  { id: 'depth', kind: 'depth', rules: 4, tracks: ['career', 'business', 'assets'], keep: 'once', level: 3, cert: true, seniorMonths: 24, bizMonths: 24, bizProfitMonths: 12, rentMonths: 24,
    text: 'עומק במסלול אחד: דרגה 3 בעבודה יחד עם תעודה מקצועית, או 24 חודשי משכורת בדרגה 2 ומעלה; עסק שפעל 24 חודשים ו־12 מהם הסתיימו ברווח; או 24 חודשים שבהם שוכר שילם לך שכר דירה' },
]);
