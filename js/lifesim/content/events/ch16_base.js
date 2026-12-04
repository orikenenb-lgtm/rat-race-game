// מסלול חיים — chapter 16 ("נדל"ן מסחרי") base events. DATA ONLY: no logic, no imports. Format: see ch14_base.js.
// The theme is one: tenants that are businesses. A broker's listing, a cap rate on a sheet, a trip to see the street, a mentor on how much of the rent comes from one name, a partner who prefers an ordinary flat, a chain that wants ten years and a big fit-out,
// the first rent, a small tenant that is late, the big tenant that asks for a cut, a unit that closed, a lease that does not move with prices, the bank's valuation, a letter about the rate, the Canadian dollar.
// The tools themselves are on the board (sim/commercial.js): a card never prints a price, a rate or a date, never promises what a property will bring, and never says what the right thing to do is. A card can check references, switch the manager, answer the big tenant
// or turn a listing or a tenant down (`cm` effects, story contract v1.12: ctx.cm) and says in plain words what each one is. The broker, the chain's representative and the tenants are ordinary people at ordinary businesses: no real brand, no word about a country's people.
// Every card is gated by `chapter>=16`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty. Laws are told "as it usually goes" and are a game assumption. No card here is `hard`.
export const CH16_BASE = Object.freeze([
  // ---------------------------------------------------------------- before the purchase
  { id: 'c16_broker', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'מתווכת עם מבנה בקנדה',
    when: { need: ['chapter>=16', 'cm:offer', '!flag:cm_broker'] }, weight: 40, cast: [], amounts: {},
    context: 'מתווכת מקנדה שולחת מצגת: מבנה מסחרי קטן, כמה עסקים שכבר שוכרים בו, והסבר איך המחיר נקבע. היא מדברת על מיקום, על חוזים שכבר חתומים ועל שכירות ששולמה בזמן. מה שהמצגת משאירה לעמודים האחרונים הוא מה שקורה כשהשוכר הגדול עוזב, וכמה חודשים אפשר לעמוד בלי שכירות. את המספרים המלאים רואים בכרטיס "נכס מסחרי" בלוח.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס בלוח ולקרוא', later: 'שם רואים כל שוכר, כמה מהשכירות הוא מביא, כמה זמן נשאר בחוזה שלו ואם החוזה צמוד. שום דבר בכרטיס לא מסומן כמומלץ.', effects: [{ time: 1 }, { flag: 'cm_broker' }, { follow: { id: 'c16_after_broker', after: [2, 3] } }] },
      { id: 'refs', kind: 'check', label: 'לבקש בדיקת הפניות על השוכרים', later: 'הבדיקה עולה כסף וחוזרת בכמה ימים: איך כל שוכר שילם בעבר, ואיך עבר חודשים חלשים. לא ביטחון, אבל מידע שלא היה במצגת.', effects: [{ time: 1 }, { flag: 'cm_broker' }, { cm: ['check'] }, { follow: { id: 'c16_after_broker', after: [2, 3] } }] },
      { id: 'no', kind: 'decline', label: 'להודות ולדחות את ההצעה', later: 'תשובה מנומסת. מתווכת טובה יודעת לחכות, והצעה אחרת מגיעה בעוד חודשיים בערך.', effects: [{ flag: 'cm_broker' }, { cm: ['skip'] }] },
    ], wait: 1, default: 'board' },

  { id: 'c16_caprate', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שורה אחת בדף של הבנק',
    when: { need: ['chapter>=16', 'cm:offer|cm:prop', '!flag:cm_cap'] }, weight: 30, cast: [], amounts: {},
    context: 'בדף של הבנק יש שורה אחת שחוזרת: "שיעור היוון". היא אומרת שהשווי של נכס מסחרי הוא השכירות נטו בשנה, מחולקת בשיעור הזה. כשהפריים עולה, השיעור עולה, והשווי יורד גם אם אף שוכר לא זז. ובכיוון ההפוך אותו דבר. זה לא כסף שיצא או נכנס: זה מספר שהבנק מחשב מחדש כשהוא מסתכל, ושחשוב לו כשהוא מחליט כמה להלוות.',
    choices: [
      { id: 'calc', kind: 'check', label: 'לחשב על דף: שווי בשלושה שיעורים', later: 'שלוש עמודות אחת ליד השנייה. אותה שכירות, ושלושה שיעורי היוון: הפער בשווי גדול מהפער באחוזים, ואין עוד שורה שמסבירה למה. החישוב לא מכריע כלום, אבל הוא ברור.', effects: [{ time: 1 }, { flag: 'cm_cap' }] },
      { id: 'ask', kind: 'check', label: 'לשאול את איש הבנק איך הוא בוחר שיעור', later: 'התשובה פשוטה ולא מרגיעה: לפי מה שנמכר בסביבה, ולפי הפריים. כשהפריים משתנה, השיעור משתנה איתו, ובדרך כלל פחות ממנו.', effects: [{ time: 1 }, { flag: 'cm_cap' }] },
      { id: 'skip', kind: 'postpone', label: 'לקרוא מהר ולהמשיך', later: 'השורה נשארת בדף. היא תחזור, כי הבנק מחשב מחדש כל כמה זמן.', effects: [{ flag: 'cm_cap' }] },
    ], wait: 1, default: 'skip' },

  { id: 'c16_toronto', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'ביקור ברחוב בקנדה',
    when: { need: ['chapter>=16', 'cm:offer|cm:prop', '!flag:cm_trip'] }, weight: 20, cast: [], amounts: {},
    context: 'המתווכת מציעה לבוא לראות את הרחוב. טיסה ארוכה, יומיים, ומלון. אפשר לעבור ליד כל חנות, לראות מי נכנס ומי יוצא, ולדבר עם בעלת המאפייה שבפינה. נעים להתרשם מרחוב עסוק בשלישי בצהריים. קשה יותר לדעת איך הוא נראה בשבעה בערב, בחודש שלג, או כשחנות אחת התרוקנה.',
    choices: [
      { id: 'go', kind: 'other', label: 'לטוס ליומיים', later: 'הרחוב חי ונעים. בעלת המאפייה מספרת שהשכירות שלה עלתה פעמיים בחמש שנים, ושהחנות שלידה נסגרה לשלושה חודשים לפני שנכנס שוכר חדש. מי שרואה את זה לפני שחותם יודע על מה הוא חותם.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'cm_trip' }, { follow: { id: 'c16_after_trip', after: [1, 2] } }] },
      { id: 'call', kind: 'check', label: 'לבקש סיור בווידאו עם המתווכת', later: 'שעה בווידאו. אותן חנויות, פחות רחוב, וקצת פחות ריח של לחם. המתווכת מראה גם את השילוט ההפוך, מהצד של החצר.', effects: [{ time: 1 }, { flag: 'cm_trip' }] },
      { id: 'no', kind: 'decline', label: 'להסתפק במה שכתוב במצגת', later: 'המצגת כתובה בצורה אחת והרחוב נראה בצורה אחרת. מי שמסתפק בכתוב מקבל את הכתוב.', effects: [{ flag: 'cm_trip' }] },
    ], wait: 1, default: 'no' },

  { id: 'c16_mentor_conc', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'כמה מהשכירות מגיעה משם אחד',
    when: { need: ['chapter>=16', 'cm:offer|cm:prop', 'present:mentor', 'rel:mentor>=1', '!flag:cm_ment'] }, weight: 16, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מביט|מביטה} ברשימת השוכרים ושואל שאלה אחת: "כמה מהשכירות מגיע מהשם הגדול ביותר?" ואז מוסיף: "שוכר אחד גדול עם חוזה ארוך נראה יציב, עד היום שהוא מבקש הנחה או עוזב. כמה שוכרים קטנים נראים רועשים, ויש תמיד אחד מאחר, ואחד שנסגר. שתי הדרכים אמיתיות, ולכל אחת יש חודש רע משלה." אין כאן המלצה: יש שאלה, ומה שהיא מראה.',
    choices: [
      { id: 'share', kind: 'check', label: 'לחשב את החלק של כל שוכר', later: 'ארבעה מספרים על דף. {name:mentor} {g.mentor:מהנהן|מהנהנת}: "זה כל מה שרציתי לראות. מה עושים איתו, זה כבר שלך."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'cm_ment' }] },
      { id: 'month', kind: 'check', label: 'לשאול מה קורה בחודש שהגדול עוזב', later: 'שניהם מסתכלים על הדף. בלי השוכר הגדול נשארת שכירות אחת קטנה, והמשכנתה לא יורדת. {name:mentor} {g.mentor:עוצר|עוצרת} רגע ואז {g.mentor:אומר|אומרת}: "אז כדאי לדעת כמה חודשים אפשר להחזיק."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'worked_together'] }, { flag: 'cm_ment' }] },
      { id: 'own', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהן|מהנהנת}. "בסדר. אם {g:תרצה|תרצי} לעבור על זה, אני כאן."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'cm_ment' }] },
    ], wait: 1, default: 'own' },

  { id: 'c16_partner_res', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף מעדיף דירה',
    when: { need: ['chapter>=16', 'ptn:active', 'present:partner', 'cm:offer|cm:prop', '!flag:cm_partner'] }, weight: 26, cast: ['partner'],
    context: '{name:partner} {g.partner:מניח|מניחה} על השולחן שני דפים. "דירה להשכרה: שוכר אחד, חוזה של שנה, ואם הוא עוזב מחליפים. נכס מסחרי: חוזים של שלוש שנים ויותר, אבל אם עסק נסגר, החור גדול, ועוד באיזו מדינה." זו שאלה אמיתית. נכס מסחרי נותן חוזים ארוכים וצמודים ושוכרים עם עסק, ודורש משכנתה גדולה יותר וסבלנות כשיחידה עומדת ריקה. דירה מחליפה שוכר מהר, והשכירות בה קטנה יותר.',
    choices: [
      { id: 'both', kind: 'check', label: 'להניח את שניהם זה ליד זה', later: 'שתי עמודות: חוזה ארוך מול חוזה קצר, הון עצמי גדול מול קטן. {name:partner} {g.partner:קורא|קוראת} את העמודה של החודשים הריקים פעמיים. אף אחד לא מנצח בדף, ושניהם ממשיכים לחשוב.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'worked_together'] }, { flag: 'cm_partner' }] },
      { id: 'empty', kind: 'check', label: 'לחשב כמה חודשים ריקים אפשר לעמוד בהם', later: 'מספר אחד, והוא לא גדול. {name:partner} {g.partner:מהנהן|מהנהנת}: "טוב שראינו אותו לפני שחתמנו." המספר נשאר על הדף, בלי מסקנה.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { flag: 'cm_partner' }] },
      { id: 'board', kind: 'other', label: 'להגיד שהכרטיס בלוח יראה הכול', later: '{name:partner} {g.partner:מהנהן|מהנהנת}. "בסדר. אני רק {g.partner:אומר|אומרת} מה שאני {g.partner:רואה|רואה}."', effects: [{ flag: 'cm_partner' }] },
    ], wait: 1, default: 'board' },

  // ---------------------------------------------------------------- with a property
  { id: 'c16_first_rent', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'השכירות הראשונה',
    when: { need: ['chapter>=16', 'cm:prop', 'cmRun>=1', '!flag:cm_first'] }, weight: 44, cast: [], amounts: {},
    context: 'השכירות הראשונה הגיעה, בדולרים קנדיים, והומרה. מה שנכנס לחשבון קטן ממה שכתוב בחוזים: עמלת המרה, מיסים, ביטוח ואחזקה, מס על השכירות, ותשלום המשכנתה, שהוא בשקלים ולא זז עם השער. הדף שמסכם את החודש הוא של עמוד אחד. בתחתית כתוב כמה מהשכירות הגיע משם אחד, והאם כל החוזים צמודים.',
    choices: [
      { id: 'read', kind: 'check', label: 'לקרוא את הדף עד השורה האחרונה', later: 'שלוש שורות שנראות כמו הכול, ושורה אחת בתחתית שאומרת כמה כל שורה קטנה ממה שהחוזה אומר. מה שנכנס לחשבון הוא לא מה שהשוכרים משלמים.', effects: [{ time: 1 }, { flag: 'cm_first' }, { follow: { id: 'c16_year', after: [10, 12] } }] },
      { id: 'mgr', kind: 'other', label: 'להעסיק חברת ניהול לנכס', later: 'חברת הניהול לוקחת אחוזים מהשכירות, ובתמורה שוכרים מאחרים פחות, ויחידה ריקה מתמלאת מהר יותר. אפשר לשנות בכל חודש בכרטיס "נכס מסחרי".', effects: [{ time: 1 }, { flag: 'cm_first' }, { cm: ['mgr', 'on'] }, { follow: { id: 'c16_year', after: [10, 12] } }] },
      { id: 'self', kind: 'other', label: 'לנהל בעצמך ולחסוך את העמלה', later: 'חוסכים את האחוזים, ומתחייבים לטלפונים. שוכרים מאחרים יותר ושוכר חדש לוקח יותר זמן. אפשר לשנות בכל חודש בכרטיס "נכס מסחרי".', effects: [{ flag: 'cm_first' }, { cm: ['mgr', 'off'] }, { follow: { id: 'c16_year', after: [10, 12] } }] },
    ], wait: 1, default: 'read' },

  { id: 'c16_late_small', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שוכר קטן שמאחר',
    when: { need: ['chapter>=16', 'cm:prop', 'cm:late', '!flag:cm_late'] }, weight: 40, cast: [], amounts: {},
    context: 'אחד מהשוכרים הקטנים לא שילם החודש. התשלום יגיע, אומר בעל העסק בהודעה, אבל החודש היה איטי: פחות לקוחות, ושני ספקים שביקשו מראש. חודש כזה קורה, וקשה לדעת אם זה חודש אחד או התחלה. השכירות שלא הגיעה נרשמת כחוב שלו, ואחרי שלושה חודשים ברצף החוזה נגמר. הפיקדון נשאר אצלך.',
    choices: [
      { id: 'call', kind: 'check', label: 'להתקשר ולשמוע איך העסק', later: 'שיחה של עשרים דקות. בעל העסק מספר על החודשים הקרובים, והשיחה לא פותרת כלום, אבל עכשיו ידוע יותר ממה שכתוב בחוזה. עד סוף החודש יהיה ברור.', effects: [{ time: 1 }, { flag: 'cm_late' }, { follow: { id: 'c16_after_late', after: [1, 2] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות לחודש הבא ולראות', later: 'ההודעה נשארת בלי תשובה. החודש הבא יראה אם זה חד־פעמי.', effects: [{ flag: 'cm_late' }, { follow: { id: 'c16_after_late', after: [1, 2] } }] },
      { id: 'mgr', kind: 'other', label: 'להעביר את הגבייה לחברת ניהול', later: 'חברת ניהול יודעת לדבר עם שוכר שמאחר, ולוקחת אחוזים מהשכירות על זה. אפשר לחזור לניהול עצמי בכל חודש.', effects: [{ time: 1 }, { flag: 'cm_late' }, { cm: ['mgr', 'on'] }] },
    ], wait: 1, default: 'wait' },

  { id: 'c16_anchor_cut', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השוכר הגדול מבקש הנחה',
    when: { need: ['chapter>=16', 'cm:prop', 'cm:ask', '!flag:cm_cut'] }, weight: 60, cast: [], amounts: {},
    context: 'השוכר הגדול ביותר מבקש הנחה בשכירות לשנה, כי העסק שלו מרגיש את המשק. הוא מדבר בכבוד ובלי איומים, ואומר שהוא רוצה להישאר. מה שהוא לא אומר: מה יקרה אם לא. הכרטיס "נכס מסחרי" מראה כמה ההנחה עולה בכל חודש. מי שמסכים יודע כמה הוא מפסיד ולא יודע אם זו הבקשה האחרונה. מי שמסרב לא יודע אם העסק נשאר. אין כאן תשובה אחת נכונה.',
    choices: [
      { id: 'cut', kind: 'other', label: 'להסכים להנחה לשנה', later: 'ההנחה נקבעת בכתב, לשנה בדיוק. השכירות יורדת ואחרי שנה חוזרת למה שהייתה. השוכר מודה, וקשה לדעת אם זה משנה משהו.', effects: [{ time: 1 }, { flag: 'cm_cut' }, { cm: ['cut'] }, { follow: { id: 'c16_after_cut', after: [2, 3] } }] },
      { id: 'hold', kind: 'decline', label: 'לסרב ולהשאיר את החוזה כמו שהוא', later: 'תשובה מנומסת וברורה: החוזה חתום. השוכר מקשיב ולא מתווכח. בשבועות הקרובים יתברר אם העסק נשאר.', effects: [{ flag: 'cm_cut' }, { cm: ['hold'] }, { follow: { id: 'c16_after_cut', after: [2, 3] } }] },
      { id: 'talk', kind: 'check', label: 'לבקש שבוע לחשוב ולדבר איתו שוב', later: 'שבוע. השוכר מסכים לחכות, וגם אומר שהוא מבין. אם לא תהיה תשובה, הוא יבין מזה שלא.', effects: [{ time: 1 }, { flag: 'cm_cut' }, { follow: { id: 'c16_after_cut', after: [2, 3] } }] },
    ], wait: 1, default: 'talk' },

  { id: 'c16_tenant_gone', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'חנות סגורה',
    when: { need: ['chapter>=16', 'cm:prop', 'cm:gone', '!flag:cm_gone'] }, weight: 50, cast: [], amounts: {},
    context: 'אחת החנויות במבנה נסגרה. השילוט הוסר, התריס למטה, וכתוב עליו מכתב של בעל העסק שמתנצל. הפיקדון נשאר אצל הבעלים, והחוזה נגמר. היחידה עומדת ריקה, וריקה עולה כסף כל חודש: מיסים, ביטוח, חשמל בשטחים המשותפים. שוכר חדש בדרך כלל מגיע, אבל לא מיד, ובדרך כלל מבקש השקעה בשטח לפני שהוא נכנס. מי שמחכה לא יודע כמה.',
    choices: [
      { id: 'mgr', kind: 'other', label: 'להעסיק חברת ניהול לחיפוש שוכר', later: 'חברת ניהול מכירה את השוק ומקצרת את ההמתנה בערך בחצי. היא לוקחת אחוזים מהשכירות, וחודש שכירות על כל שוכר חדש.', effects: [{ time: 1 }, { flag: 'cm_gone' }, { cm: ['mgr', 'on'] }] },
      { id: 'self', kind: 'other', label: 'לחפש שוכר בעצמך', later: 'מודעה, כמה שיחות, ביקורים ביחידה. עובדים יותר ושוכר חדש לוקח יותר זמן, וחוסכים עמלות.', effects: [{ time: 1 }, { energy: -1 }, { flag: 'cm_gone' }, { cm: ['mgr', 'off'] }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות שיפנו אליך', later: 'המבנה מתפרסם בלי מאמץ. מישהו יפנה, בעוד כמה חודשים או פחות. בינתיים היחידה עומדת.', effects: [{ flag: 'cm_gone' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c16_chain', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'רשת רוצה חוזה ל־10 שנים',
    when: { need: ['chapter>=16', 'cm:prop', 'cm:newt', '!flag:cm_chain'] }, weight: 46, cast: [], amounts: {},
    context: 'נציג של רשת חנויות מבקש יחידה ריקה. הוא מציע חוזה של עשר שנים, שכירות מכובדת ושם שכולם מכירים, ומבקש שהבעלים ישקיע בשטח לפי הסטנדרט של הרשת: תקרה, תאורה, חזית. זה כסף שלא חוזר. חוזה כזה נותן שקט לשנים, ושוכר אחד שמביא חלק גדול מהשכירות. חוזה כזה גם קשה לשבור אם הרשת מתקשה, וחשוב לבדוק מה כתוב בו על הצמדה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולקרוא את ההצעות', later: 'שם רואים כל שוכר שמבקש את היחידה, כמה ההשקעה בשטח וכמה הפיקדון, בחוזה צמוד ובחוזה שטוח. אין שם סימון של הצעה מועדפת.', effects: [{ time: 1 }, { flag: 'cm_chain' }, { follow: { id: 'c16_after_chain', after: [2, 3] } }] },
      { id: 'refs', kind: 'check', label: 'לבדוק הפניות על הרשת', later: 'הבדיקה עולה כסף וחוזרת בכמה ימים: איך הרשת שילמה למשכירים אחרים ואיך עברה שנים קשות. מה שכתוב שם נשאר בכרטיס.', effects: [{ time: 1 }, { flag: 'cm_chain' }, { cm: ['check'] }, { follow: { id: 'c16_after_chain', after: [2, 3] } }] },
      { id: 'no', kind: 'decline', label: 'להודות ולחכות לשוכר אחר', later: 'תשובה מנומסת. לרשת יש יחידות אחרות, ויחידה ריקה עולה כסף כל חודש. השוכר הבא יבקש בעוד חודשיים בערך.', effects: [{ flag: 'cm_chain' }, { cm: ['oskip'] }] },
    ], wait: 1, default: 'board' },

  { id: 'c16_flat_lease', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'חוזה שלא זז עם המחירים',
    when: { need: ['chapter>=16', 'cm:prop', 'cm:flat', 'cmRun>=3', '!flag:cm_flat'] }, weight: 28, cast: [], amounts: {},
    context: 'אחד החוזים במבנה שטוח: שכירות קבועה לכל התקופה, בלי עדכון שנתי. כשחתמו עליו, השכירות הייתה גבוהה מאחרים, וזו הסיבה שהשוכר ביקש אותו כך. אבל כשהמחירים עולים, מה ששווה היום מאה שווה בעוד חמש שנים קצת פחות, וההוצאות של הנכס כן זזות. חוזה צמוד מתחיל נמוך יותר ומתעדכן פעם בשנה. אפשר לשנות את זה רק כשהחוזה מתחדש.',
    choices: [
      { id: 'note', kind: 'check', label: 'לסמן לעצמך את תאריך החידוש', later: 'שורה ביומן: כשהחוזה יתחדש, החידוש ייעשה צמוד. עד אז הוא נשאר כמו שהוא.', effects: [{ time: 1 }, { flag: 'cm_flat' }] },
      { id: 'calc', kind: 'check', label: 'לחשב כמה זה בחמש שנים', later: 'שני טורים: שכירות שמתעדכנת ושכירות שנשארת. ההפרש קטן בשנה הראשונה וגדל בכל שנה, וזה לא מספר שמחליט מה לעשות.', effects: [{ time: 1 }, { flag: 'cm_flat' }] },
      { id: 'skip', kind: 'postpone', label: 'להשאיר את זה', later: 'החוזה נשאר כמו שהוא. השכירות בו לא תזוז.', effects: [{ flag: 'cm_flat' }] },
    ], wait: 1, default: 'skip' },

  { id: 'c16_bank_reval', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הבנק מעריך מחדש',
    when: { need: ['chapter>=16', 'cm:prop', 'cmRun>=9', '!flag:cm_reval'] }, weight: 34, cast: [], amounts: {},
    context: 'הבנק מודיע שהוא מעריך מחדש את הנכס כמו כל שנה: השכירות שמשולמת בפועל, שיעור ההיוון של היום, ומה שנמכר בסביבה. הדוח מגיע אחרי שבוע. אם השווי עלה, אין כסף חדש בחשבון. אם ירד, אף שקל לא יצא. המספר משנה מה שהבנק מוכן להלוות, ומה שנכס כזה שווה כשמוכרים אותו. ההשכרה והמשכנתה ממשיכות כרגיל.',
    choices: [
      { id: 'read', kind: 'check', label: 'לקרוא את הדוח שורה אחרי שורה', later: 'שלוש שורות שמשפיעות על המספר: שכירות נטו, שיעור היוון, ותקופות ריקות. אפשר לשחזר אותו בעצמך עם מחשבון, וזה מה שמרגיע.', effects: [{ time: 1 }, { flag: 'cm_reval' }] },
      { id: 'ask', kind: 'check', label: 'לשאול את הבנק מה ישנה את המספר', later: 'התשובה: שוכר חדש בחוזה ארוך, תקופה ריקה, או שינוי בפריים. שום דבר מהם לא קורה בגלל שביקשת.', effects: [{ time: 1 }, { flag: 'cm_reval' }] },
      { id: 'skip', kind: 'postpone', label: 'לשים את הדוח בתיק ולהמשיך', later: 'הדוח בתיק. המספר שבו נכון להיום, ובעוד שנה יהיה אחר.', effects: [{ flag: 'cm_reval' }] },
    ], wait: 1, default: 'skip' },

  { id: 'c16_rate_letter', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מכתב מהבנק על המשכנתה',
    when: { need: ['chapter>=16', 'cm:prop', 'cm:rate', '!flag:cm_rate'] }, weight: 30, cast: [], amounts: {},
    context: 'מכתב מהבנק: הפריים עלה, והמשכנתה המסחרית זזה איתו. התשלום החודשי גבוה יותר מהחודש שעבר. השכירות לא עלתה, ובדולר הקנדי שום דבר לא השתנה. כשהפריים עולה, גם שיעור ההיוון עולה, והשווי יורד. זה לא כסף שיצא, אבל זה משנה מה הנכס שווה היום. מי שמסתכל רק על התשלום רואה חצי תמונה, ומי שמסתכל על השווי רואה את החצי השני.',
    choices: [
      { id: 'sheet', kind: 'check', label: 'לחשב מחדש את החודש עם התשלום החדש', later: 'דף אחד: שכירות נטו, תשלום חדש, מה שנשאר. ההפרש בין השניים הוא כרית ביטחון של החודש, ואפשר לראות אותה גם בלי להרגיש.', effects: [{ time: 1 }, { flag: 'cm_rate' }] },
      { id: 'bank', kind: 'check', label: 'להתקשר לבנק ולשאול על התנאים', later: 'הבנק מסביר מה אפשר ומה לא: המשכנתה נקבעת לפי פריים ועוד אחוזים, והפריים נקבע מבחוץ. אפשר לשאול על פירעון מוקדם, וזה עולה אחוז מהיתרה.', effects: [{ time: 1 }, { flag: 'cm_rate' }] },
      { id: 'skip', kind: 'postpone', label: 'לקרוא ולהמשיך', later: 'המכתב בתיק. החודש הבא מראה בכמה התשלום עלה.', effects: [{ flag: 'cm_rate' }] },
    ], wait: 1, default: 'skip' },

  { id: 'c16_cad_move', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הדולר הקנדי זז',
    when: { need: ['chapter>=16', 'cm:prop', 'cm:cad', '!flag:cm_cad'] }, weight: 26, cast: [], amounts: {},
    context: 'הדולר הקנדי זז מול השקל בחודשיים האחרונים. השכירות עדיין אותו מספר בדולרים, אבל בשקלים היא שונה, והמשכנתה שנשארה בשקלים לא זזה. כשהדולר הקנדי נחלש, מה שנכנס לחשבון קטן והתשלום נשאר. כשהוא מתחזק, ההפך. כל המרה עולה עמלה. שום תנועה כזאת לא נשארת לנצח, ושום תנועה כזאת לא ידועה מראש.',
    choices: [
      { id: 'calc', kind: 'check', label: 'לבדוק כמה זה משנה בחודש', later: 'שורה אחת על דף: ההפרש בשקלים בין השער של היום לשער של לפני חצי שנה. הוא קטן לעומת המשכנתה, ובכל זאת לא אפס.', effects: [{ time: 1 }, { flag: 'cm_cad' }] },
      { id: 'ask', kind: 'check', label: 'לשאול את הבנק על ההמרות', later: 'הבנק עונה שההמרה נעשית בשער של היום ועולה אחוז ועוד קצת. אין כאן מוצר שמוכרים ואין המלצה.', effects: [{ time: 1 }, { flag: 'cm_cad' }] },
      { id: 'skip', kind: 'postpone', label: 'להמשיך כרגיל', later: 'השער ממשיך להזיז את הסכום בשקלים. השכירות בדולרים לא משתנה.', effects: [{ flag: 'cm_cad' }] },
    ], wait: 1, default: 'skip' },
]);
