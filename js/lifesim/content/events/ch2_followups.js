// מסלול חיים — chapter 2 follow-ups. DATA ONLY. A follow-up is never drawn from the pool: a choice schedules it
// ({follow: …}) and the engine keeps with it the event and the choice that created it (see ch1_followups.js).
// `bill: true` — a card that is a debt falling due: it has no free way out, and what cannot be paid becomes
// "חשבון שלא שולם" through the simulation's own rule.
export const CH2_FOLLOWUPS = Object.freeze([
  // ---------------------------------------------------------------- the contract
  { id: 'c2_contract_clause', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'הסעיף על השעות הנוספות', cast: ['employer'], amounts: { fix: 380 },
    context: 'חודש עמוס במיוחד. בתלוש, השעות הנוספות מופיעות אחרת ממה שחשבת.',
    variants: [
      { id: 'read', need: ['flag:contract_read'], context: 'ידעת איפה לחפש: בחוזה כתוב שהן משולמות רק אחרי אישור מראש, בכתב. את האישור הזה לא ביקשת החודש.' },
      { id: 'blind', need: ['!flag:contract_read'], context: 'בחוזה, מתברר, כתוב שהן משולמות רק אחרי אישור מראש, בכתב. זה הסעיף שמעליו חתמת באותו יום.' },
    ],
    choices: [
      { id: 'talk', kind: 'check', label: 'לגשת ל{name:employer} עם התלוש ועם הסעיף, ולבקש לסדר את זה מעכשיו', later: 'אולי יתוקן גם החודש הזה, אולי רק מהבא.',
        effects: [{ if: ['variant:read'], in: ['extra', 'fix', 'תיקון תשלום על שעות נוספות'] }, { trust: ['employer', 1] }, { mem: ['employer', 'asked_goal'] }, { flag: 'asks_in_writing' }] },
      { id: 'note', kind: 'other', label: 'לא לפתוח את זה. מהיום מבקשים אישור בכתב לפני כל שעה נוספת', effects: [{ flag: 'asks_in_writing' }] },
      { id: 'swallow', kind: 'decline', label: 'לוותר. זה לא שווה עימות', later: 'שקט עכשיו. הסעיף נשאר בחוזה גם בחודש העמוס הבא.', effects: [{ energy: -1 }, { mem: ['employer', 'swallowed'] }] },
    ], wait: 1, default: 'note' },

  { id: 'c2_trial_result', kind: 'follow-up', tone: 'neutral', feel: 'pride', title: 'סוף חודש הניסיון', cast: ['employer'],
    context: '{name:employer} {g.employer:סוגר|סוגרת} איתך את חודש הניסיון.',
    variants: [
      { id: 'grant', w: 3, amounts: { grant: 900 }, context: '"עבדת טוב. תפקיד קבוע אין לי לתת השנה: התקציב סגור. מענק חד־פעמי יש, {amt:grant}. ואם ייפתח תקן, השם שלך ראשון ברשימה."' },
      { id: 'thanks', w: 2, amounts: { grant: 0 }, context: '"עבדת טוב, ואני {g.employer:אומר|אומרת} את זה ביושר: כרגע אין לי מה להציע מעבר לתודה. לא רציתי שזה יגיע אליך ממישהו אחר."' },
    ],
    choices: [
      { id: 'again', kind: 'other', label: 'להודות, ולבקש לשבת שוב בעוד חצי שנה',
        effects: [{ if: ['variant:grant'], in: ['extra', 'grant', 'מענק אחרי חודש ניסיון'] }, { trust: ['employer', 1] }, { mem: ['employer', 'asked_goal'] }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה חסר, כדי שבפעם הבאה התשובה תהיה אחרת',
        effects: [{ if: ['variant:grant'], in: ['extra', 'grant', 'מענק אחרי חודש ניסיון'] }, { rel: ['employer', 1] }, { mem: ['employer', 'learning'] }] },
      { id: 'look', kind: 'other', label: 'להודות, ולהתחיל לבדוק בשקט מה מציעים במקומות אחרים',
        effects: [{ if: ['variant:grant'], in: ['extra', 'grant', 'מענק אחרי חודש ניסיון'] }, { flag: 'looking_around' }] },
    ], wait: 1, default: 'again' },

  { id: 'c2_raise_answer', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'התשובה על השכר', cast: ['employer'],
    context: 'התשובה של {name:employer} הגיעה.',
    variants: [
      { id: 'py', need: ['chose:c2_raise_talk=prep'], w: 3, amounts: { grant: 800 }, context: '{g.employer:הוא קרא|היא קראה} את הדף פעמיים. "העלאה קבועה אני לא {g.employer:יכול|יכולה} לתת באמצע שנה. מענק על השנה הזאת כן: {amt:grant}. ובינואר מדברים שוב, עם הדף הזה ביד."' },
      { id: 'pn', need: ['chose:c2_raise_talk=prep'], w: 2, amounts: { grant: 0 }, context: '{g.employer:הוא קרא|היא קראה} את הדף. "הכול נכון, ואין לי תקציב. אני לא {g.employer:אומר|אומרת} לא. אני {g.employer:אומר|אומרת} לא עכשיו."' },
      { id: 'ay', need: ['chose:c2_raise_talk=ask'], w: 2, amounts: { grant: 400 }, context: '"באמצע משמרת? טוב. מענק קטן אני {g.employer:יכול|יכולה}: {amt:grant}. על השאר נדבר כשיהיה לי שקט."' },
      { id: 'an', need: ['chose:c2_raise_talk=ask'], w: 3, amounts: { grant: 0 }, context: '"לא עכשיו. נחזור לזה בסוף הרבעון." סוף הרבעון הוא גם הזמן שבו כולם מבקשים.' },
    ],
    choices: [
      { id: 'thanks', kind: 'other', label: 'להודות, ולרשום ביומן את התאריך שנקבע',
        effects: [{ if: ['variant:py,ay'], in: ['extra', 'grant', 'מענק שנתי'] }, { trust: ['employer', 1] }, { flag: 'raise_followup' }] },
      { id: 'market', kind: 'check', label: 'להודות, ולבדוק מה משלמים על התפקיד שלך במקומות אחרים (בלוק זמן)', later: 'אולי יתברר שהשכר שלך הוגן. אולי לא.',
        effects: [{ if: ['variant:py,ay'], in: ['extra', 'grant', 'מענק שנתי'] }, { time: 1 }, { flag: 'knows_worth' }] },
    ], wait: 1, default: 'thanks' },

  // ---------------------------------------------------------------- the flat
  { id: 'c2_flat_numbers', kind: 'follow-up', tone: 'good', feel: 'humour', title: 'המספר שבמודעה', cast: ['friend'], about: ['family'], amounts: { cake: 60 },
    context: '{name:friend} {g.friend:חתם|חתמה} בסוף על הדירה, עם שותף מהעבודה. אחרי חודשיים הגיע החשבון האמיתי: שכירות, ארנונה, ועד בית, חשמל, מים, אינטרנט. "המודעה אמרה מספר אחד. החיים אמרו מספר אחר, גבוה ברבע."',
    variants: [
      { id: 'numbers', need: ['chose:c2_flat_viewing=numbers'], context: '"זה היה כתוב בטבלה שלך, מראש. שמרתי אותה."' },
      { id: 'went', need: ['chose:c2_flat_viewing=go'], context: '"טוב שראית אותה איתי. לפחות אחד מאיתנו שם לב לרטיבות בתקרה."' },
    ],
    choices: [
      { id: 'keep', kind: 'other', label: 'לבקש את רשימת ההוצאות, ולשמור אותה ליום שבו החוזה יהיה שלך', effects: [{ flag: 'knows_flat_cost' }, { trust: ['friend', 1] }] },
      { id: 'help', kind: 'time', label: 'לעבור יחד על החשבונות, ולחפש מה אפשר להוזיל (בלוק זמן)', effects: [{ time: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'helped_time'] }] },
      { id: 'friday', kind: 'money', label: 'להזמין את {name:friend} לארוחת שישי אצל ההורים שלך, ולהביא עוגה ({amt:cake})',
        effects: [{ out: ['social', 'cake', 'עוגה לארוחת שישי'] }, { rel: ['friend', 1] }, { rel: ['family', 1] }] },
    ], wait: 1, default: 'keep' },

  { id: 'c2_machine_breaks', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'המכונה המשומשת', cast: [], about: ['family'], amounts: { repair: 280 },
    when: { need: ['housing:rent'] },
    context: 'המכונה המשומשת עבדה יפה. עד הבוקר. הטכנאי, בטלפון: "ביקור ותיקון, {amt:repair}. כמה זה יחזיק אחר כך, אני לא מתחייב."',
    choices: [
      { id: 'fix', kind: 'money', label: 'להזמין את הטכנאי ({amt:repair})', later: 'יחד עם מחיר המכונה זה עדיין פחות מחדשה. בינתיים.', effects: [{ out: ['home', 'repair', 'תיקון מכונת הכביסה'] }] },
      { id: 'self', kind: 'time', label: 'לנסות לתקן לבד, לפי סרטון (בלוק זמן)', later: 'אולי זה רק פילטר סתום. אולי זו רצפה רטובה.', effects: [{ time: 1 }, { energy: -1 }, { flag: 'fixed_self' }] },
      { id: 'home', kind: 'other', label: 'לוותר על המכונה, ולכבס אצל ההורים בינתיים', effects: [{ flag: 'laundry_home' }, { mem: ['family', 'favour'] }] },
    ], wait: 1, default: 'home' },

  { id: 'c2_machine_rest', kind: 'follow-up', bill: true, tone: 'neutral', feel: 'doubt', title: 'יתרת התשלומים', cast: [], amounts: { rest: 1640, half: 820, total: 2140, fee: 240 },
    when: { need: ['flag:owes_machine'] },
    context: 'הגיע החיוב על יתרת המכונה: {amt:rest}. יחד עם התשלום הראשון זה {amt:total}: {amt:fee} יותר מהמחיר בתשלום אחד.',
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם את היתרה ({amt:rest})', effects: [{ out: ['home', 'rest', 'מכונת כביסה: יתרת התשלומים'] }, { unflag: 'owes_machine' }] },
      { id: 'split', kind: 'money', label: 'לשלם חצי עכשיו ({amt:half}), ולדחות את השאר בחודש', later: 'על הדחייה מוסיפים דמי טיפול. החצי השני יהיה גדול מהראשון.',
        effects: [{ out: ['home', 'half', 'מכונת כביסה: חצי מהיתרה'] }, { follow: { id: 'c2_machine_last', after: [1, 1] } }] },
      { id: 'return', kind: 'other', label: 'להחזיר את המכונה לחנות, ולוותר על מה שכבר שולם', later: 'אין יותר חוב, אין מכונה, והתשלום הראשון לא חוזר.',
        effects: [{ unflag: 'owes_machine' }, { flag: 'laundry_home' }] },
    ], wait: 0, default: 'pay' },

  { id: 'c2_machine_last', kind: 'follow-up', bill: true, tone: 'neutral', feel: 'doubt', title: 'החצי השני', cast: [], amounts: { last: 900 },
    when: { need: ['flag:owes_machine'] },
    context: 'החצי השני של המכונה, ואיתו דמי הדחייה: {amt:last}.',
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם ולסגור ({amt:last})', effects: [{ out: ['home', 'last', 'מכונת כביסה: תשלום אחרון'] }, { unflag: 'owes_machine' }] },
      { id: 'return', kind: 'other', label: 'להחזיר את המכונה לחנות, ולוותר על כל מה ששולם', later: 'אין יותר חוב, ואין מכונה.',
        effects: [{ unflag: 'owes_machine' }, { flag: 'laundry_home' }] },
    ], wait: 0, default: 'pay' },

  { id: 'c2_bill_switched', kind: 'follow-up', tone: 'good', feel: 'pride', title: 'חשבון על המקרר', cast: ['family'], amounts: { saved: 90 },
    context: 'שעתיים בטלפון מול חברת התקשורת, כולל מוזיקת ההמתנה. החשבון של הבית ירד ב{amt:saved} בחודש. {name:family} {g.family:מדביק|מדביקה} את החשבון החדש על המקרר, כמו תעודה.',
    choices: [
      { id: 'title', kind: 'other', label: 'לקבל את התואר "שר האוצר של הבית", בצניעות', effects: [{ rel: ['family', 1] }, { mem: ['family', 'home_deal'] }] },
      { id: 'teach', kind: 'time', label: 'להראות ל{name:family} איך עושים את זה, לקראת החשבון הבא (בלוק זמן)', effects: [{ time: 1 }, { trust: ['family', 1] }, { mem: ['family', 'home_deal'] }] },
    ], wait: 1, default: 'title' },

  // ---------------------------------------------------------------- the guarantee
  { id: 'c2_guarantee_called', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'טלפון מבעל הדירה', cast: ['friend'], about: ['mentor'],
    when: { need: ['flag:guarantor'] },
    context: 'טלפון מבעל הדירה של {name:friend}: שני חודשים לא שולמו. "החתימה שלך על הערבות. אני מעדיף לסגור את זה יפה." {name:friend} לא עונה לטלפון מאתמול.',
    variants: [
      { id: 'capped', need: ['flag:guarantee_capped'], amounts: { due: 1800 }, context: 'בכתב הערבות שלך יש תקרה: {amt:due}, לא יותר.' },
      { id: 'open', need: ['!flag:guarantee_capped'], amounts: { due: 3600 }, context: 'בכתב הערבות אין תקרה. הוא מבקש את שני החודשים: {amt:due}.' },
    ],
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם {amt:due}, ולדבר עם {name:friend} אחר כך', later: 'הכסף יוצא היום. אם ומתי יחזור, תלוי ב{name:friend}.',
        effects: [{ lend: ['friend', 'due', 'תשלום ערבות על הדירה של {name:friend}'] }, { mem: ['friend', 'covered'] }, { follow: { id: 'c2_guarantee_after', after: [1, 3] } }] },
      { id: 'find', kind: 'time', label: 'קודם למצוא את {name:friend}, פנים אל פנים (בלוק זמן)', later: 'בעל הדירה לא יחכה הרבה. אבל הוא יחכה שבוע.',
        effects: [{ time: 1 }, { mem: ['friend', 'talked'] }, { follow: { id: 'c2_guarantee_after', after: [1, 2] } }] },
      { id: 'mentor', kind: 'check', label: 'לשאול את {name:mentor} מה ערב חייב ומה לא, לפני שמשלמים שקל', need: ['present:mentor'],
        effects: [{ trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { follow: { id: 'c2_guarantee_after', after: [1, 2] } }] },
    ], wait: 1, default: 'find' },

  { id: 'c2_guarantee_after', kind: 'follow-up', tone: 'neutral', feel: 'reconciliation', title: 'מה שלא סופר', cast: ['friend'], rates: { third: 3400 },
    context: '{name:friend} {g.friend:יושב|יושבת} מולך, בלי הטלפון ביד.',
    variants: [
      { id: 'covered', need: ['lent:friend>=1'], context: '"פיטרו אותי לפני שלושה חודשים, ולא סיפרתי לאף אחד. את החוב שלי שילמת מהכיס שלך, ואני {g.friend:יודע|יודעת} בדיוק כמה."' },
      { id: 'open', need: ['!lent:friend>=1'], context: '"פיטרו אותי לפני שלושה חודשים, ולא סיפרתי לאף אחד. מצאתי עבודה, ואת החוב לבעל הדירה אני {g.friend:סוגר|סוגרת} בעצמי, בשלושה תשלומים. הטלפון ההוא לא היה צריך להגיע אליך."' },
    ],
    choices: [
      { id: 'plan', kind: 'check', label: 'לסכם החזר בתשלומים, בכתב, ולקבל את הראשון היום', need: ['variant:covered'], later: 'תשלום ראשון ביד. על השאר יש עכשיו דף חתום, לא הבטחה.',
        effects: [{ repay: ['friend', 'third', 'החזר ראשון מ{name:friend} על הערבות'] }, { flag: 'loans_in_writing' }, { trust: ['friend', 1] }, { mem: ['friend', 'reconciled'] }, { follow: { id: 'c2_guarantee_paid', after: [2, 4] } }] },
      { id: 'forgive', kind: 'other', label: 'לוותר על הכסף, ולהגיד את זה בקול', need: ['variant:covered'], later: 'הכסף לא יחזור. {name:friend} לא {g.friend:ישכח|תשכח} את זה.',
        effects: [{ writeoff: 'friend' }, { rel: ['friend', 1] }, { mem: ['friend', 'forgave'] }] },
      { id: 'good', kind: 'other', label: 'לומר שטוב שזה נאמר, גם אם באיחור', need: ['variant:open'], effects: [{ trust: ['friend', 1] }, { mem: ['friend', 'reconciled'] }] },
      { id: 'release', kind: 'check', label: 'לבקש לרדת מהערבות בחידוש החוזה', need: ['variant:open'], effects: [{ unflag: 'guarantor' }, { mem: ['friend', 'asked_release'] }] },
      { id: 'hurt', kind: 'decline', label: 'לומר שהשתיקה פגעה יותר מהטלפון', need: ['variant:open'], effects: [{ trust: ['friend', -1] }, { mem: ['friend', 'hurt'] }] },
    ], wait: 1, default: 'plan' },

  { id: 'c2_guarantee_paid', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'וי ליד כל שורה', cast: ['friend'], rates: { all: 10000 },
    when: { need: ['lent:friend>=1'] },
    context: '{name:friend} {g.friend:מעביר|מעבירה} את התשלום האחרון, עם צילום של ההסכם שכתבתם: וי ליד כל שורה.',
    choices: [
      { id: 'ok', kind: 'other', label: 'לקבל, ולסגור את העניין', effects: [{ repay: ['friend', 'all', 'החזר אחרון מ{name:friend} על הערבות'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
      { id: 'release', kind: 'check', label: 'לקבל, ולבקש לרדת מהערבות בחידוש החוזה', effects: [{ repay: ['friend', 'all', 'החזר אחרון מ{name:friend} על הערבות'] }, { unflag: 'guarantor' }, { mem: ['friend', 'repaid'] }] },
    ], wait: 0, default: 'ok' },

  { id: 'c2_guarantee_quiet', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'שקית מהמאפייה', cast: ['friend'],
    when: { need: ['flag:guarantor'] },
    context: 'שנה עברה. החוזה של {name:friend} חודש, ואף אחד לא התקשר אליך אפילו פעם אחת. {g.friend:הוא מגיע|היא מגיעה} עם שקית מהמאפייה: "על החתימה. ועל זה שלא שאלת כל חודש אם שילמתי."',
    choices: [
      { id: 'stay', kind: 'other', label: 'לקחת בורקס, ולהישאר ערב גם בחוזה הבא', later: 'שנה שקטה היא לא הבטחה לשנה הבאה.', effects: [{ trust: ['friend', 1] }, { rel: ['friend', 1] }] },
      { id: 'release', kind: 'check', label: 'לקחת בורקס, ולבקש לרדת מהערבות בחוזה הבא', effects: [{ unflag: 'guarantor' }, { mem: ['friend', 'asked_release'] }] },
    ], wait: 1, default: 'stay' },

  // ---------------------------------------------------------------- the trip that went on a friend's card
  { id: 'c2_trip_owed', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'החיוב ירד', cast: ['friend'], amounts: { trip: 1600, half: 800 },
    when: { need: ['flag:owes_friend'] },
    context: 'חזרתם שזופים. עברו שבועות, ו{name:friend} לא {g.friend:הזכיר|הזכירה} את הכסף אפילו פעם. השבוע ירד החיוב מהכרטיס {g.friend:שלו|שלה}: {amt:trip}.',
    choices: [
      { id: 'pay', kind: 'money', label: 'להעביר את הכול עכשיו ({amt:trip})', effects: [{ out: ['leisure', 'trip', 'החזר ל{name:friend} על החופשה'] }, { unflag: 'owes_friend' }, { trust: ['friend', 1] }, { mem: ['friend', 'settled'] }] },
      { id: 'half', kind: 'money', label: 'להעביר חצי עכשיו ({amt:half}), ולומר בדיוק מתי מגיע השאר',
        effects: [{ out: ['leisure', 'half', 'החזר חלקי ל{name:friend} על החופשה'] }, { mem: ['friend', 'talked'] }, { follow: { id: 'c2_trip_rest', after: [1, 2] } }] },
      { id: 'wait', kind: 'postpone', label: 'לבקש עוד חודש, ולהגיד את זה לפני שנשאלת', later: 'הכסף חסר {g.friend:לו|לה} עכשיו, לא בחודש הבא.',
        effects: [{ trust: ['friend', -1] }, { mem: ['friend', 'late'] }, { follow: { id: 'c2_trip_rest', after: [1, 1] } }] },
    ], wait: 1, default: 'wait' },

  { id: 'c2_trip_rest', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'מה שנשאר מאילת', cast: ['friend'],
    when: { need: ['flag:owes_friend'] },
    context: 'היומן שלך מזכיר: אילת.',
    variants: [
      { id: 'half', need: ['chose:c2_trip_owed=half'], amounts: { due: 800 }, context: 'נשאר החצי השני: {amt:due}. {name:friend} לא {g.friend:שאל|שאלה}.' },
      { id: 'all', need: ['chose:c2_trip_owed=wait'], amounts: { due: 1600 }, context: 'החודש שביקשת עבר: {amt:due}. {name:friend} לא {g.friend:שאל|שאלה}, וזה כמעט יותר קשה.' },
    ],
    choices: [
      { id: 'pay', kind: 'money', label: 'להעביר {amt:due}, ולסגור את זה', effects: [{ out: ['leisure', 'due', 'החזר אחרון ל{name:friend} על החופשה'] }, { unflag: 'owes_friend' }, { trust: ['friend', 1] }, { mem: ['friend', 'settled'] }] },
      { id: 'cant', kind: 'decline', label: 'לומר ביושר שאין לך כרגע, ולהציע תאריך חדש', later: 'תאריך שני שווה פחות מהראשון.',
        effects: [{ trust: ['friend', -1] }, { rel: ['friend', -1] }, { mem: ['friend', 'unpaid'] }] },
    ], wait: 1, default: 'cant' },

  // ---------------------------------------------------------------- the phone, the signals group
  { id: 'c2_phone_rest', kind: 'follow-up', bill: true, tone: 'neutral', feel: 'doubt', title: 'שאר הטלפון', cast: [], amounts: { rest: 2400, loss: 700 },
    when: { need: ['flag:owes_phone'] },
    context: 'שאר התשלומים על הטלפון יורדים החודש: {amt:rest}. המסך החדש כבר שרוט בפינה.',
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם ({amt:rest})', effects: [{ out: ['leisure', 'rest', 'טלפון חדש: יתרת התשלומים'] }, { unflag: 'owes_phone' }] },
      { id: 'sell', kind: 'money', label: 'למכור את הטלפון ביד שנייה, ולכסות את ההפרש ({amt:loss})', later: 'טלפון בן שלושה חודשים שווה הרבה פחות ממה שנשאר לשלם עליו.',
        effects: [{ out: ['leisure', 'loss', 'הפרש על מכירת הטלפון'] }, { unflag: 'owes_phone' }, { flag: 'cracked_phone' }] },
    ], wait: 0, default: 'pay' },

  { id: 'c2_signals_result', kind: 'follow-up', pitch: true, tone: 'hard', feel: 'disappointment', title: 'חודשיים בקבוצה', cast: [], about: ['friend', 'rival'], amounts: { fee: 1200 },
    context: 'חודשיים בקבוצת האיתותים.',
    variants: [
      { id: 'quiet', w: 5, amounts: { back: 0 }, context: 'הקבוצה שקטה כבר שבועיים. המנהל הפסיק לענות, והקישור לא נפתח. דמי הכניסה, {amt:fee}, נשארו אצלו.' },
      { id: 'mixed', w: 3, amounts: { back: 300 }, context: 'שני איתותים עבדו, שלושה לא. אחרי הכול חזרו אליך {amt:back}, מתוך {amt:fee}.' },
      { id: 'lucky', w: 1, amounts: { back: 1500 }, context: 'איתות אחד פגע בגדול, במקרה. אפשר למשוך עכשיו {amt:back}. באותו שבוע שלושה אחרים בקבוצה איבדו הכול על האיתות שבא אחריו.' },
    ],
    choices: [
      { id: 'out', kind: 'other', label: 'לצאת, ולרשום לעצמך כמה זה עלה',
        effects: [{ if: ['variant:mixed,lucky'], in: ['risk', 'back', 'מה שחזר מקבוצת האיתותים'] }, { flag: 'left_signals' }] },
      { id: 'tell', kind: 'other', label: 'לצאת, ולספר ל{name:friend} בדיוק מה קרה, לפני שזה מגיע גם {g.friend:אליו|אליה}', need: ['present:friend'],
        effects: [{ if: ['variant:mixed,lucky'], in: ['risk', 'back', 'מה שחזר מקבוצת האיתותים'] }, { flag: 'left_signals' }, { trust: ['friend', 1] }, { mem: ['friend', 'warned'] }] },
      { id: 'again', kind: 'other', label: 'להשאיר את הכסף שם לעוד סיבוב', need: ['variant:lucky'], later: 'פעם אחת זה עבד. זה לא אומר דבר על הפעם הבאה, ואפשר להפסיד הכול.',
        effects: [{ flag: 'chasing' }, { follow: { id: 'c2_signals_again', after: [1, 3] } }] },
    ], wait: 1, default: 'out' },

  { id: 'c2_signals_again', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'הסיבוב השני', cast: [], about: ['mentor'],
    context: 'הסיבוב השני נגמר מהר. הפעם האיתות לא פגע, והסכום שהשארת שם נמחק כולו.',
    choices: [
      { id: 'close', kind: 'other', label: 'לסגור את החשבון', effects: [{ unflag: 'chasing' }, { flag: 'left_signals' }] },
      { id: 'tell', kind: 'check', label: 'לסגור את החשבון, ולספר ל{name:mentor} בלי לייפות', need: ['present:mentor'], later: '{name:mentor} לא {g.mentor:יגיד|תגיד} "אמרתי". {g.mentor:הוא ישאל|היא תשאל} מה למדת מזה.',
        effects: [{ unflag: 'chasing' }, { flag: 'left_signals' }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }] },
    ], wait: 1, default: 'close' },

  { id: 'c2_rival_dodges', kind: 'follow-up', tone: 'neutral', feel: 'humour', title: 'שלושה חודשים מלאים', cast: ['rival'],
    context: '{name:rival} {g.rival:שלח|שלחה} עוד שני צילומי מסך, ואחריהם: "מי שמבקש הוכחות לא מתאים לקבוצה כזאת. זה למי שמבין מהר." שלושה חודשים מלאים לא הגיעו.',
    choices: [
      { id: 'leave', kind: 'other', label: 'להשאיר את זה ככה', effects: [{ mem: ['rival', 'passed'] }] },
      { id: 'door', kind: 'other', label: 'לכתוב: "כשיהיו שלושה חודשים מלאים, אני פה"', effects: [{ mem: ['rival', 'kept_door'] }] },
      { id: 'real', kind: 'check', label: 'לשאול כמה כסף של {name:rival} {g.rival:עצמו|עצמה} באמת נמצא שם', later: 'אולי תגיע תשובה כנה. אולי עוד צילום מסך.', effects: [{ rel: ['rival', 1] }, { mem: ['rival', 'asked_real'] }] },
    ], wait: 1, default: 'leave' },

  // ---------------------------------------------------------------- savings, the bank, the parents, the mentor
  { id: 'c2_half_year', kind: 'follow-up', tone: 'neutral', feel: 'pride', title: 'חצי שנה אחרי', cast: ['parentb'],
    context: 'חצי שנה אחרי אותה ארוחה. {name:parentb}, שוב בלי להרים את העיניים: "נו, נשאר, או במקרה לא נגמר?"',
    variants: [
      { id: 'has', need: ['cashMonths>=2'], context: 'פתחת את האפליקציה והראית: יש שם כרית ביטחון של חודשיים לפחות. {name:parentb} {g.parentb:הנהן|הנהנה} פעם אחת. אצל {name:parentb} זה הרבה.' },
      { id: 'not', need: ['!cashMonths>=2'], context: 'פתחת את האפליקציה. המספר שם לא מרשים, ושניכם רואים את זה. {name:parentb} לא {g.parentb:אומר|אומרת} "אמרתי לך". {g.parentb:הוא מוזג|היא מוזגת} לך עוד מרק.' },
    ],
    choices: [
      { id: 'tell', kind: 'other', label: 'לספר מה עבד ומה לא, בלי לייפות', effects: [{ trust: ['parentb', 1] }, { mem: ['parentb', 'honest'] }] },
      { id: 'raise', kind: 'other', label: 'להעלות את הסכום החודשי בצעד קטן', need: ['flag:pays_self_first'], effects: [{ flag: 'raised_saving' }, { mem: ['parentb', 'honest'] }] },
      { id: 'start', kind: 'other', label: 'להתחיל עכשיו: סכום קטן, מהמשכורת הבאה', need: ['!flag:pays_self_first'], effects: [{ flag: 'pays_self_first' }, { mem: ['parentb', 'honest'] }] },
      { id: 'shrug', kind: 'decline', label: 'לומר שזו פשוט הייתה שנה יקרה', effects: [{ mem: ['parentb', 'shrugged'] }] },
    ], wait: 1, default: 'tell' },

  { id: 'c2_subscriptions', kind: 'follow-up', tone: 'good', feel: 'comeback', title: 'מה שירד בשקט', cast: [], amounts: { refund: 140 },
    context: 'בין החיובים: חדר כושר שלא ראה אותך מאז החורף, שתי אפליקציות שנשכחו, וביטוח כפול על הטלפון. ביטלת. על אחד מהם אפילו הגיע החזר: {amt:refund}.',
    choices: [
      { id: 'habit', kind: 'other', label: 'לקבל את ההחזר, ולקבוע בדיקה כזאת פעם ברבעון', effects: [{ in: ['extra', 'refund', 'החזר על מנוי שבוטל'] }, { flag: 'quarterly_check' }] },
      { id: 'gym', kind: 'other', label: 'לקבל את ההחזר, ולהשאיר רק את חדר הכושר. אולי בכל זאת', effects: [{ in: ['extra', 'refund', 'החזר על מנוי שבוטל'] }, { energy: 1 }] },
    ], wait: 1, default: 'habit' },

  { id: 'c2_parent_repays', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'מעטפה על השולחן', cast: ['parentb'], rates: { all: 10000 },
    when: { need: ['lent:parentb>=1'] },
    context: '{name:parentb} {g.parentb:מניח|מניחה} מעטפה על השולחן שלך. בפנים הסכום המלא, ופתק בכתב יד: "הוחזר במלואו. תודה." יום אחד לפני התאריך שקבעתם.',
    choices: [
      { id: 'take', kind: 'other', label: 'לקחת, ולהגיד שזה היה מובן מאליו', effects: [{ repay: ['parentb', 'all', 'החזר הלוואה מ{name:parentb}'] }, { trust: ['parentb', 1] }, { mem: ['parentb', 'repaid'] }] },
      { id: 'note', kind: 'other', label: 'לקחת, ולשמור את הפתק', effects: [{ repay: ['parentb', 'all', 'החזר הלוואה מ{name:parentb}'] }, { rel: ['parentb', 1] }, { mem: ['parentb', 'repaid'] }, { flag: 'kept_note' }] },
    ], wait: 0, default: 'take' },

  { id: 'c2_mentor_intro', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'נתתי את השם שלך', cast: ['mentor'], amounts: { gig: 700 },
    context: '{name:mentor}: "לקוח שלי, יש לו מסגרייה, מחפש מישהו שיקליד לו הזמנות פעמיים בשבוע, בערב. נתתי את השם שלך. אני לא {g.mentor:מבטיח|מבטיחה} שזה יתאים. אני כן {g.mentor:מבטיח|מבטיחה} שהוא משלם בזמן."',
    choices: [
      { id: 'take', kind: 'time', label: 'לקחת את העבודה לחודש ניסיון (תוספת של {amt:gig}, שני בלוקי זמן)', later: 'שני ערבים בשבוע פחות. ושם של מישהו אחר שתלוי עכשיו בך.',
        effects: [{ in: ['side', 'gig', 'הקלדת הזמנות במסגרייה'] }, { time: 2 }, { energy: -1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'took_intro'] }] },
      { id: 'meet', kind: 'check', label: 'להיפגש פעם אחת, ולהחליט אחר כך (בלוק זמן)', effects: [{ time: 1 }, { mem: ['mentor', 'took_intro'] }] },
      { id: 'pass', kind: 'decline', label: 'להודות, ולומר שאין לך כרגע ערבים פנויים', later: '{name:mentor} {g.mentor:יבין|תבין}. היכרות כזאת לא מגיעה כל חודש.', effects: [{ mem: ['mentor', 'passed_intro'] }] },
    ], wait: 1, default: 'pass' },
]);
