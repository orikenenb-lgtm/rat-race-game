// מסלול חיים — chapter 19 ("מרכז") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch18_base.js.
// The theme is one: a holding company that owns activities in several countries, and the plain work of managing the cash between them. An accountant who proposes a structure, an auditor with questions, a bank that asks where the money comes from,
// a partner who wants a dividend, cash that sits in Brazil, a week in Singapore, a mentor who likes things simple, an employee abroad who is paid in another currency, an entity that runs thin, cash that sits and earns nothing, a review that freezes the accounts.
// The tools themselves are on the board (sim/holding.js): a card never prints a price, a rate or a date, never promises what a structure, a line or a deposit will bring, and never says what the right thing to do is. Nobody here advises on tax: a move of money needs a business reason and a card says so in plain words.
// The accountant, the auditor, the bank officer and the employee are ordinary people at ordinary firms: no real brand, no word about a country's people. Every card is gated by `chapter>=19`. Labels ≤ 40 characters. No illness, death or accident. No card here is `hard`.
export const CH19_BASE = Object.freeze([
  // ---------------------------------------------------------------- before the holding
  { id: 'c19_accountant_hub', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'רואה החשבון מציע מבנה',
    when: { need: ['chapter>=19', 'hd:none', '!flag:hd_acc'] }, weight: 40, cast: [], amounts: {},
    context: 'רואה החשבון פורש דף עם ארבעה ריבועים. למעלה חברה בסינגפור, ומתחתיה שלושה סניפים: אחד באירופה, אחד בבריטניה, אחד בברזיל. "היום כל פעילות מחזיקה כסף משלה ושולחת הוצאות בנפרד," הוא אומר. "במבנה כזה אפשר לראות הכול במקום אחד. אבל זה לא חינם: ניהול, ביקורת שנתית ועמלה על כל העברה." הוא לא מבטיח שזה משתלם, ומוסיף שזה תלוי בגודל.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "מרכז"', later: 'בכרטיס רואים כמה עולה להקים חברה ולהחזיק אותה כל שנה, ומה כל העברה עולה. אין שם המלצה.', effects: [{ time: 1 }, { flag: 'hd_acc' }, { follow: { id: 'c19_after_acct', after: [2, 3] } }] },
      { id: 'year', kind: 'check', label: 'לבקש חישוב של עלות שנה שלמה', later: 'הוא מחשב בקול: ניהול, ביקורת, עמלות, ועוד שורה בשם "זמן". בסוף נשאר מספר, ואיתו שאלה: האם הפעילות בחו"ל מכסה אותו בכל חודש.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'hd_acc' }, { follow: { id: 'c19_after_acct', after: [2, 3] } }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את הדף ולחשוב', later: 'הדף נשאר על השולחן, עם ארבעה ריבועים וסימן שאלה.', effects: [{ flag: 'hd_acc' }] },
    ], wait: 1, default: 'later' },

  { id: 'c19_singapore_visit', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'שבוע בסינגפור',
    when: { need: ['chapter>=19', 'hd:none|hd:nosub', '!flag:hd_visit'] }, weight: 30, cast: [], amounts: {},
    context: 'שבוע בסינגפור: משרד קטן ביום, ארוחות ליד הנהר בערב, ופגישות עם שני אנשי מקצוע שמסבירים איך חברה כזאת מנוהלת. הם מדברים על דברים משעממים בכוונה: מי חותם, איפה יושב החשבון, מה כתוב במסמך ומה נשאר רק בעל פה. מי שמחכה למשהו מבריק לא מקבל.',
    choices: [
      { id: 'sign', kind: 'check', label: 'לשאול מי חותם על מה', later: 'שלוש תשובות קצרות. בסוף יוצא שרוב העבודה היא לרשום נכון מה קרה, ולא להחליט משהו גדול.', effects: [{ time: 2 }, { flag: 'hd_visit' }] },
      { id: 'cost', kind: 'check', label: 'לשאול כמה עולה להחזיק את זה', later: 'התשובה מגיעה בשלושה חלקים: הקמה, שנה, וביקורת. אף אחד לא מנסה להפחית אותה.', effects: [{ time: 1 }, { flag: 'hd_visit' }] },
      { id: 'walk', kind: 'postpone', label: 'לטייל ולהשאיר את זה למחשבה', later: 'עיר נקייה, חמה ורטובה, ושקט מוזר בין הפגישות. הנושא חוזר ברגע שחוזרים הביתה.', effects: [{ time: 1 }, { flag: 'hd_visit' }] },
    ], wait: 1, default: 'walk' },

  { id: 'c19_mentor_simple', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'פשוט עדיף',
    when: { need: ['chapter>=19', 'hd:none|hd:nosub|hd:sub', 'present:mentor', 'rel:mentor>=1', '!flag:hd_ment'] }, weight: 20, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מציירת|מצייר} ריבוע אחד על הדף, ובתוכו שתי שורות. "מבנה אחד. כל ישות נוספת היא עוד חשבון, עוד מטבע, עוד מסמך ועוד שאלה של מישהו." {g.mentor:היא מוחקת|הוא מוחק} שני קווים. "לפעמים חברה אחת וחשבון אחד עושים את העבודה. ולפעמים לא. כדאי לדעת איזה מהשניים זה אצלך, לפני שבונים."',
    choices: [
      { id: 'when', kind: 'check', label: 'לשאול מתי מבנה כזה כבר שווה', later: '"כשיש פעילות שבאמת מחזיקה כסף משלה במקום אחר," עונה {name:mentor}. "לא כשרוצים להרגיש גדולים. ואפילו אז, כל ישות צריכה סיבה שאפשר להסביר בשני משפטים."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'hd_ment' }] },
      { id: 'cost', kind: 'check', label: 'לשאול מה הכי מפתיע בעלויות', later: '"שהן קבועות," {g.mentor:היא אומרת|הוא אומר}. "חודש בלי הכנסה עולה כמו חודש עם. את זה שוכחים בגיליון, ורואים רק אחרי שנה."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'hd_ment' }] },
      { id: 'mine', kind: 'other', label: 'להגיד שהמבנה כבר מוחלט', later: '{name:mentor} {g.mentor:מהנהנת|מהנהן}. "בסדר. הדף נשאר אצלך."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'hd_ment' }] },
    ], wait: 1, default: 'mine' },

  // ---------------------------------------------------------------- the group at work
  { id: 'c19_auditor_questions', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'המבקר שואל',
    when: { need: ['chapter>=19', 'hd:sub', '!flag:hd_aud'] }, weight: 36, cast: [], amounts: {},
    context: 'מבקר מגיע לבדיקה השנתית עם רשימה של שאלות. למה הסניף באירופה שלח כסף לחברה בסינגפור בחודש הזה. מי אישר את ההלוואה שמופיעה בספרים. איפה המסמך שמסביר למה הועבר סכום גדול פעמיים. הוא לא חשדן, הוא שואל בדיוק, וכל שאלה שאין עליה תשובה כתובה נרשמת בצד.',
    choices: [
      { id: 'papers', kind: 'check', label: 'לשבת איתו ולעבור על המסמכים', later: 'שעתיים של דפים. לרוב ההעברות יש סיבה ברורה, ולשתיים אין. הוא מסמן אותן ואומר שבשנה הבאה יחכה להסבר כתוב.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'hd_aud' }, { follow: { id: 'c19_after_audit', after: [2, 3] } }] },
      { id: 'send', kind: 'check', label: 'להבטיח לשלוח הסברים בכתב', later: 'הוא מניח עט ואומר שזה מקובל. ההסברים נכתבים בערב, ושניים מהם לוקחים יותר זמן מהצפוי.', effects: [{ time: 1 }, { flag: 'hd_aud' }, { follow: { id: 'c19_after_audit', after: [2, 3] } }] },
      { id: 'later', kind: 'postpone', label: 'לבקש לקבוע פגישה אחרת', later: 'הפגישה נדחית. הרשימה נשארת, ועוד שאלה אחת נוספת אליה.', effects: [{ flag: 'hd_aud' }] },
    ], wait: 1, default: 'later' },

  { id: 'c19_bank_source', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הבנק שואל מאיפה הכסף',
    when: { need: ['chapter>=19', 'hd:on', 'hd:cash', '!flag:hd_bank'] }, weight: 34, cast: [], amounts: {},
    context: 'הבנק מבקש להבין מאיפה הכסף שהגיע לחשבון. לא בגלל חשד, אלא כי חוק מחייב אותו לשאול על העברות גדולות בין מדינות. פקידת הבנק מבקשת שלושה דברים: מסמך שמראה מה הפעילות, חשבונית או חוזה שמסביר את ההעברה, ושם של מי שמחזיק בחברה. מי שיש לו את כל זה בתיק מסיים בעשר דקות.',
    choices: [
      { id: 'folder', kind: 'check', label: 'להראות את התיק שמסודר מראש', later: 'עשר דקות, שלושה חותמות. היא מחזירה את המסמכים ואומרת שמעכשיו ההעברות מאותו סוג יעברו בלי שאלות.', effects: [{ time: 1 }, { flag: 'hd_bank' }, { follow: { id: 'c19_after_bank', after: [2, 3] } }] },
      { id: 'later', kind: 'check', label: 'לבקש יומיים לאסוף מסמכים', later: 'יומיים בלי הכסף שבדרך, ואחר כך שעה בבנק. היא מסבירה שאפשר היה לצמצם אם התיק היה מוכן.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'hd_bank' }, { follow: { id: 'c19_after_bank', after: [2, 3] } }] },
      { id: 'ask', kind: 'other', label: 'לשאול למה זה נדרש', later: 'היא מסבירה בקצרה: כל בנק חייב לדעת למי הוא נותן שירות ומה עובר אצלו. זה לא אישי, ואין דרך לדלג על זה.', effects: [{ time: 1 }, { flag: 'hd_bank' }] },
    ], wait: 1, default: 'ask' },

  { id: 'c19_partner_dividend', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף רוצה דיבידנד',
    when: { need: ['chapter>=19', 'hd:sub', 'present:partner', 'ptn:active', '!flag:hd_ptn'] }, weight: 28, cast: ['partner'],
    context: '{name:partner} {g.partner:שואלת|שואל} מתי החלק {g.partner:שלה|שלו} יגיע הביתה. "יש כסף בסניפים, ראיתי בדוח." זה נכון, ויש גם הוצאות קבועות של חודשיים קרובים, ומס שמשלמים כשהכסף מגיע. כל חלוקה מורידה את המזומן של הישות, ומה שיצא קשה להחזיר בלי עמלה.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לפתוח את הדוח ולהראות מה חופשי', later: 'שורה אחרי שורה: מה בכל ישות, כמה צריך לכרית ביטחון, ומה נשאר. {name:partner} {g.partner:רואה|רואה} שהמספר החופשי קטן ממה ש{g.partner:חשבה|חשב}.', effects: [{ time: 1 }, { rel: ['partner', 1] }, { flag: 'hd_ptn' }, { follow: { id: 'c19_after_ptn', after: [2, 3] } }] },
      { id: 'plan', kind: 'other', label: 'להציע חלוקה קבועה כל רבעון', later: '{name:partner} {g.partner:מסכימה|מסכים} לנסות. מחליטים שבכל רבעון בודקים מה נשאר אחרי כרית הביטחון, ומחלקים רק את זה.', effects: [{ time: 1 }, { flag: 'hd_ptn' }, { follow: { id: 'c19_after_ptn', after: [2, 3] } }] },
      { id: 'wait', kind: 'postpone', label: 'לבקש לחכות חודש', later: '{name:partner} {g.partner:מהנהנת|מהנהן} ומקווה לתשובה קרובה.', effects: [{ flag: 'hd_ptn' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c19_employee_abroad', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'עובד בחו"ל ומשכורת במטבע אחר',
    when: { need: ['chapter>=19', 'hd:sub', '!flag:hd_emp'] }, weight: 30, cast: [], amounts: {},
    context: 'עובד שמתחיל בסניף מבקש משכורת במטבע של המדינה שבה הוא גר, לא בשקלים ולא בדולרים. זה סביר: שם הוא קונה, שם הוא משלם שכר דירה. מישהו צריך להחזיק את הסכום במטבע הזה בחשבון של הסניף כל חודש. אם השער זז, העלות בשקלים זזה איתו, גם כשהמשכורת עצמה לא השתנתה.',
    choices: [
      { id: 'local', kind: 'check', label: 'להסכים, ולהשאיר את זה בחשבון הסניף', later: 'המשכורת יוצאת מהסניף בכל חודש, מהכסף שהוא מרוויח במקום. כשחודש חלש, בחשבון צריכה להיות כרית ביטחון.', effects: [{ time: 1 }, { flag: 'hd_emp' }, { follow: { id: 'c19_after_emp', after: [2, 3] } }] },
      { id: 'fixed', kind: 'check', label: 'להציע סכום קבוע בשקלים', later: 'הוא חושב ואומר שהוא מעדיף לדעת כמה יקבל במקומו. שניהם מבינים שמישהו נושא בסיכון של השער, ושואלים מי.', effects: [{ time: 1 }, { flag: 'hd_emp' }] },
      { id: 'think', kind: 'postpone', label: 'לבקש יום לחשוב', later: 'יום נוסף עם הדף. מי שחוכר פעילות בחו"ל מגלה שהשכר הוא רק שורה אחת, ושאר השורות מחכות.', effects: [{ flag: 'hd_emp' }] },
    ], wait: 1, default: 'think' },

  { id: 'c19_treasury_choice', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'איפה מחזיקים את המזומן',
    when: { need: ['chapter>=19', 'hd:on', 'hd:cash', '!flag:hd_tre'] }, weight: 32, cast: [], amounts: {},
    context: 'בקבוצה יש כסף שעומד בחשבונות. אפשר להחזיק אותו בפיקדונות קצרים: מרוויחים סכום קטן, ומשאירים בכל ישות כרית ביטחון של חודשיים. אפשר גם לפתוח מסגרת אשראי ולהחזיק פחות: כרית ביטחון של חודש, אבל עמלה כל חודש על המסגרת, גם כשלא משתמשים בה. שני הדברים עובדים, ואף אחד מהם לא נותן הגנה מלאה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולהשוות', later: 'בכרטיס רואים מה עולה לעבור, כמה המסגרת, ומה כרית הביטחון הנדרשת בכל אחד מהמצבים. אין שם המלצה.', effects: [{ time: 1 }, { flag: 'hd_tre' }] },
      { id: 'ask', kind: 'check', label: 'לשאול איך חודש רע נראה בכל אחד', later: 'בפיקדון חודש חסר מכוסה בבהילות, ויקר. במסגרת הוא מכוסה בעמלה נמוכה, אבל חודש שני ברצף כבר דורש החלטה.', effects: [{ time: 1 }, { flag: 'hd_tre' }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה כמו שזה', later: 'כל המצב נשאר. אחרי חודש אפשר לראות מה הוא עולה.', effects: [{ flag: 'hd_tre' }] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- when something goes thin, sits, sticks or freezes
  { id: 'c19_entity_thin', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ישות מתחת לכרית ביטחון',
    when: { need: ['chapter>=19', 'hd:low', '!flag:hd_low'] }, weight: 44, cast: [], amounts: {},
    context: 'בדוח החודשי יש ישות אחת שהמזומן שלה ירד מתחת לכרית ביטחון. עוד אין חוב ועוד אין חשבון שלא שולם, אבל חודש חלש אחד יספיק. אפשר להזרים הון מהחשבון, להלוות מישות אחרת בקבוצה, או לחכות להכנסות החודש הבא. כל דרך עולה עמלה, או מסתמכת על מזל.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את הישויות', later: 'שורה לכל ישות: מזומן, כרית ביטחון, ומה אפשר להעביר אליה. ההעברה צריכה סיבה עסקית, והסיבה כאן ברורה.', effects: [{ time: 1 }, { flag: 'hd_low' }] },
      { id: 'call', kind: 'check', label: 'לשאול את מנהל הסניף מה צפוי', later: 'שיחה קצרה. הוא מצפה לחודש בסדר, ומציין שבשבוע השני תמיד יש עיכוב בתשלומים ממי שחייב לו.', effects: [{ time: 1 }, { flag: 'hd_low' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות לדוח של החודש הבא', later: 'החודש עובר. אם ההכנסות מגיעות בזמן, כרית הביטחון חוזרת. אם לא, הדוח הבא ייראה אחרת.', effects: [{ flag: 'hd_low' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c19_idle_cash', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'כסף שיושב',
    when: { need: ['chapter>=19', 'hd:idle', '!flag:hd_idle'] }, weight: 36, cast: [], amounts: {},
    context: 'בדוח של הקבוצה יש שורה שחוזרת חודש אחרי חודש: מזומן מעל כרית הביטחון שלא עושה כלום. הוא יושב בחשבונות בכמה מטבעות, ומרוויח מעט או כלום. אפשר לחלק אותו, להחזיר הון, או להשאיר אותו כגיבוי. כל אחד מהם מוריד משהו: עמלה, מס, או את הגיבוי עצמו.',
    choices: [
      { id: 'board', kind: 'check', label: 'לעבור על הישויות בכרטיס', later: 'בכרטיס רואים בכל ישות כמה מעל כרית הביטחון, ומה אפשר להוציא ממנה. כל הוצאה מציגה מראש מה תעלה.', effects: [{ time: 1 }, { flag: 'hd_idle' }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה עלות הגיבוי הנוסף', later: 'התשובה פשוטה ולא נעימה: הגיבוי עולה ברווח קטן שלא מקבלים, ובמס ובעמלה אם מחליטים בסוף להוציא.', effects: [{ time: 1 }, { flag: 'hd_idle' }] },
      { id: 'keep', kind: 'postpone', label: 'להשאיר כמו שזה', later: 'הכסף נשאר. בדוח הבא השורה תיראה אותו דבר.', effects: [{ flag: 'hd_idle' }] },
    ], wait: 1, default: 'keep' },

  { id: 'c19_brazil_stuck', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'כסף תקוע בברזיל',
    when: { need: ['chapter>=19', 'hd:trapped', '!flag:hd_stuck'] }, weight: 46, cast: [], amounts: {},
    context: 'ההודעה מגיעה בבוקר: ההעברות מברזיל מוגבלות עד הודעה חדשה. הכסף של הסניף בטוח בחשבון, אבל אי אפשר להוציא ממנו כמעט כלום. הסניף ממשיך לעבוד ולשלם משכורות מהמזומן המקומי. מי שהסתמך על הכסף הזה כדי לכסות עלות בישות אחרת צריך עכשיו דרך אחרת.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולבדוק מה אפשר', later: 'בכרטיס רואים מה מוגבל ומה לא. העברות מהישויות האחרות ממשיכות כרגיל, ומה שבברזיל נשאר שם.', effects: [{ time: 1 }, { flag: 'hd_stuck' }, { follow: { id: 'c19_after_stuck', after: [2, 3] } }] },
      { id: 'branch', kind: 'check', label: 'לדבר עם מנהל הסניף', later: 'הוא רגוע: זה קרה כבר, וזה ירד. הוא מבקש רק להשאיר מספיק מזומן לשלושה חודשים של עלויות, ואומר שלא כדאי להחליט מתוך חרדה.', effects: [{ time: 1 }, { energy: -1 }, { flag: 'hd_stuck' }, { follow: { id: 'c19_after_stuck', after: [2, 3] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות להודעה הבאה', later: 'ההודעה הבאה מתארכת. בינתיים הסניף ממשיך כרגיל.', effects: [{ flag: 'hd_stuck' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c19_review_freeze', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הבנק עוצר את ההעברות',
    when: { need: ['chapter>=19', 'hd:frozen', '!flag:hd_frz'] }, weight: 46, cast: [], amounts: {},
    context: 'הבנק מודיע שהוא בודק את החשבון הראשי של הקבוצה, ושההעברות בין הישויות מוקפאות בינתיים. הסיבה אינה אשמה של מישהו: חשבון אחד מחזיק כמעט את כל הכסף, והבנק רוצה להבין למה. בינתיים כל ישות צריכה לכסות את עצמה. מה שמגיע מבחוץ עדיין נכנס.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות מי לחוץ', later: 'בכרטיס רואים בכל ישות כמה מזומן ומה כרית הביטחון. ישות שנמצאת מתחת לכרית ביטחון צריכה הזרמת הון מבחוץ, כי ההעברות מהקבוצה חסומות.', effects: [{ time: 1 }, { flag: 'hd_frz' }] },
      { id: 'bank', kind: 'check', label: 'לקבוע שיחה עם הבנק', later: 'השיחה קצרה ועניינית. הבדיקה תימשך כמה שבועות, ומומלץ להכין מסמכים. אי אפשר לדלג על זה.', effects: [{ time: 1 }, { energy: -1 }, { flag: 'hd_frz' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות שהבדיקה תסתיים', later: 'ההקפאה נמשכת. הסניפים מחזיקים בינתיים בעצמם.', effects: [{ flag: 'hd_frz' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c19_one_pool', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'כל הכסף בחשבון אחד',
    when: { need: ['chapter>=19', 'hd:central', '!flag:hd_pool'] }, weight: 30, cast: [], amounts: {},
    context: 'מסתכלים על הדוח ורואים שרוב הכסף של הקבוצה נמצא בחשבון אחד, בסינגפור. נוח: הכול במקום אחד, ואפשר להעביר לכל ישות כשצריך. אבל אם משהו קורה לחשבון הזה, כולם מרגישים את זה. ככל שהכסף מרוכז יותר, יותר מהקבוצה תלויה בנקודה אחת.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולבדוק את הפיזור', later: 'בכרטיס רואים כמה בכל ישות. פיזור עולה עמלות והמרות, וריכוז עולה בסיכון. אין שם מספר נכון.', effects: [{ time: 1 }, { flag: 'hd_pool' }] },
      { id: 'ask', kind: 'check', label: 'לשאול את רואה החשבון מה נהוג', later: '"יש שמרכזים, יש שמפזרים," הוא אומר. "ההחלטה היא על מה מוכנים לשלם כדי להיות בטוחים, ועל מה מוכנים להסתכן כדי לחסוך."', effects: [{ time: 1 }, { flag: 'hd_pool' }] },
      { id: 'keep', kind: 'postpone', label: 'להשאיר את זה עד הדוח הבא', later: 'הכסף נשאר איפה שהוא. השאלה נשארת איתו.', effects: [{ flag: 'hd_pool' }] },
    ], wait: 1, default: 'keep' },

  { id: 'c19_rates_move', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השערים זזו',
    when: { need: ['chapter>=19', 'hd:sub', 'hd:profit', '!flag:hd_rate'] }, weight: 24, cast: [], amounts: {},
    context: 'בדוח של סוף החודש הקבוצה שווה פחות בשקלים משהייתה בחודש שעבר, למרות שלא נעשה שום דבר. השקל התחזק מול אחד המטבעות. אותו כסף, אותה פעילות, מספר אחר בתחתית. אף אחד לא יודע מה יקרה בחודש הבא, והשער לא תלוי באף החלטה שהתקבלה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות כל מטבע', later: 'בכרטיס רואים כמה בכל מטבע ושווי בשקלים. הפער הוא לא הפסד עד שממירים, אבל גם לא מספר שאפשר להתעלם ממנו.', effects: [{ time: 1 }, { flag: 'hd_rate' }] },
      { id: 'calm', kind: 'other', label: 'להמשיך לפי התוכנית', later: 'התוכנית נשארת. הדוח הבא ייראה אחרת, ולא בהכרח טוב יותר.', effects: [{ flag: 'hd_rate' }] },
      { id: 'later', kind: 'postpone', label: 'להחליט אחרי חודש', later: 'חודש נוסף של נתונים. לא ברור שיעזור, אבל כך פחות מתפתים להגיב לכל תזוזה.', effects: [{ flag: 'hd_rate' }] },
    ], wait: 1, default: 'later' },
]);
