// מסלול חיים — chapter 19 ("מרכז"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/holding.js).
// What is NEW: a holding company in Singapore that owns the foreign activities (a branch in Europe, one in the UK, one in Brazil), each with its own cash in its own money. The player moves cash between the entities only for a business reason
// (capital, a dividend out of earned profit, an intercompany loan), pays a fee and a conversion on every move, chooses how the group's idle cash is kept (short-term deposits or a credit line), keeps a liquidity buffer in every entity,
// and meets two risks: cash stuck where it was earned (Brazil) and one pool holding so much that its trouble freezes the group.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// twelve months in a row with every entity at its buffer, the group's idle cash within two and a half months of its costs and no urgent cover — or, the lean way for a life that runs thin, twelve months in a row without a shortfall in any entity and with a positive operating result.
// Every number is relative (months of costs; shares; `unitOf`, `growUnit`): no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER19_GOALS = Object.freeze([
  { id: 'hdlesson', kind: 'hdlesson', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12, idlePct: 250,
    text: 'כרית בכל מקום, בלי כסף שיושב סתם: 12 חודשים ברצף שבהם בכל ישות בקבוצה יש כרית ביטחון, המזומן הפנוי של הקבוצה (מעל הכריות) לא עובר 300% מעלויות של חודש, ואף חשבון לא נשאר לא שולם או מכוסה בבהילות. דרך שנייה, לחיים שרצים בלי כרית: 12 חודשים ברצף בלי חוסר בשום ישות, כשהקבוצה מרוויחה' },
  { id: 'hdmargin', kind: 'hdmargin', tracks: ['business', 'assets', 'career', 'stability'], keep: 'once', months: 6, marginPct: 12,
    text: 'רווח אחרי הכול: שישה חודשים ברצף שבהם הקבוצה מרוויחה לפחות 10 אחוזים מההכנסות שלה, אחרי עלויות, ניהול, ביקורת, עמלות וריבית' },
  { id: 'hdhome', kind: 'hdhome', tracks: ['stability', 'business', 'assets', 'career'], keep: 'once', homeUnits: 4,
    text: 'להביא הביתה: רווח של שלושה חודשי הוצאות של הבית הגיע מהקבוצה לחשבון, אחרי ניכוי במקור, מס ועמלות' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 6, propMonths: 2,
    text: 'כרית ביטחון: 6 חודשי הוצאות בחשבון, ועוד חודשיים של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, דיבידנד מהקבוצה, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'hdpaid', kind: 'hdpaid', tracks: ['stability', 'assets', 'business', 'career'], keep: 'once', units: 0.5,
    text: 'המבנה הצדיק את עצמו: כל מה שהקבוצה הכניסה הביתה ושווה היום בחשבונות שלה, פחות כל מה שהושקע בה ועלה לנהל אותה, עולה על חצי חודש הוצאות של הבית' },
]);
