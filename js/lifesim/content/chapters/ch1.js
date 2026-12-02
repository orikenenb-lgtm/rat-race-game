// מסלול חיים — chapter 1 ("the first year"): the counted goals. DATA ONLY. Thresholds are in content/economy.js (chapter1);
// the rules that decide when a goal is reached are in sim/goals.js. The time rules the plan screen prints are in time.js (RULES_TEXT).
// Four tracks (brief §20): career · business · assets · stability. A goal names every track that can reach it: the two
// livelihood goals are reached by a salary OR by a business of your own, so a life with no employer can open the chapter.
//   keep 'once'  a milestone: reached once, it stays reached (months that were lived cannot be un-lived)
//   keep 'held'  a state: it counts only while it holds; lost, it stops counting until it is regained
// `text` is what a screen prints (rules ≥ 3). `legacy` is the wording of the same goal for a life on rules ≤ 2, where only a
// salary counts and every goal is a milestone. sim/goals.js chapterStatus(st).rows gives the right wording with the numbers.
export const CHAPTER1_GOALS = Object.freeze([
  { id: 'work', track: 'career', tracks: ['career', 'business'], keep: 'once', text: 'תשעה חודשים של פרנסה: עבודה בשכר או עסק פעיל', legacy: 'תשעה חודשי עבודה' },
  { id: 'cushion', track: 'stability', tracks: ['stability'], keep: 'held', text: 'כרית ביטחון של חודשיים הוצאות בחשבון, בלי מינוס', legacy: 'כרית ביטחון של חודשיים הוצאות בחשבון' },
  { id: 'self', track: 'career', tracks: ['career', 'business'], keep: 'once', text: 'ארבעה חודשים רצופים שבהם ההכנסה מעבודה או מעסק מכסה את כל ההוצאות', legacy: 'ארבעה חודשים רצופים שבהם השכר נטו מכסה את כל ההוצאות' },
  { id: 'clean', track: 'stability', tracks: ['stability'], keep: 'held', text: 'תשעה חודשים רצופים בלי חשבון שלא שולם ובלי פיגור בהלוואה', legacy: 'תשעה חודשים רצופים בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', track: 'assets', tracks: ['assets'], keep: 'held', text: 'השווי הנקי גדל בשלושה חודשי הוצאות מאז גיל 18', legacy: 'השווי הנקי גדל בשלושה חודשי הוצאות מאז גיל 18' },
]);
export const TRACKS = Object.freeze({ career: 'קריירה', business: 'עסק', assets: 'נכסים', stability: 'יציבות' });
