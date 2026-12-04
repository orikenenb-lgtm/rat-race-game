// מסלול חיים — chapter 4 ("שותף אמיתי"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js).
// What is NEW: someone else's share. A partner joins the shop or a joint venture, and what was "mine" is now "ours" — a profit that is split,
// a decision once a quarter that two people make, and an exit clause that is either written down or is a fight later (sim/partnership.js).
// SIX counted goals, five needed (ceil 80 %), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4): a written
// partnership with an exit clause that lasted a year without a dispute that turned into a breach — or one whose clause was honoured to the end
// after half a year. It has a route for every track: a partner can join a shop (business), a venture the player puts work or capital into
// (career, assets) and a partner's capital needs no cushion of one's own to start (stability: a venture with work only costs nothing from the account).
// The other five are the reserve, the clean months, the growth and two that a life reaches its own way: responsibility for others and income that is not one leg.
// Every number is relative to the player's own month (`growUnit`) — no goal names a shekel amount. Texts are impersonal (G11): they reach the screen
// through lang.render, and a goal that needs a verb in the player's form carries {g:…} tokens.
export const CHAPTER4_GOALS = Object.freeze([
  { id: 'partner', kind: 'partner', must: true, tracks: ['career', 'business', 'assets', 'stability'], keep: 'once', months: 12, lessonMonths: 6,
    text: 'שותפות בכתב עם סעיף יציאה: שנה בלי מחלוקת שהפכה להפרה, או סעיף יציאה שכובד עד הסוף אחרי חצי שנה' },
  { id: 'lead', kind: 'lead', tracks: ['career', 'business'], keep: 'once', level: 3, months: 6,
    text: 'אחריות על אחרים: דרגה 3 בעבודה, או שישה חודשים שבהם נכס או עסק שלך נוהל בידי מישהו אחר והשאיר רווח' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 12000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 4, propMonths: 3,
    text: 'כרית ביטחון: ארבעה חודשי הוצאות בחשבון, ועוד שלושה חודשי עלויות קבועות לכל נכס, בלי מינוס' },
  { id: 'clean', kind: 'clean', tracks: ['stability'], keep: 'held', months: 12, regain: 3,
    text: '12 חודשים רצופים בפרק הזה בלי חשבון שלא שולם ובלי פיגור בהלוואה' },
  { id: 'grow', kind: 'grow', r6: { baseBp5: 3000, text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות מ־30% ממה שהיה כשהפרק נפתח' }, tracks: ['assets', 'career'], keep: 'held', months: 12, months5: 12, words: { 12: '־12' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 10000,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
