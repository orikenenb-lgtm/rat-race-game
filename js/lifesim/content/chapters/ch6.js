// מסלול חיים — chapter 6 ("סניף שני"): the counted goals. DATA ONLY (rules: sim/chapters.js; the three goals that are not the standard ones are
// evaluated in sim/branch_goals.js). Exists for a life on rules ≥ 6 (`fromRules`, 08-CHAPTERS-4-9 G2) and follows chapter 5.
// What is NEW: a second place that has to run when the owner is somewhere else — and somebody who decides there. Six counted goals, five needed;
// ONE is the lesson and carries `must: true` (G4): six months in a row in which the branch ended in profit, with a manager, while the owner gave it at
// most one block a month. Its route for every track: a life whose work is elsewhere opened the small stall in chapter 5 and can open its branch;
// a career or mixed life has no free blocks for visits, so the SAME lesson has a second route (`leadMonths`, twice the branch's six: the branch is the quicker way): twelve months in a row in which something ran without them — a team they lead at work (job level `leadLevel`, delegation) or a property managed by an agent that left a profit (sim/branch_goals.js tick6; the path is recorded in the chapter's working memory, c.path6). Thresholds are relative (G5): a month is `growUnit`, the
// growth is at least a share of the net worth the chapter opened with, the rent of the cushion is the branch's own rent.
export const CHAPTER6_GOALS = Object.freeze([
  { id: 'runs', kind: 'branchrun', must: true, tracks: ['business', 'career', 'assets'], keep: 'once', months: 6, maxVisit: 1, leadMonths: 12, leadLevel: 3,
    text: 'הסניף עובד גם בלעדיך: שישה חודשים ברצף ברווח, עם מנהל, ובלי יותר מבלוק אחד בחודש שלך שם. או: שנה שלמה ברצף שבה משהו רץ בלעדיך — צוות בהובלה שלך בעבודה (דרגה 3), או נכס שסוכן מנהל ומשאיר רווח' },
  { id: 'both', kind: 'bothprofit', tracks: ['business', 'career'], keep: 'once', months: 6, level: 3,
    text: 'שני המקומות ברווח: שישה חודשים ברצף שבהם גם החנות וגם הסניף הסתיימו ברווח אחרי כל העלויות, או דרגה 3 בעבודה' },
  { id: 'alive', kind: 'alive', tracks: ['business', 'assets'], keep: 'once', months: 12, level: 3,
    text: 'הסניף עומד: שנה שלמה שבה הסניף פתוח וממשיך לשלם את השכירות, או דרגה 3 בעבודה' },
  { id: 'cushion', kind: 'rentcush', r6: { months: 6, text: 'כרית ביטחון: 6 חודשי הוצאות בחשבון ועוד, אם יש סניף, ארבעה חודשי שכירות שלו, בלי מינוס' }, tracks: ['stability'], keep: 'held', months: 10, rentMonths: 4, propMonths: 3,
    text: 'כרית ביטחון: 10 חודשי הוצאות בחשבון ועוד, אם יש סניף, ארבעה חודשי שכירות שלו, בלי מינוס' },
  { id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 9, regain: 3,
    text: 'תשעה חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', kind: 'grow', r6: { months5: 6, words: { 6: '־6' } }, tracks: ['assets', 'career'], keep: 'held', months: 9, months5: 12, words: { 9: 'תשעה', 12: '־12' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 1000,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח',
    text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות מעשירית ממה שהיה כשהפרק נפתח' },
]);
