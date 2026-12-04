// מסלול חיים — chapter 5 ("עובדים"): the counted goals. DATA ONLY (rules: sim/chapters.js; the five goals that are not the standard
// ones are evaluated in sim/staff_goals.js). Exists for a life on rules ≥ 6 (`fromRules`, 08-CHAPTERS-4-9 G2) and follows chapter 4.
// What is NEW: other people's livelihood depends on the player. A wage is a promise with a date; an employee can be lost; and one
// experienced employee can be a dependency the business cannot absorb. Six counted goals, five needed; ONE is the lesson and
// carries `must: true` (G4): paying every wage on time for twelve months with at least one employee. It has a route for every track:
// a life that has a shop hires into it; a life whose work is elsewhere can open the small stall of the first card (sim/staff.js
// openStall) — a career or an assets life reaches it its own way. Thresholds are relative (G5): a month is `growUnit`, the
// growth is at least a share of the net worth the chapter opened with, the payroll month of the cushion is the payroll itself.
export const CHAPTER5_GOALS = Object.freeze([
  { id: 'payroll', kind: 'payroll', must: true, tracks: ['business', 'career', 'assets'], keep: 'once', months: 10,
    text: 'כל המשכורות שולמו בזמן עשרה חודשים ברצף, עם עובד אחד לפחות בעסק' },
  { id: 'tenure', kind: 'tenure', tracks: ['business', 'career'], keep: 'once', months: 12,
    text: 'עובד שנשאר: מישהו עובד בעסק כבר 12 חודשים, אחרי תקופת הניסיון' },
  { id: 'cushion', kind: 'cushion', r6: { months: 8, text: 'כרית ביטחון: 8 חודשי הוצאות בחשבון ועוד שישה חודשים של שכר עובדים, בלי מינוס' }, tracks: ['stability'], keep: 'held', months: 12, payMonths: 6, propMonths: 3,
    text: 'כרית ביטחון: 12 חודשי הוצאות בחשבון ועוד שישה חודשים של שכר עובדים, בלי מינוס' },
  { id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 9, regain: 3,
    text: 'תשעה חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', kind: 'grow', r6: { months5: 6, words: { 6: '־6' } }, tracks: ['assets', 'career'], keep: 'held', months: 9, months5: 12, words: { 9: 'תשעה', 12: '־12' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 1000,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח',
    text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות מעשירית ממה שהיה כשהפרק נפתח' },
  { id: 'steady', kind: 'profit', tracks: ['business', 'career'], keep: 'once', months: 9, level: 3,
    text: 'תשעה חודשים ברצף שבהם העסק הסתיים ברווח אחרי כל השכר, או דרגה 3 בעבודה' },
]);
