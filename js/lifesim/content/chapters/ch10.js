// מסלול חיים — chapter 10 ("ספק רחוק"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/supply.js).
// What is NEW: goods that come from far away. An order is paid in euro, part of it before anything exists; the goods take weeks, can be held in port, can arrive with a part that cannot be sold; the shelf
// that is empty loses sales and some of the customers, and the shelf that is too full ties up the cash. The game never says what is the right amount of stock: it shows what each size, each way of paying and
// each way of shipping does to the money that leaves, when it leaves, and what the supplier's own record says, when it was asked for.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// two years of selling from the line (24 months in a row) with no empty shelf — and the stock kept either LEAN (at most four months of sales on the shelf at the end of the month: it takes timing and a bit of luck) or
// CUSHIONED (at most six months of stock, with six months of the household's own costs in the account: it takes money and gives the delays room). Both are real choices and both cost something; every track reaches
// it its own way (a job pays for the cushion, a shop or a partner brings the sales, a fund can be sold for the deposit).
// The other five are the line's own profit (eight months of the household's own costs, after freight, conversion, write-offs and tax), the cushion (15 months), the clean months, two sources of income (the line
// that sold counts) and the growth (five months). Every number is relative to the household's own month (`growUnit`, `unitOf`) — no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER10_GOALS = Object.freeze([
  { id: 'chain', kind: 'chain', r6: { months: 18, text: 'שנה וחצי של מכירות מהקו מספרד בלי מדף ריק: 18 חודשים ברצף בלי חוסר במלאי, כשהמלאי בסוף כל חודש הוא עד ארבעה חודשי מכירות, או עד שישה חודשי מכירות עם שישה חודשי הוצאות של הבית בחשבון' }, must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 24,
    text: 'שנתיים של מכירות מהקו מספרד בלי מדף ריק: 24 חודשים ברצף בלי חוסר במלאי, כשהמלאי בסוף כל חודש הוא עד ארבעה חודשי מכירות, או עד שישה חודשי מכירות עם שישה חודשי הוצאות של הבית בחשבון' },
  { id: 'margin', kind: 'margin', tracks: ['business', 'assets'], keep: 'once', units: 8,
    text: 'הקו מספרד הרוויח: רווח מצטבר של שמונה חודשי הוצאות של הבית, אחרי שילוח, המרה, פריטים שלא נמכרו ומס' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 15, propMonths: 1,
    text: 'כרית ביטחון: 15 חודשי הוצאות בחשבון, ועוד חודש של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'clean', kind: 'clean', r6: { months: 15, text: '15 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' }, tracks: ['stability'], keep: 'held', months: 42, regain: 3,
    text: '42 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, מכירות מהקו מספרד, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'grow', kind: 'grow', r6: { baseBp5: 2500, text5: 'השווי הנקי גדל מאז שהפרק נפתח ב־5 חודשי הוצאות, ולא פחות מ־25% ממה שהיה כשהפרק נפתח' }, tracks: ['assets', 'career'], keep: 'held', months: 5, months5: 5, words: { 5: 'חמישה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 5500,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
