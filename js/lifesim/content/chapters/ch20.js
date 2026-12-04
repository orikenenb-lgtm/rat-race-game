// מסלול חיים — chapter 20 ("צוות רחוק"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/remote.js).
// What is NEW: delegating to a small team in another time zone. The work is done while the player sleeps, and what costs is what cannot be seen: the overlap hours, a spec understood another way, a lead who leaves, a festival week, and a rupee that moves. An agency costs a margin and spares the duties of an employer; hiring directly costs the duties and keeps the wage.
// A handover document or a full process is an investment once: it lowers the errors, the player's own time and the damage of a lost lead, but only after months. Output is counted in work units sold; the player's time in blocks of the month.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// twelve months in a row with at least 22 work units sold and at most one of the player's blocks a month (it runs without watching) — or, the way for a life that runs a bigger team at a cost of time, twelve months in a row with at least 20 units and a monthly result of 60 % of the household's month or more.
// Every number is relative (units are counts at prices that scale with `unitOf`; shares of sales; `growUnit`): no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER20_GOALS = Object.freeze([
  { id: 'rmrun', kind: 'rmrun', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12, units: 22, blocks: 1, altUnits: 20, altPct: 60,
    text: 'עבודה שרצה בלי שמסתכלים עליה: 12 חודשים ברצף שבהם הצוות הרחוק מוכר לפחות 22 יחידות עבודה בחודש, ולוקח מהזמן שלך לכל היותר בלוק אחד בחודש. דרך שנייה, לחיים שמשקיעים בצוות גדול יותר ובזמן: 12 חודשים ברצף עם לפחות 20 יחידות ותוצאה חודשית של 60% מהחודש של משק הבית ומעלה' },
  { id: 'rmqual', kind: 'rmqual', tracks: ['business', 'assets', 'career', 'stability'], keep: 'once', months: 6, errPct: 12,
    text: 'מעט עבודה חוזרת: שישה חודשים ברצף שבהם עד 12 אחוזים מהיחידות שהצוות עשה חזרו לתיקון' },
  { id: 'rmmargin', kind: 'rmmargin', tracks: ['stability', 'business', 'assets', 'career'], keep: 'once', months: 6, marginPct: 25,
    text: 'רווח אחרי הכול: שישה חודשים ברצף שבהם הצוות הרחוק מרוויח לפחות 25 אחוזים מהמכירות, אחרי שכר, עלויות מעסיק, המרה, זיכויים ועלויות' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 6, propMonths: 2,
    text: 'כרית ביטחון: 6 חודשי הוצאות בחשבון, ועוד חודשיים של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, הצוות הרחוק, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'build', kind: 'grow', tracks: ['stability', 'assets', 'business', 'career'], keep: 'held', months: 0, months5: 0, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 0,
    text: 'השווי הנקי גדל מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח' },
]);
