// מסלול חיים — chapter 17 ("שוק תנודתי"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/volatile.js).
// What is NEW: a branch where money loses value just by standing still. Prices in reais rise every month (a price list that is not updated erodes the margin), the real moves against the shekel, and capital controls put a limit, a fee and a tax on sending profit home
// (a hashed episode of tight limits or a freeze can come, announced a month ahead). Local money can be held as plain reais, moved home, or put in a deposit tied to the price index. A local customer can take a fixed price or a linked one.
// The profit is shown twice: nominal (what the books say in today's reais) and real (less what inflation took from money that stood still).
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// twelve months in a row of a positive REAL profit with at least three of the household's own months sent home in them — or, the way for a life that keeps its money local, twelve months in a row of a positive real profit with idle plain money
// within a month of the branch's costs and local savings of four of the household's months. Every number is relative (`unitOf`, `growUnit`): no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER17_GOALS = Object.freeze([
  { id: 'voreal', kind: 'voreal', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12, sendUnits: 5, sendWords: 'חמישה',
    text: 'שנה בשוק תנודתי: 12 חודשים ברצף שבהם הרווח הריאלי של הסניף בברזיל חיובי (אחרי מה שהאינפלציה לקחה), ובהם הועברו הביתה לפחות חמישה חודשי הוצאות של הבית, בתוך התקרה. דרך שנייה: 12 חודשים ברצף של רווח ריאלי חיובי, כשהכסף המקומי לא עומד בריאלים אלא בהפקדה צמודה, ויש בסניף חיסכון של כמעט חודשיים של הוצאות' },
  { id: 'voprice', kind: 'voprice', tracks: ['business', 'assets', 'career', 'stability'], keep: 'once', months: 6, band: 7,
    text: 'מחירים שעוקבים אחרי המדד: שישה חודשים ברצף שבהם המחירון של הסניף קרוב למדד, בטווח של {band} אחוזים' },
  { id: 'vohold', kind: 'vohold', tracks: ['stability', 'business', 'assets', 'career'], keep: 'once', months: 6,
    text: 'כסף שלא עומד בחוץ: שישה חודשים ברצף שבהם הריאלים שעומדים בסניף בלי ריבית הם פחות מחודש וקצת של עלויות הסניף' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 6, propMonths: 2,
    text: 'כרית ביטחון: 6 חודשי הוצאות בחשבון, ועוד חודשיים של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, העברות מהסניף בברזיל, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'build', kind: 'grow', tracks: ['stability', 'assets', 'business', 'career'], keep: 'held', months: 0, months5: 0, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 0,
    text: 'השווי הנקי גדל מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח' },
]);
