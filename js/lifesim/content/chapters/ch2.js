// מסלול חיים — chapter 2 ("אחריות"): the counted goals. DATA ONLY. The rules that decide when a goal holds are in
// sim/chapters.js (one evaluator per `kind`); the numbers a goal carries are its own fields here.
// What is NEW in this chapter is not a bigger price: it is that something or someone now depends on the player — a tenant
// who asks for a repair, a managing agent who costs money and makes his own mistakes, a position with people under it, a
// course that has to fit in the month — and that a reserve has to grow with every thing that is owned.
// Tracks as in chapter 1. A goal names every track that can reach it. keep: 'once' (a milestone) | 'held' (a state).
export const CHAPTER2_GOALS = Object.freeze([
  { id: 'step', kind: 'step', tracks: ['career', 'business'], keep: 'once', level: 2, bizMonths: 12, cert: true,
    text: 'צעד קדימה בפרנסה: דרגה 2 בעבודה, תעודה מקצועית, או עסק שפעל 12 חודשים' },
  { id: 'second', kind: 'second', tracks: ['assets', 'business'], keep: 'once', months: 6,
    text: 'שישה חודשים עם הכנסה שלא תלויה רק בשעות העבודה שלך: שוכר ששילם, או עסק שפעל' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 3, propMonths: 3,
    text: 'כרית ביטחון: שלושה חודשי הוצאות בחשבון, ועוד שלושה חודשי עלויות קבועות לכל נכס — בלי מינוס' },
  { id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 12, regain: 3,
    text: '12 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', kind: 'grow', r6: { months: 4, text: 'השווי הנקי גדל בארבעה חודשי הוצאות מאז שהפרק נפתח' }, tracks: ['assets', 'career'], keep: 'held', months: 6,
    text: 'השווי הנקי גדל בשישה חודשי הוצאות מאז שהפרק נפתח' },
]);
