// מסלול חיים — chapter 1 follow-up events. DATA ONLY. A follow-up is never drawn from the pool: it is scheduled by a choice
// ({follow: {id, after: [lo, hi], chanceBp?, else?}}) and the engine keeps, with it, the event and the choice that created it.
// It is dropped — never shown — when a person in its cast has left, when the job it belongs to ended, when its asset was
// sold, or when its own conditions do not hold. Format: see ch1_base.js.
export const CH1_FOLLOWUPS = Object.freeze([
  { id: 'friend_repays', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'הכסף חזר',
    when: { need: ['lent:friend>=1'] }, max: 2, cast: ['friend'], amounts: { falafel: 45 }, rates: { all: 10000 },
    context: '{name:friend} {g.friend:מעביר|מעבירה} לך את הכסף, יום לפני המועד שסיכמתם. "סגרנו. ותודה שלא שאלת אותי על זה כל יומיים."',
    choices: [
      { id: 'accept', kind: 'other', label: 'לקבל, ולהגיד תודה', effects: [{ repay: ['friend', 'all', 'החזר הלוואה מ{name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
      { id: 'falafel', kind: 'money', label: 'לקבל, ולהזמין {g.friend:אותו|אותה} לפלאפל על חשבונך ({amt:falafel})',
        effects: [{ repay: ['friend', 'all', 'החזר הלוואה מ{name:friend}'] }, { out: ['social', 'falafel', 'פלאפל עם {name:friend}'] }, { rel: ['friend', 1] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
    ], wait: 0, default: 'accept' },

  { id: 'friend_avoids', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'שקט בנושא אחד',
    when: { need: ['lent:friend>=1'] }, cast: ['friend'],
    context: 'המועד עבר לפני שבועיים. {name:friend} עונה להודעות על כל נושא, חוץ מאחד.',
    choices: [
      { id: 'plan', kind: 'check', label: 'לדבר ישר, בלי כעס: "{g.friend:בוא|בואי} נפרוס את זה"', later: 'שיחה לא נעימה. בדרך כלל פחות לא נעימה מהשתיקה.',
        effects: [{ mem: ['friend', 'talked'] }, { follow: { id: 'friend_pays_part', after: [2, 3] } }] },
      { id: 'forgive', kind: 'other', label: 'לוותר על הכסף, ולהגיד את זה בקול', later: 'הכסף לא יחזור. המבוכה ביניכם אולי תיעלם.',
        effects: [{ writeoff: 'friend' }, { rel: ['friend', 1] }, { mem: ['friend', 'forgave'] }] },
      { id: 'distance', kind: 'decline', label: 'להגיד שזה פגע, ולקחת מרחק', later: 'הכסף כנראה אבוד. אין חובה להעמיד פנים שזה בסדר.',
        effects: [{ writeoff: 'friend' }, { rel: ['friend', -1] }, { trust: ['friend', -1] }, { mem: ['friend', 'hurt'] }] },
    ], wait: 2, default: 'plan' },

  { id: 'friend_pays_part', kind: 'follow-up', tone: 'good', feel: 'reconciliation', title: 'דפיקה בדלת',
    when: { need: ['lent:friend>=1'] }, cast: ['friend'],
    context: '{name:friend} {g.friend:מגיע|מגיעה} אליך הביתה. לא בהודעה: בדלת.',
    variants: [
      { id: 'half', w: 3, rates: { part: 5000 }, context: '"יש לי חצי. התביישתי לבוא עם חצי, אז לא באתי בכלל. זה היה טיפשי."' },
      { id: 'all', w: 1, rates: { part: 10000 }, context: '"הנה הכול. זה לקח יותר מדי זמן, ואני {g.friend:יודע|יודעת} את זה."' },
    ],
    choices: [
      { id: 'take', kind: 'check', label: 'לקחת את מה שיש, ולסכם יחד מתי השאר', need: ['variant:half'],
        effects: [{ repay: ['friend', 'part', 'החזר חלקי מ{name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'reconciled'] }, { follow: { id: 'friend_settles', after: [2, 3] } }] },
      { id: 'forgive_rest', kind: 'other', label: 'לקחת את החצי, ולוותר על השאר', need: ['variant:half'],
        effects: [{ repay: ['friend', 'part', 'החזר חלקי מ{name:friend}'] }, { writeoff: 'friend' }, { rel: ['friend', 1] }, { mem: ['friend', 'reconciled'] }] },
      { id: 'thanks', kind: 'other', label: 'לקחת, ולהגיד שזה מאחוריכם', need: ['variant:all'],
        effects: [{ repay: ['friend', 'part', 'החזר הלוואה מ{name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }, { mem: ['friend', 'reconciled'] }] },
      { id: 'ask', kind: 'check', label: 'לקחת, ולשאול מה היה עוזר {g.friend:לו|לה} לומר את זה מוקדם יותר', need: ['variant:all'],
        effects: [{ repay: ['friend', 'part', 'החזר הלוואה מ{name:friend}'] }, { trust: ['friend', 1] }, { rel: ['friend', 1] }, { mem: ['friend', 'repaid'] }, { mem: ['friend', 'reconciled'] }] },
    ], wait: 1, default: 'take' },

  { id: 'friend_settles', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'היתרה נסגרה',
    when: { need: ['lent:friend>=1'] }, max: 2, cast: ['friend'], rates: { all: 10000 },
    context: '{name:friend} {g.friend:סוגר|סוגרת} את היתרה. "עכשיו אני רשמית לא {g.friend:חייב|חייבת} לך כלום. חוץ מטובה."',
    choices: [
      { id: 'ok', kind: 'other', label: 'לקבל', effects: [{ repay: ['friend', 'all', 'החזר אחרון על ההלוואה ל{name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }] },
      { id: 'write', kind: 'check', label: 'לקבל, ולהציע שבפעם הבאה תכתבו הכול מראש',
        effects: [{ repay: ['friend', 'all', 'החזר אחרון על ההלוואה ל{name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }, { flag: 'loans_in_writing' }] },
    ], wait: 0, default: 'ok' },

  { id: 'friend_sorted', kind: 'follow-up', tone: 'good', feel: 'joy', title: 'הרכב יצא מהמוסך', cast: ['friend'],
    context: '{name:friend} {g.friend:מתקשר|מתקשרת}, והפעם בקול אחר.',
    variants: [
      { id: 'garage', need: ['chose:friend_asks_loan=time'], context: 'המוסכניק הוריד שלוש מאות שקל אחרי ששניכם עמדתם מולו רבע שעה בשתיקה. "לא ידעתי שלשתוק זו טקטיקה."' },
      { id: 'budget', need: ['chose:friend_asks_loan=check'], context: 'אחרי הערב עם המספרים האופניים הישנים נמכרו, תשלום אחד נדחה, והרכב יצא מהמוסך. "לא הלוואה הייתה חסרה לי. היה חסר לי מישהו שיכריח אותי לחשב."' },
    ],
    choices: [
      { id: 'glad', kind: 'other', label: 'לשמוח {g.friend:איתו|איתה}', effects: [{ rel: ['friend', 1] }, { mem: ['friend', 'budget'], if: ['variant:budget'] }] },
      { id: 'tease', kind: 'other', label: 'להזכיר {g.friend:לו|לה} את זה בכל הזדמנות, עד סוף החיים', effects: [{ rel: ['friend', 1] }, { trust: ['friend', 1] }, { mem: ['friend', 'budget'], if: ['variant:budget'] }] },
    ], wait: 0, default: 'glad' },

  { id: 'boss_remembers', kind: 'follow-up', tone: 'good', feel: 'pride', title: 'לא שכחתי', max: 2, cast: ['employer'], amounts: { bonus: 350 },
    context: '{name:employer} {g.employer:עוצר|עוצרת} אותך ליד הלוקרים. "לא שכחתי. {g:אתה בוחר|את בוחרת}."',
    choices: [
      { id: 'bonus', kind: 'money', label: 'תוספת חד־פעמית בתלוש ({amt:bonus})', effects: [{ in: ['extra', 'bonus', 'בונוס חד־פעמי מהעבודה'] }] },
      { id: 'letter', kind: 'other', label: 'מכתב המלצה כתוב, לכל מקרה', later: 'לא שווה כסף היום. אולי שווה הרבה ביום של חיפוש עבודה.', effects: [{ flag: 'reference_letter' }, { trust: ['employer', 1] }] },
      { id: 'shifts', kind: 'other', label: 'עדיפות בבחירת משמרות', effects: [{ flag: 'good_shifts' }, { energy: 1 }] },
    ], wait: 0, default: 'bonus' },

  { id: 'mentor_introduces', kind: 'follow-up', tone: 'good', feel: 'trust', title: 'מישהי שכדאי להכיר', cast: ['mentor'],
    context: '{name:mentor}: "יש מישהי שכדאי לך להכיר. היא עושה כבר עשר שנים את מה שמעניין אותך. אני לא {g.mentor:מבטיח|מבטיחה} שתצא מזה עבודה. אני {g.mentor:מבטיח|מבטיחה} שהיא תגיד לך את האמת."',
    choices: [
      { id: 'meet', kind: 'time', label: 'לקבוע איתה פגישה (בלוק זמן)', effects: [{ time: 1 }, { flag: 'intro_made' }, { rel: ['mentor', 1] }, { mem: ['mentor', 'came'] }] },
      { id: 'later', kind: 'postpone', label: 'לבקש את המספר, ולהתקשר כשתהיה שאלה ממוקדת', effects: [{ flag: 'intro_number' }] },
      { id: 'honest', kind: 'decline', label: 'להגיד בכנות שזה כבר לא הכיוון', later: '{name:mentor} {g.mentor:מעדיף|מעדיפה} "לא" כן על "כן" מנומס.', effects: [{ trust: ['mentor', 1] }, { mem: ['mentor', 'honest'] }] },
    ], wait: 1, default: 'later' },

  { id: 'rival_stumbles', kind: 'follow-up', tone: 'neutral', feel: 'reconciliation', title: 'קטנוע למכירה', cast: ['rival'],
    context: 'הקטנוע של {name:rival} עומד למכירה. מתברר שההחזר החודשי היה גבוה ממה ש{g.rival:חשב|חשבה}. הודעה: "רק בלי אמרתי לך." לא אמרת.',
    choices: [
      { id: 'listen', kind: 'time', label: 'להזמין לקפה, ולהקשיב (בלוק זמן)', effects: [{ time: 1 }, { rel: ['rival', 1] }, { trust: ['rival', 1] }, { mem: ['rival', 'was_there'] }] },
      { id: 'tip', kind: 'check', label: 'לשלוח את הטבלה שבה נרשמות ההוצאות שלך', effects: [{ rel: ['rival', 1] }, { mem: ['rival', 'was_there'] }] },
      { id: 'smile', kind: 'other', label: 'לחייך לעצמך, ולא לענות', effects: [{ mem: ['rival', 'ignored'] }] },
    ], wait: 1, default: 'smile' },

  { id: 'family_proud', kind: 'follow-up', tone: 'good', feel: 'pride', title: 'שיחה עם השכנה', max: 2, cast: ['family'],
    context: 'שמעת במקרה את {name:family} בטלפון עם השכנה: "לא, {g:הוא מסתדר לבד|היא מסתדרת לבד}. אני אפילו לא {g.family:צריך|צריכה} לשאול." כש{g.family:הוא רואה|היא רואה} אותך, השיחה עוברת מהר למזג האוויר.',
    choices: [
      { id: 'tease', kind: 'other', label: 'להגיד תודה, ולבקש שיפסיקו לדווח לשכנים', effects: [{ rel: ['family', 1] }] },
      { id: 'open', kind: 'check', label: 'לנצל את הרגע, ולספר גם מה עדיין מדאיג אותך', effects: [{ trust: ['family', 1] }, { mem: ['family', 'shared_plan'] }] },
      { id: 'pretend', kind: 'other', label: 'להעמיד פנים שלא שמעת כלום', effects: [{ energy: 1 }] },
    ], wait: 0, default: 'pretend' },

  { id: 'still_want_it', kind: 'follow-up', tone: 'neutral', feel: 'humour', title: 'שבוע אחרי', cast: [], amounts: { price: 390 },
    context: 'עבר שבוע.',
    variants: [
      { id: 'forgot', w: 1, context: 'רק עכשיו עולה בראש שהאוזניות בכלל קיימות.' },
      { id: 'cheaper', w: 1, amounts: { price: 340 }, context: 'הרצון לא עבר. גם המבצע "רק היום" עדיין שם, ועכשיו המחיר {amt:price}.' },
    ],
    choices: [
      { id: 'aside', kind: 'other', label: 'להעביר את הסכום ({amt:price}) לצד, לפני שמשהו אחר ינצנץ', need: ['variant:forgot'], effects: [{ flag: 'buffer_habit' }] },
      { id: 'shrug', kind: 'other', label: 'לא לעשות עם זה כלום', need: ['variant:forgot'], effects: [] },
      { id: 'buy', kind: 'money', label: 'לקנות ({amt:price})', need: ['variant:cheaper'], effects: [{ out: ['leisure', 'price', 'אוזניות'] }, { energy: 1 }] },
      { id: 'skip', kind: 'decline', label: 'לוותר בכל זאת', need: ['variant:cheaper'], effects: [] },
    ], wait: 0 },

  { id: 'gig_result', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'שבת בשוק', cast: ['partner'], amounts: { day: 120 },
    context: 'שבת בשוק הפשפשים עם {name:partner}.',
    variants: [
      { id: 'sold', w: 3, mod: [['regime:boom', 1]], rates: { ret: 14500 }, context: 'עד הצהריים נשאר ארגז אחד. {name:partner} {g.partner:סופר|סופרת} את הכסף פעמיים, {g.partner:רושם|רושמת} במחברת, ו{g.partner:מחלק|מחלקת} חצי־חצי עד השקל.' },
      { id: 'half', w: 2, mod: [['regime:slow', 1]], rates: { ret: 7000 }, context: 'גשם מעשר בבוקר. חצי מהסחורה חזרה הביתה בארגזים. {name:partner}: "אמרתי שאני לא {g.partner:מבטיח|מבטיחה}. נמכור את השאר לאט, או שנספוג."' },
    ],
    choices: [
      { id: 'take', kind: 'other', label: 'לקחת את החלק שלך', need: ['chose:partner_bulk_deal=in'], effects: [{ payout: ['gig', 'ret', 'החלק שלך ממכירות השוק'] }, { trust: ['partner', 1] }] },
      { id: 'box', kind: 'time', label: 'לקחת את החלק, ולקחת ארגז הביתה כדי לנסות למכור אותו לבד (בלוק זמן)', need: ['chose:partner_bulk_deal=in', 'variant:half'], later: 'אולי יימכר. אולי יישאר מתחת למיטה.',
        effects: [{ payout: ['gig', 'ret', 'החלק שלך ממכירות השוק'] }, { time: 1 }, { rel: ['partner', 1] }, { flag: 'gig_leftovers' }] },
      { id: 'again', kind: 'other', label: 'לקחת את החלק, ולהגיד שבפעם הבאה שוב', need: ['chose:partner_bulk_deal=in', 'variant:sold'], later: 'פעם אחת שהצליחה היא עדיין לא שיטה.',
        effects: [{ payout: ['gig', 'ret', 'החלק שלך ממכירות השוק'] }, { rel: ['partner', 1] }, { flag: 'gig_again' }] },
      { id: 'paid', kind: 'money', label: '{name:partner} {g.partner:מתעקש|מתעקשת} לשלם על היום ({amt:day}). לקבל', need: ['chose:partner_bulk_deal=hands'],
        effects: [{ in: ['side', 'day', 'יום עבודה בשוק'] }, { mem: ['partner', 'worked_together'] }] },
      { id: 'learn', kind: 'check', label: 'לוותר על התשלום, ולבקש ללמוד איך קובעים מחיר', need: ['chose:partner_bulk_deal=hands'],
        effects: [{ rel: ['partner', 1] }, { trust: ['partner', 1] }, { mem: ['partner', 'worked_together'] }] },
    ], wait: 1 },

  { id: 'landlord_answers', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'תשובה מבעל הדירה',
    when: { need: ['housing:rent'] }, cast: [], amounts: { half: 300 },
    context: 'הגיעה תשובה מבעל הדירה.',
    variants: [
      { id: 'fixes', w: 3, context: '"בדקתי את החוזה. זה עליי. הטכנאי יגיע ביום חמישי." שלושה ימים של מקלחות קרות, ואפס שקלים.' },
      { id: 'drags', w: 2, context: '"נראה. אני צריך לחשוב על זה." עבר שבוע, והמים עדיין קרים.' },
    ],
    choices: [
      { id: 'ok', kind: 'other', label: 'להודות לו, ולשמור את ההתכתבות', need: ['variant:fixes'], effects: [{ flag: 'lease_precedent' }] },
      { id: 'direct', kind: 'check', label: 'להודות, ולבקש את המספר של הטכנאי לפעם הבאה', need: ['variant:fixes'], effects: [{ flag: 'lease_precedent' }, { flag: 'knows_technician' }] },
      { id: 'push', kind: 'check', label: 'לשלוח תזכורת מנומסת עם הסעיף מהחוזה, ולחכות', need: ['variant:drags'], later: 'עוד שבוע קר, אולי. בסוף זה בדרך כלל עובד.', effects: [{ energy: -1 }, { flag: 'lease_precedent' }] },
      { id: 'split', kind: 'money', label: 'להתפשר: לשלם {amt:half} כדי שזה ייגמר', need: ['variant:drags'], effects: [{ out: ['home', 'half', 'חצי מתיקון הדוד'] }] },
    ], wait: 0 },
]);
