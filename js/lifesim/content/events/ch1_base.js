// מסלול חיים — chapter 1 base events (brief §13, §20; GDD §7). DATA ONLY: no logic, no imports. Amounts are whole ₪ and are
// GAME ASSUMPTIONS (team 2 reviews the numbers). The format and the condition language are documented in ../../story.js and
// in docs/life-sim/PROGRESS.md (team 7 section).
//
// Every event: appearance conditions (when) · context · cast · 2–4 reasonable choices (money / time / check together /
// postpone / decline) with their immediate cost (computed from `effects`) and a `later` line that says what is NOT certain ·
// follow-ups · waiting time (wait, default) · repetition guards (max, notWithin) · contradiction guards (need, cast, assets).
// tone: good | neutral | hard (after a hard card no new hard card is drawn for two months). feel: the emotion it is for.
// Declining is never scored as wrong: it is remembered by the person, and that is all. Helping never promises a return.
//
// Text tokens: {name:friend} {title:mentor} {amt:key} · {g:זכר|נקבה} the player's form · {g.friend:זכר|נקבה} the character's.
export const CH1_BASE = Object.freeze([
  { id: 'first_payslip', kind: 'story', base: true, tone: 'good', feel: 'pride', title: 'התלוש הראשון',
    when: { maxMonth: 14, need: ['worked>=1'] }, weight: 6, cast: ['family'], amounts: { meal: 180, treat: 120 },
    context: 'התלוש הראשון הגיע, ואיתו המשכורת הראשונה בחשבון. {name:family} {g.family:שואל|שואלת}, חצי בצחוק: "נו, ומה עושים עם כל הכסף הזה?"',
    choices: [
      { id: 'treat', kind: 'money', label: 'להזמין את המשפחה לארוחה ({amt:meal})', later: 'ערב אחד, וזיכרון שנשאר.',
        effects: [{ out: ['social', 'meal', 'ארוחה עם המשפחה'] }, { rel: ['family', 1] }, { mem: ['family', 'treated'] }, { follow: { id: 'family_proud', after: [3, 6], chanceBp: 7000 } }] },
      { id: 'plan', kind: 'check', label: 'לעבור עם {name:family} על התלוש: ברוטו, ניכויים, נטו', later: 'לא עולה כסף. אולי תגלו ששניכם לא ידעתם מה זה "דמי בריאות".',
        effects: [{ trust: ['family', 1] }, { mem: ['family', 'shared_plan'] }, { follow: { id: 'family_proud', after: [3, 6], chanceBp: 6000 } }] },
      { id: 'self', kind: 'money', label: 'לקנות לעצמך משהו קטן ({amt:treat})', effects: [{ out: ['leisure', 'treat', 'פינוק מהמשכורת הראשונה'] }, { energy: 1 }] },
      { id: 'save', kind: 'other', label: 'לא לגעת: הכול נשאר בחשבון', effects: [{ flag: 'first_pay_saved' }] },
    ], wait: 1, default: 'save' },

  { id: 'friend_asks_loan', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'בקשה מחבר', tags: ['money-ask'],
    when: { minMonth: 4, need: ['rel:friend>=2', 'cash>=3000', 'opp:idle', '!lent:friend>=1'], notWithin: { tags: [['money-ask', 6]] } }, weight: 3, cast: ['friend'], amounts: { loan: 2000 },
    context: '{name:friend} {g.friend:מתקשר|מתקשרת} בערב. הרכב {g.friend:שלו|שלה} תקוע במוסך, ובלי רכב אין עבודה. "אני {g.friend:צריך|צריכה} {amt:loan} עד המשכורת הבאה. אני {g.friend:יודע|יודעת} שזה לא נעים לבקש."',
    choices: [
      { id: 'lend', kind: 'money', label: 'להלוות {amt:loan}', later: 'אולי יחזור בזמן, אולי יידחה. אין על זה חוזה.',
        effects: [{ lend: ['friend', 'loan', 'הלוואה ל{name:friend}'] }, { rel: ['friend', 1] }, { mem: ['friend', 'lent'] },
          { follow: { id: 'friend_repays', after: [2, 4], chanceBp: 6500, else: { id: 'friend_avoids', after: [3, 5] } } }] },
      { id: 'time', kind: 'time', label: 'לבוא למוסך ולעזור להתמקח על המחיר (בלוק זמן)', later: 'לא בטוח שזה יוריד שקל. {g.friend:הוא לא יעמוד|היא לא תעמוד} שם לבד.',
        effects: [{ time: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'helped_time'] }, { follow: { id: 'friend_sorted', after: [1, 2] } }] },
      { id: 'check', kind: 'check', label: 'לשבת יחד על המספרים: כמה באמת חסר, ועד מתי (בלוק זמן)', later: 'אולי יתברר שחסר פחות. אולי יותר.',
        effects: [{ time: 1 }, { trust: ['friend', 1] }, { mem: ['friend', 'checked'] }, { follow: { id: 'friend_sorted', after: [1, 2] } }] },
      { id: 'decline', kind: 'decline', label: 'לומר בכנות שכרגע אין לך מאיפה', later: 'אולי {g.friend:יתאכזב|תתאכזב}. זו עדיין תשובה הוגנת.',
        effects: [{ mem: ['friend', 'declined'] }] },
    ], wait: 2, default: 'decline' },

  { id: 'boss_extra_shift', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'משמרת נוספת',
    when: { need: ['jobMonths>=2'], notWithin: { self: 5 } }, max: 3, weight: 3, cast: ['employer'], amounts: { shift: 420, half: 210 },
    context: '{name:employer} {g.employer:תופס|תופסת} אותך בסוף המשמרת: "ביטלו לי את שישי. {g:אתה יכול|את יכולה} לכסות? משלמים כרגיל, ועוד קצת."',
    choices: [
      { id: 'take', kind: 'time', label: 'לקחת את המשמרת (תוספת של {amt:shift}, בלוק זמן)', later: 'שישי אחד פחות לנוח.',
        effects: [{ in: ['extra', 'shift', 'משמרת נוספת'] }, { time: 1 }, { energy: -1 }, { trust: ['employer', 1] }, { mem: ['employer', 'took_shift'] },
          { follow: { id: 'boss_remembers', after: [3, 6], chanceBp: 6000 } }] },
      { id: 'half', kind: 'other', label: 'להציע חצי משמרת, עד הצהריים (תוספת של {amt:half})',
        effects: [{ in: ['extra', 'half', 'חצי משמרת נוספת'] }, { mem: ['employer', 'took_half'] }] },
      { id: 'decline', kind: 'decline', label: 'לומר שהפעם זה לא מסתדר', later: 'פעם אחת זה בסדר גמור. מעסיקים זוכרים דפוסים, לא מקרים.',
        effects: [{ mem: ['employer', 'declined_shift'] }] },
    ], wait: 0, default: 'decline' },

  { id: 'sibling_show', kind: 'story', base: true, tone: 'good', feel: 'joy', title: 'כיסא בשורה הראשונה',
    when: { minMonth: 2 }, weight: 2, cast: ['family'], amounts: { flowers: 40 },
    context: 'אחותך הקטנה מופיעה בסוף החודש עם להקת הריקוד, ושמרה לך כיסא בשורה הראשונה. {name:family}: "היא סופרת את הימים. רק {g:שתדע|שתדעי}."',
    choices: [
      { id: 'go', kind: 'time', label: 'להגיע, ולמחוא כפיים הכי חזק באולם (בלוק זמן)',
        effects: [{ time: 1 }, { energy: 1 }, { rel: ['family', 1] }, { mem: ['family', 'showed_up'] }] },
      { id: 'flowers', kind: 'money', label: 'להגיע עם זר קטן ({amt:flowers}, בלוק זמן)',
        effects: [{ time: 1 }, { out: ['social', 'flowers', 'זר לאחות הקטנה'] }, { energy: 1 }, { rel: ['family', 1] }, { mem: ['family', 'showed_up'] }] },
      { id: 'video', kind: 'postpone', label: 'לבקש שיצלמו, ולצפות יחד בשבת', later: 'היא תסלח. היא גם תזכיר לך את זה עד גיל שלושים.',
        effects: [{ mem: ['family', 'watched_later'] }] },
      { id: 'miss', kind: 'decline', label: 'לוותר הפעם', effects: [{ mem: ['family', 'missed'] }] },
    ], wait: 1, default: 'video' },

  { id: 'mentor_coffee', kind: 'story', base: true, tone: 'good', feel: 'doubt', title: 'קפה ושאלה אחת',
    when: { minMonth: 3, need: ['!flag:mentor_waiting', 'rel:mentor>=1'], notWithin: { self: 8 } }, max: 3, weight: 3, cast: ['mentor'],
    context: '{name:mentor}, {title:mentor}, {g.mentor:מציע|מציעה} קפה. אצל {name:mentor} זה תמיד מגיע עם שאלה אחת לא נוחה: "מה {g:אתה רוצה|את רוצה} שיהיה אחרת בעוד שנה, ומה נעשה החודש בשביל זה?"',
    choices: [
      { id: 'go', kind: 'time', label: 'ללכת, ולנסות לענות בכנות (בלוק זמן)', later: 'אין הבטחה שיוצאים עם תשובה. בדרך כלל יוצאים עם שאלה טובה יותר.',
        effects: [{ time: 1 }, { rel: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { follow: { id: 'mentor_introduces', after: [2, 4], chanceBp: 5500 } }] },
      { id: 'write', kind: 'other', label: 'לשלוח בכתב את השאלה שהכי מטרידה אותך', effects: [{ mem: ['mentor', 'wrote'] }] },
      { id: 'decline', kind: 'decline', label: 'להגיד תודה, ולא החודש', effects: [{ mem: ['mentor', 'declined'] }] },
    ], wait: 1, default: 'decline' },

  { id: 'landlord_boiler', kind: 'story', base: true, tone: 'hard', feel: 'doubt', title: 'הדוד התקלקל',
    when: { minMonth: 4, need: ['housing:rent'] }, weight: 2, cast: [], amounts: { half: 300 },
    context: 'הדוד בדירה התקלקל. בעל הדירה בטלפון: "זה בלאי משימוש. נתחלק חצי־חצי, {amt:half} כל אחד, ויש לי טכנאי למחר." בחוזה שלך כתוב משהו על תיקונים, אבל הוא לא נפתח מאז החתימה.',
    choices: [
      { id: 'pay', kind: 'money', label: 'להסכים ולשלם {amt:half}', later: 'מים חמים מחר. ותקדים לפעם הבאה.', effects: [{ out: ['home', 'half', 'חצי מתיקון הדוד'] }] },
      { id: 'check', kind: 'check', label: 'לקרוא את החוזה ולענות בכתב, בנימוס (בלוק זמן)', later: 'אולי התיקון עליו. אולי זה עוד שבוע של מקלחות קרות.',
        effects: [{ time: 1 }, { energy: -1 }, { flag: 'read_lease' }, { follow: { id: 'landlord_answers', after: [1, 1] } }] },
      { id: 'mentor', kind: 'check', label: 'לשאול קודם את {name:mentor} מה מקובל', need: ['present:mentor'], later: 'עוד יום בלי מים חמים, ותשובה מבוססת יותר.',
        effects: [{ energy: -1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'read_lease' }, { follow: { id: 'landlord_answers', after: [1, 1] } }] },
    ], wait: 0, default: 'check' },

  { id: 'home_chores_deal', kind: 'story', base: true, tone: 'neutral', feel: 'humour', title: 'הסכם שישי',
    when: { minMonth: 2, need: ['housing:family', 'job'] }, weight: 2, cast: ['family'], amounts: { shop: 200 },
    context: '{name:family} {g.family:מניח|מניחה} רשימה על השולחן: "מי שמרוויח משכורת יכול גם לעשות קניות. הצעה: שישי עליך, קניות ובישול, ואף אחד לא אומר מילה על המגבת שעל הרצפה."',
    choices: [
      { id: 'deal', kind: 'time', label: 'לסגור עסקה: שישי עליך (בלוק זמן)', effects: [{ time: 1 }, { rel: ['family', 1] }, { mem: ['family', 'home_deal'] }] },
      { id: 'cash', kind: 'money', label: 'להציע להשתתף בקניות במקום לבשל ({amt:shop})', effects: [{ out: ['home', 'shop', 'השתתפות בקניות לבית'] }, { mem: ['family', 'paid_share'] }] },
      { id: 'trade', kind: 'other', label: 'להתמקח: שישי כן, שישי לא, והמגבת נשארת', later: 'משא ומתן ראשון בחיים, מול צד מנוסה בהרבה.',
        effects: [{ trust: ['family', 1] }, { mem: ['family', 'negotiated'] }] },
      { id: 'later', kind: 'postpone', label: 'לבקש לחזור לזה אחרי החודש העמוס', effects: [{ mem: ['family', 'postponed'] }] },
    ], wait: 1, default: 'later' },

  { id: 'after_surprise_bill', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'אחרי ההפתעה',
    when: { minMonth: 2, need: ['shockRecent'] }, weight: 3, cast: [],
    context: 'ההוצאה הלא צפויה מהתקופה האחרונה עדיין יושבת לך בראש. לא הסכום: ההפתעה. כמה כאלה עוד מחכות השנה?',
    choices: [
      { id: 'habit', kind: 'other', label: 'לפתוח "קופת הפתעות": סכום קטן בצד מכל משכורת', later: 'זה לא מונע את ההפתעה הבאה. רק מוריד לה את העוקץ.', effects: [{ flag: 'buffer_habit' }] },
      { id: 'talk', kind: 'time', label: 'לשאול את {name:family} איך מתמודדים עם זה בבית (בלוק זמן)', need: ['present:family'],
        effects: [{ time: 1 }, { rel: ['family', 1] }, { mem: ['family', 'asked_advice'] }] },
      { id: 'shrug', kind: 'other', label: 'להמשיך הלאה. קורה', effects: [{ flag: 'shrugged' }] },
    ], wait: 1, default: 'shrug' },

  { id: 'rival_brags', kind: 'story', base: true, tone: 'neutral', feel: 'humour', title: 'קטנוע חדש',
    when: { minMonth: 3 }, weight: 2, cast: ['rival'],
    context: '{name:rival}, מהשכבה שלך, {g.rival:מעלה|מעלה} תמונה עם קטנוע חדש וכיתוב: "מי שעובד חכם לא צריך לעבוד קשה." שעה אחר כך מגיעה הודעה פרטית: "ומה איתך? עדיין באותו מקום?"',
    choices: [
      { id: 'congrats', kind: 'other', label: 'לפרגן, בלי ציניות', effects: [{ rel: ['rival', 1] }, { mem: ['rival', 'congratulated'] }, { follow: { id: 'rival_stumbles', after: [4, 8], chanceBp: 5000 } }] },
      { id: 'compare', kind: 'check', label: 'לשאול ישר: כמה עלה, וכמה זה יוצא בחודש?', later: 'אולי יש כאן משהו ללמוד. אולי התמונה יפה מהמספרים.',
        effects: [{ trust: ['rival', 1] }, { mem: ['rival', 'compared'] }, { follow: { id: 'rival_stumbles', after: [4, 8], chanceBp: 6000 } }] },
      { id: 'ignore', kind: 'decline', label: 'לא לענות. מחר יום עבודה', effects: [{ mem: ['rival', 'ignored'] }] },
    ], wait: 1, default: 'ignore' },

  { id: 'family_dinner', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ומה הלאה?',
    when: { minMonth: 5 }, weight: 2, cast: ['family'],
    context: 'ארוחת שישי. בין המנה העיקרית לקינוח {name:family} {g.family:מניח|מניחה} את המזלג.',
    variants: [
      { id: 'firm', need: ['tpl:r2'], context: '"בעסק שואלים מתי {g:אתה נכנס|את נכנסת} לזה ברצינות. אני לא {g.family:לוחץ|לוחצת}. אני רק {g.family:אומר|אומרת} ששואלים."' },
      { id: 'home', need: ['!tpl:r2', 'has:obligation'], context: '"מה ש{g:אתה מעביר|את מעבירה} הביתה כל חודש זה לא מובן מאליו, ואני {g.family:יודע|יודעת} את זה. אני רק לא רוצה שזה יבוא על חשבון החיים שלך. מה התוכנית?"' },
      { id: 'plain', need: ['!tpl:r2', '!has:obligation'], context: '"אז מה הלאה? לימודים? עבודה? אני לא {g.family:לוחץ|לוחצת}, אני {g.family:מתעניין|מתעניינת}." כל מי שיושב ליד השולחן יודע שזה אותו דבר.' },
    ],
    choices: [
      { id: 'share', kind: 'check', label: 'לפתוח את המספרים: כמה נכנס, כמה יוצא, ומה היעד לשנה', later: 'זה חושף. לפעמים זה גם הופך שופטים לשותפים.',
        effects: [{ trust: ['family', 1] }, { mem: ['family', 'shared_plan'] }, { follow: { id: 'family_proud', after: [3, 6], chanceBp: 6500 } }] },
      { id: 'boundary', kind: 'postpone', label: 'לומר שעוד מוקדם, ושיהיה עדכון כשיהיה מה לספר', later: 'גבול שנאמר בנועם הוא לא חוצפה.', effects: [{ mem: ['family', 'boundary'] }] },
      { id: 'promise', kind: 'other', label: 'להבטיח את מה שרוצים לשמוע', later: 'ארוחה שקטה היום. הבטחות נזכרות.', effects: [{ rel: ['family', 1] }, { mem: ['family', 'promised'] }, { flag: 'promised_family' }] },
    ], wait: 0, default: 'boundary' },

  { id: 'payday_temptation', kind: 'story', base: true, tone: 'neutral', feel: 'humour', title: 'מבצע "רק היום"',
    when: { minMonth: 2, need: ['job', 'cash>=1500'] }, weight: 2, cast: [], amounts: { price: 390 },
    context: 'יום אחרי המשכורת. האוזניות שרצית כבר חודשיים במבצע "רק היום": {amt:price}. הטיימר באתר סופר לאחור, כמו בכל יום אחר.',
    choices: [
      { id: 'buy', kind: 'money', label: 'לקנות ({amt:price})', effects: [{ out: ['leisure', 'price', 'אוזניות'] }, { energy: 1 }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות שבוע, ולראות אם עדיין רוצים', later: 'אולי המבצע ייגמר. אולי הוא אף פעם לא נגמר.', effects: [{ follow: { id: 'still_want_it', after: [1, 1] } }] },
      { id: 'aside', kind: 'other', label: 'לוותר, ולהעביר את אותו סכום לצד', effects: [{ flag: 'buffer_habit' }] },
    ], wait: 0, default: 'wait' },

  { id: 'cousin_wedding', kind: 'story', base: true, tone: 'good', feel: 'joy', title: 'חתונה במשפחה',
    when: { minMonth: 6 }, weight: 2, cast: ['family'], amounts: { gift: 400, small: 200, share: 250 },
    context: 'בת דודה מתחתנת בחודש הבא. {name:family}: "כולנו הולכים. ולגבי המתנה: כל אחד נותן מה שהוא יכול, ואף אחד לא בודק." כולם יודעים שבודקים.',
    choices: [
      { id: 'full', kind: 'money', label: 'ללכת, עם מתנה מקובלת ({amt:gift})', effects: [{ out: ['social', 'gift', 'מתנה לחתונה'] }, { energy: 1 }, { rel: ['family', 1] }, { mem: ['family', 'showed_up'] }] },
      { id: 'small', kind: 'money', label: 'ללכת, עם מתנה צנועה וברכה בכתב יד ({amt:small})', later: 'יהיה מי שירים גבה. הכלה תזכור את הברכה.',
        effects: [{ out: ['social', 'small', 'מתנה לחתונה'] }, { energy: 1 }, { mem: ['family', 'showed_up'] }] },
      { id: 'joint', kind: 'check', label: 'לתאם מתנה משותפת עם בני הדודים ({amt:share})', effects: [{ out: ['social', 'share', 'חלק במתנה משותפת'] }, { energy: 1 }, { mem: ['family', 'showed_up'] }] },
      { id: 'skip', kind: 'decline', label: 'לא ללכת, ולשלוח ברכה חמה', effects: [{ mem: ['family', 'missed'] }] },
    ], wait: 1, default: 'skip' },

  { id: 'quiet_weekend', kind: 'story', base: true, tone: 'good', feel: 'rest', title: 'סוף שבוע ריק',
    when: { minMonth: 2, notWithin: { self: 7 } }, max: 3, weight: 3, cast: [],
    context: 'סוף שבוע בלי שום תוכנית. הטלפון שקט, ואף אחד לא צריך ממך כלום.',
    choices: [
      { id: 'rest', kind: 'other', label: 'לא לעשות כלום, ולעשות את זה היטב', effects: [{ energy: 2 }] },
      { id: 'beach', kind: 'time', label: 'לגרור את {name:friend} לים (בלוק זמן)', need: ['present:friend'], effects: [{ time: 1 }, { energy: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'hung_out'] }] },
      { id: 'papers', kind: 'other', label: 'שעה אחת של סדר: תלושים, חשבונות, סיסמאות', later: 'משעמם. מי שעשה את זה פעם יודע כמה שקט יש אחר כך.', effects: [{ flag: 'papers_in_order' }] },
    ], wait: 0, default: 'rest' },

  { id: 'friend_birthday', kind: 'story', base: true, tone: 'good', feel: 'joy', title: 'יום הולדת',
    when: { minMonth: 2, need: ['rel:friend>=2'] }, weight: 2, cast: ['friend'], amounts: { picnic: 120, gift: 80 },
    context: 'ל{name:friend} יש יום הולדת בשבוע הבא, ו{g.friend:הוא טוען שהוא לא רוצה|היא טוענת שהיא לא רוצה} "שום דבר". אף אחד לא מאמין לזה.',
    choices: [
      { id: 'picnic', kind: 'money', label: 'לארגן פיקניק הפתעה עם החבר׳ה ({amt:picnic}, בלוק זמן)',
        effects: [{ time: 1 }, { out: ['social', 'picnic', 'פיקניק יום הולדת'] }, { energy: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'celebrated'] }] },
      { id: 'cake', kind: 'time', label: 'לאפות עוגה לבד. היא תצא עקומה (בלוק זמן)', later: 'עוגה עקומה זוכרים יותר שנים מעוגה קנויה.',
        effects: [{ time: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'celebrated'] }] },
      { id: 'gift', kind: 'money', label: 'לקנות מתנה קטנה ({amt:gift})', effects: [{ out: ['social', 'gift', 'מתנת יום הולדת'] }, { mem: ['friend', 'celebrated'] }] },
      { id: 'call', kind: 'other', label: 'להתקשר בחצות ולשיר את כל השיר, בזיוף מלא', effects: [{ mem: ['friend', 'called'] }] },
    ], wait: 0, default: 'call' },

  { id: 'employer_feedback', kind: 'story', base: true, tone: 'neutral', feel: 'pride', title: 'חמש דקות אחרי המשמרת',
    when: { need: ['jobMonths>=5'] }, weight: 2, cast: ['employer'],
    context: '{name:employer} {g.employer:מבקש|מבקשת} חמש דקות אחרי המשמרת. "שני דברים. אחד: לקוחות שואלים עליך בשם, וזה לא קורה הרבה. שניים: {g:אתה מאחר|את מאחרת} בפתיחות. לא בהרבה. מספיק שאני {g.employer:שם|שמה} לב."',
    choices: [
      { id: 'goal', kind: 'check', label: 'לשאול: מה צריך לקרות כדי שנדבר על העלאה?', later: 'אולי יגיע יעד ברור. אולי תשובה מתחמקת, שגם היא מידע.',
        effects: [{ trust: ['employer', 1] }, { mem: ['employer', 'asked_goal'] }, { follow: { id: 'boss_remembers', after: [3, 5], chanceBp: 6500 } }] },
      { id: 'learn', kind: 'time', label: 'לבקש ללמוד עוד תחנה בעסק (בלוק זמן)', effects: [{ time: 1 }, { rel: ['employer', 1] }, { mem: ['employer', 'learning'] }] },
      { id: 'nod', kind: 'other', label: 'להודות על המחמאה, ולהגיע בזמן', effects: [{ mem: ['employer', 'took_note'] }] },
    ], wait: 0, default: 'nod' },

  { id: 'partner_intro', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'היכרות',
    when: { minMonth: 8, need: ['!met:partner'] }, weight: 3, cast: [], about: ['partner'],
    context: 'מישהו מהשכונה מכיר לך את {name:partner}: {g.partner:מוכר|מוכרת} בשוק הפשפשים בשבתות, {g.partner:מחפש|מחפשת} מדי פעם שותף לעסקאות קטנות, ו{g.partner:רושם|רושמת} כל שקל במחברת.',
    choices: [
      { id: 'coffee', kind: 'time', label: 'לשמוע איך זה עובד, על כוס קפה (בלוק זמן)', effects: [{ time: 1 }, { meet: 'partner' }, { rel: ['partner', 1] }, { mem: ['partner', 'checked'] }] },
      { id: 'numbers', kind: 'other', label: 'להחליף מספרי טלפון', effects: [{ meet: 'partner' }] },
      { id: 'pass', kind: 'decline', label: 'לחייך, ולהמשיך הלאה', effects: [] },
    ], wait: 0, default: 'pass' },

  { id: 'partner_bulk_deal', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ארגז של כיסויים', tags: ['money-ask'],
    when: { minMonth: 6, need: ['opp:idle', 'cash>=1500'], notWithin: { tags: [['money-ask', 4]] } }, weight: 2, cast: ['partner'], amounts: { part: 600 },
    context: '{name:partner} {g.partner:שולח|שולחת} הודעה מסודרת, כרגיל: "יש עודפים של כיסויים לטלפון ממחסן שנסגר. {amt:part} כל אחד, ומוכרים בשוק הפשפשים בשבת. בפעם הקודמת זה הלך. אני לא {g.partner:מבטיח|מבטיחה} שזה ילך שוב."',
    choices: [
      { id: 'in', kind: 'money', label: 'להיכנס: {amt:part} ויום בשוק (בלוק זמן)', later: 'סחורה שלא נמכרת נשארת אצלכם בארגז.',
        effects: [{ invest: ['gig', 'part', 'חלק בסחורה לשוק'] }, { time: 1 }, { mem: ['partner', 'worked_together'] }, { follow: { id: 'gig_result', after: [1, 2] } }] },
      { id: 'hands', kind: 'time', label: 'לבוא לעזור ביום המכירה בלי להשקיע, ולראות איך זה עובד (בלוק זמן)',
        effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'checked'] }, { follow: { id: 'gig_result', after: [1, 2] } }] },
      { id: 'decline', kind: 'decline', label: 'לא הפעם', later: '{name:partner} {g.partner:מעדיף|מעדיפה} "לא" ברור על "אולי".', effects: [{ mem: ['partner', 'declined'] }] },
    ], wait: 1, default: 'decline' },

  // ---- reconciliation and comeback: these appear only after something actually went wrong
  { id: 'family_talk', kind: 'story', base: true, tone: 'neutral', feel: 'reconciliation', title: 'כוס תה במרפסת',
    when: { need: ['flag:family_hurt', 'since:family_hurt>=1'] }, weight: 5, cast: ['family'],
    context: '{name:family} {g.family:יושב|יושבת} במרפסת עם כוס תה. "לא כעסתי. פשוט התרגלתי לחשוב ש{g:אתה עסוק|את עסוקה}, והפסקתי לשאול."',
    choices: [
      { id: 'show', kind: 'time', label: 'להתנצל בלי תירוצים, ולקבוע ארוחה קבועה פעם בחודש (בלוק זמן)',
        effects: [{ time: 1 }, { trust: ['family', 1] }, { rel: ['family', 1] }, { unflag: 'family_hurt' }, { flag: 'family_mended' }, { mem: ['family', 'reconciled'] }] },
      { id: 'explain', kind: 'check', label: 'לספר בכנות כמה עמוס היה, ולשאול מה באמת חשוב {g.family:לו|לה}',
        effects: [{ trust: ['family', 1] }, { unflag: 'family_hurt' }, { flag: 'family_mended' }, { mem: ['family', 'reconciled'] }] },
      { id: 'sit', kind: 'other', label: 'לשבת {g.family:לידו|לידה} בשקט. גם זה משהו', effects: [{ unflag: 'family_hurt' }, { flag: 'family_mended' }] },
    ], wait: 1, default: 'sit' },

  { id: 'friend_reaches_out', kind: 'story', base: true, tone: 'good', feel: 'reconciliation', title: 'הודעה אחרי שקט ארוך',
    when: { need: ['flag:friend_left', 'since:friend_left>=5'] }, weight: 4, cast: [], about: ['friend'],
    context: 'הודעה מ{name:friend}, אחרי חודשים של שקט: "ראיתי משהו שהזכיר לי אותך. הבנתי שנעלמתי בלי להגיד למה. קפה?"',
    choices: [
      { id: 'meet', kind: 'time', label: 'להיפגש (בלוק זמן)', later: 'לא בטוח שזה יחזור להיות מה שהיה. אולי משהו אחר.',
        effects: [{ time: 1 }, { back: 'friend' }, { trust: ['friend', 1] }, { mem: ['friend', 'reconciled'] }] },
      { id: 'reply', kind: 'postpone', label: 'לענות בחום, בלי לקבוע', effects: [{ mem: ['friend', 'replied'] }] },
      { id: 'leave', kind: 'decline', label: 'להשאיר את זה כך', effects: [] },
    ], wait: 2, default: 'reply' },

  { id: 'mentor_return', kind: 'story', base: true, tone: 'good', feel: 'comeback', title: 'הדלת עדיין פתוחה',
    when: { need: ['flag:mentor_waiting', 'since:mentor_waiting>=3'], notWithin: { self: 6 } }, max: 2, weight: 3, cast: ['mentor'],
    context: 'עבר זמן מאז ש{name:mentor} {g.mentor:אמר|אמרה} שהדלת פתוחה. יש שאלה אחת שמסתובבת לך בראש כבר שבועיים.',
    choices: [
      { id: 'write', kind: 'time', label: 'לכתוב: "הקפה עדיין בתוקף?" (בלוק זמן)', effects: [{ time: 1 }, { unflag: 'mentor_waiting' }, { rel: ['mentor', 1] }, { mem: ['mentor', 'came'] }] },
      { id: 'not_now', kind: 'postpone', label: 'עדיין לא', effects: [] },
    ], wait: 1, default: 'not_now' },

  { id: 'back_on_feet', kind: 'story', base: true, tone: 'good', feel: 'comeback', title: 'חזרה לקרקע יציבה',
    when: { need: ['flag:rough', 'since:rough>=4', 'job', '!arrears', '!overdraft'] }, weight: 5, cast: ['family'], amounts: { meal: 90 },
    context: 'לפני כמה חודשים זה נראה אחרת לגמרי. החודש כל החשבונות שולמו בזמן, ויש עבודה. {name:family} {g.family:שם|שמה} לב עוד לפניך: "{g:אתה ישן|את ישנה} יותר טוב. רואים."',
    choices: [
      { id: 'mark', kind: 'money', label: 'לציין את זה: ארוחה קטנה בחוץ ({amt:meal})', effects: [{ out: ['social', 'meal', 'ארוחה קטנה לציון התקופה'] }, { energy: 1 }, { flag: 'comeback' }] },
      { id: 'note', kind: 'check', label: 'לכתוב לעצמך מה עזר, לפעם הבאה', effects: [{ flag: 'comeback' }, { flag: 'papers_in_order' }] },
      { id: 'quiet', kind: 'other', label: 'פשוט להמשיך. גם שקט הוא חגיגה', effects: [{ flag: 'comeback' }, { energy: 1 }] },
    ], wait: 0, default: 'quiet' },
]);
