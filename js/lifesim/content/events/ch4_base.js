// מסלול חיים — chapter 4 ("שותף אמיתי") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch3_base.js.
// The theme is one: someone else's share. A partner joins the shop or a new joint venture (sim/partnership.js), and the cards are the people
// around that — the partner's own arc (trust · a disagreement about money · a test of the exit clause · a warm year), the mentor who asks
// the three questions of a clause, the rival who does not believe in paper, a family that wants to know who this is.
// The agreement itself is made with `ptn` effects (story contract v1.4: ctx.partner): a card PROPOSES (two wordings side by side: written and
// "by word of mouth"), a card or the board SIGNS. The numbers (the share, the capital, the notice, the multiple) are a hash of the seed and
// the proposal's tag, shown in the sheet on the board — a card never prints them and never promises what a partnership will bring.
// No choice is the right one: the unwritten partnership is a real option, and what it costs is shown by the game later, not said by a card.
// Every card is gated by `chapter>=4`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty.
const OPEN = 'ptn:open|ptn:active';
export const CH4_BASE = Object.freeze([
  // ---------------------------------------------------------------- the offer
  { id: 'c4_partner_intro', kind: 'story', base: true, tone: 'good', feel: 'hope', title: 'מישהו שרוצה להיכנס',
    when: { need: ['chapter>=4', '!ptn:active', '!ptn:open', '!flag:ptn_intro'], notWithin: { self: 5 } }, max: 3, weight: 9, cast: [], about: ['partner'], amounts: { coffee: 70 },
    context: '{name:partner} {g.partner:מזמין|מזמינה} אותך לקפה. "אני רוצה להציע לך משהו, ואני רוצה שנכתוב את זה. לא כי אני לא {g.partner:סומך|סומכת} עליך. כי בעוד שנה כל אחד מהצדדים יזכור אחרת, ויהיה בטוח שהוא צודק."',
    choices: [
      { id: 'shop', kind: 'check', label: 'שותף בחנות: לבקש שני נוסחים להשוואה', need: ['biz'], later: 'אחד בכתב ואחד בלחיצת יד. הם יחכו לך בלוח, עם כל המספרים, ואף אחד לא חתום.',
        effects: [{ meet: 'partner' }, { if: ['flag:partner_left'], back: 'partner' }, { ptn: ['propose', { tag: 's1w', mode: 'shop', written: true }] }, { ptn: ['propose', { tag: 's1h', mode: 'shop', written: false }] }, { flag: 'ptn_intro' }, { flag: 'ptn_shop' }, { time: 1 }, { follow: { id: 'c4_sheet', after: [1, 1] } }] },
      { id: 'venture', kind: 'check', label: 'מיזם חדש, עם הון משני הצדדים', later: 'ההון שלך יוצא מהחשבון ונרשם כנכס. כמה בדיוק, כתוב בלוח לפני כל חתימה.',
        effects: [{ meet: 'partner' }, { if: ['flag:partner_left'], back: 'partner' }, { ptn: ['propose', { tag: 'v1w', mode: 'venture', written: true, split: 'equal' }] }, { ptn: ['propose', { tag: 'v1h', mode: 'venture', written: false, split: 'equal' }] }, { flag: 'ptn_intro' }, { flag: 'ptn_venture' }, { time: 1 }, { follow: { id: 'c4_sheet', after: [1, 1] } }] },
      { id: 'work', kind: 'check', label: 'מיזם: העבודה שלי וההון של {name:partner}', later: 'בלי כסף מהחשבון. בתמורה, החלק שלך קטן ממחצית, והמיזם מתחיל ממה שהשותף שם.',
        effects: [{ meet: 'partner' }, { if: ['flag:partner_left'], back: 'partner' }, { ptn: ['propose', { tag: 'w1w', mode: 'venture', written: true, split: 'work' }] }, { ptn: ['propose', { tag: 'w1h', mode: 'venture', written: false, split: 'work' }] }, { flag: 'ptn_intro' }, { flag: 'ptn_work' }, { time: 1 }, { follow: { id: 'c4_sheet', after: [1, 1] } }] },
      { id: 'later', kind: 'decline', label: 'להגיד שלא עכשיו', later: 'ההצעה לא נעלמת, ו{name:partner} {g.partner:יזכור|תזכור} שנאמר בכנות.', effects: [{ mem: ['partner', 'declined_offer'] }] },
    ], wait: 1, default: 'later' },

  { id: 'c4_mentor_clause', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שלוש שאלות על סעיף',
    when: { need: ['chapter>=4', OPEN, 'rel:mentor>=1', '!flag:mentor_waiting'] }, weight: 5, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:קורא|קוראת} את ההצעה בלי למצמץ. "שלוש שאלות. מה קורה אם צד אחד רוצה לצאת? מי מחליט כשאין הסכמה? ומי יכול להוציא כסף בלי לשאול?" אחר כך {g.mentor:מחכה|מחכה} לתשובות.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול איפה זה כתוב בהצעה', later: 'שעה. ואולי תגלה ששלוש התשובות נמצאות רק בנוסח אחד מהשניים.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'clause_checked' }] },
      { id: 'own', kind: 'check', label: 'לענות על השלוש בכתב, לבד', later: 'זה לא עולה כסף. זה מראה מה {g:אתה|את} {g:יודע|יודעת} על מה ש{g:אתה|את} {g:עומד|עומדת} לחתום.', effects: [{ time: 1 }, { flag: 'clause_checked' }] },
      { id: 'skip', kind: 'other', label: 'להגיד שזה כבר יסתדר', later: '{name:mentor} לא {g.mentor:יתווכח|תתווכח}. {g.mentor:הוא רק יזכור|היא רק תזכור} שלא חזרת.', effects: [{ mem: ['mentor', 'ignored_advice'] }] },
    ], wait: 1, default: 'skip' },

  { id: 'c4_rival_verbal', kind: 'story', base: true, tone: 'neutral', feel: 'humour', title: 'שתי לחיצות יד',
    when: { need: ['chapter>=4', OPEN] }, weight: 3, cast: ['rival'], amounts: { coffee: 60 },
    context: '{name:rival} {g.rival:שמע|שמעה} שיש הסכם בכתב עם שותף. "אצלי אין חוזים. שתי לחיצות יד, והכול בפנים. מי שצריך נייר, כנראה לא {g.rival:סומך|סומכת}."',
    choices: [
      { id: 'paper', kind: 'other', label: 'להסביר למה כותבים, בלי להתווכח', later: 'זו לא דעה על {name:rival}. זו דעה על ההבדל בין מה שזוכרים ומה שנכתב.', effects: [{ mem: ['rival', 'asked_real'] }, { rel: ['rival', 1] }] },
      { id: 'laugh', kind: 'other', label: 'לצחוק ולהחליף נושא', effects: [{ mem: ['rival', 'kept_distance'] }] },
      { id: 'coffee', kind: 'money', label: 'להזמין לקפה, ולשמוע איך זה עובד אצלו', later: 'קפה אחד ({amt:coffee}), ושעה שמלמדת על מי שמוכן לעבוד בלי נייר.', effects: [{ out: ['social', 'coffee', 'קפה עם {name:rival}'] }, { time: 1 }, { mem: ['rival', 'kept_door'] }] },
    ], wait: 1, default: 'laugh' },

  { id: 'c4_family_asks', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מי זה בעצם',
    when: { need: ['chapter>=4', OPEN] }, weight: 3, cast: ['family'],
    context: 'בארוחה, {name:family} {g.family:שואל|שואלת} בעדינות: "השותף הזה. מה בדיוק חותמים? ומי מחליט כשיש ויכוח?" לא נשמע כמו חקירה. נשמע כמו מי שכבר שילם פעם על חתימה שלא קרא.',
    choices: [
      { id: 'show', kind: 'check', label: 'להראות את ההסכם ולעבור עליו ביחד', later: 'ההסכם הוא שלך, לא של הבית. אבל עין נוספת על סעיף יציאה היא לא עלבון.', effects: [{ time: 1 }, { trust: ['family', 1] }, { mem: ['family', 'showed_up'] }] },
      { id: 'explain', kind: 'other', label: 'להסביר במילים, בלי הנייר', effects: [{ rel: ['family', 1] }] },
      { id: 'mine', kind: 'other', label: 'להגיד שזה עניין שלך, ובטון טוב', later: 'זה נכון. ו{name:family} {g.family:ישמע|תשמע} את זה גם כשיהיה חם בשולחן.', effects: [{ mem: ['family', 'declined_help'] }] },
    ], wait: 1, default: 'explain' },

  { id: 'c4_friend_warns', kind: 'story', base: true, tone: 'neutral', feel: 'humour', title: 'שותפות זה כמו דירה',
    when: { need: ['chapter>=4', OPEN, 'rel:friend>=2'] }, weight: 2, cast: ['friend'],
    context: '{name:friend}: "שמעתי. שותפות זה כמו שותפים לדירה: מי שלא כותב מי קונה נייר טואלט, בסוף רב על נייר טואלט. כדאי לכתוב. גם את הדברים המגוחכים."',
    choices: [
      { id: 'list', kind: 'check', label: 'לשבת עם {name:friend} ולרשום מה עלול להתנגש', later: 'שעה של רשימה. חלק מהדברים ייראו קטנוניים, וחלק מהם יצאו האמת.', effects: [{ time: 1 }, { rel: ['friend', 1] }, { flag: 'clause_checked' }] },
      { id: 'thanks', kind: 'other', label: 'להודות ולהמשיך', effects: [{ mem: ['friend', 'showed_up'] }] },
    ], wait: 1, default: 'thanks' },

  // ---------------------------------------------------------------- the partner's arc: trust · money · the clause · a year
  { id: 'c4_numbers_night', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'המספרים, כולם',
    when: { need: ['chapter>=4', 'ptn:active', 'ptnMonths>=2', 'present:partner'] }, weight: 7, cast: ['partner'],
    context: '{name:partner} {g.partner:מגיע|מגיעה} עם מחשב פתוח. "ביקשת לראות את המספרים של החודש. הנה כולם, גם הפחות נעימים. עדיף לראות אותם ממני מאשר ממישהו אחר."',
    choices: [
      { id: 'together', kind: 'check', label: 'לעבור על כל שורה ביחד', later: 'ערב שלם. חלק מהשורות יצטרכו הסבר, וזה בדיוק הערך.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'showed_books'] }, { flag: 'ptn_books' }] },
      { id: 'glance', kind: 'other', label: 'להסתכל על השורה התחתונה ולהודות', effects: [{ rel: ['partner', 1] }, { mem: ['partner', 'showed_books'] }] },
      { id: 'wave', kind: 'other', label: 'להגיד שאין צורך, זה בלי תנאי', later: 'אמון הוא דבר טוב. הוא גם לא תחליף לשורה אחת שנבדקה.', effects: [{ mem: ['partner', 'waved_off'] }] },
    ], wait: 1, default: 'glance' },

  { id: 'c4_money_disagree', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מה עושים עם הרווח',
    when: { need: ['chapter>=4', 'ptn:active', 'ptnMonths>=5', 'present:partner'] }, weight: 7, cast: ['partner'],
    context: '{name:partner} רוצה שחלק מהרווח של הרבעון יישאר בעסק, ושלך "יחכה". יש צד שמעדיף שכל אחד יקבל את שלו כל חודש. {g.partner:הוא לא כועס|היא לא כועסת}, אבל הקול {g.partner:שלו|שלה} השתנה. "אני לא {g.partner:מבקש|מבקשת} שתסכים. אני {g.partner:מבקש|מבקשת} שיהיה ברור מי מחליט, ושיהיה כתוב מה הוחלט."',
    choices: [
      { id: 'rule', kind: 'check', label: 'להציע כלל קבוע, ולכתוב אותו', later: 'כלל שנכתב פעם אחת חוסך את אותו ויכוח כל רבעון. אולי לא תאהב אותו בכל רבעון.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'wrote_rule'] }, { flag: 'ptn_rule' }, { follow: { id: 'c4_money_after', after: [2, 3] } }] },
      { id: 'once', kind: 'other', label: 'להסכים הפעם, ולדון בזה ברבעון הבא', effects: [{ mem: ['partner', 'gave_way'] }, { follow: { id: 'c4_money_after', after: [2, 3] } }] },
      { id: 'hold', kind: 'other', label: 'להתעקש שכל אחד מקבל את שלו', later: 'זו זכות. זה גם משפיע על מה ש{name:partner} {g.partner:חושב|חושבת} על "ביחד".', effects: [{ mem: ['partner', 'held_firm'] }, { trust: ['partner', -1] }, { follow: { id: 'c4_money_after', after: [2, 3] } }] },
    ], wait: 1, default: 'once' },

  { id: 'c4_exit_question', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ומה אם רוצים לצאת',
    when: { need: ['chapter>=4', 'ptn:active', 'ptnMonths>=8', 'present:partner', '!ptn:ending'] }, weight: 7, cast: ['partner'],
    context: '{name:partner} {g.partner:מסתכל|מסתכלת} על הכוס. "קיבלתי הצעה, לא סגרתי כלום. אבל שאלתי את עצמי ולא ידעתי לענות: מה בעצם כתוב אצלנו אם מישהו רוצה לצאת?"',
    choices: [
      { id: 'read', kind: 'check', label: 'להוציא את ההסכם ולקרוא את הסעיף ביחד', need: ['ptn:written'], later: 'הודעה מראש, נוסחה למחיר, ודרך לסגור מחלוקת. זה מה שכתוב, וזה מה שיקרה.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'read_clause'] }, { flag: 'clause_read' }, { follow: { id: 'c4_exit_notice', after: [1, 2], chanceBp: 3000, else: { id: 'c4_exit_stays', after: [1, 2] } } }] },
      { id: 'recall', kind: 'other', label: 'לענות מהזיכרון, מה שנזכר', need: ['!ptn:written'], later: 'כל צד זוכר משהו. אין מה שמכריע ביניהם.', effects: [{ flag: 'ptn_unwritten_exit' }, { follow: { id: 'c4_exit_notice', after: [1, 2], chanceBp: 3000, else: { id: 'c4_exit_stays', after: [1, 2] } } }] },
      { id: 'stay', kind: 'other', label: 'לבקש שיישאר עוד חצי שנה', later: 'בקשה אחת לא משנה מה כתוב. היא כן משנה מה {name:partner} {g.partner:מרגיש|מרגישה}.', effects: [{ mem: ['partner', 'asked_to_stay'] }, { follow: { id: 'c4_exit_notice', after: [1, 2], chanceBp: 2500, else: { id: 'c4_exit_stays', after: [1, 2] } } }] },
    ], wait: 1, default: 'stay' },

  { id: 'c4_warm_year', kind: 'story', base: true, tone: 'good', feel: 'joy', title: 'שנה ביחד',
    when: { need: ['chapter>=4', 'ptn:active', 'ptn:written', 'ptnMonths>=12', 'present:partner'] }, weight: 9, cast: ['partner'], amounts: { cake: 90 },
    context: '{name:partner} {g.partner:מניח|מניחה} על השולחן עוגה קטנה ותיקייה. "שנה. לא חשבתי שנגיע, ולא כי לא האמנתי בך. כי רוב הדברים שמתחילים בשניים נגמרים באחד. אצלנו הכול כתוב, וזה, כנראה, עוזר."',
    choices: [
      { id: 'cake', kind: 'money', label: 'להתכבד, ולהוסיף בקבוק', later: 'עוגה ובקבוק ({amt:cake}). וערב שיישאר.', effects: [{ out: ['social', 'cake', 'חגיגה קטנה עם {name:partner}'] }, { rel: ['partner', 1] }, { flag: 'ptn_year' }] },
      { id: 'update', kind: 'check', label: 'לשבת ולעדכן מה שכבר לא מתאים בהסכם', later: 'שעה של עבודה אחרי שנה לא מעידה על חוסר אמון. היא ההפך.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'kept_word'] }, { flag: 'ptn_year' }] },
      { id: 'thanks', kind: 'other', label: 'להודות, ולחזור לעבוד', effects: [{ rel: ['partner', 1] }, { flag: 'ptn_year' }] },
    ], wait: 1, default: 'thanks' },

  { id: 'c4_no_paper_gap', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מי קנה את המכונה',
    when: { need: ['chapter>=4', 'ptn:active', '!ptn:written', 'ptnMonths>=4', 'present:partner'] }, weight: 8, cast: ['partner'],
    context: 'שאלה קטנה: מי קנה את המכונה החדשה, ומי אמור להחזיר למי על החצי? {name:partner} {g.partner:זוכר|זוכרת} שסוכם אחרת. אף אחד לא משקר, ואין מה לפתוח, כי לא נכתב כלום.',
    choices: [
      { id: 'write', kind: 'check', label: 'לשבת היום ולכתוב מה שכבר סוכם', later: 'נייר מאוחר עדיף על בלי נייר. הוא לא ישנה את מה שכבר נחתם בעל פה, ויעזור מכאן והלאה.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'wrote_rule'] }, { flag: 'ptn_late_paper' }, { ptn: ['paper'] }] },
      { id: 'split', kind: 'money', label: 'לחלק את ההפרש באמצע ולסיים', later: 'זה סוגר את המכונה, לא את השאלה הבאה.', effects: [{ out: ['shop', 'half', 'חצי מהמכונה'] }, { mem: ['partner', 'gave_way'] }], },
      { id: 'drop', kind: 'other', label: 'להשאיר את זה, זה לא שווה ויכוח', effects: [{ mem: ['partner', 'gave_way'] }] },
    ], amounts: { half: 600 }, wait: 1, default: 'drop' },

  // ---------------------------------------------------------------- the business around the partnership
  { id: 'c4_supplier_terms', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מחיר טוב על כמות',
    when: { need: ['chapter>=4', 'ptn:shop', 'ptnMonths>=3', 'present:partner'] }, weight: 4, cast: ['partner'], amounts: { order: 1500 },
    context: 'ספק מציע מחיר טוב על הזמנה גדולה, לשבוע אחד בלבד. ההזמנה ({amt:order}) נכנסת בסמכות של כל אחד מהצדדים, ו{name:partner} לא {g.partner:נמצא|נמצאת} בחנות עד הערב.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לחכות עד הערב ולשאול את {name:partner}', later: 'אולי המחיר יזוז. ואולי יתברר שגם החלטה קטנה נשאלת.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'asked_first'] }, { follow: { id: 'c4_supplier_after', after: [1, 2] } }] },
      { id: 'sign', kind: 'money', label: 'להזמין לבד, זה בסמכות שלך', later: 'ההזמנה בתוך הסמכות. איך {name:partner} {g.partner:יקבל|תקבל} את זה, זה כבר סיפור אחר.', effects: [{ out: ['shop', 'order', 'הזמנה גדולה אצל הספק'] }, { mem: ['partner', 'decided_alone'] }, { follow: { id: 'c4_supplier_after', after: [1, 2] } }] },
      { id: 'pass', kind: 'decline', label: 'לוותר על המחיר', effects: [{ mem: ['partner', 'asked_first'] }] },
    ], wait: 1, default: 'pass' },

  { id: 'c4_shared_bill', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'חשבון על שם אחד',
    when: { need: ['chapter>=4', 'ptn:active', 'ptnMonths>=2', 'present:partner'] }, weight: 3, cast: ['partner'], amounts: { bill: 800 },
    context: 'חשבון של {amt:bill} הגיע על שמך, בעד משהו שנעשה ביחד. {name:partner} {g.partner:מסכים|מסכימה} שזה משותף, ו"נסדר את זה כשיהיה זמן".',
    choices: [
      { id: 'pay', kind: 'money', label: 'לשלם, ולרשום מה מגיע חזרה', later: 'אם לא תרשום, בעוד חצי שנה אף אחד לא יזכור.', effects: [{ out: ['shop', 'bill', 'חשבון משותף שהגיע על שמך'] }, { flag: 'ptn_noted' }] },
      { id: 'ask', kind: 'other', label: 'לבקש מ{name:partner} לשלם את חלקו ישר', later: 'בקשה פשוטה. ההסכם לא צריך להיות מורכב כדי שיכבדו אותו.', effects: [{ mem: ['partner', 'settled'] }] },
      { id: 'settle', kind: 'check', label: 'לסגור את זה עכשיו, בשיחה של דקה', effects: [{ out: ['shop', 'bill', 'חשבון משותף'] }, { trust: ['partner', 1] }, { mem: ['partner', 'settled'] }] },
    ], wait: 1, default: 'pay' },

  { id: 'c4_bank_question', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מה הבנק רואה',
    when: { need: ['chapter>=4', 'ptn:shop', 'ptnMonths>=2'] }, weight: 2, cast: [],
    context: 'פקידת הבנק, בעניין אחר לגמרי, מעירה: "אם יהיה צורך באשראי על החנות, נחשב רק את החלק שלך. החלק של השותף שייך לשותף, גם אם הכול רשום על שם אחד." זו לא אזהרה. זה פשוט איך שזה עובד.',
    choices: [
      { id: 'understood', kind: 'other', label: 'להודות ולרשום לעצמך', later: 'מה שנחשב לשלך הוא החלק שלך. זה נכון גם לאשראי וגם למה שאפשר למשכן.', effects: [{ flag: 'ptn_credit_known' }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה זה אומר על הלוואה בכלל', later: 'הסבר של עשר דקות, בלי עלות.', effects: [{ time: 1 }, { flag: 'ptn_credit_known' }] },
    ], wait: 1, default: 'understood' },

  { id: 'c4_dispute_open', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מחלוקת פתוחה',
    when: { need: ['chapter>=4', 'ptn:dispute', 'present:partner'] }, weight: 20, cast: ['partner'],
    context: 'בהחלטה של הרבעון אין הסכמה, וזה כבר לא ויכוח בטלפון. {name:partner} {g.partner:לא מסתיר|לא מסתירה}: "אני לא רוצה לנצח. אני רוצה שנסגור את זה, כי מחלוקת שנשארת פתוחה מרעילה כל שיחה."',
    choices: [
      { id: 'mediate', kind: 'money', label: 'לפנות לגישור, לפי ההסכם', need: ['ptn:written'], later: 'עלות קבועה, ויש מי שמקשיב לשני הצדדים. ההחלטה של הרבעון תהיה מה שנבחר בצד שלך.', effects: [{ ptn: ['resolve', 'mediate'] }, { trust: ['partner', 1] }, { mem: ['partner', 'mediated'] }] },
      { id: 'concede', kind: 'other', label: 'להסכים הפעם לדעת של {name:partner}', later: 'בלי עלות. זה לא ניצחון ולא הפסד: זה רבעון אחד.', effects: [{ ptn: ['resolve', 'concede'] }, { mem: ['partner', 'gave_way'] }] },
      { id: 'talk', kind: 'check', label: 'לשבת איתו שעה לפני שמחליטים', later: 'שעה שמוסיפה הבנה, ולא סוגרת את המחלוקת בעצמה.', effects: [{ time: 1 }, { trust: ['partner', 1] }] },
    ], wait: 1, default: 'concede' },
]);
