// מסלול חיים — chapter 14 ("זיכיון") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch13_base.js.
// The theme is one: a name that is someone else's. A hall of brands, a brand owner's call, a contract with a long annex, a mentor on the territory clause, a partner against the fees, a trip to see a unit from the inside, the first month, a standards audit that looks
// at half a year, a new unit of the same brand three streets away, a renewal at higher fees — and the other side: an operator who wants to run the player's own concept, and what it costs to put one's name on someone else's work.
// The tools themselves are on the board (sim/franchise.js): a card never prints a price, a rate or a date, never promises what a franchise or a licence will bring, and never says what the right thing to do is. A card can set the standard the unit is kept to,
// check an operator's references or turn an offer down (`fr` effects, story contract v1.13: ctx.fr) and says in plain words what each one is. The brand owner, the operator and the lawyer are ordinary people at ordinary companies: no real brand, no word about a country's people.
// Every card is gated by `chapter>=14`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty. Laws are told "as it usually goes" and are a game assumption. No card here is `hard`.
export const CH14_BASE = Object.freeze([
  // ---------------------------------------------------------------- before the agreement
  { id: 'c14_expo', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'תערוכת זיכיונות',
    when: { need: ['chapter>=14', 'fr:nounit', '!flag:fr_expo'] }, weight: 36, cast: [], amounts: {},
    context: 'באולם גדול של תערוכת זיכיונות כל דוכן מציג מותג: בתי קפה, חנויות, מכבסות. מוכרים שם דבר אחד, שם. מי שפותח יחידה תחתיו מקבל לוגו, שיטת עבודה וקהל שכבר מכיר, ובתמורה משלם דמי כניסה, ואחר כך בכל חודש אחוז מהמחזור, גם בחודש שבו לא נשאר כלום. בדוכנים מדברים בעיקר על החודשים הטובים. את החודשים האחרים צריך לשאול.',
    choices: [
      { id: 'walk', kind: 'check', label: 'לעבור דוכן אחרי דוכן ולשאול מחירים', later: 'בכל דוכן מקבלים חוברת. דמי הכניסה שונים, אבל השורות חוזרות: תמלוגים, מס שיווק, ספקים מחייבים ותקופה. מי שמשווה בין החוברות מבין מה באמת משתנה, ומה רק נראה אחרת.', effects: [{ time: 1 }, { flag: 'fr_expo' }, { follow: { id: 'c14_after_expo', after: [2, 3] } }] },
      { id: 'ask', kind: 'check', label: 'לשאול איש אחד איך נראה החודש החלש', later: 'האיש בדוכן עונה בכנות נעימה: חודש כזה קורה, והתמלוגים לא יורדים בגללו. מי שעומד שם מציע לקרוא את סעיף הביקורות לפני סעיף הרווחים, ואף אחד לא ביקש ממנו להגיד את זה.', effects: [{ time: 1 }, { flag: 'fr_expo' }, { follow: { id: 'c14_after_expo', after: [2, 3] } }] },
      { id: 'go', kind: 'other', label: 'לצאת עם חוברת של דוכן אחד', later: 'חוברת אחת בתיק. הצעה מלאה, אם תגיע, תגיע עם הסכם, ואת ההסכם קוראים אחרת מחוברת.', effects: [{ flag: 'fr_expo' }] },
    ], wait: 1, default: 'go' },

  { id: 'c14_owner_offer', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'נציג של בעל מותג',
    when: { need: ['chapter>=14', 'fr:offer', '!flag:fr_owner'] }, weight: 40, cast: [], amounts: {},
    context: 'נציג של בעל מותג מתקשר עם הצעה לפתוח יחידה בדובאי. הנציג מספר על השם, על ההכשרה ועל הלקוחות שכבר מכירים אותו שם. מה שלא נאמר בטלפון כתוב בהסכם: דמי כניסה שלא חוזרים, תמלוגים מהמחזור, סחורה רק מהספקים של המותג, ביקורת כל חצי שנה. הכול כתוב גם בכרטיס "זיכיון" בלוח, בכל גודל ובכל סעיף שטח, עם מה שהוא עולה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס בלוח ולקרוא', later: 'שם רואים כל הצעה עם סכום הכניסה, ההתאמה וגם מה קורה בסוף. שום דבר בכרטיס לא מסומן כמומלץ.', effects: [{ time: 1 }, { flag: 'fr_owner' }] },
      { id: 'annex', kind: 'check', label: 'לבקש את ההסכם המלא עם הנספחים', later: 'המייל נענה בתוך שעה: שמונה עמודים של הסכם, ועוד נספח ארוך. כדאי להתכונן לערב שלם.', effects: [{ time: 1 }, { flag: 'fr_owner' }] },
      { id: 'no', kind: 'decline', label: 'להודות ולדחות את ההצעה', later: 'תשובה מנומסת. בעל מותג אחר, או אותו אחד, יחזור כשיהיה עניין. ההצעה הבאה מגיעה בעוד חודשיים בערך.', effects: [{ flag: 'fr_owner' }, { fr: ['skip'] }] },
    ], wait: 1, default: 'board' },

  { id: 'c14_annex', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הנספח הארוך',
    when: { need: ['chapter>=14', 'fr:offer', 'flag:fr_owner', '!flag:fr_annex'] }, weight: 40, cast: [], amounts: {},
    context: 'ההסכם הגיע: שמונה עמודים, ואחריהם נספח של ארבעים. בנספח יושבות השורות שקובעות מה באמת קורה: רשימת הספקים המחייבים עם המחירים שלהם, נוהל הביקורת, מה נחשב "כשל חמור", ומה קורה לשלט, לציוד ולמלאי בסוף. אפשר לקרוא הכול בערב אחד, או רק את התקציר של ההנהלה, שנכתב כדי שירצו לחתום.',
    choices: [
      { id: 'all', kind: 'check', label: 'לקרוא הכול, כולל הנספח', later: 'בעמוד 31 כתוב שהמחירים בנספח יכולים להשתנות בהודעה של שלושים יום. שורה אחת שמחליטה כמה מהכסף נשאר.', effects: [{ time: 2 }, { flag: 'fr_annex' }, { follow: { id: 'c14_after_annex', after: [2, 3] } }] },
      { id: 'lawyer', kind: 'other', label: 'לבקש מעורכת דין לעבור על זה', later: 'שעה אצל עורכת דין, ושלוש שורות מסומנות בצהוב. בלי המלצה לחתום או לא לחתום: רק הסבר על מה כל שורה אומרת, ועל מה שהשורה לא אומרת.', effects: [{ time: 1 }, { flag: 'fr_annex' }, { follow: { id: 'c14_after_annex', after: [2, 3] } }] },
      { id: 'summary', kind: 'postpone', label: 'להסתפק בתקציר של שני עמודים', later: 'התקציר אומר מה שרוצים לשמוע: שם, הדרכה, תמיכה. הנספח נשאר סגור, על השולחן.', effects: [{ flag: 'fr_annex' }] },
    ], wait: 1, default: 'summary' },

  { id: 'c14_mentor_territory', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'הסעיף על השטח',
    when: { need: ['chapter>=14', 'fr:offer|fr:unit', 'present:mentor', 'rel:mentor>=1', '!flag:fr_ment'] }, weight: 16, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מצביע|מצביעה} על סעיף אחד בהסכם: "שטח". "בשטח מוגן בעל המותג מתחייב לא לפתוח יחידה אחרת קרוב. בשטח פתוח הוא לא מתחייב, ויום אחד מגלים שפתחו ממול. השטח המוגן עולה יותר ביום הכניסה, והשאלה כמה שווה שקט על המחזור כתובה בשום מקום חוץ מהחשבון שלך." אין כאן המלצה: יש סעיף, ומה שהוא קובע.',
    choices: [
      { id: 'cost', kind: 'check', label: 'לבדוק כמה עולה השטח המוגן', later: 'בכרטיס כתוב לכל גודל: הגרסה עם שטח מוגן יקרה בעשירית בערך. {name:mentor} {g.mentor:מהנהן|מהנהנת}: "זה סכום ברור לצד סיכון שלא ברור. מה שמשנה הוא מה קורה אם זה יקרה."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'fr_ment' }] },
      { id: 'read', kind: 'check', label: 'לקרוא את הסעיף יחד, מילה במילה', later: 'עשרים דקות על שלוש שורות. המילה "לא מונע" מופיעה פעם אחת, ופירושה בדיוק מה שהיא נשמעת.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'worked_together'] }, { flag: 'fr_ment' }] },
      { id: 'own', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהן|מהנהנת}. "בסדר. אם {g:תרצה|תרצי} לעבור על זה, אני כאן."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'fr_ment' }] },
    ], wait: 1, default: 'own' },

  { id: 'c14_partner_fees', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף נגד התמלוגים',
    when: { need: ['chapter>=14', 'ptn:active', 'present:partner', 'fr:offer|fr:unit', '!flag:fr_partner'] }, weight: 28, cast: ['partner'],
    context: '{name:partner} {g.partner:מגיע|מגיעה} עם מחשבון. "אחוז מהמחזור כל חודש, גם כשאין רווח. ועוד מס שיווק, ועוד סחורה שעולה יותר מהשוק. אנחנו לא יכולים לבנות שם משלנו ולא לשלם לאף אחד?" זו שאלה אמיתית. שם משלך הוא חופש, ושנים של בנייה בלי שמישהו מכיר. שם של אחר מוכר מהיום הראשון, והמחיר כתוב בהסכם.',
    choices: [
      { id: 'both', kind: 'check', label: 'להניח את שני המסלולים זה ליד זה', later: 'שתי עמודות: שם משלנו עם שנתיים בלי קהל, ושם של אחר עם תמלוגים מהיום הראשון. {name:partner} {g.partner:קורא|קוראת} את העמודה השנייה פעמיים. אף אחד לא מנצח בדף, ושניהם ממשיכים לחשוב.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'worked_together'] }, { flag: 'fr_partner' }] },
      { id: 'year', kind: 'check', label: 'לחשב יחד כמה זה בשנה', later: 'מספר אחד, והוא לא קטן. {name:partner} {g.partner:מהנהן|מהנהנת} רגע ואז {g.partner:אומר|אומרת}: "טוב שראינו אותו לפני החתימה." המספר נשאר על הדף, בלי מסקנה.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { flag: 'fr_partner' }] },
      { id: 'board', kind: 'other', label: 'להגיד שהכרטיס בלוח יראה הכול', later: '{name:partner} {g.partner:מהנהן|מהנהנת}. "בסדר. אני רק {g.partner:אומר|אומרת} מה שאני {g.partner:רואה|רואה}."', effects: [{ flag: 'fr_partner' }] },
    ], wait: 1, default: 'board' },

  { id: 'c14_dubai_trip', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'ביקור ביחידה בדובאי',
    when: { need: ['chapter>=14', 'fr:offer|fr:unit', '!flag:fr_trip'] }, weight: 20, cast: [], amounts: {},
    context: 'בעל המותג מזמין לבקר ביחידה קיימת בדובאי, לראות מבפנים. יומיים של חום, ועוד חשבון של טיסה ומלון. ביחידה עובדים שלושה אנשים, הלקוחות באים כל היום, והמנהל מוכן להראות את הספרים. קל להתרשם ממקום עסוק. קשה לזכור לשאול על החודש החלש.',
    choices: [
      { id: 'go', kind: 'other', label: 'לנסוע ליומיים', later: 'היחידה עסוקה ונעימה. המנהל מראה את החודש החלש בשנה: גם בו שולמו התמלוגים, ומה שנשאר היה קטן בהרבה. מי שרואה את זה לפני החתימה יודע על מה חותם.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'fr_trip' }, { follow: { id: 'c14_after_trip', after: [1, 2] } }] },
      { id: 'call', kind: 'check', label: 'לבקש שיחת וידאו עם המנהל', later: 'שעה בווידאו. אותן שאלות, פחות חום, בלי כרטיס טיסה, וקצת פחות ריח של קפה. המנהל מראה את הספרים בשיתוף מסך.', effects: [{ time: 1 }, { flag: 'fr_trip' }] },
      { id: 'no', kind: 'decline', label: 'להסתפק במה שכתוב בהסכם', later: 'ההסכם כתוב בצורה אחת, והיחידה נראית בצורה אחרת. מי שמסתפק בכתוב מקבל את הכתוב.', effects: [{ flag: 'fr_trip' }] },
    ], wait: 1, default: 'no' },

  // ---------------------------------------------------------------- under the name
  { id: 'c14_first_month', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'החודש הראשון',
    when: { need: ['chapter>=14', 'fr:unit', 'frRun>=1', '!flag:fr_first'] }, weight: 44, cast: [], amounts: {},
    context: 'החודש הראשון של היחידה נגמר. הלקוחות באו, חלקם בגלל השם וחלקם בגלל שהדלת פתוחה. הדוח של בעל המותג מגיע: מחזור, סחורה מהספקים שלו, תמלוגים, מס שיווק. מה שנשאר קטן, כי חודשי ההרצה מוכרים פחות מחודש בשל. בסוף הדוח שורה על הביקורת הקרובה: מה נבדק, ומה נבדק: חצי השנה האחרונה, לא היום.',
    choices: [
      { id: 'full', kind: 'other', label: 'לעבוד לפי הסטנדרט המלא', later: 'המדריך נפתח על הדלפק. זה עולה בכל חודש, והביקורת יודעת לזהות חצי שנה שעבדו בה לפי הספר. אפשר לשנות בכל חודש בכרטיס "זיכיון".', effects: [{ time: 1 }, { flag: 'fr_first' }, { fr: ['std', 'full'] }] },
      { id: 'lean', kind: 'other', label: 'לעבוד לפי המינימום שנדרש', later: 'חוסכים בכל חודש, והסיכוי להיכשל בביקורת גבוה יותר. הכרטיס כותב בכמה, ובאיזה קנס. אפשר לשנות בכל חודש.', effects: [{ flag: 'fr_first' }, { fr: ['std', 'lean'] }] },
      { id: 'read', kind: 'check', label: 'לקרוא את הדוח עד הסוף ולהמשיך', later: 'ארבעה עמודים. שלוש שורות שנראות כמו הכול, ושורה אחת, בתחתית, שאומרת בכמה כל שורה קטנה יותר מהצפוי. ההרצה היא חלק מהחוזה.', effects: [{ time: 1 }, { flag: 'fr_first' }] },
    ], wait: 1, default: 'read' },

  { id: 'c14_royalty_audit', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'רואת החשבון של המותג',
    when: { need: ['chapter>=14', 'fr:unit', 'frRun>=5', '!flag:fr_roy'] }, weight: 30, cast: [], amounts: {},
    context: 'רואת החשבון של בעל המותג מבקשת לעבור על הספרים של שלושת החודשים האחרונים: האם התמלוגים חושבו לפי ההסכם, והאם המחזור שדווח הוא כל המחזור. בדרך כלל זו בדיקה שגרתית שנגמרת בדף אחד. מי שרשם הכול נקי מסיים ביום. מי שרשם בחצי עין מגלה ביום הזה כמה זה יקר.',
    choices: [
      { id: 'open', kind: 'check', label: 'לפתוח את כל הספרים ולעבור יחד', later: 'שעתיים על דפים. נמצאות שתי שגיאות קטנות לכיוון אחד ושגיאה אחת לכיוון השני, והכול מתיישר. התמלוגים נחשבים כמו שנכתב בהסכם, בדיוק.', effects: [{ time: 2 }, { flag: 'fr_roy' }] },
      { id: 'week', kind: 'postpone', label: 'לבקש עוד שבוע להתכונן', later: 'שבוע נוסף ניתן בלי בעיה. הקלסר מתמלא בקבלות, וחלק מהן מתברר שהיו חסרות.', effects: [{ time: 1 }, { flag: 'fr_roy' }] },
      { id: 'send', kind: 'other', label: 'לשלוח את הקבצים ולא להיות שם', later: 'הקבצים נשלחו. התשובה מגיעה אחרי יומיים: שורה אחת, ושאלה על חודש אחד. עונים עליה בארבע מילים.', effects: [{ flag: 'fr_roy' }] },
    ], wait: 1, default: 'send' },

  { id: 'c14_standards_notice', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ביקורת סטנדרטים בקרוב',
    when: { need: ['chapter>=14', 'fr:unit', 'frRun>=3', '!flag:fr_notice'] }, weight: 34, cast: [], amounts: {},
    context: 'מודיעים שבעוד כמה שבועות מגיעה ביקורת סטנדרטים: ניקיון, שילוט, תפריט, הכשרת עובדים, והסחורה בכלל מהספקים הנכונים. הביקורת לא נעשית ליום אחד. בודקים איך עבדו בחצי השנה האחרונה, ויום מושלם אחד לא מחליף חמישה חודשים רגילים. נכשלים בה לא בגלל פגם אחד, אלא בגלל תמונה.',
    choices: [
      { id: 'full', kind: 'other', label: 'לעבור על המדריך ולהשלים מה שחסר', later: 'רשימה של שבע שורות, ארבע מהן כבר היו נכונות. מעכשיו עובדים לפי הסטנדרט המלא, והכרטיס מראה כמה זה עולה בחודש.', effects: [{ time: 2 }, { flag: 'fr_notice' }, { fr: ['std', 'full'] }, { follow: { id: 'c14_audit_failed', after: [3, 5] } }] },
      { id: 'ask', kind: 'check', label: 'לשאול מנהל יחידה אחר איך זה היה', later: 'המנהל אומר שהביקורת הוגנת ושמי שעבד לפי הספר עבר בלי להתאמץ. אין קיצורי דרך בדבריו, ואף אחד לא ביקש.', effects: [{ time: 1 }, { flag: 'fr_notice' }, { follow: { id: 'c14_audit_failed', after: [3, 5] } }] },
      { id: 'as', kind: 'postpone', label: 'להמשיך כרגיל ולראות מה יקרה', later: 'החודש ממשיך. בקרוב נדע איך החצי שנה הזה נראה מבחוץ.', effects: [{ flag: 'fr_notice' }, { follow: { id: 'c14_audit_failed', after: [3, 5] } }] },
    ], wait: 1, default: 'as' },

  { id: 'c14_nearby_unit', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'יחידה חדשה, אותו שם',
    when: { need: ['chapter>=14', 'fr:hit', '!flag:fr_nearby'] }, weight: 60, cast: [], amounts: {},
    context: 'שלט חדש נתלה שלושה רחובות מהיחידה: אותו מותג, יחידה חדשה, בעלים אחר. הסעיף של השטח הפתוח אמר במפורש שזה אפשרי, בעמוד 12, בשורה שקל לדלג עליה. המחזור לא נעלם, אבל חלק מהלקוחות כבר מחליפים מקום, והיחידה החדשה מוכרת אותו דבר באותו שם.',
    choices: [
      { id: 'read', kind: 'check', label: 'לקרוא שוב את הסעיף על השטח', later: 'הסעיף ברור. כתוב בו "לא מונע", וזה בדיוק מה שקרה. אין מה לערער עליו, ויש מה ללמוד ממנו.', effects: [{ time: 1 }, { flag: 'fr_nearby' }] },
      { id: 'talk', kind: 'other', label: 'לדבר עם בעל המותג על זה', later: 'השיחה נעימה ונגמרת במשפט אחד: זה בתוך ההסכם. אין כעס, ואין שינוי.', effects: [{ time: 1 }, { flag: 'fr_nearby' }] },
      { id: 'on', kind: 'postpone', label: 'להתמקד ביחידה שלך', later: 'מה שאפשר לשלוט בו הוא השירות בדלת. היתר כתוב בהסכם.', effects: [{ flag: 'fr_nearby' }] },
    ], wait: 1, default: 'on' },

  { id: 'c14_renewal_letter', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מכתב חידוש',
    when: { need: ['chapter>=14', 'fr:renew', '!flag:fr_renewal'] }, weight: 60, cast: [], amounts: {},
    context: 'מכתב מבעל המותג: ההסכם מתקרב לסופו, ואפשר לחדש. התמלוגים עולים, ויש דמי חידוש. בסוף המכתב משפט אחד: בלי תשובה ההסכם נגמר במועד, והשלט, הציוד של המותג והסחורה שנשארה לא נשארים. אפשר להמשיך תחת השם, ואפשר להמשיך בלי.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את התנאים', later: 'בכרטיס "זיכיון" כתוב כמה עולה החידוש וכמה התמלוגים עולים. אפשר לחדש משם, ואפשר לא לעשות כלום, וגם זו תשובה.', effects: [{ time: 1 }, { flag: 'fr_renewal' }] },
      { id: 'num', kind: 'check', label: 'לחשב כמה החידוש משנה בכל חודש', later: 'חישוב של שורה: אחוז וחצי נוספים מהמחזור הם סכום קבוע בכל חודש. שנה שלמה מכפילה אותו בשתים־עשרה, וזה כבר מספר שאפשר להתווכח איתו או לא.', effects: [{ time: 1 }, { flag: 'fr_renewal' }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לחודש הבא', later: 'עוד יש זמן. לא הרבה, ואף אחד לא יזכיר.', effects: [] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- the other side
  { id: 'c14_operator_asks', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'מפעיל מבקש את הרעיון',
    when: { need: ['chapter>=14', 'fr:opoffer', '!flag:fr_oper'] }, weight: 40, cast: [], amounts: {},
    context: 'מפעיל מדובאי כותב שהעסק מוכר לו ושהוא רוצה לפתוח אותו שם, בשם העסק. הוא ישלם דמי כניסה ותמלוגים מהמחזור, ובתמורה יקבל שם, הדרכה ותמיכה. מי שיעמוד שם ביום יעמוד בשם העסק. אם יעבוד יפה, השם יתחזק. אם יחתוך פינות, השם יהיה בכל זאת של העסק, כי הלקוחות לא שואלים מי מפעיל.',
    choices: [
      { id: 'check', kind: 'check', label: 'לבדוק הפניות עליו לפני שמחליטים', later: 'שלושה טלפונים. ההפניות מופיעות בכרטיס "זיכיון", ליד כפתור החתימה. הן לא נותנות ביטחון, הן נותנות מידע.', effects: [{ time: 1 }, { flag: 'fr_oper' }, { fr: ['check'] }, { follow: { id: 'c14_after_check', after: [1, 2] } }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולקרוא את התנאים', later: 'דמי הכניסה, התמלוגים, מה העסק משלם על ההכנה והתמיכה, ומה קורה אם מסיימים. הכול עם מספרים, בלי המלצה.', effects: [{ time: 1 }, { flag: 'fr_oper' }] },
      { id: 'no', kind: 'decline', label: 'להודות לו ולדחות', later: 'תשובה מנומסת. מפעיל אחר יפנה בעוד חודשיים בערך, ואולי לא.', effects: [{ flag: 'fr_oper' }, { fr: ['opskip'] }] },
    ], wait: 1, default: 'board' },

  { id: 'c14_operator_corner', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'תמלוגים שלא הגיעו',
    when: { need: ['chapter>=14', 'fr:op', 'fr:late', '!flag:fr_corner'] }, weight: 70, cast: [], amounts: {},
    context: 'התמלוגים מהמפעיל לא הגיעו החודש, ובמקביל לקוח שהיה אצלו מספר בטלפון שהמנה לא כמו שהייתה. אין כאן אסון: איחור הוא איחור, ושורה בתפריט היא שורה. זה גם בדיוק ההתחלה של מה שהסכמים כאלה נועדו לתפוס, ולא כל מי שמאחר חותך פינות.',
    choices: [
      { id: 'audit', kind: 'check', label: 'לפתוח את הכרטיס ולראות אם לבקר', later: 'בכרטיס כתוב כמה עולה ביקורת על המפעיל, ומה מקבלים ממנה: לא משנה את המפעיל, כן מתקנת את החודשים שאחריה. ביקורת אחת בחצי שנה.', effects: [{ time: 1 }, { flag: 'fr_corner' }] },
      { id: 'call', kind: 'other', label: 'לטלפן אליו ולשאול ישר', later: 'שיחה של עשר דקות. המפעיל מבטיח לשלם עד סוף החודש, ושואל מה בדיוק התלונה. הבטחה היא הבטחה, ותמלוגים הם תמלוגים.', effects: [{ time: 1 }, { flag: 'fr_corner' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות עוד חודש לפני שמחליטים', later: 'חודש. אם התמלוג יבוא, יבוא גם מה שנדחה, ואם לא, יהיה ברור יותר מה לעשות.', effects: [{ flag: 'fr_corner' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c14_year_end', kind: 'story', base: true, tone: 'neutral', feel: 'pride', title: 'שנה תחת שם',
    when: { need: ['chapter>=14', 'fr:unit|fr:op', 'frRun>=12', '!flag:fr_year'] }, weight: 40, cast: [], amounts: {},
    context: 'שנה שלמה אחרי שהשם של מישהו אחר, או השם שלך אצל מישהו אחר, התחיל לעבוד. אפשר לפתוח את הכרטיס ולסכם: כמה שולם על כניסה, תמלוגים ומס שיווק, כמה קנסות ועמלות, ומה נשאר. בשנה אחת יוצא מה שיוצא, ואין בה הבטחה לשנה הבאה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולסכם', later: 'עמודה אחת של מה שנקבע מראש, ועמודה אחת של מה שהיה תלוי בחודשים. הראשונה ידועה בהסכם, והשנייה לא הייתה.', effects: [{ time: 1 }, { flag: 'fr_year' }] },
      { id: 'tell', kind: 'other', label: 'לספר למישהו קרוב איך היה', later: 'שיחה קצרה על קפה. כשמספרים בקול, גם המספרים נשמעים אחרת.', effects: [{ rel: ['friend', 1] }, { flag: 'fr_year' }] },
      { id: 'on', kind: 'postpone', label: 'להמשיך לחודש הבא', later: 'החודש הבא כבר התחיל.', effects: [] },
    ], wait: 1, default: 'on' },
]);
