// מסלול חיים — chapter 2 follow-ups. DATA ONLY. A follow-up is never drawn from the pool: a choice schedules it
// ({follow: …}) and the engine keeps with it the event and the choice that created it (see ch1_followups.js).
// `bill: true` — a card that is a debt falling due: it has no free way out, and what cannot be paid becomes
// "חשבון שלא שולם" through the simulation's own rule. Its FIRST choice is the plain payment (the engine's last resort).
// A follow-up tells what the player's own choice led to: its variants are keyed by `chose:<card>=<choice>`, not by a
// number that something else could have moved.
export const CH2_FOLLOWUPS = Object.freeze([
  // ---------------------------------------------------------------- the contract
  { id: 'c2_contract_clause', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'הסעיף על השעות הנוספות', cast: ['employer'], amounts: { fix: 380 },
    context: 'חודש עמוס במיוחד. בתלוש, השעות הנוספות מופיעות אחרת ממה שחשבת.',
    variants: [
      { id: 'read', need: ['flag:contract_read'], context: 'ידעת איפה לחפש: בחוזה כתוב שהן משולמות רק אחרי אישור מראש, בכתב. את האישור הזה לא ביקשת החודש.' },
      { id: 'blind', need: ['!flag:contract_read'], context: 'בחוזה, מתברר, כתוב שהן משולמות רק אחרי אישור מראש, בכתב. זה הסעיף שדילגת עליו באותו יום.' },
    ],
    choices: [
      { id: 'talk', kind: 'check', label: 'לגשת ל{name:employer} עם התלוש ועם הסעיף', later: 'סעיף כזה קובע נוהל, ולא תמיד את סוף הסיפור: כש{name:employer} {g.employer:ידע|ידעה} שנשארת, יש על מה לדבר. אולי יתוקן גם החודש הזה, אולי רק מהבא.',
        effects: [{ if: ['variant:read'], in: ['extra', 'fix', 'תיקון תשלום על שעות נוספות'] }, { trust: ['employer', 1] }, { mem: ['employer', 'asked_goal'] }, { flag: 'asks_in_writing' }] },
      { id: 'note', kind: 'other', label: 'לא לפתוח את זה. מעכשיו: אישור בכתב', later: 'אישור בכתב לפני כל שעה נוספת. החודש הזה נשאר כמו שהוא.', effects: [{ flag: 'asks_in_writing' }] },
      { id: 'swallow', kind: 'decline', label: 'לוותר. זה לא שווה עימות', later: 'שקט עכשיו. הסעיף נשאר בחוזה גם בחודש העמוס הבא.', effects: [{ energy: -1 }, { mem: ['employer', 'swallowed'] }] },
    ], wait: 1, default: 'note' },

  { id: 'c2_trial_result', kind: 'follow-up', tone: 'neutral', feel: 'pride', title: 'סוף חודש הניסיון', cast: ['employer'],
    context: '{name:employer} {g.employer:סוגר|סוגרת} איתך את חודש הניסיון.',
    variants: [
      { id: 'grant', need: ['chose:c2_team_trial=take'], w: 3, amounts: { grant: 900 }, context: '"עבדת טוב. תפקיד קבוע אין לי לתת השנה. מענק חד־פעמי יש, {amt:grant}. וכשיתפנה מקום, השם שלך ראשון."' },
      { id: 'thanks', need: ['chose:c2_team_trial=take'], w: 2, amounts: { grant: 0 }, context: '"עבדת טוב, ואני {g.employer:אומר|אומרת} את זה ביושר: כרגע אין לי מה להציע מעבר לתודה. לא רציתי שזה יגיע אליך ממישהו אחר."' },
      { id: 'terms_ok', need: ['chose:c2_team_trial=terms'], w: 2, amounts: { grant: 400 }, context: '"שני הערבים שלך לא הפריעו לאף אחד. מענק קטן יש, {amt:grant}. תפקיד קבוע, לא השנה."' },
      { id: 'terms_no', need: ['chose:c2_team_trial=terms'], w: 3, amounts: { grant: 0 }, context: '"עבדת טוב. אבל מי שרוצה את התפקיד הזה, רוצה גם את הערבים. כשזה ישתנה אצלך, הדלת פתוחה."' },
    ],
    choices: [
      { id: 'again', kind: 'other', label: 'להודות, ולבקש לשבת שוב בעוד חצי שנה',
        effects: [{ if: ['variant:grant,terms_ok'], in: ['extra', 'grant', 'מענק אחרי חודש ניסיון'] }, { trust: ['employer', 1] }, { mem: ['employer', 'asked_goal'] }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה חסר, לקראת הפעם הבאה',
        effects: [{ if: ['variant:grant,terms_ok'], in: ['extra', 'grant', 'מענק אחרי חודש ניסיון'] }, { rel: ['employer', 1] }, { mem: ['employer', 'learning'] }] },
      { id: 'look', kind: 'other', label: 'להודות, ולבדוק בשקט מה מציעים בחוץ',
        effects: [{ if: ['variant:grant,terms_ok'], in: ['extra', 'grant', 'מענק אחרי חודש ניסיון'] }, { flag: 'looking_around' }] },
    ], wait: 1, default: 'again' },

  { id: 'c2_raise_answer', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'התשובה על השכר', cast: ['employer'],
    context: 'הגיעה התשובה של {name:employer}.',
    variants: [
      { id: 'py', need: ['chose:c2_raise_talk=prep'], w: 3, amounts: { grant: 800 }, context: '{g.employer:הוא קרא|היא קראה} את הדף פעמיים. "העלאה קבועה אני לא {g.employer:יכול|יכולה} לתת באמצע שנה. מענק על השנה הזאת כן: {amt:grant}. ובינואר מדברים שוב, עם הדף הזה ביד."' },
      { id: 'pn', need: ['chose:c2_raise_talk=prep'], w: 2, amounts: { grant: 0 }, context: '{g.employer:הוא קרא|היא קראה} את הדף. "הכול נכון, ואין לי מאיפה. אני לא {g.employer:אומר|אומרת} לא. אני {g.employer:אומר|אומרת} לא עכשיו. בינואר."' },
      { id: 'ay', need: ['chose:c2_raise_talk=ask'], w: 2, amounts: { grant: 400 }, context: '"ככה, בסוף משמרת? טוב. מענק קטן אני {g.employer:יכול|יכולה}: {amt:grant}. על השאר נדבר בסוף הרבעון, כשיהיה לי שקט."' },
      { id: 'an', need: ['chose:c2_raise_talk=ask'], w: 3, amounts: { grant: 0 }, context: '"לא עכשיו. נחזור לזה בסוף הרבעון." סוף הרבעון הוא גם הזמן שבו כולם מבקשים.' },
    ],
    choices: [
      { id: 'thanks', kind: 'other', label: 'להודות, ולרשום ביומן מתי חוזרים לזה',
        effects: [{ if: ['variant:py,ay'], in: ['extra', 'grant', 'מענק שנתי'] }, { trust: ['employer', 1] }, { flag: 'raise_followup' }] },
      { id: 'market', kind: 'check', label: 'להודות, ולבדוק מה משלמים בחוץ', later: 'מה משלמים על התפקיד שלך במקומות אחרים: יכול להתברר שהשכר שלך הוגן, ויכול להתברר שלא.',
        effects: [{ if: ['variant:py,ay'], in: ['extra', 'grant', 'מענק שנתי'] }, { time: 1 }, { flag: 'knows_worth' }] },
    ], wait: 1, default: 'thanks' },

  // ---------------------------------------------------------------- the flat
  { id: 'c2_flat_numbers', kind: 'follow-up', tone: 'good', feel: 'humour', title: 'המספר שבמודעה', cast: ['friend'], about: ['family'], amounts: { cake: 60 },
    context: '{name:friend} {g.friend:חתם|חתמה} בסוף על הדירה, עם מישהו מהעבודה. אחרי חודשיים הגיע החשבון האמיתי: שכירות, ארנונה, ועד בית, חשמל, מים, אינטרנט. "המודעה אמרה מספר אחד. החיים אמרו מספר אחר: 25% יותר."',
    variants: [
      { id: 'numbers', need: ['chose:c2_flat_viewing=numbers'], context: 'ואחרי רגע: "זה היה כתוב בטבלה שלך, מראש. שמרתי אותה."' },
      { id: 'went', need: ['chose:c2_flat_viewing=go'], context: 'ואחרי רגע: "טוב שראית אותה איתי. את הרטיבות בתקרה אני בכלל לא ראיתי."' },
    ],
    choices: [
      { id: 'keep', kind: 'other', label: 'לבקש את רשימת ההוצאות, ולשמור אותה', later: 'היא שמורה ליום שבו החוזה יהיה שלך.', effects: [{ flag: 'knows_flat_cost' }, { trust: ['friend', 1] }] },
      { id: 'help', kind: 'time', label: 'לעבור יחד על החשבונות', later: 'אולי יימצא מה להוזיל. אולי רק יהיה ברור יותר מה עולה כמה.', effects: [{ time: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'helped_time'] }] },
      { id: 'friday', kind: 'money', label: 'להזמין את {name:friend} לארוחת שישי בבית', later: 'ארוחת שישי אצל ההורים שלך, ועוגה ממך.',
        effects: [{ out: ['social', 'cake', 'עוגה לארוחת שישי'] }, { rel: ['friend', 1] }, { rel: ['family', 1] }] },
    ], wait: 1, default: 'keep' },

  { id: 'c2_machine_breaks', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'המכונה המשומשת', cast: [], about: ['family'], amounts: { repair: 280 },
    when: { need: ['housing:rent'] },
    context: 'המכונה המשומשת עבדה יפה. עד הבוקר. הטכנאית, בטלפון: "ביקור ותיקון, {amt:repair}. כמה זה יחזיק אחר כך, אני לא מתחייבת."',
    choices: [
      { id: 'fix', kind: 'money', label: 'להזמין ביקור ותיקון', later: 'יחד עם מחיר המכונה זה עדיין פחות מחדשה. בינתיים.', effects: [{ out: ['home', 'repair', 'תיקון מכונת הכביסה'] }] },
      { id: 'self', kind: 'time', label: 'לנסות לתקן לבד, לפי סרטון', later: 'אם זה רק פילטר סתום, זה נגמר בעשרים דקות. אם לא, זה נגמר ברצפה רטובה.',
        effects: [{ time: 1 }, { energy: -1 }, { flag: 'fixed_self' }, { follow: { id: 'c2_machine_self', after: [1, 1] } }] },
      { id: 'home', kind: 'other', label: 'לוותר עליה, ולכבס אצל ההורים', effects: [{ flag: 'laundry_home' }, { mem: ['family', 'favour'] }] },
    ], wait: 1, default: 'home' },

  { id: 'c2_machine_self', kind: 'follow-up', tone: 'neutral', feel: 'humour', title: 'לפי הסרטון', cast: [], about: ['family'], amounts: { repair: 280 },
    when: { need: ['housing:rent'] },
    context: 'ערב אחד, מברג אחד, וסרטון של שמונה דקות שנעצר שלושים פעם.',
    variants: [
      { id: 'filter', w: 3, context: 'זה היה פילטר סתום. בפנים: גרב, שני מטבעות, וסיכת ראש. המכונה חזרה לעבוד.' },
      { id: 'flood', w: 2, context: 'זה לא היה הפילטר. הרצפה רטובה, המכונה עדיין שותקת, והטכנאית מהטלפון עדיין רוצה {amt:repair}.' },
    ],
    choices: [
      { id: 'keep', kind: 'other', label: 'לשמור את הסרטון לפעם הבאה', need: ['variant:filter'], effects: [{ energy: 1 }, { flag: 'fixes_things' }] },
      { id: 'tell', kind: 'other', label: 'לספר בבית שתיקנת לבד', need: ['variant:filter'], later: '{name:family} {g.family:יבקש|תבקש} עזרה גם עם המכונה שלהם.', effects: [{ rel: ['family', 1] }, { flag: 'fixes_things' }] },
      { id: 'tech', kind: 'money', label: 'לנגב, ולהזמין את הטכנאית', need: ['variant:flood'], later: 'הערב והמגבות כבר הלכו. התיקון עולה אותו דבר.', effects: [{ out: ['home', 'repair', 'תיקון מכונת הכביסה'] }] },
      { id: 'home', kind: 'other', label: 'לנגב, ולכבס אצל ההורים בינתיים', need: ['variant:flood'], effects: [{ flag: 'laundry_home' }, { mem: ['family', 'favour'] }] },
    ], wait: 1, default: 'keep' },

  // The machine on instalments: three equal payments. The first was paid on the card; these are the second and the third.
  // Selling a used machine does not erase what is still owed on it: the sale pays part, the rest comes out of the pocket.
  { id: 'c2_machine_rest', kind: 'follow-up', bill: true, tone: 'neutral', feel: 'doubt', title: 'תשלום שני מתוך שלושה', cast: [], amounts: { pay: 665, loss: 380 },
    when: { need: ['flag:owes_machine'] },
    context: 'יום החיוב: התשלום השני על מכונת הכביסה, {amt:pay}. נשאר אחריו עוד אחד כזה.',
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם את התשלום', effects: [{ out: ['home', 'pay', 'מכונת כביסה: תשלום 2 מתוך 3'] }] },
      { id: 'sell', kind: 'money', label: 'למכור אותה, ולכסות את ההפרש', later: 'מכונה משומשת נמכרת בפחות ממה שנשאר לשלם עליה. המכירה סוגרת את רוב היתרה, {amt:loss} יוצאים מהכיס, ושוב אין מכונה.',
        effects: [{ out: ['home', 'loss', 'הפרש על מכירת מכונת הכביסה'] }, { unflag: 'owes_machine' }, { flag: 'laundry_home' }] },
    ], wait: 0, default: 'pay' },

  { id: 'c2_machine_last', kind: 'follow-up', bill: true, tone: 'neutral', feel: 'doubt', title: 'תשלום אחרון', cast: [], amounts: { pay: 665, total: 1995, fee: 95 },
    when: { need: ['flag:owes_machine'] },
    context: 'התשלום השלישי, והאחרון, על מכונת הכביסה: {amt:pay}. בסך הכול {amt:total}, {amt:fee} יותר מהמחיר בתשלום אחד.',
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם ולסגור', effects: [{ out: ['home', 'pay', 'מכונת כביסה: תשלום 3 מתוך 3'] }, { unflag: 'owes_machine' }] },
      { id: 'note', kind: 'money', label: 'לשלם, ולרשום כמה עלו התשלומים', later: 'בפעם הבאה שמציעים "בלי להרגיש", המספר הזה יהיה בכיס.', effects: [{ out: ['home', 'pay', 'מכונת כביסה: תשלום 3 מתוך 3'] }, { unflag: 'owes_machine' }, { flag: 'counts_total' }] },
    ], wait: 0, default: 'pay' },

  { id: 'c2_bill_switched', kind: 'follow-up', tone: 'good', feel: 'pride', title: 'חשבון על המקרר', cast: ['family'], amounts: { saved: 90 },
    context: 'שעתיים בטלפון מול חברת התקשורת, כולל מוזיקת ההמתנה. החשבון של הבית ירד ב{amt:saved} בחודש. {name:family} {g.family:מדביק|מדביקה} את החשבון החדש על המקרר, כמו תעודה.',
    choices: [
      { id: 'title', kind: 'other', label: 'לקבל בצניעות את התואר "{g:שר|שרת|שר/ת} האוצר"', effects: [{ rel: ['family', 1] }, { mem: ['family', 'home_deal'] }] },
      { id: 'teach', kind: 'time', label: 'להראות ל{name:family} איך עושים את זה', later: 'החשבון הבא כבר לא יחכה לך.', effects: [{ time: 1 }, { trust: ['family', 1] }, { mem: ['family', 'home_deal'] }] },
    ], wait: 1, default: 'title' },

  // ---------------------------------------------------------------- the guarantee (its own key in lent: `bail`)
  { id: 'c2_guarantee_called', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'טלפון מבעל הדירה', cast: ['friend'], about: ['mentor'],
    when: { need: ['flag:guarantor'] },
    context: 'טלפון מבעל הדירה של {name:friend}: שני חודשים לא שולמו. "החתימה שלך על הערבות. אני מעדיף לסגור את זה יפה." {name:friend} לא עונה לטלפון מאתמול.',
    variants: [
      { id: 'capped', need: ['flag:guarantee_capped'], amounts: { due: 1800 }, context: 'בכתב הערבות שלך יש תקרה: {amt:due}, לא יותר.' },
      { id: 'open', need: ['!flag:guarantee_capped'], amounts: { due: 3600 }, context: 'בכתב הערבות אין תקרה. הוא מבקש את שני החודשים: {amt:due}.' },
    ],
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם {amt:due}, ולדבר עם {name:friend} אחר כך', later: 'הכסף יוצא היום. אם ומתי יחזור, תלוי ב{name:friend}.',
        effects: [{ lend: ['bail', 'due', 'תשלום ערבות על הדירה של {name:friend}'] }, { mem: ['friend', 'covered'] }, { follow: { id: 'c2_guarantee_after', after: [1, 3] } }] },
      { id: 'find', kind: 'time', label: 'קודם למצוא את {name:friend}, פנים אל פנים', later: 'בעל הדירה לא יחכה הרבה. אבל הוא יחכה שבוע.',
        effects: [{ time: 1 }, { mem: ['friend', 'talked'] }, { follow: { id: 'c2_guarantee_after', after: [1, 2] } }] },
      { id: 'mentor', kind: 'check', label: 'לשאול את {name:mentor} מה נדרש ממך באמת', need: ['present:mentor'], later: '{name:mentor}: "בדרך כלל קודם מבקשים את הדרישה בכתב, ובודקים את הסכום מול מה שנחתם. טלפון הוא עדיין לא דרישה." זה כלל אצבע, לא תשובה לכל מקרה.',
        effects: [{ trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'asked_in_writing' }, { follow: { id: 'c2_guarantee_after', after: [1, 2] } }] },
    ], wait: 1, default: 'find' },

  { id: 'c2_guarantee_after', kind: 'follow-up', tone: 'neutral', feel: 'reconciliation', title: 'מה שלא סופר', cast: ['friend'], rates: { third: 3400 },
    context: '{name:friend} {g.friend:יושב|יושבת} מולך, בלי הטלפון ביד.',
    variants: [
      { id: 'covered', need: ['chose:c2_guarantee_called=pay'], context: '"פיטרו אותי לפני שלושה חודשים, ולא סיפרתי לאף אחד. את החוב שלי שילמת מהכיס שלך, ואני {g.friend:יודע|יודעת} בדיוק כמה."' },
      { id: 'open', need: ['chose:c2_guarantee_called=find'], context: '"פיטרו אותי לפני שלושה חודשים, ולא סיפרתי לאף אחד. מצאתי עבודה, ואת החוב לבעל הדירה אני {g.friend:סוגר|סוגרת} בעצמי, בשלושה תשלומים. הטלפון ההוא לא היה צריך להגיע אליך."' },
      { id: 'asked', need: ['chose:c2_guarantee_called=mentor'], context: 'הדרישה בכתב, זו שביקשת מבעל הדירה, עוד לא הגיעה. "פיטרו אותי לפני שלושה חודשים, ולא סיפרתי לאף אחד. מצאתי עבודה, ואת החוב אני {g.friend:סוגר|סוגרת} בעצמי, בשלושה תשלומים. שמעתי שביקשת ממנו הכול בכתב. טוב שביקשת: הסכום שהוא אמר לך בטלפון היה גבוה ממה שכתוב בחוזה."' },
    ],
    choices: [
      { id: 'plan', kind: 'check', label: 'לסכם החזר בתשלומים, בכתב', need: ['variant:covered'], later: 'תשלום ראשון ביד, עוד היום. על השאר יש עכשיו דף חתום, לא הבטחה.',
        effects: [{ repay: ['bail', 'third', 'החזר ראשון מ{name:friend} על הערבות'] }, { flag: 'loans_in_writing' }, { trust: ['friend', 1] }, { mem: ['friend', 'reconciled'] }, { follow: { id: 'c2_guarantee_paid', after: [2, 4] } }] },
      { id: 'forgive', kind: 'other', label: 'לוותר על הכסף, ולהגיד את זה בקול', need: ['variant:covered'], later: 'הכסף לא יחזור. {name:friend} לא {g.friend:ישכח|תשכח} את זה.',
        effects: [{ writeoff: 'bail' }, { rel: ['friend', 1] }, { mem: ['friend', 'forgave'] }] },
      { id: 'good', kind: 'other', label: 'לומר שטוב שזה נאמר, גם אם באיחור', need: ['variant:open,asked'], effects: [{ trust: ['friend', 1] }, { mem: ['friend', 'reconciled'] }] },
      { id: 'release', kind: 'check', label: 'לבקש לרדת מהערבות בחידוש החוזה', need: ['variant:open,asked'], effects: [{ unflag: 'guarantor' }, { mem: ['friend', 'asked_release'] }] },
      { id: 'hurt', kind: 'decline', label: 'לומר שהשתיקה פגעה יותר מהטלפון', need: ['variant:open,asked'], effects: [{ trust: ['friend', -1] }, { mem: ['friend', 'hurt'] }] },
    ], wait: 1, default: 'plan' },

  { id: 'c2_guarantee_paid', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'וי ליד כל שורה', cast: ['friend'], rates: { all: 10000 },
    when: { need: ['lent:bail>=1'] },
    context: '{name:friend} {g.friend:מעביר|מעבירה} את התשלום האחרון, עם צילום של ההסכם ההוא: וי ליד כל שורה.',
    choices: [
      { id: 'ok', kind: 'other', label: 'לקבל, ולסגור את העניין', effects: [{ repay: ['bail', 'all', 'החזר אחרון מ{name:friend} על הערבות'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
      { id: 'release', kind: 'check', label: 'לקבל, ולבקש לרדת מהערבות', later: 'זה יקרה בחידוש החוזה. {name:friend} {g.friend:יצטרך|תצטרך} למצוא חתימה אחרת.', effects: [{ repay: ['bail', 'all', 'החזר אחרון מ{name:friend} על הערבות'] }, { unflag: 'guarantor' }, { mem: ['friend', 'repaid'] }] },
    ], wait: 0, default: 'ok' },

  { id: 'c2_guarantee_quiet', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'שקית מהמאפייה', cast: ['friend'],
    when: { need: ['flag:guarantor'] },
    context: 'שנה עברה. החוזה של {name:friend} חודש, ואף אחד לא התקשר אליך אפילו פעם אחת. {g.friend:הוא מגיע|היא מגיעה} עם שקית מהמאפייה: "על החתימה. ועל זה שלא שאלת כל חודש אם שילמתי."',
    choices: [
      { id: 'stay', kind: 'other', label: 'לקחת בורקס, ולהשאיר את החתימה בתוקף', later: 'שנה שקטה היא לא הבטחה לשנה הבאה.', effects: [{ trust: ['friend', 1] }, { rel: ['friend', 1] }] },
      { id: 'release', kind: 'check', label: 'לקחת בורקס, ולבקש לרדת מהערבות', effects: [{ unflag: 'guarantor' }, { mem: ['friend', 'asked_release'] }] },
    ], wait: 1, default: 'stay' },

  // ---------------------------------------------------------------- the trip that went on a friend's card
  { id: 'c2_trip_owed', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'החיוב ירד', cast: ['friend'], amounts: { trip: 1600, half: 800 },
    when: { need: ['flag:owes_friend'] },
    context: 'השיזוף מאילת כבר דהה. עברו שבועות, ו{name:friend} לא {g.friend:הזכיר|הזכירה} את הכסף אפילו פעם. השבוע ירד החיוב מהכרטיס {g.friend:שלו|שלה}: {amt:trip}.',
    choices: [
      { id: 'pay', kind: 'money', label: 'להעביר את הכול עכשיו', effects: [{ out: ['leisure', 'trip', 'החזר ל{name:friend} על החופשה'] }, { unflag: 'owes_friend' }, { trust: ['friend', 1] }, { mem: ['friend', 'settled'] }] },
      { id: 'half', kind: 'money', label: 'להעביר חצי, ולומר מתי מגיע השאר',
        effects: [{ out: ['leisure', 'half', 'החזר חלקי ל{name:friend} על החופשה'] }, { mem: ['friend', 'talked'] }, { follow: { id: 'c2_trip_rest', after: [1, 2] } }] },
      { id: 'wait', kind: 'postpone', label: 'לבקש עוד חודש, לפני שנשאלת', later: 'הכסף חסר {g.friend:לו|לה} עכשיו, לא בחודש הבא.',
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
      { id: 'cant', kind: 'decline', label: 'לומר שאין לך כרגע, ולהציע תאריך חדש', later: 'תאריך שני שווה פחות מהראשון.',
        effects: [{ trust: ['friend', -1] }, { rel: ['friend', -1] }, { mem: ['friend', 'unpaid'] }] },
    ], wait: 1, default: 'cant' },

  // ---------------------------------------------------------------- the phone: four equal payments, one a month
  // The same card comes three times (max: 3), one month apart: payment 2, 3 and 4. "No interest" is true; what the card
  // shows is the other price of instalments — three more months that begin with a charge — and what selling really leaves.
  { id: 'c2_phone_rest', kind: 'follow-up', bill: true, max: 3, tone: 'neutral', feel: 'doubt', title: 'יום החיוב של הטלפון', cast: [], amounts: { pay: 800, total: 3200 },
    when: { need: ['flag:owes_phone'], notWithin: { self: 1 } },
    context: 'יום החיוב של הטלפון.',
    variants: [
      { id: 'p2', need: ['!count:c2_phone_rest>=1'], amounts: { loss: 600 }, context: 'תשלום שני מתוך ארבעה: {amt:pay}. הטלפון עדיין מרגיש חדש.' },
      { id: 'p3', need: ['count:c2_phone_rest>=1', '!count:c2_phone_rest>=2'], amounts: { loss: 300 }, context: 'תשלום שלישי מתוך ארבעה: {amt:pay}. המסך החדש כבר שרוט בפינה.' },
      { id: 'p4', need: ['count:c2_phone_rest>=2'], amounts: { loss: 0 }, context: 'תשלום רביעי, ואחרון: {amt:pay}. בסך הכול {amt:total}, בדיוק המחיר שעל המדבקה. ארבעה חודשים התחילו עם החיוב הזה.' },
    ],
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם את התשלום', effects: [{ out: ['leisure', 'pay', 'טלפון חדש: תשלום חודשי'] }, { if: ['variant:p4'], unflag: 'owes_phone' }] },
      { id: 'sell', kind: 'money', label: 'למכור אותו, ולכסות את ההפרש', need: ['variant:p2,p3'], later: 'טלפון משומש שווה פחות ממה שנשאר לשלם עליו. המכירה סוגרת את רוב היתרה, {amt:loss} יוצאים מהכיס, וחוזרים למסך הסדוק.',
        effects: [{ out: ['leisure', 'loss', 'הפרש על מכירת הטלפון'] }, { unflag: 'owes_phone' }, { flag: 'cracked_phone' }] },
      { id: 'done', kind: 'money', label: 'לשלם, ולמחוק את התזכורת החודשית', need: ['variant:p4'], effects: [{ out: ['leisure', 'pay', 'טלפון חדש: תשלום חודשי'] }, { unflag: 'owes_phone' }, { flag: 'phone_paid' }] },
    ], wait: 0, default: 'pay' },

  // ---------------------------------------------------------------- the signals group
  // THE PITCH RESULT. What went out: a subscription fee (gone, always) and a deposit into the player's own trading account.
  // What is left in that account: nothing in 5 of 9, a little in 3 of 9, more than everything that went out in 1 of 9.
  { id: 'c2_signals_result', kind: 'follow-up', pitch: true, tone: 'hard', feel: 'disappointment', title: 'חודשיים בקבוצה', cast: [], about: ['friend', 'rival'], amounts: { fee: 400, stake: 800 },
    context: 'חודשיים בקבוצת הסיגנלים. דמי המנוי, {amt:fee}, שולמו והלכו: ככה זה עם דמי מנוי.',
    variants: [
      { id: 'wiped', w: 5, amounts: { back: 0 }, context: 'הסיגנלים דחפו לעסקאות גדולות מהחשבון. שלוש ברצף הלכו לכיוון ההפוך, ומההפקדה שלך בחשבון המסחר, {amt:stake}, לא נשאר דבר. מנהל הקבוצה כבר מפרסם צילום מסך חדש.' },
      { id: 'mixed', w: 3, amounts: { back: 300 }, context: 'שני סיגנלים עבדו, שלושה לא. בחשבון המסחר שלך נשארו {amt:back} מתוך {amt:stake}.' },
      { id: 'lucky', w: 1, amounts: { back: 1500 }, context: 'סיגנל אחד פגע בגדול, במקרה. בחשבון המסחר שלך יש עכשיו {amt:back}: קצת יותר מכל מה שיצא, כולל המנוי. באותו שבוע שלושה אחרים בקבוצה מחקו חשבון על הסיגנל שבא אחריו.' },
    ],
    choices: [
      { id: 'out', kind: 'other', label: 'לסגור את החשבון, ולרשום כמה זה עלה',
        effects: [{ if: ['variant:mixed,lucky'], in: ['risk', 'back', 'מה שנשאר בחשבון המסחר'] }, { flag: 'left_signals' }] },
      { id: 'tell', kind: 'other', label: 'לסגור, ולספר ל{name:friend} מה קרה', need: ['present:friend'], later: 'כל מה שקרה, בלי לייפות, לפני שצילום המסך מגיע גם {g.friend:אליו|אליה}.',
        effects: [{ if: ['variant:mixed,lucky'], in: ['risk', 'back', 'מה שנשאר בחשבון המסחר'] }, { flag: 'left_signals' }, { trust: ['friend', 1] }, { mem: ['friend', 'warned'] }] },
      { id: 'again', kind: 'money', label: 'לשלם עוד חודש מנוי, ולהמשיך לסחור', need: ['variant:lucky'], later: 'פעם אחת זה עבד. זה לא אומר דבר על הפעם הבאה: את כל מה שבחשבון אפשר להפסיד, והמנוי משולם בכל מקרה.',
        effects: [{ out: ['risk', 'fee', 'דמי מנוי לחודש נוסף'] }, { flag: 'chasing' }, { follow: { id: 'c2_signals_again', after: [1, 3] } }] },
    ], wait: 1, default: 'out' },

  { id: 'c2_signals_again', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'החודש הנוסף', cast: [], about: ['mentor'],
    context: 'החודש הנוסף נגמר מהר. הסיגנל הבא לא פגע, וחשבון המסחר נמחק כולו.',
    choices: [
      { id: 'close', kind: 'other', label: 'לבטל את המנוי, ולסגור את החשבון', effects: [{ unflag: 'chasing' }, { flag: 'left_signals' }] },
      { id: 'tell', kind: 'check', label: 'לבטל, ולספר ל{name:mentor} בלי לייפות', need: ['present:mentor'], later: '{name:mentor} {g.mentor:יקשיב|תקשיב} עד הסוף. זה לא יהיה נעים, וזה יהיה קצר.',
        effects: [{ unflag: 'chasing' }, { flag: 'left_signals' }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }] },
    ], wait: 1, default: 'close' },

  { id: 'c2_rival_dodges', kind: 'follow-up', tone: 'neutral', feel: 'humour', title: 'שלושה חודשים מלאים', cast: ['rival'],
    context: '{name:rival} {g.rival:שלח|שלחה} עוד שני צילומי מסך, ואחריהם: "מי שמבקש הוכחות לא מתאים לקבוצה כזאת. זה למי שמבין מהר." שלושה חודשים מלאים לא הגיעו.',
    choices: [
      { id: 'leave', kind: 'other', label: 'להשאיר את זה ככה', effects: [{ mem: ['rival', 'passed'] }] },
      { id: 'door', kind: 'other', label: 'לכתוב: "כשיהיו שלושה חודשים, אני פה"', effects: [{ mem: ['rival', 'kept_door'] }] },
      { id: 'real', kind: 'check', label: 'לשאול כמה כסף של {name:rival} באמת שם', later: 'יכולה להגיע תשובה כנה. יכול להגיע עוד צילום מסך.', effects: [{ rel: ['rival', 1] }, { mem: ['rival', 'asked_real'] }] },
    ], wait: 1, default: 'leave' },

  // ---------------------------------------------------------------- savings, the bank, the parents, the mentor
  { id: 'c2_half_year', kind: 'follow-up', tone: 'neutral', feel: 'pride', title: 'חצי שנה אחרי', cast: ['parentb'], rates: { all: 10000 },
    context: 'חצי שנה אחרי אותה ארוחה. {name:parentb}, שוב בלי להרים את העיניים: "נו, נשאר, או במקרה לא נגמר?"',
    variants: [
      { id: 'kept', need: ['chose:c2_pay_yourself=order'], context: 'הראית את מה שנסגר בצד באותו חודש. חצי שנה, ולא נגעת בו, גם בחודש שבו זה היה מפתה. היום הוא משתחרר וחוזר לחשבון. {name:parentb} {g.parentb:הנהן|הנהנה} פעם אחת. אצל {name:parentb} זה הרבה.' },
      { id: 'has', need: ['!chose:c2_pay_yourself=order', 'cashMonths>=2'], context: 'בלי הוראה ובלי שיטה, ובכל זאת: פתחת את האפליקציה, ויש שם כרית ביטחון של חודשיים לפחות. {name:parentb}: "אז נשאר. עכשיו רק שזה יהיה בכוונה."' },
      { id: 'not', need: ['!chose:c2_pay_yourself=order', '!cashMonths>=2'], context: 'פתחת את האפליקציה. המספר שם לא מרשים, ואין צורך להגיד את זה. {name:parentb} לא {g.parentb:אומר|אומרת} "אמרתי לך". {g.parentb:הוא מוזג|היא מוזגת} לך עוד מרק.' },
    ],
    choices: [
      { id: 'tell', kind: 'other', label: 'לספר מה עבד ומה לא, בלי לייפות', effects: [{ if: ['variant:kept'], repay: ['aside', 'all', 'הסכום שנסגר בצד חזר לחשבון'] }, { trust: ['parentb', 1] }, { mem: ['parentb', 'honest'] }] },
      { id: 'raise', kind: 'other', label: 'לקבל אותו, ולתכנן סכום גדול יותר', need: ['variant:kept'], later: 'סכום גדול יותר, לחצי השנה הבאה. תוכנית היא עדיין לא הפקדה.', effects: [{ repay: ['aside', 'all', 'הסכום שנסגר בצד חזר לחשבון'] }, { flag: 'raised_saving' }, { mem: ['parentb', 'honest'] }] },
      { id: 'start', kind: 'other', label: 'להתחיל עכשיו, מהמשכורת הבאה', need: ['variant:has,not'], later: 'סכום קטן, קבוע. אם זה יחזיק, רק החודשים יגידו.', effects: [{ flag: 'pays_self_first' }, { mem: ['parentb', 'honest'] }] },
      { id: 'shrug', kind: 'decline', label: 'לומר שזו פשוט הייתה שנה יקרה', need: ['variant:has,not'], effects: [{ mem: ['parentb', 'shrugged'] }] },
    ], wait: 1, default: 'tell' },

  { id: 'c2_frame_fee', kind: 'follow-up', bill: true, tone: 'neutral', feel: 'doubt', title: 'שורה חדשה בדף החשבון', cast: [], amounts: { fee: 75 },
    when: { need: ['flag:bigger_frame'] },
    context: 'בדף החשבון הופיעה שורה שלא הייתה שם קודם: עמלה על המסגרת שהוגדלה, {amt:fee}. המסגרת החדשה כבר לא מרגישה גדולה.',
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם, ולהמשיך', effects: [{ out: ['home', 'fee', 'עמלה על הגדלת המסגרת'] }, { unflag: 'bigger_frame' }] },
      { id: 'shrink', kind: 'money', label: 'לשלם, ולבקש להקטין את המסגרת בחזרה', later: 'מסגרת קטנה יותר לא מקטינה את המינוס. היא מקטינה את המקום שיש לו לגדול.', effects: [{ out: ['home', 'fee', 'עמלה על הגדלת המסגרת'] }, { unflag: 'bigger_frame' }, { flag: 'frame_back' }] },
    ], wait: 0, default: 'pay' },

  { id: 'c2_subscriptions', kind: 'follow-up', tone: 'good', feel: 'comeback', title: 'מה שירד בשקט', cast: [], amounts: { refund: 140 },
    context: 'בין החיובים: חדר כושר שלא ראה אותך מאז החורף, שתי אפליקציות שנשכחו, וביטוח כפול על הטלפון. ביטלת. על אחד מהם אפילו הגיע החזר: {amt:refund}.',
    choices: [
      { id: 'habit', kind: 'other', label: 'לקבל את ההחזר, ולבדוק שוב כל רבעון', effects: [{ in: ['extra', 'refund', 'החזר על מנוי שבוטל'] }, { flag: 'quarterly_check' }] },
      { id: 'gym', kind: 'other', label: 'לקבל, ולהשאיר רק את חדר הכושר. אולי', effects: [{ in: ['extra', 'refund', 'החזר על מנוי שבוטל'] }, { energy: 1 }] },
    ], wait: 1, default: 'habit' },

  { id: 'c2_parent_repays', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'מעטפה על השולחן', cast: ['parentb'], rates: { all: 10000 },
    when: { need: ['lent:parentb>=1'] },
    context: '{name:parentb} {g.parentb:מניח|מניחה} מעטפה על השולחן שלך. בפנים הסכום המלא, ופתק בכתב יד: "הוחזר במלואו. תודה." יום אחד לפני התאריך שנקבע.',
    choices: [
      { id: 'take', kind: 'other', label: 'לקחת, ולהגיד שזה היה מובן מאליו', effects: [{ repay: ['parentb', 'all', 'החזר הלוואה מ{name:parentb}'] }, { trust: ['parentb', 1] }, { mem: ['parentb', 'repaid'] }] },
      { id: 'note', kind: 'other', label: 'לקחת, ולשמור את הפתק', effects: [{ repay: ['parentb', 'all', 'החזר הלוואה מ{name:parentb}'] }, { rel: ['parentb', 1] }, { mem: ['parentb', 'repaid'] }, { flag: 'kept_note' }] },
    ], wait: 0, default: 'take' },

  { id: 'c2_mentor_intro', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'נתתי את השם שלך', cast: ['mentor'], amounts: { gig: 900 },
    context: '{name:mentor}: "מכר שלי, יש לו מסגרייה, מחפש מי שיקליד לו הזמנות פעמיים בשבוע, בערב. נתתי את השם שלך. אני לא {g.mentor:מבטיח|מבטיחה} שזה יתאים. אני כן {g.mentor:מבטיח|מבטיחה} שהוא משלם בזמן."',
    choices: [
      { id: 'take', kind: 'time', label: 'לקחת את העבודה לחודש ניסיון', later: 'שני ערבים בשבוע פחות. ושם של מישהו אחר שתלוי עכשיו בך.',
        effects: [{ in: ['side', 'gig', 'הקלדת הזמנות במסגרייה'] }, { time: 2 }, { energy: -1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'took_intro'] }] },
      { id: 'meet', kind: 'check', label: 'להיפגש פעם אחת, ולהחליט אחר כך', effects: [{ time: 1 }, { mem: ['mentor', 'took_intro'] }] },
      { id: 'pass', kind: 'decline', label: 'להודות. אין לך כרגע ערבים פנויים', later: '{name:mentor} {g.mentor:יבין|תבין}. היכרות כזאת לא מגיעה כל חודש.', effects: [{ mem: ['mentor', 'passed_intro'] }] },
    ], wait: 1, default: 'pass' },
]);
