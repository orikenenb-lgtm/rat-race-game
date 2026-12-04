// מסלול חיים — chapter 12 ("רישיון"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/licence.js).
// What is NEW: rules. To sell in Germany the household needs a licence from an authority: an application with a fee, a wait and an inspection, a fit-out to the standards (a cost that buys nothing but the right to be inspected well), a yearly audit,
// a product certificate for the EU, and — for whoever sells before the licence arrives, or with a fit-out that is only the minimum — a monthly chance of a check, a fine and a stop. A local consultant costs money and buys time and a better chance, never certainty.
// None of it is "the" answer: doing it by the book costs more on the first day and less every day after; cutting a corner costs less today and has a number on the other side. Every number is a game assumption and is shown before it is paid.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE is the chapter's lesson (`must`, G4):
// twelve months of selling in Germany in a row with a licence in force and no fine — or, for a life that took the risk, paid a fine and corrected it in time (the full fit-out and a licence within three months), six such months after it.
// The other five: the product certificate held six months, a cushion, the clean months, two sources of income, and a growth that scales with the life's OWN size: a share of the net worth the chapter opened with (never less than months of the household's own costs),
// so a rich life has to grow more shekels than a poor one and a poor one more months. Every number is relative (`growUnit`, `unitOf`) — no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER12_GOALS = Object.freeze([
  { id: 'licensed', kind: 'licensed', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12, altMonths: 6,
    text: 'מכירה בגרמניה עם רישיון: 12 חודשים ברצף בלי קנס, או אחרי קנס שתוקן במועד (התאמה מלאה ורישיון בתוך שלושה חודשים) שישה חודשים ברצף בלי קנס נוסף' },
  { id: 'certified', kind: 'certified', tracks: ['business', 'assets'], keep: 'once', months: 6,
    text: 'תעודת מוצר לאיחוד האירופי בתוקף שישה חודשים, כדי שמשלוח לא ייעצר בגבול' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 12, propMonths: 1,
    text: 'כרית ביטחון: 12 חודשי הוצאות בחשבון, ועוד חודש של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 30, regain: 3,
    text: '30 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, מכירות בגרמניה, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'grow', kind: 'grow', tracks: ['assets', 'career'], keep: 'held', months: 4, months5: 4, words: { 4: 'ארבעה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 6000,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
