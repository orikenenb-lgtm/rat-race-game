// מסלול חיים — promotion ladders of the employment tracks (brief v2 §17 "עבודה: כישורים, שעות, שכר, קידום ויציבות").
// DATA ONLY. GAME ASSUMPTIONS. The entry level of every track is the job of content/jobs.js (its pay, weekly hours, chance
// of being hired and of losing the job); this file adds the steps above it. The rules are in sim/career.js.
//   title       'זכר|נקבה' (lang.pick) or one neutral wording
//   raiseBp     the step in the full-time base pay when the level is reached
//   months      months in this job at the level below before asking (halfWith: a certificate that halves it)
//   skill       the skill the step needs, and how much of it — or `cert`, a certificate that replaces the skill —
//               or `orMonths`: that many months at the level below also replace it (experience teaches what was not there at 18)
//   A promotion is ASKED for (a decision of the player). Whether there is a place depends on the economy — SLOT_BP is the
//   chance that the employer has an open position in the month of asking — and asking again is possible after WAIT months.
export const LADDERS = Object.freeze({
  service: Object.freeze({ name: 'שירות ומכירות', levels: Object.freeze([
    { level: 1, title: 'עובד משמרת|עובדת משמרת' },
    { level: 2, title: 'אחראי משמרת|אחראית משמרת', raiseBp: 1400, months: 12, skill: { id: 'people', min: 2 }, cert: 'tech_cert', duty: 'סידור המשמרות והקופה באחריותך.' },
    { level: 3, title: 'ניהול סניף קטן', raiseBp: 2200, months: 18, skill: { id: 'people', min: 3 }, cert: null, orMonths: 36, duty: 'שלושה עובדים, מלאי ויעדי מכירות באחריותך.' }]) }),
  trade: Object.freeze({ name: 'מקצוע טכני', levels: Object.freeze([
    { level: 1, title: 'עוזר טכנאי|עוזרת טכנאי' },
    { level: 2, title: 'טכנאי|טכנאית', raiseBp: 1800, months: 12, skill: { id: 'practical', min: 2 }, cert: 'tech_cert', duty: 'קריאות שירות לבד, עם אחריות על התיקון.' },
    { level: 3, title: 'ראש צוות טכנאים', raiseBp: 2000, months: 18, skill: { id: 'practical', min: 3 }, cert: null, orMonths: 36, duty: 'צוות של שלושה ולוח הקריאות באחריותך.' }]) }),
  office: Object.freeze({ name: 'משרד וטכנולוגיה', levels: Object.freeze([
    { level: 1, title: 'תמיכה טכנית' },
    { level: 2, title: 'תמיכה בכירה', raiseBp: 1600, months: 12, skill: { id: 'digital', min: 3 }, cert: 'tech_cert', duty: 'התקלות הקשות מגיעות אליך.' },
    { level: 3, title: 'ראש צוות תמיכה', raiseBp: 2400, months: 18, skill: { id: 'people', min: 2 }, cert: null, orMonths: 36, duty: 'צוות של ארבעה ולוח המשמרות באחריותך.' }]) }),
  family: Object.freeze({ name: 'העסק המשפחתי', levels: Object.freeze([
    { level: 1, title: 'תפקיד זוטר' },
    { level: 2, title: 'אחריות על מחלקה', raiseBp: 1500, months: 18, skill: { id: 'people', min: 1 }, cert: 'tech_cert', duty: 'מחלקה אחת באחריותך — והמשפחה עוקבת.' },
    { level: 3, title: 'ניהול לצד המשפחה', raiseBp: 2000, months: 24, skill: { id: 'people', min: 2 }, cert: null, orMonths: 36, duty: 'החלטות על ספקים ועובדים, יחד עם המשפחה.' }]) }),
});
export const SLOT_BP = Object.freeze({ boom: 8000, normal: 6000, slow: 3000 });
export const WAIT = 6;            // months between two requests
export const HALF_WITH = 'tech_cert';
