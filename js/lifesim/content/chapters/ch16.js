// מסלול חיים — chapter 16 ("נדל"ן מסחרי"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/commercial.js).
// What is NEW: tenants that are businesses. A small commercial property in Canada with a commercial mortgage (a higher own share, a shorter term, a rate that moves with the prime), long leases that are indexed once a year or flat, tenant improvements paid
// upfront, a deposit, rent in Canadian dollars, a tenant that goes out of business (the unit stands empty and still costs), one big tenant that can ask for a cut, and a value that is net rent divided by a cap rate that follows the prime.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// twelve months in a row with at least two paying tenants, none of them above 55 % of the rent, and every lease indexed — or the other way: an anchor tenant (60 % of the rent or more) that paid on time twelve months in a row. Both are real choices and every track reaches one of them its own way.
// The other five: the property paid for itself (the cash result of everything of the chapter, above zero), a cushion, two sources of income, and TWO growth goals that scale with the life's OWN size: a share of the net worth the chapter opened with
// (never less than months of the household's own costs), so a rich life has to grow more shekels than a poor one and a poor one more months. Every number is relative (`growUnit`, `unitOf`) — no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER16_GOALS = Object.freeze([
  { id: 'cmspread', kind: 'cmspread', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12,
    text: 'שנה של שוכרים לא תלויים: 12 חודשים ברצף עם לפחות שני שוכרים שמשלמים, בלי שוכר אחד שמעל 55% מהשכירות, וכל החוזים צמודים. דרך שנייה: שוכר עוגן (60% מהשכירות ומעלה) ששילם בזמן 12 חודשים ברצף' },
  { id: 'cmpaid', kind: 'cmpaid', tracks: ['business', 'assets', 'career'], keep: 'once', units: 1, after: 18,
    text: 'הנכס החזיר את עצמו: אחרי 18 חודשים שבהם יש נכס מסחרי, התוצאה במזומן של כל מה שקשור אליו (שכירות, ריבית, עלויות, מס, עמלות) גבוהה מחודש הוצאות' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 10, propMonths: 2,
    text: 'כרית ביטחון: 10 חודשי הוצאות בחשבון, ועוד חודשיים של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, שכירות מנכס מסחרי, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'build', kind: 'grow', tracks: ['stability', 'assets', 'business', 'career'], keep: 'held', months: 0, months5: 0, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 300,
    text: 'השווי הנקי גדל מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח' },
  { id: 'grow', kind: 'grow', tracks: ['assets', 'career'], keep: 'held', months: 3, months5: 3, words: { 3: 'שלושה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 2500,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
