// מסלול חיים — chapter 21 ("מחזור"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/cycle.js).
// What is NEW: a line in Australia (a supplier to building and tourism, in Australian dollars) whose demand goes up and down over several years, in a way nobody can time. The player chooses capacity, a structure of fixed or variable costs,
// a reserve locked in a fund, and a forward sale at a discount — and sees only what has already happened.
// SIX counted goals, four needed (a passive life cannot finish), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// one whole down-phase lived through with the reserve at its rule the whole time and no unpaid bill — or, the variable way for a life that runs without a reserve: rent by use, contractors, no loss month and no unpaid bill through the whole phase.
// Every number is relative (months of costs; shares; `unitOf`, `growUnit`): no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER21_GOALS = Object.freeze([
  { id: 'cylesson', kind: 'cylesson', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once',
    text: 'לעבור שנה רעה שלמה: תקופה שבה הביקוש בענף נמוך, מתחילתה ועד שהוא חוזר, כשהקו פועל כל הזמן וקרן הרזרבה לא יורדת מתחת לכלל שלה, ואין חשבון שלא שולם. דרך שנייה, לחיים בלי קרן: אותה תקופה עם שכירות לפי שימוש וקבלני משנה, בלי חודש אחד של הפסד ובלי חשבון שלא שולם' },
  { id: 'cyfund', kind: 'cyfund', tracks: ['stability', 'business', 'assets', 'career'], keep: 'once', months: 6,
    text: 'כרית שנבנית בשקט: שישה חודשים ברצף שבהם הקרן מחזיקה את הכלל שלה, ארבעה חודשי עלויות של חודש רגיל בקו' },
  { id: 'cyyear', kind: 'cyyear', tracks: ['business', 'assets', 'career', 'stability'], keep: 'once', yearUnits: 3,
    text: 'שנה שמכסה את עצמה: שנים עשר חודשים רצופים שבהם הקו הרוויח, אחרי כל העלויות והעמלות, לפחות שלושה חודשי הוצאות של הבית' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 6, propMonths: 2,
    text: 'כרית ביטחון: 6 חודשי הוצאות בחשבון, ועוד חודשיים של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, רווח מהקו באוסטרליה, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'cypaid', kind: 'cypaid', tracks: ['stability', 'assets', 'business', 'career'], keep: 'once', units: 1,
    text: 'הקו הצדיק את עצמו: כל מה שיצא ממנו הביתה ושווה היום בקרן ובקיבולת, פחות כל מה שהושקע בו ועלה לנהל אותו, עולה על חודש הוצאות של הבית' },
]);
