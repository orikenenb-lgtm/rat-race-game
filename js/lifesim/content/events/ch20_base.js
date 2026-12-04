// מסלול חיים — chapter 20 ("צוות רחוק") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch18_base.js.
// The theme is one: work that is done while the player sleeps, by people the player cannot see. An agency's pitch, two ways to hire on a sheet, a first call that runs late, a spec understood another way, a lead who asks for a raise, a partner who doubts, a festival week that slows the desk,
// a rupee that moved, a mentor on writing things down, a visit. The team are competent professionals: what differs is the clock, the contract and the distance, never the people.
// The tools themselves are on the board (sim/remote.js): a card never prints a price, a wage or a date, never promises what an agency, a document or a raise will bring, and never says what the right thing to do is. A card can set the overlap hours (`rm: ['ov', 'wide'|'narrow']`), plan for the festival week (`rm: ['fest']`)
// or give the lead a raise (`rm: ['raise', 1]`; story contract v1.15: ctx.rm) and says in plain words what it is. Opening, hiring, releasing, writing the handover and closing are board decisions only.
// Every card is gated by `chapter>=20`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty. Laws and customs are told "as it usually goes" and are a game assumption. No card here is `hard`.
export const CH20_BASE = Object.freeze([
  // ---------------------------------------------------------------- before the team
  { id: 'c20_bangalore_pitch', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'הצעה מסוכנות בבנגלור',
    when: { need: ['chapter>=20', 'rm:nodesk', '!flag:rm_pitch'] }, weight: 36, cast: [], amounts: {},
    context: 'נציג של סוכנות פיתוח ושירות בבנגלור מציג בשיחת וידאו מצגת של שישה עמודים. ראש צוות ועוד כמה אנשים, בשעות שחופפות חלקית לשלך, שכר חודשי קבוע ומרווח של הסוכנות מעליו. הוא מדבר ישר: "אנחנו לא הכי זולים. אנחנו הכי שקטים." מה שלא כתוב בשום עמוד הוא איך נראית שבוע רביעי, כשהמפרט לא מספיק ברור.',
    choices: [
      { id: 'refs', kind: 'check', label: 'לבקש הפניות ולקרוא את החוזה', later: 'שני לקוחות מוכנים לדבר, ואחד מהם אומר משהו שלא כתוב: "בשבועות הראשונים כדאי לשבת איתם בשעות החפיפה." החוזה כולל חודשים מינימליים והודעה מראש.', effects: [{ time: 2 }, { flag: 'rm_pitch' }, { follow: { id: 'c20_after_pitch', after: [2, 3] } }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "צוות רחוק"', later: 'בכרטיס רואים מה עולה לפתוח, מה עולה כל דרך להעסיק, כמה זמן זה לוקח מהחודש. אין שם המלצה.', effects: [{ time: 1 }, { flag: 'rm_pitch' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שחוזרים אליו', later: 'הוא מודה, ומוסיף שהמחיר תקף עד סוף החודש. מצגת של שישה עמודים נשארת בתיקייה.', effects: [{ flag: 'rm_pitch' }] },
    ], wait: 1, default: 'later' },

  { id: 'c20_two_ways', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שתי דרכים לגייס',
    when: { need: ['chapter>=20', 'rm:nodesk', 'flag:rm_pitch', '!flag:rm_two'] }, weight: 30, cast: [], amounts: {},
    context: 'על דף אחד יש שתי עמודות. מימין: סוכנות. שכר ועוד מרווח, בלי חובות מעסיק, הודעה קצרה, ומחליפים ראש צוות שעוזב. משמאל: העסקה ישירה. שכר בלבד, אבל גם עלויות מעסיק שם, שירות שכר בכל חודש, הודעה של חודשיים ושיחות אישיות. בעמודה שלישית, שלא כתובה, מופיע מה שקורה כשמישהו עוזב באמצע חודש.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולהשוות', later: 'בכרטיס יש שתי הצעות פתיחה עם המספרים של כל אחת. שתיהן עולות בהתחלה יותר ממה שנראה בדף.', effects: [{ time: 1 }, { flag: 'rm_two' }] },
      { id: 'calc', kind: 'check', label: 'לחשב עלות מלאה לאיש צוות', later: 'שורה בגיליון: שכר, עלויות מעסיק, שירות שכר, גיוס, הודעה מראש. אחרי שמסכמים, ההפרש בין שתי העמודות קטן ממה שהיה נראה, ומשתנה עם מספר האנשים.', effects: [{ time: 1 }, { flag: 'rm_two' }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את הדף על השולחן', later: 'שתי עמודות, ושום החלטה. הדף נשאר שם עוד שבוע.', effects: [{ flag: 'rm_two' }] },
    ], wait: 1, default: 'later' },

  { id: 'c20_mentor_writing', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'לכתוב הכול',
    when: { need: ['chapter>=20', 'rm:desk|flag:rm_pitch', 'present:mentor', 'rel:mentor>=1', '!flag:rm_ment'] }, weight: 20, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:שואלת|שואל} איך ייראה שבוע שבו אתה לא נמצא. "בעסק שכולו שיחות," {g.mentor:היא אומרת|הוא אומר}, "הידע חי בראש של מי שעונה. כשהצוות רחוק, מה שלא כתוב לא קיים. מסמך כזה לא נראה כמו הצלחה, אבל הוא מה שנשאר בשבוע שבו אף אחד לא ער."',
    choices: [
      { id: 'what', kind: 'check', label: 'לשאול מה בדיוק צריך לכתוב', later: '{name:mentor} {g.mentor:מונה|מונה} שלושה דברים: מה כל לקוח מבקש, איך נראה מוצר גמור, ומי מאשר מה. "אחר כך מוסיפים. בהתחלה, עמוד אחד."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'rm_ment' }] },
      { id: 'cost', kind: 'check', label: 'לשאול אם זה שווה את הזמן', later: '"זה עולה פעם אחת," עונה {name:mentor}, "ומחזיר לאט. אי אפשר להרגיש את זה בחודש הראשון, ורואים את זה בחודש שבו משהו משתבש."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'rm_ment' }] },
      { id: 'mine', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהנת|מהנהן}. "בסדר. הדף נשאר אצלך."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'rm_ment' }] },
    ], wait: 1, default: 'mine' },

  // ---------------------------------------------------------------- the team at work
  { id: 'c20_first_call', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השיחה הראשונה בלילה',
    when: { need: ['chapter>=20', 'rm:desk', '!flag:rm_call'] }, weight: 44, cast: [], amounts: {},
    context: 'השיחה הראשונה עם ראש הצוות נקבעת לשעה שבה אצלו אחר הצהריים ואצלך כבר ערב מאוחר. המסך נפתח, מישהו מחייך, ויש שלוש דקות של היכרות. אחר כך שואלים מה הלקוח הראשון ביקש. באמצע ההסבר מתברר שכל צד הבין משפט אחד אחרת, ושעת החפיפה של היום נגמרת.',
    choices: [
      { id: 'wide', kind: 'check', label: 'להאריך את שעות החפיפה בשבועות הקרובים', later: 'מסכמים שעתיים ביום שבהן שני הצדדים מחוברים. הערב נהיה עוד יותר מאוחר, והמפרטים מתבהרים. שינוי כזה מתחיל בחודש הבא ויש לו מחיר קטן.', effects: [{ time: 1 }, { rm: ['ov', 'wide'] }, { flag: 'rm_call' }] },
      { id: 'notes', kind: 'check', label: 'לבקש סיכום כתוב אחרי כל שיחה', later: 'עשר שורות בסוף כל שיחה: מה סוכם, מי עושה, עד מתי. בהתחלה זה מרגיש כמו טקס, ואחרי שבועיים ברור שיש לו מטרה.', effects: [{ time: 1 }, { flag: 'rm_call' }, { follow: { id: 'c20_after_spec', after: [3, 4] } }] },
      { id: 'sleep', kind: 'postpone', label: 'לסיים ולהמשיך מחר', later: 'השיחה נגמרת בנימוס. מחר בבוקר מחכות שלוש הודעות, ואחת מהן שואלת שוב על המשפט ההוא.', effects: [{ flag: 'rm_call' }] },
    ], wait: 1, default: 'sleep' },

  { id: 'c20_misread_spec', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מפרט שהובן אחרת',
    when: { need: ['chapter>=20', 'rm:desk', 'rm:miss|rm:rework', '!flag:rm_spec'] }, weight: 40, cast: [], amounts: {},
    context: 'התוצאה מגיעה מהצוות בבוקר, מסודרת, נקייה ובזמן. היא פשוט לא מה שהלקוח ביקש. ברגע שמסתכלים אחורה, המפרט אכן אפשר לקרוא בשתי דרכים, והצוות בחר בדרך סבירה. עכשיו צריך לתקן, ולהחליט מה משנים כדי שהמשפט הבא לא ייקרא בשתי דרכים.',
    choices: [
      { id: 'call', kind: 'check', label: 'לקבוע שיחה ולעבור על זה יחד', later: 'חצי שעה בלילה. אחרי שמבינים איפה הדרכים נפרדו, התיקון לוקח יום אחד. הלקוח מקבל זיכוי קטן על האיחור.', effects: [{ time: 1 }, { energy: -1 }, { flag: 'rm_spec' }, { follow: { id: 'c20_after_spec', after: [2, 3] } }] },
      { id: 'template', kind: 'check', label: 'לכתוב תבנית אחת למפרטים', later: 'עמוד אחד: מה מבקשים, איך נראה מוצר גמור, דוגמה אחת. זה לא מונע כל אי־הבנה, אבל מצמצם את סוגי הטעויות. הלוח מראה אם זה עזר, אחרי כמה חודשים.', effects: [{ time: 1 }, { flag: 'rm_spec' }] },
      { id: 'fix', kind: 'postpone', label: 'לתקן ולהמשיך', later: 'התיקון נעשה, והלקוח מקבל. המפרט הבא ייכתב כמו שנכתב קודם.', effects: [{ flag: 'rm_spec' }] },
    ], wait: 1, default: 'fix' },

  { id: 'c20_lead_raise', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ראש הצוות מבקש העלאה',
    when: { need: ['chapter>=20', 'rm:desk', 'rm:ask', '!flag:rm_raise'] }, weight: 46, cast: [], amounts: {},
    context: 'ראש הצוות מבקש לדבר אחרי שעות העבודה. הוא מציג ברור וללא כעס מה התפקיד שלו נהיה: הוא מכשיר את החדשים, מתווך מול הלקוחות ומחזיק את הצוות יחד. הוא אומר שקיבל פנייה ממקום אחר, ושהוא מעדיף להישאר. אם העלאה היא התשובה, היא תיכנס לשכר של כל חודש, גם בחודשים חלשים.',
    choices: [
      { id: 'yes', kind: 'check', label: 'להסכים להעלאה בשכר שלו', later: 'המספר נקבע, והעלאה נכנסת מהחודש הבא. ראש הצוות מודה בקצרה, ומיד מציע עוד כמה שיפורים בתהליך. אין ערובה לכלום: אנשים שנשארים בכל זאת עוברים לפעמים.', effects: [{ time: 1 }, { rm: ['raise', 1] }, { flag: 'rm_raise' }, { follow: { id: 'c20_after_raise', after: [2, 3] } }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה עוד היה עוזר לו', later: 'הוא מתעכב לפני שהוא עונה. זה לא רק שכר: הוא רוצה פחות שיחות בשעות מאוחרות וסמכות לאשר דברים בלי לחכות. אפשר לעבוד על אלה, ואפשר גם שלא יספיקו.', effects: [{ time: 1 }, { flag: 'rm_raise' }, { follow: { id: 'c20_after_raise', after: [2, 3] } }] },
      { id: 'hold', kind: 'postpone', label: 'להגיד שחוזרים אליו בעוד חצי שנה', later: 'הוא מהנהן. התשובה לא שלילית ולא חיובית, והשיחה נגמרת בנימוס. מה שיקרה בחצי השנה הזאת לא ידוע לאף אחד.', effects: [{ flag: 'rm_raise' }] },
    ], wait: 1, default: 'hold' },

  { id: 'c20_partner_doubts', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף מפקפק בעבודה מרחוק',
    when: { need: ['chapter>=20', 'rm:desk', 'present:partner', 'ptn:active', '!flag:rm_ptn'] }, weight: 26, cast: ['partner'],
    context: '{name:partner} {g.partner:אומרת|אומר} את זה בלי להתנצל: "אני לא רואה את הצוות. אני רואה חשבוניות ושעות מאוחרות שלך. איך אני יודע שמה שמגיע ללקוח הוא באמת מה שהוא צריך?" זו שאלה הוגנת, ותשובה טובה לא יכולה להיות "אני סומך עליהם". היא צריכה להיות מספרים, ודברים שאפשר לבדוק בלי להיות שם.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'להראות לו את המספרים של החודשים האחרונים', later: 'יחידות שנמכרו, עבודה שחזרה, מה שולם. {name:partner} {g.partner:קוראת|קורא} בשקט ושואלת על שורה אחת. אחרי זה ההתנגדות קטנה יותר, גם אם לא נעלמת.', effects: [{ time: 1 }, { rel: ['partner', 1] }, { flag: 'rm_ptn' }] },
      { id: 'visit', kind: 'check', label: 'להציע שיבוא לשיחת הצוות', later: 'שעה בשיחה עם ראש הצוות. {name:partner} {g.partner:שואלת|שואל} שלוש שאלות ישירות ומקבל תשובות ישירות. זה לא פותר הכול, והאמון קצת גדל.', effects: [{ time: 1 }, { rel: ['partner', 1] }, { flag: 'rm_ptn' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שעוד מוקדם לדעת', later: '{name:partner} {g.partner:מהנהנת|מהנהן}. השאלה לא נעלמת, והיא תחזור עם החשבונית הבאה.', effects: [{ mem: ['partner', 'declined'] }, { flag: 'rm_ptn' }] },
    ], wait: 1, default: 'later' },

  { id: 'c20_festival_week', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'שבוע חג בצוות',
    when: { need: ['chapter>=20', 'rm:desk', 'rm:fest', '!flag:rm_fest'] }, weight: 50, cast: [], amounts: {},
    context: 'הודעה מראש הצוות, מנומסת ומסודרת: בשבוע הבא רוב הצוות בחג שנתי של משפחה ושל קהילה, כמו בכל שנה. הוא מציע מראש מה יסתיים לפני, ומי יהיה זמין לשאלות דחופות. מבחינה מקצועית, זה פשוט שבוע עם הרבה פחות יחידות. מה שאפשר לבחור הוא איך מתכוננים אליו.',
    choices: [
      { id: 'plan', kind: 'check', label: 'להודיע ללקוחות ולהזיז מועדים מראש', later: 'שלושה מיילים ללקוחות, ושני מועדים שזזים בשבוע. הלקוחות מקבלים את זה בלי בעיה, כי שמעו על זה לפני שקרה. השבוע עדיין חלש, ופחות מזה.', effects: [{ time: 1 }, { rm: ['fest'] }, { flag: 'rm_fest' }, { follow: { id: 'c20_after_fest', after: [2, 3] } }] },
      { id: 'wish', kind: 'check', label: 'לשלוח ברכה ולשאול מה הם צריכים', later: 'הם מודים, ומבקשים דבר אחד: שלא יישלחו להם דרישות דחופות בשבוע הזה. זה נשמע הוגן, והוא ממש הוגן.', effects: [{ time: 1 }, { flag: 'rm_fest' }] },
      { id: 'let', kind: 'postpone', label: 'לראות איך השבוע יתנהל', later: 'השבוע עובר כמו שהוא. הלקוחות שמעו על זה ביום שהם שאלו, והמועדים נשארו כמו שהיו.', effects: [{ flag: 'rm_fest' }] },
    ], wait: 1, default: 'let' },

  { id: 'c20_lead_left', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ראש הצוות עוזב',
    when: { need: ['chapter>=20', 'rm:desk', 'rm:gone', '!flag:rm_left'] }, weight: 60, cast: [], amounts: {},
    context: 'ההודעה מגיעה בבוקר, בלי דרמה. ראש הצוות מצא תפקיד אחר ויסיים בעוד שבועיים. מי שנשארים בצוות מכירים את העבודה, אבל לא את הלקוחות כמו שהוא הכיר אותם. בימים הקרובים יהיו פחות יחידות, יותר שאלות, ומישהו חדש שצריך ללמוד איפה הכול נמצא. כמה זה קשה תלוי בכמה מזה כתוב.',
    choices: [
      { id: 'handover', kind: 'check', label: 'לבקש ממנו לתעד לפני שהוא הולך', later: 'שבועיים של שיחות ארוכות ושלושה מסמכים. מה שנכתב מקצר את הימים הקשים, ומה שלא נכתב נעלם איתו.', effects: [{ time: 1 }, { flag: 'rm_left' }, { follow: { id: 'c20_after_left', after: [2, 3] } }] },
      { id: 'who', kind: 'check', label: 'לשאול מי בצוות יכול להחליף', later: 'הם מציעים שתי אפשרויות. אחת מהן אומרת שהיא תסתדר, והשנייה מבקשת זמן להתכונן. אי אפשר לדעת מראש מי מהן צודקת.', effects: [{ time: 1 }, { flag: 'rm_left' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות ולראות איך הצוות מסתדר', later: 'הימים עוברים, ועבודה מתעכבת פה ושם. אף אחד לא מתלונן בקול.', effects: [{ flag: 'rm_left' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c20_rupee_moves', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הרופי זז',
    when: { need: ['chapter>=20', 'rm:desk', 'rm:rupeeup|rm:rupeedown', '!flag:rm_inr'] }, weight: 30, cast: [], amounts: {},
    context: 'החשבונית של החודש הגיעה, והמספר בשקלים שונה ממה שהיה לפני חצי שנה. השכר ברופי לא השתנה, והשער כן. כשהרופי מתחזק, אותו צוות עולה יותר. כשהוא נחלש, הוא עולה פחות. אין כאן טעות של אף אחד, והמרווח של העסק זז איתו.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את ההשפעה', later: 'בכרטיס רואים את השער, מה נשלם החודש, ומה הכסף שמוחזק ברופי שווה היום. התשואה לא מובטחת לכיוון אחד.', effects: [{ time: 1 }, { flag: 'rm_inr' }] },
      { id: 'ask', kind: 'check', label: 'לשאול איך אחרים מתמודדים עם זה', later: 'כמה שורות מחבר שמעסיק צוות רחוק: יש מי שמתמחר בשקלים ויש מי שקובע מחירון שמתעדכן פעם בחצי שנה. אין תשובה שעובדת בכל שנה.', effects: [{ time: 1 }, { flag: 'rm_inr' }] },
      { id: 'later', kind: 'postpone', label: 'להמשיך כרגיל', later: 'החשבונית משולמת. החודש הבא יראה אם השער המשיך לזוז.', effects: [{ flag: 'rm_inr' }] },
    ], wait: 1, default: 'later' },

  { id: 'c20_hours_pile', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ערבים שנשחקים',
    when: { need: ['chapter>=20', 'rm:desk', 'rm:busy', 'rm:nodocs', '!flag:rm_pile'] }, weight: 34, cast: [], amounts: {},
    context: 'שלושה ערבים רצופים, שיחה בכל אחד מהם. שום דבר דחוף, אבל כולם צריכים תשובה קטנה: איפה הקובץ, מי אישר, מה הלקוח התכוון. בסוף השבוע מתברר שרוב השאלות היו אותן שאלות. התשובות היו בראש של מי שיודע, ולא ברשימה שמישהו יכול לפתוח כשהוא לבד.',
    choices: [
      { id: 'board', kind: 'check', label: 'לבדוק בכרטיס מה מסמך מסירה נותן', later: 'בכרטיס רואים כמה עולה לכתוב מסמך, מה הוא משנה ובתוך כמה חודשים. הוא לא פותר הכול, אבל הוא מה שנשאר כשאף אחד לא זמין.', effects: [{ time: 1 }, { flag: 'rm_pile' }] },
      { id: 'faq', kind: 'check', label: 'לכתוב את התשובות החוזרות בדף אחד', later: 'שעה של כתיבה ועמוד אחד שהצוות יכול לפתוח. שתי שאלות כבר לא חזרו בשבוע שאחרי. זה לא מסמך מסירה, אבל זה חצי מהדרך.', effects: [{ time: 1 }, { flag: 'rm_pile' }] },
      { id: 'carry', kind: 'postpone', label: 'להמשיך לענות בערבים', later: 'עוד שבוע של שאלות. התשובות נשארות בראש.', effects: [{ energy: -1 }, { flag: 'rm_pile' }] },
    ], wait: 1, default: 'carry' },

  { id: 'c20_client_happy', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'לקוח מרוצה',
    when: { need: ['chapter>=20', 'rm:desk', 'rm:clean', 'rm:profit', '!flag:rm_happy'] }, weight: 28, cast: [], amounts: {},
    context: 'לקוח כותב שורה אחת: "המסירה האחרונה הגיעה בדיוק כמו שביקשנו, ובלי שהייתי צריך לשאול." הוא מבקש להגדיל את ההזמנה. עבודה כזאת לא נראית כמו הישג, כי כל מה שהלך חלק לא השאיר סימן. מה שמאחוריה הוא כמה חודשים של סבלנות מצד כמה אנשים בשני צדדים של העולם.',
    choices: [
      { id: 'thanks', kind: 'check', label: 'להעביר את המשפט לצוות', later: 'ההודעה עוברת כמו שהיא, ובשיחה הבאה מישהו אומר שזה הרגיש טוב. אין לזה מחיר, וגם לא כרטיס בלוח.', effects: [{ time: 1 }, { flag: 'rm_happy' }] },
      { id: 'more', kind: 'check', label: 'לשאול מה ההזמנה הגדולה דורשת', later: 'עוד יחידות בחודש, ושאלה אם הצוות הנוכחי יכול לשאת אותן. התשובה היא במספרים בכרטיס, ולא בהתלהבות.', effects: [{ time: 1 }, { flag: 'rm_happy' }] },
      { id: 'quiet', kind: 'postpone', label: 'לענות בתודה ולהמשיך', later: 'שורה אחת בחזרה. ההזמנה נשארת כמו שהייתה.', effects: [{ flag: 'rm_happy' }] },
    ], wait: 1, default: 'quiet' },

  { id: 'c20_red_month', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'חודש בלי רווח',
    when: { need: ['chapter>=20', 'rm:desk', 'rm:loss', '!flag:rm_red'] }, weight: 32, cast: [], amounts: {},
    context: 'בסוף החודש הצוות עלה יותר ממה שהוא הכניס. אין אשמים: חלק מהיחידות חזרו לתיקון, שבוע אחד היה קצר, והשער לא עזר. השאלה היא אם זה חודש או מגמה. הכרטיס מראה את כל השורות, ואפשר לקרוא אותן, לשאול את הצוות או להמתין לחודש הבא.',
    choices: [
      { id: 'board', kind: 'check', label: 'לעבור על כל שורה בכרטיס', later: 'שכר, עלויות מעסיק, המרה, זיכויים, מכירות. השורה הגדולה ביותר היא לא תמיד זו שחשבת עליה.', effects: [{ time: 1 }, { flag: 'rm_red' }] },
      { id: 'team', kind: 'check', label: 'לשאול את הצוות מה האט אותם', later: 'הם עונים בפתיחות: שתי משימות נתקעו מחוסר החלטה מצד הלקוח, ואחת הוגדרה בצורה לא ברורה. אפשר לעשות משהו עם שתיהן.', effects: [{ time: 1 }, { flag: 'rm_red' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות לחודש הבא', later: 'עוד חודש של נתונים. מה שברור אחריו לא ברור עכשיו.', effects: [{ flag: 'rm_red' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c20_visit_there', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'ביקור אצל הצוות',
    when: { need: ['chapter>=20', 'rm:desk', 'rm:team', 'rmRun>=2', '!flag:rm_visit'] }, weight: 22, cast: [], amounts: {},
    context: 'כרטיס טיסה, שלושה ימים, ומשרד שעד עכשיו הכרת רק מהמסך. הצוות מזמין לארוחה, ראש הצוות מראה את השולחנות ואת הלוח שעליו כתובה הרשימה. אחרי כמה שעות בחדר אחד הרבה דברים שנראו מוזרים בשיחות נעשים ברורים. ביקור כזה עולה בזמן ובכסף, וקשה למדוד מה הוא נותן.',
    choices: [
      { id: 'go', kind: 'check', label: 'לנסוע לשלושה ימים', later: 'שלושה ימים מלאים. אחרי הביקור השאלות בשיחות נהיות פשוטות יותר, והצוות מתייחס אליך כמו למי ששתה איתם קפה. זה לא נכנס לשום גיליון.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'rm_visit' }] },
      { id: 'video', kind: 'check', label: 'לבקש סיור במשרד בשיחת וידאו', later: 'שעה של סיור עם מצלמה. הם מראים את החדר, את הלוח ואת הכוס של כל אחד. זה פחות מביקור, וקרוב לו.', effects: [{ time: 1 }, { flag: 'rm_visit' }] },
      { id: 'later', kind: 'postpone', label: 'לדחות את זה לשנה הבאה', later: 'הזמנה פתוחה נשארת בהודעות. אפשר לענות עליה בעוד חצי שנה.', effects: [{ flag: 'rm_visit' }] },
    ], wait: 1, default: 'later' },
]);
