// מסלול חיים — the central opportunity "קורס מקצועי" (brief §14, GDD §6). DATA ONLY. Format: see ch1_base.js.
// Stages: 1 preparation (course_open_day) → 2 partial information: the price and the schedule are known, the job market in a
// year is not; one check can be bought with time (course_terms) → 3 the choice: enrol now / wait for the subsidised round
// (course_subsidised) / decline (course_choice) → 4 the middle of the course (course_midway) → 5 the outcome: certificate with
// a lead, certificate in a quiet market, or a failed practical exam with a second sitting (course_result, course_retake) →
// 6 continuation (course_after, or course_cohort_news for whoever did not study).
// The fee is state.story.vars.fee (₪4,800–6,400, fixed by the seed). A certificate is a flag the simulation can read later
// (state.story.flags.certificate); it never promises a job. The study blocks of every month belong to the study track of
// team 2 (T2-05) — here only the registration and the turning points cost time.
export const OPP_COURSE = Object.freeze([
  { id: 'course_open_day', kind: 'opportunity', opp: 'opp_course', stage: 1, base: true, must: true, tone: 'good', feel: 'hope', title: 'ערב פתוח',
    when: { minMonth: 3 }, cast: [],
    context: 'מודעה על לוח בתחנה: ערב פתוח של קורס מקצועי. שני ערבים בשבוע, שמונה חודשים.',
    variants: [
      { id: 'tech', need: ['skill:practical>=1'], context: 'טכנאות מיזוג וקירור. מי שמסיים יוצא עם תעודה ועם ארגז כלים.' },
      { id: 'digital', need: ['!skill:practical>=1', 'skill:digital>=1'], context: 'תמיכה טכנית ורשתות. מי שמסיים יוצא עם תעודה ועם מעבדה ביתית קטנה.' },
      { id: 'books', need: ['!skill:practical>=1', '!skill:digital>=1'], context: 'הנהלת חשבונות, שלב ראשון. מי שמסיים יוצא עם תעודה ועם הרגל לבדוק כל מספר פעמיים.' },
    ],
    choices: [
      { id: 'go', kind: 'time', label: 'ללכת לערב הפתוח (בלוק זמן)', effects: [{ time: 1 }, { follow: { id: 'course_terms', after: [1, 1] } }] },
      { id: 'mail', kind: 'postpone', label: 'לבקש את הפרטים במייל', effects: [{ follow: { id: 'course_terms', after: [1, 2] } }] },
      { id: 'no', kind: 'decline', label: 'לא עכשיו', later: 'הקורס נפתח שוב כל חצי שנה. גם ההחלטה.', effects: [{ oppEnd: 'declined' }, { follow: { id: 'course_cohort_news', after: [6, 8] } }] },
    ], wait: 2, default: 'mail' },

  { id: 'course_terms', kind: 'opportunity', opp: 'opp_course', stage: 2, tone: 'neutral', feel: 'doubt', title: 'מה ידוע ומה לא',
    cast: [], about: ['partner'], onShow: [{ meet: 'partner' }], amounts: { fee: { var: 'fee' } },
    context: 'מה שידוע: {amt:fee}, שני ערבים בשבוע, שמונה חודשים, מבחן מעשי בסוף. מה שלא ידוע: איך ייראה שוק העבודה ביום הסיום. בקבוצת המתעניינים {name:partner} {g.partner:מציע|מציעה} ללמוד יחד ולחלוק ציוד. יש זמן לבדיקה אחת לפני ההרשמה.',
    choices: [
      { id: 'grads', kind: 'check', label: 'לדבר עם שני בוגרים מהמחזור הקודם (בלוק זמן)', effects: [{ time: 1 }, { follow: { id: 'course_choice', after: [1, 1] } }] },
      { id: 'ads', kind: 'check', label: 'לעבור על מודעות דרושים, ולספור כמה מהן מבקשות את התעודה (בלוק זמן)', effects: [{ time: 1 }, { follow: { id: 'course_choice', after: [1, 1] } }] },
      { id: 'mentor', kind: 'check', label: 'לשאול את {name:mentor} מה כדאי לבדוק (בלוק זמן)', need: ['present:mentor'],
        effects: [{ time: 1 }, { mem: ['mentor', 'came'] }, { follow: { id: 'course_choice', after: [1, 1] } }] },
      { id: 'none', kind: 'other', label: 'להחליט לפי מה שכתוב בעלון', effects: [{ follow: { id: 'course_choice', after: [1, 1] } }] },
    ], wait: 1, default: 'none' },

  { id: 'course_choice', kind: 'opportunity', opp: 'opp_course', stage: 3, tone: 'neutral', feel: 'doubt', title: 'ההרשמה נסגרת',
    cast: ['partner'], about: ['mentor'], amounts: { fee: { var: 'fee' }, feeSub: { var: 'fee', bp: 6000 } },
    context: 'ההרשמה נסגרת בסוף החודש.',
    variants: [
      { id: 'grads', need: ['chose:course_terms=grads'], context: 'שני הבוגרים אמרו דברים שונים. אחת עובדת בתחום ומרוצה. השני חיפש חצי שנה ועדיין מחפש, ו"לא מתחרט". על דבר אחד הסכימו: בלי תרגול בבית זה לא שווה הרבה.' },
      { id: 'ads', need: ['chose:course_terms=ads'], context: 'ספרת ארבעים מודעות. בערך בשליש מבקשים את התעודה, בשליש "ניסיון", ובשליש לא ברור מה רוצים. זה לא מעט. זו גם לא הבטחה.' },
      { id: 'mentor', need: ['chose:course_terms=mentor'], context: '{name:mentor}: "השאלה היא לא אם הקורס טוב. השאלה היא אם יהיה תרגול שלושה ערבים בשבוע גם אחרי יום עבודה. התעודה היא החלק הקל."' },
      { id: 'none', need: ['chose:course_terms=none'], context: 'בעלון כתוב "ביקוש גבוה לבוגרים". לא כתוב מי מדד.' },
    ],
    choices: [
      { id: 'enrol', kind: 'money', label: 'להירשם עכשיו ולשלם מהחיסכון: {amt:fee} ושני בלוקים של זמן', later: 'תעודה בעוד שמונה חודשים, אם עומדים בזה. עבודה: לא מובטחת.',
        effects: [{ out: ['study', 'fee', 'שכר לימוד לקורס'] }, { time: 2 }, { flag: 'studying' }, { mem: ['partner', 'worked_together'] }, { follow: { id: 'course_midway', after: [3, 4] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות למחזור המסובסד בעוד חצי שנה ({amt:feeSub})', later: 'זול יותר, אם יהיה מקום. וחצי שנה היא חצי שנה.',
        effects: [{ flag: 'course_waiting' }, { follow: { id: 'course_subsidised', after: [6, 6] } }] },
      { id: 'no', kind: 'decline', label: 'לוותר על הקורס', effects: [{ mem: ['partner', 'declined_course'] }, { oppEnd: 'declined' }, { follow: { id: 'course_cohort_news', after: [6, 8] } }] },
    ], wait: 1, default: 'no' },

  { id: 'course_subsidised', kind: 'opportunity', opp: 'opp_course', stage: 3, tone: 'neutral', feel: 'doubt', title: 'המחזור המסובסד',
    cast: [], amounts: { fee: { var: 'fee' }, feeSub: { var: 'fee', bp: 6000 } },
    context: 'המחזור המסובסד נפתח.',
    variants: [
      { id: 'place', w: 3, context: 'נשאר מקום, והמחיר {amt:feeSub}.' },
      { id: 'full', w: 2, context: 'הוא התמלא תוך יומיים. אפשר להירשם למחזור הרגיל, {amt:fee}, או לחכות עוד שנה.' },
    ],
    choices: [
      { id: 'enrol_sub', kind: 'money', label: 'להירשם: {amt:feeSub} ושני בלוקים של זמן', need: ['variant:place'],
        effects: [{ out: ['study', 'feeSub', 'שכר לימוד לקורס (מחזור מסובסד)'] }, { time: 2 }, { flag: 'studying' }, { follow: { id: 'course_midway', after: [3, 4] } }] },
      { id: 'enrol_full', kind: 'money', label: 'להירשם במחיר מלא: {amt:fee} ושני בלוקים של זמן', need: ['variant:full'],
        effects: [{ out: ['study', 'fee', 'שכר לימוד לקורס'] }, { time: 2 }, { flag: 'studying' }, { follow: { id: 'course_midway', after: [3, 4] } }] },
      { id: 'drop', kind: 'decline', label: 'לוותר. חצי השנה הזו לימדה דברים אחרים', effects: [{ oppEnd: 'declined' }, { follow: { id: 'course_cohort_news', after: [6, 8] } }] },
    ], wait: 1, default: 'drop' },

  { id: 'course_midway', kind: 'opportunity', opp: 'opp_course', stage: 4, tone: 'neutral', feel: 'doubt', title: 'אמצע הקורס',
    when: { need: ['flag:studying'] }, cast: ['partner'],
    context: 'אמצע הקורס. עבודה ביום, כיתה בערב, ותרגילים שמחכים על השולחן. הודעה מ{name:partner} בעשר בלילה: "גם אצלך זה מרגיש כמו לרוץ במקום?"',
    choices: [
      { id: 'together', kind: 'time', label: 'לקבוע ערב תרגול קבוע עם {name:partner} (בלוק זמן)', effects: [{ time: 1 }, { rel: ['partner', 1] }, { mem: ['partner', 'worked_together'] }, { follow: { id: 'course_result', after: [3, 4] } }] },
      { id: 'push', kind: 'other', label: 'להמשיך לבד, בשיניים', later: 'אפשר. זה עולה בכוח.', effects: [{ energy: -1 }, { follow: { id: 'course_result', after: [3, 4] } }] },
      { id: 'boss', kind: 'check', label: 'לבקש מ{name:employer} לצאת שעה מוקדם בימי הקורס', need: ['present:employer'], later: 'אולי תהיה הסכמה. אולי הבקשה תיזכר.',
        effects: [{ energy: 1 }, { mem: ['employer', 'asked_goal'] }, { follow: { id: 'course_result', after: [3, 4] } }] },
      { id: 'quit', kind: 'decline', label: 'לעצור את הקורס כאן', later: 'שכר הלימוד לא חוזר. הערבים כן.', effects: [{ unflag: 'studying' }, { oppEnd: 'stopped' }, { follow: { id: 'course_cohort_news', after: [5, 7] } }] },
    ], wait: 1, default: 'push' },

  { id: 'course_result', kind: 'opportunity', opp: 'opp_course', stage: 5, tone: 'neutral', feel: 'outcome', title: 'המבחן המעשי',
    when: { need: ['flag:studying'] }, cast: ['partner'], amounts: { party: 150, retake: 250 },
    context: 'המבחן המעשי מאחוריך.',
    variants: [
      { id: 'offer', w: 3, mod: [['chose:course_midway=together', 2], ['regime:boom', 1]],
        context: 'עברת. ובסוף הטקס הקצר אחד הבוחנים מושיט כרטיס ביקור: "יש אצלנו תקן שנפתח בעוד חודשיים. לא הבטחה. קורות חיים כן כדאי לשלוח."' },
      { id: 'cert', w: 4, mod: [['regime:slow', 1]],
        context: 'עברת, והתעודה ביד. בלוח הדרושים, החודש, שקט יחסית. התעודה לא נעלמת, וגם המודעות יחזרו.' },
      { id: 'retake', w: 2, mod: [['chose:course_midway=push', 1], ['chose:course_midway=together', -1]],
        context: 'החלק המעשי לא עבר. חסרו כמה נקודות. מועד ב׳ בעוד חודשיים, {amt:retake}.' },
    ],
    choices: [
      { id: 'cv', kind: 'other', label: 'לעדכן קורות חיים, ולהתחיל לשלוח', need: ['variant:offer,cert'],
        effects: [{ flag: 'certificate' }, { flag: 'job_lead', if: ['variant:offer'] }, { unflag: 'studying' }, { oppEnd: 'certificate' }, { follow: { id: 'course_after', after: [3, 5] } }] },
      { id: 'party', kind: 'money', label: 'קודם לחגוג עם {name:partner} ({amt:party})', need: ['variant:offer,cert'],
        effects: [{ out: ['social', 'party', 'חגיגת סיום הקורס'] }, { energy: 1 }, { rel: ['partner', 1] }, { flag: 'certificate' }, { flag: 'job_lead', if: ['variant:offer'] }, { unflag: 'studying' }, { oppEnd: 'certificate' }, { follow: { id: 'course_after', after: [3, 5] } }] },
      { id: 'retake', kind: 'money', label: 'לגשת למועד ב׳ ({amt:retake})', need: ['variant:retake'], effects: [{ out: ['study', 'retake', 'מועד ב׳ במבחן המעשי'] }, { follow: { id: 'course_retake', after: [2, 2] } }] },
      { id: 'stop', kind: 'decline', label: 'לעצור כאן. מה שנלמד נשאר גם בלי תעודה', need: ['variant:retake'],
        effects: [{ unflag: 'studying' }, { oppEnd: 'no_certificate' }, { follow: { id: 'course_cohort_news', after: [4, 6] } }] },
    ], wait: 1 },

  { id: 'course_retake', kind: 'opportunity', opp: 'opp_course', stage: 5, tone: 'good', feel: 'comeback', title: 'מועד ב׳',
    when: { need: ['flag:studying'] }, cast: [],
    context: 'מועד ב׳. הפעם הידיים זכרו לבד. עברת, בלי הרבה מרווח, וזה לא כתוב על התעודה.',
    choices: [
      { id: 'cv', kind: 'other', label: 'לעדכן קורות חיים, ולהתחיל לשלוח', effects: [{ flag: 'certificate' }, { unflag: 'studying' }, { oppEnd: 'certificate' }, { follow: { id: 'course_after', after: [3, 5] } }] },
      { id: 'breathe', kind: 'other', label: 'לנשום שבוע, ורק אז להתחיל לחפש', effects: [{ energy: 1 }, { flag: 'certificate' }, { unflag: 'studying' }, { oppEnd: 'certificate' }, { follow: { id: 'course_after', after: [3, 5] } }] },
    ], wait: 1, default: 'cv' },

  { id: 'course_after', kind: 'opportunity', opp: 'opp_course', stage: 6, tone: 'good', feel: 'trust', title: 'להעביר את השם שלך?',
    when: { need: ['flag:certificate'] }, cast: ['partner'],
    context: '{name:partner} {g.partner:מצא|מצאה} עבודה בתחום, ו{g.partner:כותב|כותבת}: "מחפשים אצלנו עוד מישהו. להעביר את השם שלך? אני {g.partner:אומר|אומרת} מראש: השכר בהתחלה לא מדהים."',
    choices: [
      { id: 'yes', kind: 'other', label: 'כן, להעביר', later: 'זו היכרות, לא הצעת עבודה. אם להגיש מועמדות, זו עדיין החלטה שלך.', effects: [{ flag: 'referral' }, { trust: ['partner', 1] }] },
      { id: 'later', kind: 'postpone', label: 'לבקש חודש: יש התחייבות לסיים במקום הנוכחי', effects: [{ flag: 'referral_later' }, { trust: ['partner', 1] }] },
      { id: 'no', kind: 'decline', label: 'להודות, ולהגיד שהכיוון השתנה', effects: [{ mem: ['partner', 'honest'] }] },
    ], wait: 1, default: 'later' },

  { id: 'course_cohort_news', kind: 'opportunity', opp: 'opp_course', stage: 6, tone: 'neutral', feel: 'doubt', title: 'פגישה במקרה', cast: [],
    context: 'פגישה מקרית ברחוב עם מישהו מהמחזור של הקורס.',
    variants: [
      { id: 'work', w: 2, context: '"חצי מאיתנו עובדים בזה. החצי השני אומר שלפחות למד לתקן דברים בבית."' },
      { id: 'mixed', w: 2, context: '"היה קשה יותר ממה שכתוב בעלון. מי שהיה לו זמן לתרגל יצא מזה עם משהו."' },
    ],
    choices: [
      { id: 'fine', kind: 'other', label: 'לשמוע, ולהישאר בשלום עם ההחלטה שלך', effects: [{ flag: 'course_peace' }] },
      { id: 'next', kind: 'check', label: 'לשאול מתי נפתח המחזור הבא', later: 'לשאול זה לא להירשם.', effects: [{ flag: 'course_next_round' }] },
    ], wait: 1, default: 'fine' },
]);
