// מסלול חיים — chapter 3 ("מעבר לים"): the counted goals. DATA ONLY (rules: sim/chapters.js).
// What is NEW: a second country and a second currency. A flat abroad is priced, rented and repaired in euro; every
// payment and every receipt is converted at the rate of that day with a spread, so the same rent is worth a different
// amount each month, and it can only be run through a local agent. And one source of income is no longer enough: the
// chapter counts months in which money came from two different sources.
// Design decision (docs/life-sim/01-GDD.md §10): from this chapter a salary ALONE does not open the next one — a life with
// only a job reaches 4 of the 6 goals and needs one more source of income (a rented storage unit is enough).
export const CHAPTER3_GOALS = Object.freeze([
  { id: 'lead', kind: 'lead', tracks: ['career', 'business'], keep: 'once', level: 3, months: 6,
    text: 'אחריות על אחרים: דרגה 3 בעבודה, או שישה חודשים שבהם נכס או עסק שלך נוהל בידי מישהו אחר והשאיר רווח' },
  { id: 'abroad', kind: 'abroad', tracks: ['assets'], keep: 'once', months: 6,
    text: 'שישה חודשים שבהם שוכר שילם על נכס שלך במדינה שנייה' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6,
    text: 'שישה חודשים שבכל אחד מהם הגיעה הכנסה משני מקורות שונים לפחות: משכורת, עסק, שכר דירה' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 4, propMonths: 3,
    text: 'רזרבה: ארבעה חודשי הוצאות בחשבון, ועוד שלושה חודשי עלויות קבועות לכל נכס — בלי מינוס' },
  { id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 12, regain: 3,
    text: '12 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', kind: 'grow', tracks: ['assets', 'career'], keep: 'held', months: 9,
    text: 'השווי הנקי גדל בתשעה חודשי הוצאות מאז שהפרק נפתח' },
]);
