// מסלול חיים — chapter 11 ("שנה קשה"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/recession.js).
// What is NEW: a downturn the player does not choose and cannot time. For twelve months demand falls, prime rises and the bank pulls its limits in; the tools are told in plain words and none is "the" answer:
// a committed credit line that has to be agreed BEFORE it is needed (and costs a fee even if it never is), a request to a landlord or a supplier to wait (they may say yes, half, or no, and what is deferred comes back with a premium),
// a worker whose hours can be cut by agreement or whose job can end with severance (and who has to be hired back, with a cost, when it is over), and for a salaried life a draw whether the job is among those that close.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// twelve recession months with no unpaid bill and no enforced arrangement — or, for a life that borrowed and took risks, credit that was really used (at least half a month of the household's costs) and was repaid in full by the end,
// with no enforced arrangement at any time. Both are real choices and both cost something; every track reaches it its own way (a job pays for the cushion, a shop has its worker and its lease, a fund can be sold).
// The other five: readiness (a committed line or a cushion on the day it started), the cushion (12 months), the clean months, two sources of income and the growth (three months). Every number is relative to the household's own
// month (`growUnit`, `unitOf`) — no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER11_GOALS = Object.freeze([
  { id: 'through', kind: 'through', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12,
    text: 'לעבור 12 חודשי האטה בלי חשבון שלא שולם ובלי הסדר חוב כפוי, או לקחת אשראי של ממש ולהחזיר אותו כולו עד סוף ההאטה, בלי הסדר חוב כפוי בשום שלב' },
  { id: 'ready', kind: 'ready', tracks: ['stability', 'business'], keep: 'once',
    text: 'להיות מוכנים ביום שההאטה התחילה: מסגרת אשראי שסוכמה מראש, או כרית של ארבעה חודשי הוצאות בחשבון' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 12, propMonths: 1,
    text: 'כרית ביטחון: 12 חודשי הוצאות בחשבון, ועוד חודש של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'clean', kind: 'clean', r6: { months: 12, text: '12 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' }, tracks: ['stability'], keep: 'held', months: 30, regain: 3,
    text: '30 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, מכירות מהקו מספרד, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'grow', kind: 'grow', tracks: ['assets', 'career'], keep: 'held', months: 3, months5: 3, words: { 3: 'שלושה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 3500,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
