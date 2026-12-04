// מסלול חיים — chapter 7 ("בית"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/home.js).
// What is NEW: a long debt against a roof, and the choice between paying rent and paying a bank. The game never says which is right: it shows the numbers of both
// sides (a mortgage in three tracks — a prime that moves, a fixed rate, a CPI-linked balance — against the rent that is paid today) and what the choice does to the month.
// SIX counted goals, all six needed (needBp 10000: balance showed 5 of 6 let a renter finish in ~90 % of lives), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4): a DOCUMENTED decision about a home —
// to buy it or to keep renting, made with the numbers of a real offer — and then a year in which what the home costs stays within a share of the net income and a cushion is kept.
// It has a route for every life: an owner holds it with a mortgage payment, a renter holds it with the rent, and a life that has no use for a home at all still reads one sheet
// and writes its decision down. The other five are the reserve, the clean months, the growth and two that a life reaches its own way (responsibility for others, income that is not one leg).
// Every number is relative to the player's own month (`growUnit`) or to the household's net income — no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER7_GOALS = Object.freeze([
  { id: 'home', kind: 'home', must: true, tracks: ['assets', 'stability', 'career', 'business'], keep: 'once', months: 12, shareBp: 3500, cushion: 2,
    text: 'החלטה על בית שנעשתה עם המספרים, ושנה אחריה: מה שהבית עולה בחודש (שכירות, או החזר משכנתה ועלויות הבית) לא עובר 35% מההכנסה נטו, ובחשבון כרית של חודשיים הוצאות' },
  { id: 'lead', kind: 'lead', tracks: ['career', 'business'], keep: 'once', level: 3, months: 6,
    text: 'אחריות על אחרים: דרגה 3 בעבודה, או שישה חודשים שבהם נכס או עסק שלך נוהל בידי מישהו אחר והשאיר רווח' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 12000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 3, propMonths: 1,
    text: 'כרית ביטחון: שלושה חודשי הוצאות בחשבון, ועוד חודש של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 12, regain: 3,
    text: '12 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', kind: 'grow', r6: { months5: 2, baseBp5: 300, text5: 'השווי הנקי גדל מאז שהפרק נפתח ב־2 חודשי הוצאות, ולא פחות מ־3% ממה שהיה כשהפרק נפתח' }, tracks: ['assets', 'career'], keep: 'held', months: 6, months5: 6, words: { 6: 'שישה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 1000,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
