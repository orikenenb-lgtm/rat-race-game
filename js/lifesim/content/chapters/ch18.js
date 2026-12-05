// מסלול חיים — chapter 18 ("איכות"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/quality.js).
// What is NEW: a trade line from Japan where the cheapest price is not the cheapest. A long-term supplier costs more per unit, delivers fewer defects and on time, and asks for a volume commitment; cheap suppliers by opportunity cost less on paper and send goods that come back from customers.
// The business has a reputation score: it rises slowly with consistent quality, falls faster with returns, and moves the price that can be asked and the demand. A quality-control investment pays off only after months. Purchases and the supplier's guarantee are in yen.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// twelve months in a row with the reputation at 80 % of the scale or more while a long-term contract is running — or, the way for a life that buys cheap, twelve months in a row without a long-term contract, with the six-month returns rate under 3 % of sales and a positive operating profit.
// Every number is relative (reputation is a score; shares of sales; `unitOf`, `growUnit`): no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER18_GOALS = Object.freeze([
  { id: 'qrep', kind: 'qrep', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12, repBp: 8000, altBp: 300,
    text: 'מוניטין שנבנה לאט: 12 חודשים ברצף שבהם המוניטין של העסק בקו היפני גבוה (80% מהסולם ומעלה) בזמן שחוזה ארוך עם ספק פועל. דרך שנייה, לחיים שקונים מספקים זולים: 12 חודשים ברצף בלי חוזה ארוך, שבהם החזרות מלקוחות, בממוצע של חצי שנה, נשארות מתחת ל־3% מהמכירות והקו מרוויח' },
  { id: 'qmargin', kind: 'qmargin', tracks: ['business', 'assets', 'career', 'stability'], keep: 'once', months: 6, marginPct: 12,
    text: 'רווח אחרי הכול: שישה חודשים ברצף שבהם הקו היפני מרוויח לפחות 12 אחוזים מהמכירות, אחרי סחורה, החזרות, אחריות ועלויות' },
  { id: 'qwarr', kind: 'qwarr', tracks: ['stability', 'business', 'assets', 'career'], keep: 'once', months: 6, warrPct: 4,
    text: 'מעט החזרות: שישה חודשים ברצף שבהם עלות ההחזרות והאחריות, אחרי זיכוי מהספק, היא עד 4 אחוזים מהמכירות' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 6, propMonths: 2,
    text: 'כרית ביטחון: 6 חודשי הוצאות בחשבון, ועוד חודשיים של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, הקו היפני, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'build', kind: 'grow', tracks: ['stability', 'assets', 'business', 'career'], keep: 'held', months: 0, months5: 0, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 0,
    text: 'השווי הנקי גדל מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח' },
]);
