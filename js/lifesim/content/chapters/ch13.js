// מסלול חיים — chapter 13 ("מטבע שלישי"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/fx.js).
// What is NEW: a third currency. A client in London pays in pounds three months after the invoice; the rate moves in between, to either side, and the game never says which way. The tools are told in plain words and none is "the" answer:
// a forward (a fixed rate for a fee, a duty that is settled whichever way the rate went), a floor or a ceiling (a premium for a right, not a duty), a UK supplier whose bills are in pounds (the pounds that come in cover the pounds that go out),
// a pound account (keep the receipts as they are, and pay a conversion fee each way) — or no hedge at all, which costs nothing until it does.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// twelve months in a row with the net open exposure inside a limit that was set (at most one invoice, in the shop's own unit) — or, for a life that chose to stay open, the first twelve months of the line with the exposure above one invoice in at least six of
// them and the result of the pound positions, after every conversion fee, hedge fee and premium, above zero at the end of the twelfth. Both are real choices and both cost something; every track reaches it its own way.
// The other five: the line itself (six invoices paid), the cushion (12 months), the clean months, two sources of income (London counts) and the growth (three months). Every number is relative to the household's own month (`growUnit`, `unitOf`) — no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER13_GOALS = Object.freeze([
  { id: 'fxlimit', kind: 'fxlimit', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12,
    text: 'שנה שבה החשיפה הפתוחה למטבע נשארה בתוך מגבלה שנקבעה מראש (עד חשבונית אחת של הקו ללונדון): 12 חודשים ברצף. דרך שנייה: להשאיר את החשיפה פתוחה בשנה הראשונה של הקו, ולסיים אותה ברווח אחרי כל העמלות' },
  { id: 'ukline', kind: 'ukline', tracks: ['business', 'assets', 'career'], keep: 'once', invoices: 6,
    text: 'הקו ללונדון עבד: שש חשבוניות ששולמו בלירות והגיעו לחשבון' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 12, propMonths: 1,
    text: 'כרית ביטחון: 12 חודשי הוצאות בחשבון, ועוד חודש של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'clean', kind: 'clean', r6: { months: 12, text: '12 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' }, tracks: ['stability'], keep: 'held', months: 30, regain: 3,
    text: '30 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, לקוח מלונדון, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'grow', kind: 'grow', tracks: ['assets', 'career'], keep: 'held', months: 3, months5: 3, words: { 3: 'שלושה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 3500,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
