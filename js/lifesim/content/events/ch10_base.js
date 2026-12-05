// מסלול חיים — chapter 10 ("ספק רחוק") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch4_base.js, ch7_base.js, ch8_base.js.
// The theme is one: goods that come from far away. A supplier in Valencia who wants a deposit before anything exists, a container that sits in port, a shelf that empties, a shelf that is too full, a batch with
// a part that cannot be sold, a cheaper supplier who wants everything in advance, a euro that moves while a balance waits — and the people around it: a mentor with one page about safety stock, a partner who
// asks who holds the stock, a worker in the shop who offers to open every box. The order itself is placed on the board (sim/supply.js): a card never prints a price, a rate or a date, never promises what a
// size or a way of paying will bring and never says what the right amount of stock is. A card can only ask the supplier for its record (`sup` effect `check`), leave an offer (`skip`) or dispute the unsellable
// part of an order (`claim`) — story contract v1.9: ctx.supply. The supplier is a company and a normal business: no word about a country's people. The tools are told in plain words and none is "the" answer.
// Every card is gated by `chapter>=10`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty.
export const CH10_BASE = Object.freeze([
  // ---------------------------------------------------------------- the beginning
  { id: 'c10_first_email', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'מייל מוולנסיה',
    when: { need: ['chapter>=10', '!flag:sp_email'] }, weight: 40, cast: [], amounts: {},
    context: 'מייל באנגלית, מחברה קטנה ליד וולנסיה: הם מייצרים ומוכרים כלי בית ומארזי מתנה, ומחפשים לקוחות קבועים מחוץ לספרד. המחירון מצורף, וכתוב בו משפט אחד שלא כותבים בקטלוג: "אנחנו מתחילים לייצר אחרי שהמקדמה נכנסת." בסוף המייל מחכה שאלה על כמה זמן ייקח לסחורה להגיע, ושאלה נוספת, בנימוס, על כמה {g:אתה מתכוון|את מתכוונת} להזמין.',
    choices: [
      { id: 'reply', kind: 'check', label: 'לענות, ולשאול כמה זמן לוקח ייצור', later: 'מייל קצר, ותשובה באותו ערב: ייצור לוקח כארבעה שבועות, ועוד השילוח. ההצעה שלהם תופיע בלוח, בכרטיס "הספק".', effects: [{ time: 1 }, { flag: 'sp_email' }, { follow: { id: 'c10_after_email', after: [1, 2] } }] },
      { id: 'refs', kind: 'check', label: 'לבקש קודם הפניות מלקוחות אחרים', later: 'שעה של בירורים. עכשיו ההיסטוריה של הספק כתובה בכרטיס שבלוח: אם הוא עומד בזמנים, ואיך נראית הסחורה כשהיא מגיעה.', effects: [{ time: 1 }, { sup: ['check'] }, { flag: 'sp_email' }, { flag: 'sp_refs' }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את המייל למחר', later: 'המייל נשאר בתיבה. ספקים לא תמיד מחכים.', effects: [] },
    ], wait: 1, default: 'later' },

  { id: 'c10_first_call', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'שיחה עם הספק',
    when: { need: ['chapter>=10', 'flag:sp_email', '!flag:sp_call'] }, weight: 18, cast: [], amounts: {},
    context: 'המסך נדלק, ובצד השני יושב איש מכירות עם מחברת ריקה ושעון קיר שמראה שעה אחת פחות. הוא עובר על הדברים בקצב של מי שעושה את זה כל יום: מקדמה לפני ייצור, יתרה ביום שהמשלוח יוצא, ושילוח בים או באוויר. "אם צריך אשראי, אפשר, והמחיר קצת יותר גבוה." הוא לא ממהר, וגם לא מתנצל. יש לו חלון ייצור פנוי בעוד שבועיים.',
    choices: [
      { id: 'lead', kind: 'check', label: 'לשאול כמה זמן מהמקדמה עד המחסן', later: '"ארבעה שבועות ייצור, שלושה וחצי בים, ואם יש עיכוב בנמל, עוד כמה ימים." הוא לא מבטיח שלא יהיה עיכוב. הוא אומר בכנות שזה קורה.', effects: [{ time: 1 }, { flag: 'sp_call' }, { flag: 'sp_asked_lead' }] },
      { id: 'terms', kind: 'check', label: 'לשאול על אשראי, ומה זה עולה', later: '"שישים יום אחרי שהסחורה אצלך, ותוספת קטנה במחיר." החוב נמדד באירו עד היום שמשלמים, ואם הוא לא משולם בזמן הוא נהיה חשבון שלא שולם, והספק רואה את זה. את הנוסח בוחרים בלוח.', effects: [{ time: 1 }, { flag: 'sp_call' }, { flag: 'sp_asked_credit' }] },
      { id: 'listen', kind: 'other', label: 'להקשיב, ולחשב אחרי השיחה', later: 'הוא מחכה למייל. את המספרים רואים בלוח לפני שעונים.', effects: [{ flag: 'sp_call' }] },
    ], wait: 1, default: 'listen' },

  { id: 'c10_lead_time', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'כמה זמן עד שזה במחסן',
    when: { need: ['chapter>=10', 'flag:sp_email', '!sup:placed', '!flag:sp_lead'], notWithin: { self: 8 } }, weight: 14, cast: [], amounts: {},
    context: 'על הדף שלפניך שלוש שורות: ייצור, שילוח, ועוד משהו שכתוב באותיות קטנות, "זמני אספקה עשויים להשתנות". אם ההזמנה יוצאת היום, הסחורה במחסן בעוד כחודשיים לפחות, ואם יש עיכוב, יותר. בינתיים הלקוחות לא מחכים, ומה שיש על המדף הוא מה שנמכר.',
    choices: [
      { id: 'count', kind: 'check', label: 'לספור כמה זמן המלאי הנוכחי מחזיק', later: 'חצי שעה מול המדפים. התשובה היא מספר, והוא קצר מהזמן שהסחורה נמצאת בדרך. זה לא סוף העולם. זה רק החשבון.', effects: [{ time: 1 }, { flag: 'sp_lead' }] },
      { id: 'plan', kind: 'check', label: 'לכתוב על דף: מתי להזמין לפני שנגמר', later: 'שורה אחת על הדף: להזמין כשיש במחסן כמה חודשי מכירות, לא כשהוא ריק. הכמה נקבע לפי הניסיון.', effects: [{ time: 1 }, { flag: 'sp_lead' }] },
      { id: 'air', kind: 'other', label: 'לזכור שיש גם שילוח באוויר', later: 'שילוח באוויר מקצר שבועות ועולה הרבה יותר. זו אפשרות, לא תוכנית.', effects: [{ flag: 'sp_lead' }] },
    ], wait: 1, default: 'count' },

  { id: 'c10_cheaper_supplier', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ספק זול יותר',
    when: { need: ['chapter>=10', 'sup:cheap', '!flag:sp_cheap'] }, weight: 30, cast: [], amounts: {},
    context: 'הצעה חדשה בלוח, ממפעל אחר: אותם מוצרים, במחיר נמוך בכמעט עשירית. התנאי כתוב בשורה אחת בסוף: "תשלום מלא מראש." אין מקדמה קטנה ואין אשראי, והכסף יוצא לפני שיש קופסה אחת. המפעל לא מציג את עצמו ברשימת הלקוחות, ובדף שלו יש מעט פרטים על מה קרה להזמנות קודמות.',
    choices: [
      { id: 'refs', kind: 'check', label: 'לבקש הפניות לפני כל החלטה', later: 'שיחה עם לקוח אחד, והיא קצרה. מה שהוא אומר מופיע בכרטיס שבלוח. בלי הפניות, אין מה להשוות.', effects: [{ time: 1 }, { sup: ['check'] }, { flag: 'sp_cheap' }] },
      { id: 'math', kind: 'check', label: 'להשוות בלוח מול הספק הרגיל', later: 'ההפרש במחיר הוא ההפרש שבין שתי שורות. מה שלא כתוב בשורה הוא כמה כסף יושב אצל הספק בזמן שמחכים.', effects: [{ time: 1 }, { flag: 'sp_cheap' }] },
      { id: 'pass', kind: 'other', label: 'להשאיר את ההצעה הזאת בצד', later: 'ההצעה נשארת בלוח עד שתגיע אחרת. אין כאן שום דבר דחוף.', effects: [{ sup: ['skip'] }, { flag: 'sp_cheap' }] },
    ], wait: 1, default: 'pass' },

  // ---------------------------------------------------------------- the goods on the way
  { id: 'c10_container_port', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מכולה בנמל',
    when: { need: ['chapter>=10', 'sup:port', '!flag:sp_port'] }, weight: 40, cast: [], amounts: {},
    context: 'ביום שהסחורה הייתה אמורה להגיע מגיע במקומה מייל מהספק: "המכולה ממתינה בנמל, יש עומס, ואין לנו שליטה על התור." הוא מצרף תמונה של שורות מכולות ושל מספר, ולא של תאריך. במחסן יש עוד מעט מלאי, ובדף ההזמנה יש יום תשלום שלא זז.',
    choices: [
      { id: 'count', kind: 'check', label: 'לספור כמה ימי מכירות נשארו במחסן', later: 'המספר ברור, והוא קובע כמה אפשר לחכות בלי לאבד מכירות. בלוח רואים אותו בכרטיס "הספק".', effects: [{ time: 1 }, { flag: 'sp_port' }] },
      { id: 'ask', kind: 'check', label: 'לשאול את הספק אם יש דרך להקדים', later: '"אפשר לפצל ולשלוח חלק באוויר, אבל זה יעלה." הוא מציע, ולא ממליץ. כל פתרון הוא החלטה על כסף מול זמן.', effects: [{ time: 1 }, { flag: 'sp_port' }, { follow: { id: 'c10_port_after', after: [1, 2] } }] },
      { id: 'wait', kind: 'other', label: 'לחכות, ולהמשיך למכור מה שיש', later: 'התור בנמל זז, לאט. ממשיכים עם מה שיש על המדף.', effects: [{ flag: 'sp_port' }, { follow: { id: 'c10_port_after', after: [1, 2] } }] },
    ], wait: 1, default: 'wait' },

  { id: 'c10_shelf_thin', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'המדף מתרוקן',
    when: { need: ['chapter>=10', 'sup:line', 'sup:thin', '!sup:empty', '!flag:sp_thin'], notWithin: { self: 6 } }, weight: 24, cast: [], amounts: {},
    context: 'ביום שלישי מתחילים להיגמר הדגמים הפופולריים. במחסן עוד יש סחורה, אבל שורת המדפים הקדמית כבר ריקה למחצה, ובדף ההזמנות הפתוחות מחכה משלוח שיגיע בעוד זמן. הלקוחות לא רואים את הדף, הם רואים את המדף.',
    choices: [
      { id: 'order', kind: 'check', label: 'לפתוח את הלוח ולבדוק הזמנה חדשה', later: 'בכרטיס "הספק" רואים כמה חודשי מכירות יש במחסן וכמה בדרך. ההזמנה נשלחת רק משם.', effects: [{ time: 1 }, { flag: 'sp_thin' }] },
      { id: 'spread', kind: 'check', label: 'לפזר את מה שנשאר בין הדגמים', later: 'שעה של סידור. המדף נראה מלא יותר, והמלאי עצמו לא השתנה בכלל.', effects: [{ time: 1 }, { flag: 'sp_thin' }] },
      { id: 'hope', kind: 'other', label: 'להמשיך, המשלוח אמור להגיע', later: 'אמור. זו מילה שכדאי לזכור כשמסתכלים על המדף.', effects: [{ flag: 'sp_thin' }] },
    ], wait: 1, default: 'hope' },

  { id: 'c10_shelf_empty', kind: 'story', base: true, tone: 'neutral', feel: 'regret', title: 'לקוח שואל מתי זה חוזר',
    when: { need: ['chapter>=10', 'sup:line', 'sup:empty', '!flag:sp_empty'], notWithin: { self: 8 } }, weight: 36, cast: [], amounts: { gift: 350 },
    context: 'לקוחה קבועה נכנסת ושואלת על הפריט שתמיד לוקחת. המדף ריק, והיא מחכה לתשובה בחיוך שכבר מכיר את התשובה. "אני לא בלחץ," היא אומרת, ואחרי רגע: "אבל יש לי אירוע בעוד שבועיים." לפעמים אפשר להציע חלופה, ולפעמים צריך להגיד את האמת.',
    choices: [
      { id: 'truth', kind: 'check', label: 'להגיד מתי זה צפוי, ושזה לא בטוח', later: 'היא מודה, ומחליטה לחכות עד התאריך. זה לא מציל את המכירה, והיא יודעת בדיוק על מה היא מחכה.', effects: [{ time: 1 }, { flag: 'sp_empty' }] },
      { id: 'gift', kind: 'money', label: 'להציע לה פריט אחר, בהנחה קטנה', need: ['cash>=1200'], later: 'ההנחה עולה {amt:gift}. היא לוקחת פריט אחר. זה לא אותו דבר, והיא מבינה למה.', effects: [{ time: 1 }, { flag: 'sp_empty' }] },
      { id: 'note', kind: 'other', label: 'לרשום את הפרטים, ולהתקשר כשזה מגיע', later: 'שם ומספר בדף. לפעמים לקוח חוזר ולפעמים קונה במקום אחר.', effects: [{ flag: 'sp_empty' }] },
    ], wait: 1, default: 'note' },

  { id: 'c10_shelf_full', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מחסן מלא',
    when: { need: ['chapter>=10', 'sup:line', 'sup:full', '!flag:sp_full'], notWithin: { self: 8 } }, weight: 20, cast: [], amounts: {},
    context: 'המחסן מלא עד התקרה, והמעבר בין הקרטונים צר מספיק כדי שצריך לצאת הצידה כשמישהו נכנס. הסחורה כולה שלך, ושולמה. מה שלא נמכר ממשיך לעלות כסף על אחסון, וגם לשבת על כסף שאפשר היה להחזיק במקום אחר. מצד שני, הלקוחות רואים מדף מלא, והמלאי הזה הוא בדיוק מה שמונע מדף ריק.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לבדוק בלוח כמה כסף תקוע במלאי', later: 'המספר בכרטיס "מה תקוע בקו מספרד". הוא לא טוב ולא רע. הוא פשוט כמה.', effects: [{ time: 1 }, { flag: 'sp_full' }] },
      { id: 'slow', kind: 'check', label: 'לדחות את ההזמנה הבאה בכמה שבועות', later: 'המלאי יורד במכירות, והמחסן מתפנה. בלוח רואים מתי זה מגיע לשלושה חודשים.', effects: [{ time: 1 }, { flag: 'sp_full' }] },
      { id: 'keep', kind: 'other', label: 'להשאיר, המלאי הוא כרית הביטחון', later: 'כרית ביטחון היא עניין של כמה. יש כרית ביטחון שעוזרת, ויש כזאת שהיא מחסן.', effects: [{ flag: 'sp_full' }] },
    ], wait: 1, default: 'keep' },

  { id: 'c10_quality_dispute', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'קרטון שנפתח ונשבר',
    when: { need: ['chapter>=10', 'sup:defect', '!flag:sp_quality'] }, weight: 40, cast: [], amounts: {},
    context: 'מהקרטון השלישי יוצאת קרמיקה שנסדקה בדרך. בחמישה קרטונים נוספים מצב דומה, ואי אפשר למכור אותם. הספק מצהיר בנימוס, בכל מייל, על בקרת איכות, {g:ואתה לא יודע|ואת לא יודעת} אם הבעיה הייתה בייצור, באריזה או בנמל. ברור רק שמישהו צריך לספוג את זה, ועוד לא ברור מי.',
    choices: [
      { id: 'claim', kind: 'check', label: 'לפנות לספק עם תמונות ולבקש זיכוי', later: 'מייל של עשר שורות, ושמונה תמונות. הספק לפעמים מסכים לזיכוי חלקי ולפעמים לא, ואי אפשר לדעת מראש. התשובה נרשמת בלוח.', effects: [{ time: 1 }, { sup: ['claim'] }, { flag: 'sp_quality' }, { follow: { id: 'c10_dispute_after', after: [1, 2] } }] },
      { id: 'doc', kind: 'check', label: 'לצלם ולתעד, ולפנות אחר כך', later: 'צילומים, ספירה ורשימה. הכול מסודר לפני הפנייה, וזמן הפנייה קצר: שלושה חודשים מההגעה.', effects: [{ time: 1 }, { flag: 'sp_quality' }] },
      { id: 'absorb', kind: 'other', label: 'לספוג את זה ולמכור את מה שאפשר', later: 'החלק השבור יצא מהספרים. הלקוחות לא ראו, והספק לא שמע. הוא עוד יציע הזמנה הבאה בנימוס.', effects: [{ flag: 'sp_quality' }] },
    ], wait: 1, default: 'doc' },

  // ---------------------------------------------------------------- the people around it
  { id: 'c10_mentor_safety', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'כרית ביטחון, בדף אחד',
    when: { need: ['chapter>=10', 'present:mentor', 'rel:mentor>=1', 'flag:sp_email', '!flag:sp_mentor'] }, weight: 12, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מצייר|מציירת} על דף שני עמודים: אחד גבוה ואחד נמוך. "זה המלאי," {g.mentor:הוא אומר|היא אומרת}. "העמוד הגבוה מגן מפני עיכוב, והוא עולה כסף כל חודש, על אחסון ועל כסף שיושב. העמוד הנמוך זול, ואם משהו מתעכב, המדף מתרוקן." אין כאן המלצה. "{g.mentor:אני שואל|אני שואלת}: מה יעלה לך חודש בלי סחורה, ומה יעלה לך חודש עם יותר מדי?"',
    choices: [
      { id: 'calc', kind: 'check', label: 'לחשב ביחד את שתי העלויות', later: 'שעה של דף ועט. התשובה לא מכריעה, והיא ברורה יותר. הכרטיס "הספק" מראה את אותם מספרים בכל חודש.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'sp_mentor' }, { follow: { id: 'c10_mentor_after', after: [2, 3] } }] },
      { id: 'cushion', kind: 'check', label: 'לשאול על כרית ביטחון בחשבון', later: '"כסף בחשבון נותן זמן, כמו מלאי. ההבדל הוא שהוא גם יכול ללכת למקום אחר." {name:mentor} לא מוסיף מילה על איזה מהם עדיף.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'sp_mentor' }] },
      { id: 'own', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהן|מהנהנת}. "בסדר. אני כאן אם יהיה צורך."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'sp_mentor' }] },
    ], wait: 1, default: 'own' },

  { id: 'c10_partner_stock', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מי מחזיק את המלאי',
    when: { need: ['chapter>=10', 'present:partner', 'sup:placed', '!flag:sp_partner'] }, weight: 10, cast: ['partner'],
    context: '{name:partner} {g.partner:מדפדף|מדפדפת} בדף ההזמנה ושואל בלי הקדמה: "הסחורה הזאת ישבה לנו על חשבון בנק, לא על מדף. מי מחליט כמה להחזיק, ומי מרגיש את זה אם המדף ריק?" זו לא האשמה. זו שאלה ששותפים שואלים, ויש לה תשובה במספרים, בכרטיס "מה תקוע בקו מספרד".',
    choices: [
      { id: 'show', kind: 'check', label: 'להראות את הכרטיס ולדבר על כמה להחזיק', later: 'עשר דקות על שני מספרים: כמה כסף יושב במחסן, וכמה מכירות נשארות בחודש בלי סחורה. {name:partner} {g.partner:רושם|רושמת} משהו בצד.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'worked_together'] }, { flag: 'sp_partner' }] },
      { id: 'know', kind: 'other', label: 'להגיד שזה מטופל, ולא להרחיב', later: 'הוא מחכה לעוד משפט, ולא מקבל. זה לא הדבר הגרוע ביותר, אבל נשאר.', effects: [{ mem: ['partner', 'declined'] }, { flag: 'sp_partner' }] },
    ], wait: 1, default: 'know' },

  { id: 'c10_worker_boxes', kind: 'story', base: true, tone: 'good', feel: 'pride', title: 'העובד שפותח קרטונים',
    when: { need: ['chapter>=10', 'biz', 'sup:sea', '!flag:sp_worker'] }, weight: 16, cast: [], amounts: {},
    context: 'העובד בחנות מציע בלי שביקשו: "כשהמשלוח מגיע, אני יכול לפתוח כל קרטון ולבדוק פריט פריט, לפני שזה נכנס למחסן." זה יקח לו יום או יומיים. הוא לא מבקש תוספת, ומוסיף: "ככה אפשר לראות אם יש בעיה בזמן שיש עדיין על מי לפנות."',
    choices: [
      { id: 'yes', kind: 'time', label: 'להסכים, ולתת לו את היומיים', later: 'הוא מתחיל ביום שהסחורה מגיעה. בבדיקה כזאת מוצאים בעיות מוקדם, ואפשר לפנות לספק עם רשימה.', effects: [{ time: 1 }, { flag: 'sp_worker' }] },
      { id: 'sample', kind: 'check', label: 'לבקש לבדוק רק מדגם', later: 'כל חמישי קרטון. בדיקה קצרה, ופחות מגלה.', effects: [{ flag: 'sp_worker' }] },
      { id: 'no', kind: 'other', label: 'להגיד תודה, ולהכניס ישר למחסן', later: 'הוא מהנהן. הבעיות, אם יש, יתגלו כשמוכרים.', effects: [{ flag: 'sp_worker' }] },
    ], wait: 1, default: 'no' },

  // ---------------------------------------------------------------- the money moves
  { id: 'c10_euro_moves', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'היורו זז',
    when: { need: ['chapter>=10', 'sup:open', 'sup:rise', '!flag:sp_euro'] }, weight: 28, cast: [], amounts: {},
    context: 'חדשות הבוקר, בשורה אחת: היורו עלה מול השקל. בחשבון שלך שום דבר לא זז, וזה כל העניין: מה שכבר שולם נשאר כמו שהיה, ומה שעוד לא שולם, היתרה ליום המשלוח או החוב לספק, יעלה בשקלים יותר. אם משהו כבר קבוע בלוח, השער הקבוע הוא מה שמשלמים.',
    choices: [
      { id: 'look', kind: 'check', label: 'לפתוח את הלוח ולראות מה עוד פתוח', later: 'בכרטיס "הזמנות מספרד" רואים אילו הזמנות עם יתרה, ואיזה מהן קבועה. המספר עצמו לא כואב. הוא רק מספר.', effects: [{ time: 1 }, { flag: 'sp_euro' }] },
      { id: 'bank', kind: 'check', label: 'לשאול על קיבוע שער ליתרה שנשארה', later: 'שיחה קצרה. קיבוע נעשה בלוח, כל עוד היתרה לא שולמה, והוא עולה עמלה. ביום התשלום מקבלים או משלמים את ההפרש.', effects: [{ time: 1 }, { flag: 'sp_euro' }] },
      { id: 'wait', kind: 'other', label: 'להמשיך: זה זז לשני הכיוונים', later: 'זה אכן זז לשני הכיוונים. מי שמחכה משלם את מה שיהיה ביום התשלום.', effects: [{ flag: 'sp_euro' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c10_valencia_visit', kind: 'story', base: true, tone: 'good', feel: 'hope', title: 'ביקור במפעל בוולנסיה',
    when: { need: ['chapter>=10', 'flag:sp_email', '!flag:sp_visit', 'cash>=9000'], notWithin: { self: 10 } }, weight: 8, cast: [], amounts: { visit: 3600 },
    context: 'הספק מזמין לבקר במפעל: "לראות איך מייצרים, ולשבת עם הצוות שמארז." הטיסה, הלינה והיומיים שם עולים כסף, ובמפעל אפשר לראות בעיניים מה שלא רואים בתמונות: איך נראה הקו, איך סוגרים קרטון, ואם יש שם לוח שבו רשומים עיכובים.',
    choices: [
      { id: 'visit', kind: 'money', label: 'לנסוע ליומיים בוולנסיה', need: ['cash>=6000'], later: 'הנסיעה עולה {amt:visit}. במפעל רואים את הקו, את הקרטונים ואת הלוח של ההזמנות. הספק מראה בלי להתבייש גם את מה שלא מושלם.', effects: [{ time: 2 }, { sup: ['check'] }, { flag: 'sp_visit' }, { follow: { id: 'c10_visit_after', after: [1, 2] } }] },
      { id: 'video', kind: 'time', label: 'לבקש סיור בווידאו', later: 'שעה בווידאו, עם מצלמה שהולכת בין השורות. זה זול, ופחות מראה.', effects: [{ time: 1 }, { flag: 'sp_visit' }] },
      { id: 'skip', kind: 'other', label: 'לא בשלב הזה', later: 'ההזמנה לא פגה. הספק מבין.', effects: [{ flag: 'sp_visit' }] },
    ], wait: 2, default: 'skip' },
]);
