// מסלול חיים — chapter 1 ("the first year"): the counted goals. DATA ONLY. Thresholds are in content/economy.js (chapter1);
// the rules that decide when a goal is reached are in sim/goals.js. The time rules the plan screen prints are in time.js (RULES_TEXT).
export const CHAPTER1_GOALS = Object.freeze([
  { id: 'work', track: 'career', text: 'תשעה חודשי עבודה' },
  { id: 'cushion', track: 'stability', text: 'כרית של חודשיים הוצאות בחשבון' },
  { id: 'self', track: 'stability', text: 'ארבעה חודשים רצופים שבהם השכר נטו מכסה את כל ההוצאות' },
  { id: 'clean', track: 'stability', text: 'תשעה חודשים רצופים בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', track: 'assets', text: 'השווי הנקי גדל בשלושה חודשי הוצאות מאז גיל 18' },
]);
