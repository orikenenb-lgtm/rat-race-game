// מסלול חיים — chapter 9 ("משפחה"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/family.js).
// What is NEW: people who depend on the household. A child costs money every month (a cost that changes with age), takes time blocks, and the pay slip can be cut — by a leave that was booked,
// or by a pause nobody chose. The game never says what a household should do: it shows what each tool costs and what it covers (a policy for the income, a child's savings, a paper that says who
// decides) and what the month looks like with and without it. G10: no illness, death or accident anywhere; the parents ask, they are not in need.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// a household plan that was held for 12 months — the family arrangements paper signed, the child's savings funded every month, and protection for the income that has TWO ways: a policy in force
// with a small cushion (two months of the household's own costs), or a large cushion (six months) with no policy at all. Both are real choices and both cost something; every track reaches it its own way.
// The other five are the child's savings (the fund covers four months of the child's own cost), the cushion (ten months), the clean months, the growth (three months) and two sources of income (or one source that covers the whole household month for a year). Every number is relative to the
// household's own month (`growUnit` includes the child) — no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER9_GOALS = Object.freeze([
  { id: 'plan', kind: 'plan', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12,
    text: 'תוכנית למשק הבית שהחזיקה שנה: מסמך הסדרים חתום, הפקדה חודשית לחיסכון של הילד, והגנה על ההכנסה — פוליסה בתוקף עם כרית של חודשיים הוצאות, או כרית של שישה חודשי הוצאות בלי פוליסה' },
  { id: 'kidsave', kind: 'kidsave', tracks: ['stability', 'assets'], keep: 'once', fundMonths: 4,
    text: 'חיסכון לילד: בחשבון של הילד כסף שמכסה ארבעה חודשים מהעלות החודשית שלו' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 10, propMonths: 1,
    text: 'כרית ביטחון: שמונה חודשי הוצאות בחשבון, ועוד חודש של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 12, regain: 3,
    text: '12 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, הזמנה מעבר לים, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'grow', kind: 'grow', tracks: ['assets', 'career'], keep: 'held', months: 3, months5: 3, words: { 3: 'שלושה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 1500,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
