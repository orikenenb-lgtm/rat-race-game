// מסלול חיים — chapter 8 ("לקוח מעבר לים") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch4_base.js, ch7_base.js.
// The theme is one: a client in another country, who pays in another currency and later than you would like. The cards are the people and the moments around it — a first email, a video call,
// a sample that arrives broken, a client who asks for ninety days, a euro that drops (or rises), a fair in Athens, a bank clerk and a mentor who each explain a tool in plain words, the payment that
// is late — and the order itself is placed on the board (sim/export.js): a card never prints a price, a rate or a term, and never promises what an order will bring. A card can only ask the client for
// his record (`exp` effect `check`, story contract v1.6: ctx.xport). The client is a company and a normal business: no word about a country's people. The tools are told in plain words and none is "the" answer:
// an advance, a letter of credit and a fixed rate each cost something and each moves a risk to someone else; doing without them is also a choice, and the game shows what it cost later, not the card.
// Every card is gated by `chapter>=8`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty.
export const CH8_BASE = Object.freeze([
  // ---------------------------------------------------------------- the beginning
  { id: 'c8_first_email', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'מייל מאתונה',
    when: { need: ['chapter>=8', '!flag:xp_email'] }, weight: 40, cast: [], amounts: {},
    context: 'מייל באנגלית, ובשורת הנושא: "בקשת הצעת מחיר". חברה קטנה מאתונה כותבת שראו את המוצרים שלך באינטרנט ושהחברה מחפשת ספק קבוע. "נתחיל בהזמנה אחת ונראה." בסוף המייל, אחרי שורת נימוס, מחכה שאלה שלא תמיד שואלים במייל הראשון: "מה תנאי התשלום שלך?"',
    choices: [
      { id: 'reply', kind: 'check', label: 'לענות, ולשאול גם על תנאי תשלום', later: 'מייל קצר, בשתי שפות של "תודה". ההצעה של הלקוח תופיע בלוח, בכרטיס "הלקוח".', effects: [{ time: 1 }, { flag: 'xp_email' }, { follow: { id: 'c8_after_call', after: [1, 2] } }] },
      { id: 'refs', kind: 'check', label: 'לבקש קודם הפניות על החברה', later: 'שעה של בירורים. עכשיו ההיסטוריה של הלקוח כתובה בכרטיס שבלוח.', effects: [{ time: 1 }, { exp: ['check'] }, { flag: 'xp_email' }, { flag: 'xp_refs' }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את המייל למחר', later: 'המייל נשאר בתיבה. לקוחות לא תמיד מחכים.', effects: [] },
    ], wait: 1, default: 'later' },

  { id: 'c8_video_call', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'שיחת וידאו',
    when: { need: ['chapter>=8', 'flag:xp_email', '!flag:xp_call'] }, weight: 18, cast: [], amounts: {},
    context: 'המסך נדלק, ובצד השני יושב איש חביב עם כוס קפה. הוא מציג את החברה בשלוש דקות, ואז עובר לעניין: "אנחנו מקבלים סחורה ומשלמים תוך שישים יום, זה הנוהג אצלנו." הוא לא מתכוון ללחוץ, וגם לא מתכוון להתנצל. {g:אתה יכול|את יכולה} להסכים, לבקש משהו אחר, או לשאול.',
    choices: [
      { id: 'advance', kind: 'check', label: 'לבקש מקדמה לפני שהסחורה יוצאת', later: '"בסדר, נדבר על אחוז." מקדמה היא כסף שנשאר אצלך גם אם משהו משתנה אחרי המשלוח. את האחוז בוחרים בלוח.', effects: [{ time: 1 }, { flag: 'xp_call' }, { flag: 'xp_asked_adv' }] },
      { id: 'letter', kind: 'check', label: 'להציע מכתב אשראי מהבנק שלו', later: '"זה אפשרי, ויש לזה עלות." הבנק שלו מתחייב לשלם. העמלה נרשמת בהזמנה, והבחירה נעשית בלוח.', effects: [{ time: 1 }, { flag: 'xp_call' }, { flag: 'xp_asked_lc' }] },
      { id: 'listen', kind: 'other', label: 'להקשיב, ולחשב אחרי השיחה', later: 'הלקוח מחכה למייל. את המספרים שלך ושלו אפשר לראות בלוח לפני שעונים.', effects: [{ flag: 'xp_call' }] },
    ], wait: 1, default: 'listen' },

  { id: 'c8_damaged_sample', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'דוגמה שהגיעה שבורה',
    when: { need: ['chapter>=8', 'flag:xp_email', '!flag:xp_sample'] }, weight: 12, cast: [], amounts: { sample: 900 },
    context: 'תמונה במייל: קופסה פתוחה על שולחן באתונה, ובתוכה שלושה מוצרים שבורים. "הדוגמה הגיעה כך," כתוב מתחת, בלי כעס. חברת השילוח אומרת שהאריזה הייתה רגילה. ברור שמישהו צריך לספוג את זה, ועוד לא ברור מי.',
    choices: [
      { id: 'sample', kind: 'money', label: 'לשלוח דוגמה חדשה, באריזה חזקה יותר', need: ['cash>=1200'], later: 'הדוגמה החדשה והמשלוח שלה עולים {amt:sample}. לפעמים זו העלות של להתחיל לעבוד עם מישהו.', effects: [{ time: 1 }, { flag: 'xp_sample' }, { follow: { id: 'c8_sample_again', after: [1, 1] } }] },
      { id: 'claim', kind: 'check', label: 'לפתוח תביעה מול חברת השילוח', later: 'טפסים, תמונות ושבועיים של המתנה. הלקוח מקבל תשובה כנה: זה בטיפול.', effects: [{ time: 1 }, { flag: 'xp_sample' }, { flag: 'xp_claim' }, { follow: { id: 'c8_sample_again', after: [1, 1] } }] },
      { id: 'photos', kind: 'other', label: 'להציע לו להמשיך עם התמונות בלבד', later: 'הלקוח מבין, ומתעניין קצת פחות. מה שיש לו הוא מה שמופיע בתמונות.', effects: [{ flag: 'xp_sample' }] },
    ], wait: 1, default: 'photos' },

  { id: 'c8_ninety_days', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'בקשה לתשעים יום',
    when: { need: ['chapter>=8', 'exp:ninety', '!exp:open', '!flag:xp_ninety'], notWithin: { self: 6 } }, weight: 16, cast: [], amounts: {},
    context: 'הלקוח כותב שוב, בנימוס הרגיל: "הכמות שביקשנו גדולה, ובגלל זה נשמח לתשעים יום מהמסירה. אצלנו זה מקובל, ואנחנו משלמים בסוף." מעבר לזה אין בדבריו הבטחה. בלוח, ליד ההצעה, אפשר לראות מה כל נוסח של תנאים עושה לכסף שמחכה בדרך.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לפתוח את הלוח ולהשוות את שלושת הנוסחים', later: 'שעה של חישובים. הנוסח הארוך משלם יותר על ההזמנה, ומחכה לכסף יותר זמן.', effects: [{ time: 1 }, { flag: 'xp_ninety' }] },
      { id: 'sixty', kind: 'other', label: 'להציע שישים יום, במקדמה קטנה', later: '"נחשוב על זה." ההצעה שלך נכנסת לדף, ולא כל לקוח אומר כן.', effects: [{ flag: 'xp_ninety' }, { flag: 'xp_counter' }] },
      { id: 'yes', kind: 'other', label: 'להסכים לתנאים שהוצעו', later: 'הוא מודה במייל קצר. את המחיר של זה רואים בלוח, לא במייל.', effects: [{ flag: 'xp_ninety' }] },
    ], wait: 1, default: 'numbers' },

  // ---------------------------------------------------------------- the money moves
  { id: 'c8_euro_drops', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'היורו ירד',
    when: { need: ['chapter>=8', 'exp:open', 'exp:drop', '!flag:xp_drop'] }, weight: 30, cast: [], amounts: {},
    context: 'חדשות הבוקר, בשורה אחת: היורו ירד מול השקל. בחשבון שלך שום דבר לא זז, וזה כל העניין: ההזמנה שמחכה לתשלום כתובה באירו, ובשקלים היא שווה היום קצת פחות ממה שהייתה שווה כשחתמת. זה יכול להתהפך, ויכול להמשיך.',
    choices: [
      { id: 'look', kind: 'check', label: 'לפתוח את הלוח ולראות כמה זה חשוף', later: 'בכרטיס "מה חייבים לך" רואים כמה היורו שווה היום, וכמה שקלים זה. המספר עצמו לא כואב. הוא רק מספר.', effects: [{ time: 1 }, { flag: 'xp_drop' }] },
      { id: 'bank', kind: 'check', label: 'לשאול את הבנק על קיבוע שער', later: 'שיחה קצרה. קיבוע נעשה בלוח, כל עוד התשלום לא הגיע, והוא עולה עמלה.', effects: [{ time: 1 }, { flag: 'xp_drop' }, { flag: 'xp_bank' }] },
      { id: 'wait', kind: 'other', label: 'לחכות: זה זז לשני הכיוונים', later: 'זה אכן זז לשני הכיוונים. מי שמחכה מקבל את מה שיהיה ביום התשלום.', effects: [{ flag: 'xp_drop' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c8_euro_rises', kind: 'story', base: true, tone: 'neutral', feel: 'relief', title: 'היורו עלה',
    when: { need: ['chapter>=8', 'exp:open', 'exp:rise', '!flag:xp_rise'] }, weight: 28, cast: [], amounts: {},
    context: 'היורו עלה מול השקל, וההזמנה שמחכה לתשלום שווה היום יותר שקלים ממה שחשבת. זה נעים, ואין בזה שום דבר שאפשר לשים בכיס: הכסף עוד לא כאן. מי שקיבע שער לא נהנה מהעלייה, ומי שלא קיבע לא מוגן מהירידה הבאה.',
    choices: [
      { id: 'note', kind: 'check', label: 'לרשום בצד כמה זה היה ביום שחתמת', later: 'שורה אחת בדף: שער של יום החתימה, שער של היום. כך רואים בדיוק מה השער עשה ומה עשה הלקוח.', effects: [{ time: 1 }, { flag: 'xp_rise' }] },
      { id: 'lock', kind: 'check', label: 'לבדוק בלוח קיבוע שער לאחר העלייה', later: 'קיבוע ביום כזה נועל את השער של היום. אין כאן הבטחה שהוא ישאר גבוה.', effects: [{ time: 1 }, { flag: 'xp_rise' }, { flag: 'xp_bank' }] },
      { id: 'enjoy', kind: 'other', label: 'להמשיך הלאה, הכסף עוד לא כאן', later: 'ככה גם נכון להסתכל על זה.', effects: [{ flag: 'xp_rise' }] },
    ], wait: 1, default: 'enjoy' },

  { id: 'c8_trade_fair', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'תערוכה באתונה',
    when: { need: ['chapter>=8', 'flag:xp_email', '!flag:xp_fair', 'cash>=9000'], notWithin: { self: 10 } }, weight: 9, cast: [], amounts: { fair: 4200 },
    context: 'הזמנה לתערוכת סחר באתונה, בסוף החודש. דוכן קטן, שלושה ימים, וסיכוי לפגוש אנשים שלא כותבים מיילים. הלקוח הנוכחי מציע להיפגש שם על קפה. מי שנוסע משלם טיסה, מלון ודוכן, ולא יודע מראש מי יעבור ליד.',
    choices: [
      { id: 'fair', kind: 'money', label: 'לנסוע, עם דוכן קטן', need: ['cash>=6000'], later: 'הנסיעה והדוכן עולים {amt:fair}. שלושה ימים של שיחות, וכרטיסי ביקור שאפשר לעבור עליהם אחר כך.', effects: [{ time: 2 }, { flag: 'xp_fair' }, { exp: ['check'] }, { follow: { id: 'c8_fair_after', after: [1, 2] } }] },
      { id: 'visit', kind: 'time', label: 'לנסוע רק כמבקר, בלי דוכן', later: 'יומיים של הליכה בין דוכנים. זול יותר, ומפגש אחד אמיתי עם הלקוח.', effects: [{ time: 2 }, { flag: 'xp_fair' }, { exp: ['check'] }] },
      { id: 'skip', kind: 'other', label: 'לא השנה', later: 'התערוכה תהיה גם בשנה הבאה. הלקוח יבין.', effects: [{ flag: 'xp_fair' }] },
    ], wait: 2, default: 'skip' },

  { id: 'c8_bank_forward', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'דף אחד בבנק',
    when: { need: ['chapter>=8', 'exp:open', '!flag:xp_bank_page'] }, weight: 12, cast: [], amounts: {},
    context: 'בבנק היועץ מציג דף אחד: "קיבוע שער" הוא התחייבות. מסכימים היום על שער ליתרה שהלקוח עוד חייב, ויש עמלה. ביום התשלום מקבלים את השער שנקבע, ואם היורו ירד, זה בדיוק מה שהיה חסר. אם היורו עלה, ההפרש הולך לבנק. ואם הלקוח לא שילם? ההתחייבות נשארת, וההפרש מוסדר בכל זאת.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול מה קורה אם הלקוח לא משלם', later: 'הסבר של חמש דקות עם דוגמה במספרים. מי שמקבע מחליף חשיפה אחת באחרת, ויודע מה היא.', effects: [{ time: 1 }, { flag: 'xp_bank_page' }, { flag: 'xp_bank' }] },
      { id: 'paper', kind: 'check', label: 'לבקש את ההצעה בכתב ולהמשיך הביתה', later: 'דף של עמוד אחד. המספרים שלו זהים לאלה שבלוח.', effects: [{ time: 1 }, { flag: 'xp_bank_page' }] },
      { id: 'no', kind: 'other', label: 'להגיד תודה ולא לקבע', later: 'בלי קיבוע, השער של יום התשלום הוא השער שלך. זו החלטה כמו כל החלטה.', effects: [{ flag: 'xp_bank_page' }] },
    ], wait: 1, default: 'no' },

  { id: 'c8_shipping', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ים או אוויר',
    when: { need: ['chapter>=8', '!exp:open', 'flag:xp_call', '!flag:xp_ship'] }, weight: 10, cast: [], amounts: {},
    context: 'סוכן השילוח שולח הצעה בשני עמודים. בים: שלושה שבועות וחצי, זול. באוויר: שבוע, ויקר בהרבה. "הלקוח לא ביקש מועד," כותב הסוכן. "אבל מי שמחכה לסחורה מחכה גם לחשבונית, והזמן של התשלום מתחיל מהמסירה."',
    choices: [
      { id: 'compare', kind: 'check', label: 'להשוות בלוח, בשני המסלולים', later: 'שורה אחת בכל הזמנה: עלות השילוח והימים בדרך. המסלול נבחר לפי ההזמנה עצמה.', effects: [{ time: 1 }, { flag: 'xp_ship' }] },
      { id: 'sea', kind: 'other', label: 'להשאיר על ים, כמו תמיד', later: 'זול, ואיטי. הלקוח לא התלונן.', effects: [{ flag: 'xp_ship' }] },
      { id: 'ask', kind: 'check', label: 'לשאול את הלקוח מה דחוף לו', later: 'מייל קצר, ותשובה קצרה: "אין לחץ." לפעמים זו כל התשובה.', effects: [{ time: 1 }, { flag: 'xp_ship' }] },
    ], wait: 1, default: 'sea' },

  // ---------------------------------------------------------------- the people around it
  { id: 'c8_mentor_currency', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'מטבע, בדף אחד',
    when: { need: ['chapter>=8', 'present:mentor', 'rel:mentor>=1', 'flag:xp_email', '!flag:xp_mentor'] }, weight: 12, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מציץ|מציצה} בהזמנה ומחייך בזווית הפה. "המחיר כתוב ביורו, החשבון שלך בשקלים, והיום שבו הכסף מגיע רחוק מהיום שבו חתמת. שלושה דברים זזים שלא בידיים שלך: הלקוח, השער, והזמן." אין בקול שלו שום המלצה. "{g.mentor:אני שואל|אני שואלת}: מה {g:תעשה|תעשי} אם היורו ירד בחמישה אחוזים, והלקוח יאחר בחודש?"',
    choices: [
      { id: 'calc', kind: 'check', label: 'לחשב ביחד כמה אפשר להפסיד', later: 'שעה של דף ועט. התשובה קטנה מהפחד, וגדולה מהאפס. הכרטיס "מה חייבים לך" מראה אותה בכל חודש.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'xp_mentor' }] },
      { id: 'tools', kind: 'check', label: 'לשאול איך מורידים סיכון, ומה זה עולה', later: '{name:mentor} {g.mentor:מונה|מונה} שלושה כלים: מקדמה, מכתב אשראי, קיבוע שער. "לכל אחד מחיר, ולכל אחד מישהו אחר שלוקח את הסיכון."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'xp_mentor' }, { flag: 'xp_bank' }] },
      { id: 'own', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהן|מהנהנת}. "בסדר. אני כאן אם יהיה צורך."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'xp_mentor' }] },
    ], wait: 1, default: 'own' },

  { id: 'c8_partner_view', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'לקוח אחד, וכל הכסף',
    when: { need: ['chapter>=8', 'present:partner', 'exp:open', '!flag:xp_partner'] }, weight: 9, cast: ['partner'],
    context: '{name:partner} {g.partner:מדפדף|מדפדפת} בדף ההזמנה ושואל בלי הקדמה: "כמה מהכסף של החודשים הקרובים תלוי בלקוח אחד שיושב באתונה?" זו לא האשמה. זו שאלה ששותפים שואלים, ויש לה תשובה במספרים, בכרטיס "מה חייבים לך".',
    choices: [
      { id: 'show', kind: 'check', label: 'להראות לו את הכרטיס ולדבר על זה', later: 'עשר דקות על שני מספרים: כמה מחכה לתשלום, וכמה היה נשאר אם לא יגיע. {name:partner} {g.partner:רושם|רושמת} משהו בצד.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'worked_together'] }, { flag: 'xp_partner' }] },
      { id: 'know', kind: 'other', label: 'להגיד שזה מטופל, ולא להרחיב', later: 'הוא מחכה לעוד משפט, ולא מקבל. זה לא הדבר הגרוע ביותר, אבל נשאר.', effects: [{ mem: ['partner', 'declined'] }, { flag: 'xp_partner' }] },
    ], wait: 1, default: 'know' },

  // ---------------------------------------------------------------- the payment
  { id: 'c8_late_payment', kind: 'story', base: true, tone: 'hard', feel: 'doubt', title: 'התשלום לא הגיע',
    when: { need: ['chapter>=8', 'exp:late', '!flag:xp_late'] }, weight: 40, cast: [], amounts: {},
    context: 'יום התשלום עבר, והחשבון שלך לא זז. במייל מהלקוח, שעה אחר כך, שורה אחת: "התשלום בדרך, יש עיכוב אצלנו בהעברה." אין כאן שקר ואין כאן הוכחה. מה שברור הוא שכסף שנכתב בדף עוד לא נמצא בחשבון, ושלפעמים הכסף מגיע, ולפעמים לא.',
    choices: [
      { id: 'remind', kind: 'check', label: 'לשלוח תזכורת נעימה עם מספר חשבונית', later: 'מייל של חמש שורות, בלי לחץ ובלי לשכוח את המספר. זה בדיוק מה שעושים.', effects: [{ time: 1 }, { flag: 'xp_late' }, { follow: { id: 'c8_late_after', after: [1, 2] } }, { follow: { id: 'c8_unpaid_talk', after: [3, 4] } }] },
      { id: 'call', kind: 'time', label: 'להרים טלפון, ולשאול מתי באמת', later: 'שיחה קצרה, בטון רגוע. יש אנשים שעונים לטלפון ולא למייל.', effects: [{ time: 1 }, { flag: 'xp_late' }, { follow: { id: 'c8_late_after', after: [1, 2] } }, { follow: { id: 'c8_unpaid_talk', after: [3, 4] } }] },
      { id: 'wait', kind: 'other', label: 'לחכות עוד שבוע לפני שמתקשרים', later: 'שבוע נוסף. לפעמים זה מספיק, ולפעמים לא.', effects: [{ flag: 'xp_late' }, { follow: { id: 'c8_late_after', after: [1, 2] } }, { follow: { id: 'c8_unpaid_talk', after: [3, 4] } }] },
    ], wait: 1, default: 'wait' },

  { id: 'c8_second_order', kind: 'story', base: true, tone: 'good', feel: 'pride', title: 'הוא רוצה עוד',
    when: { need: ['chapter>=8', 'exp:paid', '!flag:xp_second'] }, weight: 22, cast: [], amounts: {},
    context: 'ההזמנה הראשונה שולמה במלואה, והלקוח כותב: "היינו מרוצים. אנחנו רוצים לחדש, בכמות כפולה." ואחר כך, בנימוס, ממשיך: "אפשר לדבר שוב על תנאי התשלום?" הלקוח ביקש לדבר, לא תבע.',
    choices: [
      { id: 'same', kind: 'check', label: 'לשמור על אותם תנאים, ולהגיד תודה', later: 'מה שעבד בפעם הראשונה לא מתחיל מחדש. ההצעה החדשה מחכה בלוח.', effects: [{ time: 1 }, { flag: 'xp_second' }] },
      { id: 'talk', kind: 'check', label: 'לדבר על תנאים, ולהציע שני נוסחים', later: 'שיחה ארוכה. הלקוח בוחר נוסח אחד, ומבקש ללמוד עוד על השני.', effects: [{ time: 1 }, { flag: 'xp_second' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שהתשובה תגיע בשבוע הבא', later: 'לקוח טוב מחכה שבוע. לא עוד הרבה.', effects: [{ flag: 'xp_second' }] },
    ], wait: 1, default: 'later' },

  { id: 'c8_customs_form', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'טופס שמבקשים בנמל',
    when: { need: ['chapter>=8', 'exp:prod', '!flag:xp_forms'] }, weight: 14, cast: [], amounts: {},
    context: 'סוכן השילוח מבקש טופס שמגדיר מה יש בקופסאות ומה שווה כל פריט. "אם כותבים בטופס פחות, משלמים פחות מס, ואם פותחים קופסה ורואים, זה יוצא רע לכולם." הסוכן מחכה לתשובה בנימה של מי שכבר ראה הכול.',
    choices: [
      { id: 'honest', kind: 'check', label: 'למלא לפי החשבונית, שורה אחר שורה', later: 'חצי שעה. הטופס זהה לחשבונית, ומה שרשום בו הוא מה שמגיע.', effects: [{ time: 1 }, { flag: 'xp_forms' }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה בדיוק מס וממה הוא מחושב', later: 'הסוכן מצייר שלוש שורות בדף. מס יבוא נקבע בצד של הלקוח, וגם הוא מתכנן לפיו.', effects: [{ time: 1 }, { flag: 'xp_forms' }] },
      { id: 'agent', kind: 'other', label: 'להשאיר לסוכן למלא, ולחתום', later: 'לחתום זה לא פחות מלמלא. מה שנכתב שם הוא על שמך.', effects: [{ flag: 'xp_forms' }] },
    ], wait: 1, default: 'agent' },
]);
