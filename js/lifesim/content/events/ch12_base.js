// מסלול חיים — chapter 12 ("רישיון") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch4_base.js, ch11_base.js.
// The theme is one: to sell in Germany somebody has to say yes. A first form in a language that is not yours, a consultant who knows the corridors, a wait with no news, a fit-out nobody can see, a partner who would skip a step, a worker who sees a problem,
// a competitor who writes a letter, a trip to Munich, a mentor with one sentence about doing a thing once. The tools themselves are on the board (sim/licence.js): a card never prints a price, a fee or a date, never promises what a step will bring,
// and never says what the right thing to do is. A card can only file the application (`lic` effect `apply`), do the fit-out (`fit`), take the product certificate (`cert`) or start selling (`sell`) — story contract v1.10: ctx.licence — and says in plain words
// that the answer belongs to an authority. A rule is told as "how it usually goes there"; a skipped step is told as a risk with a plain reason, never as a sin. Every card is gated by `chapter>=12`. Labels ≤ 40 characters.
// No illness, death or accident; no nationality is described by a stereotype (the German authority is slow or quick like any office). Tone: no card here is `hard`.
export const CH12_BASE = Object.freeze([
  // ---------------------------------------------------------------- the first paper
  { id: 'c12_form', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הטופס הראשון, בגרמנית',
    when: { need: ['chapter>=12', 'lic:none', '!flag:lc_form'] }, weight: 40, cast: [], amounts: {},
    context: 'רואה החשבון מניח על השולחן שלושה עמודים. הכותרת בגרמנית, השורות בגרמנית, ואת מה שכתוב בסוף הוא מתרגם בקול: כדי למכור בגרמניה צריך רישיון, ואת הרישיון נותנת רשות אחרי בקשה, המתנה וביקורת. "הרשימה קצרה," הוא אומר. "מסמכים, התאמה לתקנים, ומבקר שבא לראות. כל שלב עולה, וכל שלב אפשר לדלג עליו. מה קורה אחרי הדילוג, זה כבר סיפור אחר."',
    choices: [
      { id: 'solo', kind: 'other', label: 'להגיש את הבקשה בעצמך', later: 'הטופס יוצא. אם הבקשה נקלטת, היא מופיעה בכרטיס "רישיון בגרמניה" בלוח, עם הימים שנשארו להמתנה.', effects: [{ time: 1 }, { flag: 'lc_form' }, { lic: ['apply', 'solo'] }, { follow: { id: 'c12_form_after', after: [1, 2] } }] },
      { id: 'cons', kind: 'other', label: 'להגיש עם יועצת מקומית', later: 'היועצת מקבלת את הטופס אחרי שכבר עברה עליו. אם הבקשה נקלטת, ההמתנה קצרה יותר ויש לה מי שיענה לשאלות של הרשות, והשכר שלה נכנס בחשבון.', effects: [{ time: 1 }, { flag: 'lc_form' }, { lic: ['apply', 'cons'] }, { follow: { id: 'c12_form_after', after: [1, 2] } }] },
      { id: 'read', kind: 'check', label: 'לעבור על הרשימה לפני שמחליטים', later: 'שעה עם הדפים. הרשימה לא משתנה, אבל עכשיו ברור מה כל שורה בה עולה ואיפה היא בכרטיס שבלוח.', effects: [{ time: 1 }, { flag: 'lc_form' }, { follow: { id: 'c12_cons_after', after: [1, 3] } }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לחודש הבא', later: 'הדפים נשארים על השולחן. הרשות לא ממהרת, וגם לא מחכה בשביל אף אחד.', effects: [] },
    ], wait: 1, default: 'later' },

  { id: 'c12_consultant', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'יועצת שמכירה את המסדרונות',
    when: { need: ['chapter>=12', 'lic:none', 'flag:lc_form', '!flag:lc_cons'] }, weight: 28, cast: [], amounts: {},
    context: 'יועצת רישוי מוינה מבקשת חצי שעה בשיחת וידאו. היא לא מוכרת הבטחות: "אני לא יכולה להבטיח שהרשות תאשר. אני יכולה לדעת מה היא בודקת, לסדר את המסמכים כך שאף אחד לא יחזיר אותם, ולקצר את ההמתנה בחודש בערך. זה עולה כסף, ובסוף המבקר הוא אדם, לא טופס."',
    choices: [
      { id: 'yes', kind: 'other', label: 'להגיש את הבקשה איתה', later: 'היא שולחת רשימה של שלושה דברים להכין עד השבוע הבא. אם הבקשה נקלטת, היא מופיעה בלוח עם ההמתנה המקוצרת.', effects: [{ time: 1 }, { flag: 'lc_cons' }, { lic: ['apply', 'cons'] }, { follow: { id: 'c12_form_after', after: [1, 2] } }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה בדיוק היא עושה', later: 'שלוש דקות של פירוט: מסמכים, שפה, והתקשרות עם הרשות. מה שהיא עושה לא כולל את ההתאמה לתקנים, וגם זה נאמר בגלוי.', effects: [{ time: 1 }, { flag: 'lc_cons' }] },
      { id: 'no', kind: 'decline', label: 'להגיד תודה ולהמשיך לבד', later: 'היא מחייכת. "הכרטיס שלי נשאר פתוח. מי שרוצה בכל זאת, מדבר איתי לפני שההגשה יוצאת."', effects: [{ flag: 'lc_cons' }] },
    ], wait: 2, default: 'no' },

  // ---------------------------------------------------------------- the fit-out and the wait
  { id: 'c12_standards', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מה המבקר ישאל',
    when: { need: ['chapter>=12', 'lic:nofit', 'lic:wait|lic:none', '!flag:lc_std'] }, weight: 34, cast: [], amounts: {},
    context: 'ברשימה של הרשות יש שורה שאי אפשר לראות מהכיסא: התאמה לתקנים. תיוג של המוצרים, מקום אחסון מסודר, מסמכים של בטיחות לכל פריט. יש דרך בסיסית, שעוברת את המינימום, ויש דרך מלאה, שעולה יותר ומשאירה פחות מקום לשאלות. את ההבדל המבקר רואה בעשר דקות, ומי שבא בלי הכנה לא תמיד.',
    choices: [
      { id: 'basic', kind: 'other', label: 'לעשות את ההתאמה הבסיסית', later: 'העבודה נעשית בשבוע. אם יש בחשבון מספיק, ההתאמה מופיעה בכרטיס שבלוח כבסיסית. עוברת את המינימום, לא יותר.', effects: [{ time: 1 }, { flag: 'lc_std' }, { lic: ['fit', 'basic'] }] },
      { id: 'full', kind: 'other', label: 'לעשות את ההתאמה המלאה', later: 'העבודה לוקחת שבועיים. אם יש בחשבון מספיק, ההתאמה מופיעה בלוח כמלאה. היא עולה יותר ביום הראשון, וזה הסכום שכתוב בכרטיס.', effects: [{ time: 2 }, { flag: 'lc_std' }, { lic: ['fit', 'full'] }] },
      { id: 'later', kind: 'postpone', label: 'להחליט אחרי שמגישים', later: 'ההתאמה יכולה לחכות, אבל לא אחרי הביקורת. זה נאמר בגלוי ברשימה.', effects: [] },
    ], wait: 1, default: 'later' },

  { id: 'c12_wait', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'המתנה בלי חדשות',
    when: { need: ['chapter>=12', 'lic:wait', 'lic:nosell', '!flag:lc_wait'] }, weight: 32, cast: [], amounts: {},
    context: 'שבועיים מאז ההגשה, ואין מילה. הרשות כתבה שהיא עונה בתוך כמה חודשים, ובמשך הזמן הזה הלקוחות בגרמניה לא מחכים. יש מי שמוכר כבר עכשיו, כי אף אחד לא בא לבדוק. יש מי שמחכה. שני הצדדים נשמעים סבירים בשיחה, ורק אחד מהם כתוב בלוח עם מספר.',
    choices: [
      { id: 'wait', kind: 'postpone', label: 'לחכות לתשובה של הרשות', later: 'עוד חודש בלי מכירות בגרמניה. זה לא נעים, וזה מה שכתוב על הנייר.', effects: [{ flag: 'lc_wait' }] },
      { id: 'sell', kind: 'other', label: 'להתחיל למכור בזמן ההמתנה', later: 'המכירה מתחילה. אם הרשות לא באה לבדוק, זה חודש של מכירות. אם היא באה, זה קנס והפסקה. את הסיכוי בכל חודש רואים בכרטיס "רישיון בגרמניה" בלוח.', effects: [{ flag: 'lc_wait' }, { lic: ['sell'] }, { follow: { id: 'c12_visit', after: [2, 4] } }] },
      { id: 'prep', kind: 'check', label: 'להכין את המסמכים לביקורת', later: 'שעה עם התיקייה. מה שחסר נרשם, ומה שיש מסודר. זה לא מקצר את ההמתנה, אבל זה משאיר פחות הפתעות ליום הביקורת.', effects: [{ time: 1 }, { flag: 'lc_wait' }] },
    ], wait: 1, default: 'wait' },

  // ---------------------------------------------------------------- the answer
  { id: 'c12_granted', kind: 'story', base: true, tone: 'neutral', feel: 'relief', title: 'המעטפה מהרשות',
    when: { need: ['chapter>=12', 'lic:granted', 'lic:nosell', '!flag:lc_granted'] }, weight: 50, cast: [], amounts: {},
    context: 'המעטפה עבה מהצפוי, והחותמת בפנים. בתוכה הרישיון, ומתחתיו שורה שמזכירה את מה שהיה כתוב בהתחלה: ביקורת אחת בשנה, והתאמה שלא נשארת בתוקף בלי תחזוקה. אפשר להתחיל למכור, ואפשר לחכות עוד קצת. עכשיו כבר אף אחד לא בודק בלי סיבה.',
    choices: [
      { id: 'sell', kind: 'other', label: 'להתחיל למכור בגרמניה', later: 'המכירה מתחילה. עם רישיון ועם התאמה מלאה אין בכרטיס סיכון לבדיקה. עם פחות מזה יש, והוא כתוב במספר.', effects: [{ flag: 'lc_granted' }, { lic: ['sell'] }] },
      { id: 'wait', kind: 'postpone', label: 'להמתין חודש לפני שמתחילים', later: 'הרישיון בתוקף, והחודש הזה בלי מכירות הוא בחירה, לא מגבלה.', effects: [{ flag: 'lc_granted' }] },
      { id: 'read', kind: 'check', label: 'לקרוא את התנאים עד הסוף', later: 'שני עמודים. הביקורת השנתית, מה נחשב ליקוי, ומה קורה אם לא מתקנים בזמן. הכול בכרטיס "רישיון בגרמניה" בלוח.', effects: [{ time: 1 }, { flag: 'lc_granted' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c12_failed', kind: 'story', base: true, tone: 'neutral', feel: 'regret', title: 'הביקורת לא עברה',
    when: { need: ['chapter>=12', 'lic:failed', '!flag:lc_failed'] }, weight: 60, cast: [], amounts: {},
    context: 'מכתב קצר מהרשות, ובו שלוש שורות של ליקויים: תיוג שלא מתאים, מסמך בטיחות שחסר, מדף שלא מסומן. אין שם כעס, ואין שם חנינה. אפשר לבקש ביקורת חוזרת, בתשלום ובעוד חודש. אפשר להשלים קודם את מה שחסר, ואפשר לסגור את הבקשה. רוב מי שמגיש בקשה כזאת מכיר את המכתב הזה.',
    choices: [
      { id: 'full', kind: 'other', label: 'להשלים את ההתאמה המלאה', later: 'השלמה בשבוע. אם יש בחשבון מספיק, ההתאמה מופיעה בלוח כמלאה. את הביקורת החוזרת מבקשים בכרטיס שם, בנפרד.', effects: [{ time: 2 }, { flag: 'lc_failed' }, { lic: ['fit', 'full'] }] },
      { id: 'read', kind: 'check', label: 'לעבור על הליקויים אחד אחד', later: 'שלוש שורות, ושלושה דברים לתקן. שניים מהם זולים. השלישי הוא ההתאמה, והיא כתובה בלוח עם המחיר.', effects: [{ time: 1 }, { flag: 'lc_failed' }] },
      { id: 'later', kind: 'postpone', label: 'להחזיר את המכתב למגירה', later: 'המכתב נשאר, והבקשה נשארת פתוחה בלוח.', effects: [{ flag: 'lc_failed' }] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- selling
  { id: 'c12_cert', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'תעודת מוצר לאירופה',
    when: { need: ['chapter>=12', 'lic:nocert', 'lic:export|lic:granted', '!flag:lc_cert'] }, weight: 30, cast: [], amounts: {},
    context: 'מנהל הרכש של הלקוח מאתונה שואל שאלה אחת בסוף שיחה: יש לכם תעודה של המוצר לאיחוד האירופי? בלי תעודה, הוא מסביר, משלוח עלול להיעצר בגבול, ואז הסחורה יושבת במחסן ומישהו משלם על הישיבה. לא תמיד זה קורה. זה קורה לפעמים, ואי אפשר לדעת מראש מתי.',
    choices: [
      { id: 'cert', kind: 'other', label: 'להוציא את התעודה', later: 'הבדיקה לוקחת שבועיים. אם יש בחשבון מספיק, התעודה מופיעה בכרטיס בלוח, עם התוקף שלה.', effects: [{ time: 1 }, { flag: 'lc_cert' }, { lic: ['cert'] }] },
      { id: 'ask', kind: 'check', label: 'לבדוק אם זה משתלם להזמנות שלי', later: 'אם אין הזמנות לאירופה, התעודה לא חוסכת כלום. אם יש, היא חוסכת סיכוי לעצירה, לא עצירה בטוחה. בכרטיס כתוב במספרים.', effects: [{ time: 1 }, { flag: 'lc_cert' }] },
      { id: 'skip', kind: 'postpone', label: 'לא עכשיו', later: 'הלקוח מהנהן. "אם זה ישתנה, אתם יודעים איפה אני."', effects: [{ flag: 'lc_cert' }] },
    ], wait: 1, default: 'skip' },

  { id: 'c12_vat', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מע"מ בגרמנית',
    when: { need: ['chapter>=12', 'lic:granted|lic:sell', 'licSales>=1', '!flag:lc_vat'] }, weight: 24, cast: [], amounts: {},
    context: 'החשבונית הראשונה מגרמניה מגיעה עם שורה שלא הייתה במכירות בארץ: מע"מ. הכלל פשוט ונכתב בכל חוברת: חלק מהמחיר שהלקוח משלם לא שייך לעסק. הוא נאסף ועובר ישר לרשות המסים, ובדרך נרשם בדוחות. ההכנסה האמיתית היא מה שנשאר אחרי זה, פחות הסחורה, הפחות הנהלת החשבונות.',
    choices: [
      { id: 'read', kind: 'check', label: 'לעבור על הדוח החודשי', later: 'עמוד אחד. הכנסה אחרי מע"מ, עלות סחורה, הנהלת חשבונות ומס. מה שנשאר הוא הרווח, והוא קטן ממה שהמחיר נראה.', effects: [{ time: 1 }, { flag: 'lc_vat' }] },
      { id: 'ask', kind: 'other', label: 'לשאול את רואה החשבון', later: 'עשר דקות. הוא מסביר מה נחשב הכנסה ומה לא, ושהרישום הוא חד־פעמי ולא נשכח. אף אחד לא מבטיח שהחודש הבא יהיה כמו הקודם.', effects: [{ time: 1 }, { flag: 'lc_vat' }] },
      { id: 'later', kind: 'postpone', label: 'להמשיך, זה עובד', later: 'הדוח נשאר בתיקייה, וזה בסדר גמור.', effects: [{ flag: 'lc_vat' }] },
    ], wait: 1, default: 'later' },

  { id: 'c12_partner_skip', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף רוצה לדלג',
    when: { need: ['chapter>=12', 'ptn:active', 'present:partner', 'lic:nofit|lic:basic', 'lic:wait|lic:none|lic:granted', '!flag:lc_skip'] }, weight: 26, cast: ['partner'], amounts: {},
    context: '{name:partner} {g.partner:מניח|מניחה} את הרשימה של הרשות על השולחן ומקיף שורה בעט. "ההתאמה המלאה עולה כמו שלושה חודשים של הוצאות. {g.partner:הוא אומר|היא אומרת}: נעשה את הבסיסית, נתחיל למכור, ונשדרג אחר כך. כולם עושים ככה." {g.partner:הוא מוסיף|היא מוסיפה}: "ואם נקבל קנס, זה יצא פחות מההתאמה." זה נשמע כמו חישוב, וגם כמו הימור.',
    choices: [
      { id: 'basic', kind: 'other', label: 'להסכים לבסיסית ולהתחיל', later: '{name:partner} {g.partner:מחייך|מחייכת}. ההתאמה הבסיסית נרשמת, ובכרטיס "רישיון בגרמניה" בלוח כתוב כמה בדיוק הסיכוי לקנס בכל חודש.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { flag: 'lc_skip' }, { lic: ['fit', 'basic'] }] },
      { id: 'full', kind: 'other', label: 'להגיד שעושים את המלאה', later: '{name:partner} {g.partner:שותק|שותקת} רגע. "אז נעשה אותה," {g.partner:הוא אומר|היא אומרת}. ההתאמה המלאה נרשמת, ובכרטיס כתוב כמה היא עולה.', effects: [{ time: 2 }, { flag: 'lc_skip' }, { lic: ['fit', 'full'] }] },
      { id: 'talk', kind: 'check', label: 'לשבת על המספרים ביחד', later: 'שעה עם הכרטיס שבלוח. הסיכון החודשי, הקנס, ומה ההפרש בין שתי ההתאמות, כתובים זה לצד זה. שום דבר לא נחתם באותו ערב.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { flag: 'lc_skip' }] },
    ], wait: 1, default: 'talk' },

  { id: 'c12_employee', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'העובדת שמבחינה בדבר',
    when: { need: ['chapter>=12', 'lic:sell', 'lic:basic|lic:nofit', '!flag:lc_emp'] }, weight: 26, cast: [], amounts: {},
    context: 'העובדת במחסן עוצרת אותך ליד המדף. "ראיתי בחוברת של הרשות שיש תיוג שאנחנו לא עושים," היא אומרת, ומראה את העמוד. "אני לא יודעת אם זה בכלל חל עלינו. רציתי {g:שתדע|שתדעי} לפני שמישהו אחר יראה." היא לא מתלוננת. היא רק מציינת, בקול רגוע, דבר שבדקה.',
    choices: [
      { id: 'fix', kind: 'other', label: 'להשלים את ההתאמה המלאה', later: 'השלמה בשבוע. אם יש בחשבון מספיק, ההתאמה נרשמת בלוח כמלאה, והסיכון החודשי יורד.', effects: [{ time: 1 }, { flag: 'lc_emp' }, { lic: ['fit', 'full'] }] },
      { id: 'thank', kind: 'other', label: 'להודות לה ולרשום את זה', later: '"תודה שראית." היא מחייכת. הנקודה נרשמת ברשימה, ומה שעושים איתה נקבע בכרטיס שבלוח.', effects: [{ flag: 'lc_emp' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שבודקים את זה', later: 'היא מהנהנת. "בסדר. אני אשים את העמוד בצד."', effects: [{ flag: 'lc_emp' }] },
    ], wait: 1, default: 'later' },

  { id: 'c12_trip', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'נסיעה למינכן',
    when: { need: ['chapter>=12', 'lic:wait|lic:granted', '!flag:lc_trip'] }, weight: 22, cast: [], amounts: {},
    context: 'בתערוכה של המגזר במינכן יש דוכן של הרשות, ועוד כמה מאות עסקים קטנים כמו שלך. הכרטיס זול יחסית, והלילה במלון לא. מי שהיה שם מספר שהשיחות הטובות קורות ליד הקפה, לא על הבמה. מי שלא נסע מספר שאפשר גם לקרוא את אותם דברים בבית.',
    choices: [
      { id: 'go', kind: 'other', label: 'לנסוע ליומיים', later: 'יומיים של שיחות, שלוש כרטיסי ביקור וחוברת. לא נחתם שום דבר. חלק מהאנשים שפגשת יודעים בדיוק מה המבקר שואל, וזה מידע שאפשר להשתמש בו.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'lc_trip' }] },
      { id: 'video', kind: 'check', label: 'לראות את ההרצאות בשידור', later: 'שלוש הרצאות בסרטון. אפשר לעצור ולחזור, ולא צריך לנסוע. מה שמפסידים הוא הקפה, ויש מי שאומר שזה העיקר.', effects: [{ time: 1 }, { flag: 'lc_trip' }] },
      { id: 'skip', kind: 'postpone', label: 'לא השנה', later: 'התערוכה חוזרת בשנה הבאה, עם אותם דוכנים וקצת אחרים.', effects: [{ flag: 'lc_trip' }] },
    ], wait: 1, default: 'skip' },

  { id: 'c12_competitor_note', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מכתב מהמתחרה',
    when: { need: ['chapter>=12', 'lic:sell', 'lic:risky', '!flag:lc_comp'] }, weight: 30, cast: [], amounts: {},
    context: 'מתחרה גרמני שולח לך הודעה מנומסת: הוא שם לב שאתם מוכרים בשוק שלו. הוא לא מאיים. הוא כותב שהוא בטוח שהכול אצלכם מסודר, ושאם לא, הרשות שמחה לקבל מידע מכל אחד. זו הודעה שנקראת בשתי דרכים, ושתיהן אפשריות.',
    choices: [
      { id: 'fix', kind: 'other', label: 'להשלים את ההתאמה המלאה', later: 'ההתאמה נרשמת בלוח כמלאה אם יש בחשבון מספיק, והסיכון החודשי בכרטיס יורד. המתחרה לא מקבל תשובה.', effects: [{ time: 1 }, { flag: 'lc_comp' }, { lic: ['fit', 'full'] }] },
      { id: 'reply', kind: 'other', label: 'לענות לו בנימוס ולהמשיך', later: 'שתי שורות. הוא לא עונה. החודשים הבאים ייראו כמו שהם נראו, והסיכון בלוח אותו הסיכון.', effects: [{ flag: 'lc_comp' }, { follow: { id: 'c12_visit', after: [2, 3] } }] },
      { id: 'ignore', kind: 'postpone', label: 'לא להגיב', later: 'ההודעה נשארת בתיבה. לפעמים זה הכול.', effects: [{ flag: 'lc_comp' }, { follow: { id: 'c12_visit', after: [2, 3] } }] },
    ], wait: 1, default: 'ignore' },

  { id: 'c12_mentor_right', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'לעשות את זה פעם אחת',
    when: { need: ['chapter>=12', 'present:mentor', 'rel:mentor>=1', 'lic:wait|lic:granted|lic:none', '!flag:lc_mentor'] }, weight: 16, cast: ['mentor'], amounts: {},
    context: '{name:mentor} {g.mentor:מקשיב|מקשיבה} עד הסוף, ואחר כך {g.mentor:אומר|אומרת} משפט אחד. "כללים הם מחיר. מי שמשלם אותו בהתחלה משלם פעם אחת, ומי שדוחה אותו משלם גם ריבית, ולפעמים קנס. זה לא אומר שאי אפשר לדחות. זה אומר שצריך לדעת מה המחיר של הדחייה, במספרים, לפני שמחליטים." {g.mentor:הוא שואל|היא שואלת}: "מה כתוב אצלך בכרטיס?"',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לפתוח איתו את הכרטיס שבלוח', later: 'חצי שעה על המספרים: אגרה, התאמה, ביקורת שנתית, והסיכון בכל חודש של מכירה בלי רישיון. {name:mentor} לא {g.mentor:ממליץ|ממליצה} על שום דבר, ורק {g.mentor:שואל|שואלת} שאלות.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'lc_mentor' }] },
      { id: 'cushion', kind: 'check', label: 'לשאול כמה כרית ביטחון צריך', later: '"מספיק כדי שקנס לא יהפוך לחשבון שלא שולם," {name:mentor} {g.mentor:אומר|אומרת}. "כמה זה, זה לך להחליט, ולא לי."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'lc_mentor' }] },
      { id: 'own', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהן|מהנהנת}. "בסדר. אם {g:תרצה|תרצי} לעבור על זה, אני כאן."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'lc_mentor' }] },
    ], wait: 1, default: 'own' },

  { id: 'c12_audit_notice', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הודעה על ביקורת שנתית',
    when: { need: ['chapter>=12', 'lic:granted', 'licSales>=6', '!flag:lc_audit'] }, weight: 28, cast: [], amounts: {},
    context: 'הדואר מביא מכתב בגרמנית, וגם תרגום שרואה החשבון הצמיד אליו: הביקורת השנתית תתקיים בחודשים הקרובים. יש עליה אגרה, והיא מתקיימת בכל שנה. בביקורת בודקים אם ההתאמה שהייתה ביום הרישיון עדיין קיימת. מי שהתאים במלואו בדרך כלל לא מוצא שם כלום. מי שהתאים בסיסית עלול למצוא ליקוי.',
    choices: [
      { id: 'prep', kind: 'check', label: 'לעבור על ההתאמה לפני הביקורת', later: 'שעתיים במחסן עם הרשימה. מה שחסר נרשם, וההחלטה אם להשלים מחכה בלוח.', effects: [{ time: 1 }, { flag: 'lc_audit' }, { follow: { id: 'c12_audit_after', after: [2, 4] } }] },
      { id: 'full', kind: 'other', label: 'להשלים את ההתאמה המלאה', later: 'השלמה לפני הביקורת. אם יש בחשבון מספיק, ההתאמה נרשמת בלוח כמלאה.', effects: [{ time: 1 }, { flag: 'lc_audit' }, { lic: ['fit', 'full'] }, { follow: { id: 'c12_audit_after', after: [2, 4] } }] },
      { id: 'later', kind: 'postpone', label: 'לחכות לביקורת כמו שהיא', later: 'המכתב נשאר בתיקייה. התוצאה תתברר ביום עצמו.', effects: [{ flag: 'lc_audit' }, { follow: { id: 'c12_audit_after', after: [2, 4] } }] },
    ], wait: 1, default: 'later' },
]);
