// מסלול חיים — chapter 14 ("זיכיון"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/franchise.js).
// What is NEW: a name that is someone else's. Two ways in, both with a price and neither "the" answer: to run a unit under a brand owner's name in Dubai (an entry fee that never comes back, a royalty and a marketing levy on every month's turnover,
// goods only from the owner's suppliers, a territory clause, a standards audit every six months and a renewal at higher fees) — or to give one's own concept to an operator abroad (an entry fee and royalties received, the cost of the owner's support, and the risk of
// an operator who cuts corners under one's name). The dirham is pegged to the dollar: that fixes the price of what is bought in dollars, and does nothing about the rate against the shekel.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// twelve months in a row under a franchise agreement with every audit passed and the royalty paid — or an operator of one's own concept who paid the royalty on time twelve months in a row. Both are real choices and every track reaches one of them its own way.
// The other five: the franchise paid for itself (the result of everything of the chapter, after every fee, fine, levy and penalty, above zero), a cushion, two sources of income, and TWO growth goals that scale with the life's OWN size: a share of the net
// worth the chapter opened with (never less than months of the household's own costs), so a rich life has to grow more shekels than a poor one and a poor one more months. Every number is relative (`growUnit`, `unitOf`) — no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER14_GOALS = Object.freeze([
  { id: 'frstand', kind: 'frstand', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12,
    text: 'שנה תחת שם של מישהו אחר: 12 חודשים ברצף תחת הסכם זיכיון, עם כל הביקורות שנעברו והתמלוגים שנפרעו. דרך שנייה: מפעיל של הרעיון שלך ששילם תמלוגים בזמן 12 חודשים ברצף' },
  { id: 'frpaid', kind: 'frpaid', tracks: ['business', 'assets', 'career'], keep: 'once', units: 2, after: 18,
    text: 'הזיכיון החזיר את עצמו: אחרי 18 חודשים שבהם יש זיכיון, התוצאה של כל מה שקשור אליו (דמי כניסה, תמלוגים, מס שיווק, קנסות, עמלות המרה) גבוהה משני חודשי הוצאות' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 10, propMonths: 2,
    text: 'כרית ביטחון: 10 חודשי הוצאות בחשבון, ועוד חודשיים של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, יחידת זיכיון או תמלוגים, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'build', kind: 'grow', tracks: ['stability', 'assets', 'business', 'career'], keep: 'held', months: 0, months5: 0, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 300,
    text: 'השווי הנקי גדל מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח' },
  { id: 'grow', kind: 'grow', r6: { baseBp5: 1000, text5: 'השווי הנקי גדל מאז שהפרק נפתח ב־3 חודשי הוצאות, ולא פחות מ־10% ממה שהיה כשהפרק נפתח' }, tracks: ['assets', 'career'], keep: 'held', months: 3, months5: 3, words: { 3: 'שלושה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 2500,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
