// מסלול חיים — chapter 8 ("לקוח מעבר לים"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/export.js).
// What is NEW: a client in another country who pays in another currency and later than you would like. The game never says which terms are right: it shows what each pack of
// terms does to the money you wait for (an advance that stays with you, a letter of credit that moves the risk to a bank, a fixed rate that moves the risk of the euro to someone else — each for a price)
// and what the client's own record says, when you asked for it.
// SIX counted goals, five needed (ceil 80 %: balance showed a passive life cannot finish and a greedy one can, with risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// three orders paid in full under terms that protected (an advance of at least 30 %, a letter of credit, or a fixed rate on the balance). An order that was written off never counts. A route exists for every
// track: an order needs the goods paid for out of the account (stability: a small order with an advance needs little), work or a shop is not required (career, assets), a shop is not either (business).
// The other five are the cushion, the clean months, the growth, two sources of income and the limit of what is owed to you without protection. Every number is relative to the player's own month (`growUnit`).
// Texts are impersonal (G11).
export const CHAPTER8_GOALS = Object.freeze([
  { id: 'export', kind: 'export', must: true, tracks: ['career', 'business', 'assets', 'stability'], keep: 'once', orders: 3,
    text: 'שלוש הזמנות ללקוח מעבר לים ששולמו במלואן, בתנאים שהגנו: מקדמה, מכתב אשראי או שער קבוע. הזמנה שנמחקה לא נספרת' },
  { id: 'expo', kind: 'expo', tracks: ['stability', 'business'], keep: 'once', months: 6, expoBp: 40000,
    text: 'חשיפה מוגבלת: שישה חודשים שבהם מה שלקוחות חייבים לך ועוד לא שולם, בלי מכתב אשראי ובלי שער קבוע, לא עבר ארבעה חודשי הוצאות של הבית' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 6, propMonths: 1,
    text: 'כרית ביטחון: שישה חודשי הוצאות בחשבון, ועוד חודש של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'clean', kind: 'clean', r6: { months: 12, text: '12 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' }, tracks: ['stability'], keep: 'held', months: 24, regain: 3,
    text: '24 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 9, strong4: { months: 12, bp: 12000 },
    text: 'הכנסה שלא עומדת על רגל אחת: תשעה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, הזמנה מעבר לים, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'grow', kind: 'grow', r6: { baseBp5: 3000, text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות מ־30% ממה שהיה כשהפרק נפתח' }, tracks: ['assets', 'career'], keep: 'held', months: 6, months5: 6, words: { 6: 'שישה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 7500,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
