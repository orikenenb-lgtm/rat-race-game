// מסלול חיים — chapter 17 ("שוק תנודתי") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch15_base.js.
// The theme is one: money that loses value just by standing still. A week in the city where the branch will be, prices that rise every month, a manager who asks to reprice, a supplier who wants dollars, a customer who asks to pay in instalments ("parcelado"),
// a bank officer on new transfer rules, a partner who wants the money to stay local, a mentor on real and nominal profit, a deposit tied to the price index, a rate that moved, a freeze, money that stands idle.
// The tools themselves are on the board (sim/volatile.js): a card never prints a price, a rate or a date, never promises what a market, a deposit or a contract will bring, and never says what the right thing to do is. A card can set a new price list, a standing monthly transfer home,
// the supplier's currency or instalments for customers (`vo` effects, story contract v1.13: ctx.vo) and says in plain words what each one is. The manager, the bank officer and the customers are ordinary people at ordinary companies: no real brand, no word about a country's people.
// Every card is gated by `chapter>=17`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty. Laws are told "as it usually goes" and are a game assumption. No card here is `hard`.
export const CH17_BASE = Object.freeze([
  // ---------------------------------------------------------------- before the branch
  { id: 'c17_sp_trip', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'שבוע בסאו פאולו',
    when: { need: ['chapter>=17', 'vo:nobranch', '!flag:vo_trip'] }, weight: 36, cast: [], amounts: {},
    context: 'שבוע של פגישות בסאו פאולו: מחסנים, חנויות, אנשי מכירות שמדברים מהר. הביקוש אמיתי, והמחירים על המדפים משתנים מפגישה לפגישה: מחירון שנדפס בבוקר כבר ישן בערב. כמעט כולם מדברים על שער, על מס ועל מה מותר להוציא מהמדינה, ואף אחד לא נותן מספר.',
    choices: [
      { id: 'meet', kind: 'check', label: 'לשבת עם שלושה סוחרים ולשאול שאלות', later: 'שלוש שיחות, ושלוש תשובות שמתחילות באותו משפט: "תלוי מתי אתה מוכר". סוחר אחד מראה מחירון שהוחלף שלוש פעמים מתחילת השנה.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'vo_trip' }, { follow: { id: 'c17_after_trip', after: [2, 3] } }] },
      { id: 'walk', kind: 'other', label: 'להסתובב בשווקים ולהשוות מחירים', later: 'ימים של הליכה. אותו מוצר בשלוש חנויות, בשלושה מחירים, ושניים מהם כבר עודכנו השבוע. מה שלא רואים הוא כמה שווה כסף שיושב חודש בקופה.', effects: [{ time: 2 }, { flag: 'vo_trip' }, { follow: { id: 'c17_after_trip', after: [2, 3] } }] },
      { id: 'video', kind: 'postpone', label: 'לעשות שיחות וידאו מהבית', later: 'כמה שיחות בפורטוגזית עם מתורגמן, בשעות מוזרות. אפשר להבין ככה את השוק, אבל פחות את הקצב שלו.', effects: [{ time: 1 }, { flag: 'vo_trip' }] },
    ], wait: 1, default: 'video' },

  { id: 'c17_prices_rise', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'המחירים עלו שוב',
    when: { need: ['chapter>=17', 'vo:nobranch', 'flag:vo_trip', '!flag:vo_prices'] }, weight: 30, cast: [], amounts: {},
    context: 'בכל פגישה מישהו אומר "זה עלה". לא בשנה, בחודש. עליית מחירים של אחוז וחצי בחודש נשמעת קטנה, ואחרי שנה היא כבר חמישית שלמה. מחירון שנקבע היום יהיה נמוך מדי בעוד חצי שנה, וכסף שעומד בצד יקנה פחות. מי שמוכר בריאלים צריך לחשוב על שני דברים: מתי מעדכנים, ואיפה עומד הכסף.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "שוק תנודתי"', later: 'שם רואים כמה המחירים עלו החודש, איפה השער, ומה עולה לפתוח סניף. אין שם המלצה, רק מספרים.', effects: [{ time: 1 }, { flag: 'vo_prices' }] },
      { id: 'calc', kind: 'check', label: 'לחשב מה אחוז וחצי בחודש עושה לשנה', later: 'שורה אחת בגיליון: אותו סכום, שנה אחרי, קונה בערך חמישית פחות. זה עוד לפני שהשער זז.', effects: [{ time: 1 }, { flag: 'vo_prices' }, { follow: { id: 'c17_after_trip', after: [2, 3] } }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לשבוע הבא', later: 'הדף נשאר על השולחן. המחירים, אגב, ממשיכים לעלות גם כשלא מסתכלים.', effects: [{ flag: 'vo_prices' }] },
    ], wait: 1, default: 'later' },

  { id: 'c17_mentor_real', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'רווח נקוב ורווח ריאלי',
    when: { need: ['chapter>=17', 'vo:branch|flag:vo_prices', 'present:mentor', 'rel:mentor>=1', '!flag:vo_ment'] }, weight: 18, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מציירת|מצייר} שני טורים על דף. "בטור הראשון הרווח כמו שהספרים אומרים, בריאלים של היום. בטור השני אותו רווח אחרי מה שהאינפלציה לקחה ממה שעמד בקופה ובחשבון. ההפרש הוא כסף שנראה כאילו הרווחת, ואיבדת בשקט." מס משולם על הטור הראשון.',
    choices: [
      { id: 'which', kind: 'check', label: 'לשאול איזה טור משקף יותר', later: '{name:mentor} {g.mentor:חושבת|חושב}. "שניהם נכונים, הם עונים על שאלות אחרות. הראשון: כמה נכנס. השני: כמה אפשר לקנות עם זה."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'vo_ment' }] },
      { id: 'own', kind: 'check', label: 'לצייר את הטורים על הנתונים שלך', later: 'שעה של עבודה משותפת. הטור השני קצר יותר מהראשון, ומה שגורם להפרש הוא בעיקר כסף שעמד בלי להזיז אותו.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'vo_ment' }] },
      { id: 'mine', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהנת|מהנהן}. "בסדר. הטורים יחכו לך בדף."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'vo_ment' }] },
    ], wait: 1, default: 'mine' },

  // ---------------------------------------------------------------- the branch at work
  { id: 'c17_manager_reprice', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'המנהל המקומי רוצה לתמחר מחדש',
    when: { need: ['chapter>=17', 'vo:branch', 'vo:stale|vo:hot', '!flag:vo_mgr'] }, weight: 44, cast: [], amounts: {},
    context: 'המנהל של הסניף בא עם דף. "המחירים אצל הספקים עלו, אצל המתחרים עלו, ואצלנו המחירון עומד. אם נחכה, כל מכירה משאירה פחות. אני מציע להחליף מחירון כל שבוע." מחירון חדש עולה כסף, ולקוחות שמרגישים שהמחירים קופצים כל שבוע קונים פחות. מחירון אפשר להחליף לא יותר מפעם בחודשיים, ומי שמחליף אותו מתאים אותו למדד או קצת מעליו.',
    choices: [
      { id: 'cpi', kind: 'check', label: 'לעדכן לפי המדד', later: 'מחירון חדש, בדיוק לפי עליית המחירים. המנהל מחליף את השלטים, ובשבוע הבא אף לקוח לא שואל על זה.', effects: [{ time: 1 }, { vo: ['reprice', 'cpi'] }, { flag: 'vo_mgr' }, { follow: { id: 'c17_after_reprice', after: [2, 3] } }] },
      { id: 'plus', kind: 'check', label: 'לעדכן קצת מעל המדד', later: 'מחירון גבוה בכמה אחוזים מהמדד. כל מכירה משאירה יותר, ויהיו לקוחות שיעברו לחנות ליד. המנהל רושם לעצמו לבדוק בעוד חודש.', effects: [{ time: 1 }, { vo: ['reprice', 'plus'] }, { flag: 'vo_mgr' }, { follow: { id: 'c17_after_reprice', after: [2, 3] } }] },
      { id: 'hold', kind: 'postpone', label: 'להשאיר את המחירון כמו שהוא', later: 'המחירון נשאר. המנהל מקפל את הדף, ובסוף החודש הוא שוב על השולחן, עם שורה חדשה.', effects: [{ flag: 'vo_mgr' }] },
    ], wait: 1, default: 'hold' },

  { id: 'c17_supplier_dollars', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הספק רוצה דולרים',
    when: { need: ['chapter>=17', 'vo:branch', '!vo:usd', '!flag:vo_usd'] }, weight: 30, cast: [], amounts: {},
    context: 'הספק של הסחורה כותב: מעכשיו הוא מחשב את המחיר בדולרים, בגלל השער. לך זה אומר שהמחיר של הסחורה בריאלים יזוז עם הדולר ולא עם המחירים בברזיל. כשהריאל נחלש מהר, זה יעלה יותר. כשהוא נרגע, פחות. אפשר להסכים, להתעקש על ריאלים עם מחיר גבוה יותר, או לחפש ספק אחר.',
    choices: [
      { id: 'agree', kind: 'check', label: 'להסכים לתשלום לפי הדולר', later: 'מעכשיו החשבונית של הספק מחושבת בדולרים וממירה לריאלים ביום התשלום. לא מוסיפים כלום, ולא מבטיחים כלום.', effects: [{ time: 1 }, { vo: ['usd', 1] }, { flag: 'vo_usd' }, { follow: { id: 'c17_after_dollars', after: [2, 3] } }] },
      { id: 'reais', kind: 'check', label: 'לבקש להישאר בריאלים', later: 'הספק מסכים, אבל המחיר בריאלים מתחיל גבוה יותר. הוא מסביר שהוא מכניס לשם את מה שהשער עלול לעשות.', effects: [{ time: 1 }, { flag: 'vo_usd' }] },
      { id: 'other', kind: 'postpone', label: 'לבדוק ספק אחר', later: 'שני ספקים אחרים, עם תנאים אחרים, ואף אחד מהם לא זול יותר מספיק כדי לשכנע. התשובה לספק הראשון מחכה.', effects: [{ time: 1 }, { flag: 'vo_usd' }] },
    ], wait: 1, default: 'reais' },

  { id: 'c17_parcelado', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'לקוחות שרוצים לשלם בתשלומים',
    when: { need: ['chapter>=17', 'vo:branch', '!vo:parc', '!flag:vo_parc'] }, weight: 28, cast: [], amounts: {},
    context: 'לקוח בחנות שואל: "אפשר פרסלדו?" פירושו תשלומים. המחיר מתחלק לשלושה תשלומים שווים, בלי ריבית, והחנות מקבלת אותם חודש אחרי חודש. בברזיל זה מנהג מקובל, ויש לקוחות שקונים בעיקר ככה. מה שלא כתוב על השלט: הסכום בכל תשלום קבוע, והריאל שיגיע בעוד חודשיים שווה פחות מהריאל של היום.',
    choices: [
      { id: 'allow', kind: 'check', label: 'לאפשר תשלומים בחנות', later: 'שלט חדש ליד הקופה. החנות מוכרת קצת יותר, והכסף מגיע לאט: חלק מכל מכירה נכנס רק בחודשיים הבאים.', effects: [{ time: 1 }, { vo: ['parc', 1] }, { flag: 'vo_parc' }, { follow: { id: 'c17_after_parc', after: [2, 3] } }] },
      { id: 'cash', kind: 'check', label: 'להישאר עם תשלום מלא', later: 'הלקוח מחייך בנימוס וקונה פחות. כמה לקוחות אחרים לא שואלים בכלל.', effects: [{ time: 1 }, { flag: 'vo_parc' }] },
      { id: 'ask', kind: 'postpone', label: 'לשאול את המנהל איך עושים אצל אחרים', later: 'המנהל מספר שרוב המתחרים מציעים, ושחלק מהם מעלים קצת את המחיר כדי לכסות את זה. על זה בחנות עוד לא החליטו.', effects: [{ time: 1 }, { flag: 'vo_parc' }] },
    ], wait: 1, default: 'ask' },

  { id: 'c17_customer_contract', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'לקוח מקומי מציע חוזה',
    when: { need: ['chapter>=17', 'vo:branch', 'vo:noct', '!flag:vo_ctcard'] }, weight: 34, cast: [], amounts: {},
    context: 'רשת קטנה באזור מציעה לקנות חלק גדול מהכמות, חצי שנה או שנה. יש שתי גרסאות: מחיר קבוע שלא זז כל התקופה, שמביא יותר כמות, או מחיר שצמוד לעליית המחירים עם פיגור של חודשיים, שמביא קצת פחות. כשהמחירים עולים מהר, מחיר קבוע שווה כל חודש פחות. כשהם נרגעים, יותר.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולהשוות שני חוזים', later: 'שני חוזים, עם מה שכל אחד מביא בכמות, ומה עולה עורך הדין. אין שם המלצה.', effects: [{ time: 1 }, { flag: 'vo_ctcard' }] },
      { id: 'ask', kind: 'check', label: 'לשאול את הלקוח למה הוא מעדיף מחיר קבוע', later: 'הוא עונה ישר: הוא לא רוצה לנחש כל חודש. בסוף כל חוזה מישהו משלם על חוסר הוודאות, והשאלה היא מי.', effects: [{ time: 1 }, { flag: 'vo_ctcard' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שיענו בשבוע הבא', later: 'הלקוח מבין. ההצעה לא נעלמת, אבל גם לא מחכה לנצח.', effects: [{ flag: 'vo_ctcard' }] },
    ], wait: 1, default: 'later' },

  { id: 'c17_deposit_clerk', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הפקדה שצמודה למדד',
    when: { need: ['chapter>=17', 'vo:branch', 'vo:nodep', 'vo:stuck', '!flag:vo_depcard'] }, weight: 30, cast: [], amounts: {},
    context: 'פקידה בבנק המקומי מציעה לעשות משהו עם הריאלים שעומדים בחשבון הסניף: הפקדה שצמודה למדד המחירים. כל חודש היא גדלה לפי עליית המחירים ועוד קצת, אחרי מס על הריבית. אפשר למשוך בלי עלות אחרי חצי שנה, ולפני כן יש קנס. היא שומרת על מה שהכסף יכול לקנות בברזיל. היא לא שומרת על שער הריאל מול השקל.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את התנאים', later: 'שם כתוב מה ההפקדה מחזירה, מה המס, ומה הקנס. הסכום שנכנס לשם לא נראה כמזומן בסניף, וגם לא מועבר הביתה בקלות.', effects: [{ time: 1 }, { flag: 'vo_depcard' }] },
      { id: 'compare', kind: 'check', label: 'לשאול מה ההפרש מול כסף שעומד', later: 'היא מציירת: שורה לריאלים בלי ריבית, שורה להפקדה. הפער בין השתיים הוא מה שהמחירים לוקחים בחודש.', effects: [{ time: 1 }, { flag: 'vo_depcard' }] },
      { id: 'later', kind: 'postpone', label: 'לקחת את העלון ולחשוב', later: 'העלון נכנס לתיק. הבנק יהיה שם גם בעוד חודש.', effects: [{ flag: 'vo_depcard' }] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- controls
  { id: 'c17_bank_tightens', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'כללים חדשים להעברות',
    when: { need: ['chapter>=17', 'vo:branch', 'vo:ctl', '!flag:vo_ctl'] }, weight: 60, cast: [], amounts: {},
    context: 'פקידה בבנק מסבירה בנימוס: הבנק המרכזי החליט להדק את ההעברות לחו"ל. התקרה החודשית תצטמצם, או שההעברות יוקפאו לכמה חודשים, ומה שיוחלט יתפרסם מראש. מה שלא הועבר עד אז נשאר בסניף. היא לא יודעת לומר מתי זה יסתיים, כי גם בבנק לא יודעים.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את התקרה', later: 'בכרטיס כתוב מה המצב החודש, כמה נשאר מהתקרה, ומה הוכרז לחודש הבא. הכסף שלא יוצא נשאר שם.', effects: [{ time: 1 }, { flag: 'vo_ctl' }, { follow: { id: 'c17_after_ctl', after: [1, 2] } }] },
      { id: 'quarter', kind: 'other', label: 'לקבוע העברה קבועה של רבע כל חודש', later: 'הוראה קבועה: כל חודש, רבע מהריאלים בסניף עוברים הביתה, בתוך התקרה, עם העמלה והמס. בחודש מוקפא לא עובר כלום.', effects: [{ time: 1 }, { vo: ['sweep', 2500] }, { flag: 'vo_ctl' }, { follow: { id: 'c17_after_ctl', after: [1, 2] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות ולראות מה יוחלט', later: 'ההודעה נכנסת לתיק. הבנק המרכזי לא מחכה, והכסף בסניף ממשיך להיות שם.', effects: [{ flag: 'vo_ctl' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c17_freeze_news', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ההעברות מוקפאות',
    when: { need: ['chapter>=17', 'vo:branch', 'vo:freeze', '!flag:vo_frz'] }, weight: 60, cast: [], amounts: {},
    context: 'מהבוקר אי אפשר להעביר כסף לחו"ל. המכירות ממשיכות, והמזומן בסניף גדל, אבל כל ריאל שנכנס נשאר שם. חשבונות מקומיים משולמים כרגיל. מה שלא נעים הוא מה שקורה בינתיים: המחירים ממשיכים לעלות, והריאלים שעומדים קונים כל חודש קצת פחות.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות מה תקוע', later: 'בכרטיס רואים כמה כסף עומד בסניף, וכמה הוא שווה בשקלים היום. ההקפאה לא אומרת כמה זמן.', effects: [{ time: 1 }, { flag: 'vo_frz' }] },
      { id: 'manager', kind: 'check', label: 'לשאול את המנהל איך עברו חודש כזה', later: 'המנהל מספר ששנה שעברה זה נמשך חודשיים. מה שעזר היה להחזיק את הכסף בהפקדה צמודה ולא בקופה.', effects: [{ time: 1 }, { flag: 'vo_frz' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות עד שיפתחו', later: 'חודש של המתנה. הכסף שם, השער זז, והדף של ההודעה נשאר על השולחן.', effects: [{ flag: 'vo_frz' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c17_partner_local', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף רוצה להשאיר את הכסף שם',
    when: { need: ['chapter>=17', 'vo:branch', 'present:partner', 'ptn:active', 'vo:stuck|vo:sent', '!flag:vo_ptn'] }, weight: 26, cast: ['partner'],
    context: '{name:partner} {g.partner:אומרת|אומר} בפגישה: "למה להעביר הביתה? יש עמלה, יש מס, ויש תקרה. אם הכסף נשאר שם, אפשר להגדיל את הסניף." יש בזה היגיון. ויש גם שאלה שלא נשאלה: מה הכסף עושה שם בינתיים, והאם ההעברה הבאה תהיה אפשרית כשיהיה צורך בה.',
    choices: [
      { id: 'local', kind: 'check', label: 'להסכים להשאיר את רוב הכסף שם', later: '{name:partner} {g.partner:מחייכת|מחייך}. ההסכמה היא על התכנון, לא על הזמן: רושמים לבדוק שוב בסוף הרבעון.', effects: [{ time: 1 }, { vo: ['sweep', 0] }, { rel: ['partner', 1] }, { flag: 'vo_ptn' }] },
      { id: 'split', kind: 'check', label: 'לקבוע העברה קבועה של רבע', later: 'הוראה קבועה של רבע בכל חודש, והשאר נשאר לצמיחה. {name:partner} {g.partner:מסכימה|מסכים}, ואומר שאפשר לשנות אחרי כמה חודשים.', effects: [{ time: 1 }, { vo: ['sweep', 2500] }, { flag: 'vo_ptn' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שחושבים על זה', later: '{name:partner} {g.partner:מהנהנת|מהנהן}. השאלה נשארת פתוחה, והכסף שם בינתיים.', effects: [{ flag: 'vo_ptn' }] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- the rate, idle money, a year
  { id: 'c17_rate_drop', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הריאל נחלש',
    when: { need: ['chapter>=17', 'vo:branch', 'vo:drop', '!flag:vo_drop'] }, weight: 30, cast: [], amounts: {},
    context: 'הריאל נחלש מול השקל החודש. אותו סכום בריאלים נראה בספרים כמו קודם, אבל כשממירים אותו לשקלים יוצא פחות. זה אחד משני דברים שעובדים נגד כסף שעומד בברזיל: המחירים שעולים שם, והשער שיורד כאן. הם לא תמיד זזים יחד.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את השער', later: 'השער של היום, וכמה שווים בשקלים הריאלים שבסניף. מה שלא כתוב שם הוא מה יקרה בחודש הבא.', effects: [{ time: 1 }, { flag: 'vo_drop' }] },
      { id: 'ask', kind: 'check', label: 'לשאול את הבנק על הגנה', later: 'התשובה זהירה: מכשירים כאלה קיימים, ובמדינה עם בקרת הון הם יקרים או מוגבלים. אין כלי שמבטל את התנודה בחינם.', effects: [{ time: 1 }, { flag: 'vo_drop' }] },
      { id: 'shrug', kind: 'postpone', label: 'לא לעשות כלום ולראות', later: 'חודש עובר והשער ממשיך לזוז. אפשר לחיות עם חשיפה כזאת, כל עוד יודעים שהיא שם.', effects: [{ flag: 'vo_drop' }] },
    ], wait: 1, default: 'shrug' },

  { id: 'c17_idle_cash', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'כסף שעומד בסניף',
    when: { need: ['chapter>=17', 'vo:branch', 'vo:stuck', '!flag:vo_idle'] }, weight: 26, cast: [], amounts: {},
    context: 'בסוף החודש הקופה של הסניף מלאה יותר מבכל חודש. מספרית זה נראה טוב: יותר ריאלים מאשתקד. מה שהמספר לא אומר הוא כמה הם יקנו בעוד חצי שנה, וכמה יישארו כשיהיה צורך להעביר אותם. כסף שעומד לא נעלם, והוא גם לא עובד.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות מה יש', later: 'ריאלים במזומן, מה שווה כל חלק בשקלים, ומה התקרה של החודש. שלוש שורות, ואף אחת מהן לא ממליצה.', effects: [{ time: 1 }, { flag: 'vo_idle' }] },
      { id: 'manager', kind: 'check', label: 'לשאול את המנהל מה עושים עם זה', later: 'הוא מונה שלוש אפשרויות: להעביר, להפקיד, או לקנות סחורה. לכל אחת יש מחיר, ואיזה מהן שווה תלוי במה שיקרה.', effects: [{ time: 1 }, { flag: 'vo_idle' }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לסוף הרבעון', later: 'הרבעון מגיע. הקופה מלאה יותר, והשאלה נשארת.', effects: [{ flag: 'vo_idle' }] },
    ], wait: 1, default: 'later' },

  { id: 'c17_year_end', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'שנה בשוק תנודתי',
    when: { need: ['chapter>=17', 'vo:branch', 'voRun>=10', '!flag:vo_year'] }, weight: 40, cast: [], amounts: {},
    context: 'בערב, הסניף בברזיל סיים שנה של חודשים שבהם הרווח הריאלי נשאר חיובי. אפשר לספר אותה במספרים: נקוב וריאלי, מחירון שהוחלף, כסף שעבר הביתה וכסף שנשאר. אפשר לספר אותה באנשים: המנהל, הבנק, הלקוחות. כל אחד מהם למד משהו אחר על כסף שנע מהר.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לעבור על המספרים של השנה', later: 'עמוד אחד: מכירות, עלויות, מחירון, העברות, ושתי שורות רווח שלא זהות. השורה הנמוכה יותר היא זו שאפשר לקנות איתה.', effects: [{ time: 1 }, { flag: 'vo_year' }] },
      { id: 'people', kind: 'other', label: 'להודות למנהל ולצוות', later: 'כמה מילים בסוף יום. אף אחד לא ציפה להן, והצוות מספר על מה שהיה קשה אצלו.', effects: [{ time: 1 }, { flag: 'vo_year' }] },
      { id: 'rest', kind: 'postpone', label: 'לקחת ערב חופשי', later: 'ערב בלי מספרים. מחר יהיו מספרים.', effects: [{ flag: 'vo_year' }] },
    ], wait: 1, default: 'rest' },
]);
