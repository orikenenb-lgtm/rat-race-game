// מסלול חיים — chapter 22 ("להחזיר"): the counted goals of the LAST chapter. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/legacy22.js).
// What is NEW: handing on and giving. A young person who asks for a few hours a month (mentoring: time, not money); a fund for giving as a plain product (a share set aside, a monthly grant, causes chosen in words); a plan for continuity and — for a shop that ran long enough — a decision about who carries it on, with a staged payout.
// Completing this chapter ends the story of the life: the summary screen (ui/views/ending.js) is what follows.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// a plan for continuity in force (and the decision about the shop, if there is one that ran long enough), with a giving fund that covers twelve months ahead, twelve months in a row — or, for a life that gives time and not money, the same plan with twelve months in a row of mentoring.
// Every number is relative (months of the household's own cost; `growUnit`): no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER22_GOALS = Object.freeze([
  { id: 'lgdone', kind: 'lgdone', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12, altMent: 12,
    text: 'להמשיך ולתת: תכנון להמשכיות חתום (ואם יש עסק שרץ מספיק זמן, גם החלטה מי ממשיך אותו), וקרן נתינה שמכסה 12 חודשי חלוקה קדימה, 12 חודשים ברצף. דרך שנייה, למי שנותן בזמן ולא בכסף: אותו תכנון, ו־12 חודשים ברצף של חניכה' },
  { id: 'lgment', kind: 'lgment', tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12,
    text: 'חניכה שמחזיקה: 12 חודשים של פגישות עם צעירה, גם לא ברצף' },
  { id: 'lgfund', kind: 'lgfund', tracks: ['assets', 'business', 'stability', 'career'], keep: 'once', units: 4,
    text: 'הפרשה לנתינה: הפרשות לקרן בסך ארבעה חודשי הוצאות של הבית' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 6, propMonths: 2,
    text: 'כרית ביטחון: 6 חודשי הוצאות בחשבון, ועוד חודשיים של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'build', kind: 'grow', tracks: ['stability', 'assets', 'business', 'career'], keep: 'held', months: 0, months5: 0, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 0,
    text: 'השווי הנקי גדל מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח' },
]);
