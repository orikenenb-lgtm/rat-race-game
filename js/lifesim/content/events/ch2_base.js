// מסלול חיים — chapter 2 ("אחריות") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js and ../../story.js.
// Themes: the first real job · leaving home and the first flat · study against work · the first savings · the first debt
// temptations. Every card is gated by `chapter>=2` (and the whole file by the rules number — content/people_later.js).
// Amounts are whole ₪ and are GAME ASSUMPTIONS. Nothing here changes a job, a rent or a loan: the story has no such
// effect (CONTRACT-story §3), so a card is about the decision around them, and its price is money, time, energy and
// what a person remembers.
//
// People: {name:family} is the parent the life started with ("אבא" or "אמא", by the seed); {name:parentb} is the other
// parent. Which of the two is the father is decided by the seed, never by what the card is about.
// A card whose choices all cost money is a BILL (`bill: true`): what cannot be paid becomes "חשבון שלא שולם" by the
// simulation's own rule, exactly like any other bill.
// Family background: where it changes what is true in the home, the card has variants keyed by the opening template
// (tpl:r* / tpl:m* / tpl:p*). The choices are the same in every home.
const HOME_R = 'tpl:r1|tpl:r2|tpl:r3', HOME_M = 'tpl:m1|tpl:m2|tpl:m3', HOME_P = 'tpl:p1|tpl:p2|tpl:p3';

export const CH2_BASE = Object.freeze([
  // ---------------------------------------------------------------- the first real job
  { id: 'c2_first_contract', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שלושה עמודים וחתימה',
    when: { need: ['chapter>=2', 'job'] }, weight: 3, cast: ['employer'], about: ['mentor'],
    context: 'אחרי חודשים של "נסדר את זה", {name:employer} {g.employer:מניח|מניחה} מולך חוזה של ממש: שלושה עמודים, סעיף על שעות נוספות וסעיף על הודעה מוקדמת. "זה סטנדרטי. {g:תחתום|תחתמי|חותמים} פה ופה, ונגמור עם זה היום."',
    choices: [
      { id: 'sign', kind: 'other', label: 'לחתום עכשיו. זה נראה סטנדרטי', later: 'רוב החוזים באמת סטנדרטיים. את מה שכתוב בשלך מגלים ביום שצריך אותו.',
        effects: [{ trust: ['employer', 1] }, { flag: 'contract_signed_fast' }, { follow: { id: 'c2_contract_clause', after: [4, 7] } }] },
      { id: 'home', kind: 'check', label: 'לבקש לקחת הביתה, ולקרוא בשקט (בלוק זמן)', later: 'יום אחד של עיכוב. אף אחד לא פוטר על זה.',
        effects: [{ time: 1 }, { flag: 'contract_read' }, { follow: { id: 'c2_contract_clause', after: [4, 7] } }] },
      { id: 'mentor', kind: 'check', label: 'לעבור על החוזה עם {name:mentor} לפני החתימה (בלוק זמן)', need: ['present:mentor'], later: '{name:mentor} לא {g.mentor:יחליט|תחליט} במקומך. {g.mentor:הוא ישאל|היא תשאל} על כל סעיף "ומה קורה אם".',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'contract_read' }, { follow: { id: 'c2_contract_clause', after: [4, 7] } }] },
    ], wait: 1, default: 'sign' },

  { id: 'c2_team_trial', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'חודש ניסיון',
    when: { need: ['chapter>=2', 'jobMonths>=6'] }, weight: 3, cast: ['employer'], amounts: { trial: 600, half: 300 },
    context: '{name:employer}: "אני {g.employer:צריך|צריכה} מישהו שיחזיק את המשמרת כשאני לא פה. חודש ניסיון: יותר אחריות, קצת יותר כסף, והטלפון שלך פתוח גם בערב." בדיוק בערבים האלה רצית להתחיל ללמוד משהו.',
    choices: [
      { id: 'take', kind: 'time', label: 'לקחת את חודש הניסיון (תוספת של {amt:trial}, בלוק זמן)', later: 'ניסיון הוא לא הבטחה לתפקיד. הוא כן דרך לגלות אם רוצים אותו.',
        effects: [{ in: ['extra', 'trial', 'תוספת על חודש ניסיון'] }, { time: 1 }, { energy: -1 }, { trust: ['employer', 1] }, { mem: ['employer', 'took_shift'] }, { follow: { id: 'c2_trial_result', after: [2, 3] } }] },
      { id: 'terms', kind: 'other', label: 'להסכים, בתנאי ששני ערבים בשבוע נשארים שלך (תוספת של {amt:half})', later: 'מי שמציב תנאי מקבל פחות כסף, ולפעמים יותר כבוד.',
        effects: [{ in: ['extra', 'half', 'תוספת על חודש ניסיון חלקי'] }, { mem: ['employer', 'negotiated'] }, { follow: { id: 'c2_trial_result', after: [2, 3] } }] },
      { id: 'study', kind: 'decline', label: 'לומר תודה, ושהשנה הערבים הולכים ללימודים', later: 'מעסיקים זוכרים גם תשובה ברורה.',
        effects: [{ flag: 'study_first' }, { mem: ['employer', 'declined_shift'] }] },
    ], wait: 1, default: 'study' },

  { id: 'c2_first_bonus', kind: 'story', base: true, tone: 'good', feel: 'pride', title: 'שורה חדשה בתלוש',
    when: { need: ['chapter>=2', 'jobMonths>=4'] }, weight: 2, cast: ['employer'], about: ['family', 'parentb'], amounts: { bonus: 1000, dinner: 360, treat: 500 },
    context: 'בתלוש של החודש יש שורה שלא הייתה קודם: מענק חג, {amt:bonus}. {name:employer}: "לא הרבה. מגיע לך."',
    choices: [
      { id: 'aside', kind: 'other', label: 'להעביר את כולו לכרית הביטחון', effects: [{ in: ['extra', 'bonus', 'מענק חג'] }, { flag: 'bonus_saved' }] },
      { id: 'dinner', kind: 'money', label: 'להזמין את ההורים למסעדה, הפעם על חשבונך ({amt:dinner})', later: '{name:family} {g.family:ינסה|תנסה} לשלם בכל זאת. לא לתת.',
        effects: [{ in: ['extra', 'bonus', 'מענק חג'] }, { out: ['social', 'dinner', 'ארוחה עם ההורים'] }, { rel: ['family', 1] }, { rel: ['parentb', 1] }, { mem: ['family', 'treated'] }, { mem: ['parentb', 'treated'] }] },
      { id: 'split', kind: 'money', label: 'חצי בצד, וחצי על משהו שרצית מזמן ({amt:treat})',
        effects: [{ in: ['extra', 'bonus', 'מענק חג'] }, { out: ['leisure', 'treat', 'משהו שרצית מזמן'] }, { energy: 1 }, { flag: 'bonus_saved' }] },
    ], wait: 1, default: 'aside' },

  { id: 'c2_raise_talk', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שנה באותו מקום',
    when: { need: ['chapter>=2', 'jobMonths>=12'] }, weight: 2, cast: ['employer'],
    context: 'שנה באותו מקום עבודה. אף אחד לא העלה את נושא השכר, ונראה שהוא גם לא יעלה מעצמו. {name:employer} {g.employer:עסוק|עסוקה} תמיד, ובכל זאת זה הזמן.',
    choices: [
      { id: 'prep', kind: 'check', label: 'להכין דף אחד: מה עשית השנה ומה מקובל לשלם על זה, ולבקש פגישה (בלוק זמן)', later: 'דף טוב לא מבטיח העלאה. הוא מבטיח שהשיחה תהיה על עובדות.',
        effects: [{ time: 1 }, { mem: ['employer', 'asked_goal'] }, { follow: { id: 'c2_raise_answer', after: [1, 2] } }] },
      { id: 'ask', kind: 'other', label: 'לשאול את {name:employer} ישר, בסוף משמרת', later: 'תשובה מהירה. לא בטוח שזו התשובה שהייתה ניתנת בפגישה מסודרת.',
        effects: [{ mem: ['employer', 'asked_goal'] }, { follow: { id: 'c2_raise_answer', after: [1, 2] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות לשיחת סוף השנה', effects: [{ flag: 'waited_raise' }] },
    ], wait: 1, default: 'wait' },

  // ---------------------------------------------------------------- leaving home, the first flat
  { id: 'c2_flat_viewing', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'קומה שלישית בלי מעלית',
    when: { need: ['chapter>=2', 'housing:family'] }, weight: 3, cast: ['friend'], amounts: { cake: 60 },
    context: '{name:friend} {g.friend:שולח|שולחת} לך מודעה: שלושה חדרים, קומה שלישית בלי מעלית, "מחיר מציאה". ומיד אחריה: "{g:בוא|בואי|בוא/י} נראה אותה היום בשש. אם לוקחים יחד, זה יוצא פחות ממה ש{g:אתה חושב|את חושבת}."',
    choices: [
      { id: 'go', kind: 'time', label: 'ללכת לראות את הדירה (בלוק זמן)', later: 'לראות דירה לא מחייב כלום. זה כן הופך את הרעיון לממשי.',
        effects: [{ time: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'showed_up'] }, { follow: { id: 'c2_flat_numbers', after: [2, 3] } }] },
      { id: 'numbers', kind: 'check', label: 'קודם לשבת יחד ולחשב כמה זה עולה באמת, כולל הכול (בלוק זמן)', later: 'אולי מהטבלה ייצא "כן". אולי ייצא "עוד שנה".',
        effects: [{ time: 1 }, { trust: ['friend', 1] }, { mem: ['friend', 'checked'] }, { flag: 'knows_flat_cost' }, { follow: { id: 'c2_flat_numbers', after: [2, 3] } }] },
      { id: 'no', kind: 'decline', label: 'לומר שעוד לא הגיע הזמן לעזוב את הבית', later: '{g.friend:הוא ימצא|היא תמצא} שותף אחר, או שלא.',
        effects: [{ mem: ['friend', 'declined'] }] },
    ], wait: 1, default: 'no' },

  { id: 'c2_washing_machine', kind: 'story', base: true, tone: 'neutral', feel: 'humour', title: 'רעש אחד אחרון',
    when: { need: ['chapter>=2', 'housing:rent'] }, weight: 3, cast: [], about: ['family'], amounts: { new: 1900, used: 600, first: 500, total: 2140 },
    context: 'מכונת הכביסה בדירה השמיעה רעש אחד אחרון ונדמה. בעל הדירה: "המכונה לא שלי. היא נשארה מהדיירים הקודמים." בחנות מציעים חדשה ב{amt:new}, "או בתשלומים, בלי להרגיש".',
    choices: [
      { id: 'new', kind: 'money', label: 'לקנות חדשה, בתשלום אחד ({amt:new})', effects: [{ out: ['home', 'new', 'מכונת כביסה חדשה'] }] },
      { id: 'used', kind: 'money', label: 'לקנות משומשת מלוח המודעות ({amt:used})', later: 'בלי אחריות. אולי תחזיק שנים, אולי חודשיים.',
        effects: [{ out: ['home', 'used', 'מכונת כביסה משומשת'] }, { follow: { id: 'c2_machine_breaks', after: [2, 4], chanceBp: 3500 } }] },
      { id: 'payments', kind: 'money', label: 'לקחת חדשה בתשלומים: {amt:first} עכשיו, והיתר בהמשך', later: 'בסוף זה יוצא {amt:total}, לא {amt:new}. "בלי להרגיש" נכון רק לחודש הראשון.',
        effects: [{ out: ['home', 'first', 'מכונת כביסה: תשלום ראשון'] }, { flag: 'owes_machine' }, { follow: { id: 'c2_machine_rest', after: [2, 3] } }] },
      { id: 'family', kind: 'time', label: 'לכבס אצל ההורים בינתיים, ולחסוך לקראת קנייה (בלוק זמן)', need: ['present:family'], later: 'שקית כביסה באוטובוס פעם בשבוע. {name:family} {g.family:ישמח|תשמח} לראות אותך, ו{g.family:ישאל|תשאל} שאלות.',
        effects: [{ time: 1 }, { rel: ['family', 1] }, { mem: ['family', 'favour'] }, { flag: 'laundry_home' }] },
    ], wait: 1, default: 'family' },

  { id: 'c2_guarantor', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'רק חתימה',
    when: { need: ['chapter>=2', 'rel:friend>=2', '!lent:friend>=1', '!flag:guarantor'] }, weight: 2, cast: ['friend'],
    context: '{name:friend} {g.friend:חותם|חותמת} על דירה, ובעל הדירה דורש ערב. "זו רק חתימה. אני {g.friend:משלם|משלמת} תמיד בזמן, {g:אתה יודע|את יודעת}. וההורים שלי כבר ערבים לאחי."',
    choices: [
      { id: 'sign', kind: 'other', label: 'לחתום על הערבות', later: 'ערב משלם רק אם השוכר לא משלם. ואז הוא משלם את כל מה שכתוב.',
        effects: [{ trust: ['friend', 1] }, { rel: ['friend', 1] }, { flag: 'guarantor' }, { mem: ['friend', 'guaranteed'] },
          { follow: { id: 'c2_guarantee_called', after: [4, 8], chanceBp: 3000, else: { id: 'c2_guarantee_quiet', after: [9, 12] } } }] },
      { id: 'read', kind: 'check', label: 'לקרוא יחד את כתב הערבות, ולבקש שיוגבל בסכום ובזמן (בלוק זמן)', later: 'בעל הדירה אולי יסכים לתקרה. הסיכון קטן, לא נעלם.',
        effects: [{ time: 1 }, { trust: ['friend', 1] }, { flag: 'guarantor' }, { flag: 'guarantee_capped' }, { mem: ['friend', 'guaranteed'] },
          { follow: { id: 'c2_guarantee_called', after: [4, 8], chanceBp: 3000, else: { id: 'c2_guarantee_quiet', after: [9, 12] } } }] },
      { id: 'other', kind: 'time', label: 'לא לחתום, ולעזור {g.friend:לו|לה} למצוא פתרון אחר: פיקדון גדול יותר, או ערב נוסף (בלוק זמן)',
        effects: [{ time: 1 }, { mem: ['friend', 'helped_time'] }] },
      { id: 'no', kind: 'decline', label: 'לומר שעל ערבות לא חותמים אצלך, לאף אחד', later: 'כלל ברור. {name:friend} {g.friend:יצטרך|תצטרך} רגע לעכל אותו.',
        effects: [{ mem: ['friend', 'declined'] }] },
    ], wait: 1, default: 'no' },

  { id: 'c2_home_share', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מי שגר בבית', tags: ['money-ask'],
    when: { need: ['chapter>=2', 'housing:family', 'job'], notWithin: { tags: [['money-ask', 6]] } }, weight: 2, cast: ['family'], about: ['parentb'],
    context: '{name:family} {g.family:תופס|תופסת} אותך במטבח, כשאין שם אף אחד אחר.',
    variants: [
      { id: 'r', need: [HOME_R], amounts: { share: 400 }, context: '"כסף לא חסר פה, וזה בדיוק העניין. מי שגר בבית ומרוויח, משתתף: {amt:share} החודש, סמלי. לא בשבילנו. כדי שלא {g:תתרגל|תתרגלי|יתרגלו פה} לחיים שמישהו אחר משלם."' },
      { id: 'm', need: [HOME_M], amounts: { share: 500 }, context: '"החשמל והארנונה קפצו השנה, ואת זה לא תכננו. אם אפשר {amt:share} החודש, זה יעזור. לא נעים לי לבקש, אז אני {g.family:מבקש|מבקשת} מהר."' },
      { id: 'p', need: [HOME_P], amounts: { share: 600 }, context: '"ל{name:parentb} קיצצו שעות בעבודה. אנחנו מסתדרים, כמו תמיד, אבל החודש הזה יצא צפוף. אם יש לך {amt:share}, זה סוגר את החשבונות. ואם אין, נמצא דרך אחרת."' },
    ],
    choices: [
      { id: 'give', kind: 'money', label: 'לתת {amt:share}', effects: [{ out: ['home', 'share', 'השתתפות בהוצאות הבית'] }, { rel: ['family', 1] }, { mem: ['family', 'paid_share'] }] },
      { id: 'bill', kind: 'time', label: 'להציע לקחת על עצמך חשבון אחד של הבית, ולבדוק אם אפשר להוזיל אותו (בלוק זמן)', later: 'שעתיים בטלפון מול נציג. לא בטוח שיורד שקל.',
        effects: [{ time: 1 }, { trust: ['family', 1] }, { mem: ['family', 'took_bill'] }, { follow: { id: 'c2_bill_switched', after: [2, 3] } }] },
      { id: 'tight', kind: 'decline', label: 'לומר בכנות שהחודש גם אצלך צפוף', later: 'אף אחד לא יכעס. זה יירשם בכל זאת.',
        effects: [{ mem: ['family', 'declined_share'] }] },
    ], wait: 1, default: 'tight' },

  { id: 'c2_parent_car', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הרכב לא עבר טסט', tags: ['money-ask'],
    when: { need: ['chapter>=2', 'cash>=2500', '!lent:parentb>=1'], notWithin: { tags: [['money-ask', 6]] } }, weight: 2, cast: ['parentb'], about: ['family'], amounts: { fix: 1400 },
    context: 'הרכב של {name:parentb} לא עבר טסט, ובמוסך רוצים {amt:fix}. {name:parentb} לא {g.parentb:ביקש|ביקשה} ממך דבר. שמעת על זה מ{name:family}, בחצי משפט.',
    variants: [
      { id: 'r', need: [HOME_R], context: '"הכסף ישנו, רק תקוע עד סוף הרבעון. ו{name:parentb} {g.parentb:מתעקש|מתעקשת} לנסוע בינתיים באוטובוס, כדי לא לבקש מאף אחד."' },
      { id: 'm', need: [HOME_M], context: '"{g.parentb:הוא מחכה|היא מחכה} למשכורת הבאה. עד אז זה האוטובוס של חמש וחצי, ובלי תלונות."' },
      { id: 'p', need: [HOME_P], context: '"אני לא {g.family:מבקש|מבקשת} {g.parentb:בשמו|בשמה}. רק {g:שתדע|שתדעי|כדי שיהיה ידוע} למה {g.parentb:הוא יוצא|היא יוצאת} מהבית בחמש."' },
    ],
    choices: [
      { id: 'lend', kind: 'money', label: 'להציע ל{name:parentb} הלוואה של {amt:fix}, עם תאריך החזר', later: 'לא בטוח ש{g.parentb:יסכים|תסכים} לקחת. ואם כן, תאריך הוא תאריך גם בתוך המשפחה.',
        effects: [{ lend: ['parentb', 'fix', 'הלוואה ל{name:parentb} לתיקון הרכב'] }, { trust: ['parentb', 1] }, { mem: ['parentb', 'lent'] }, { follow: { id: 'c2_parent_repays', after: [2, 4] } }] },
      { id: 'drive', kind: 'time', label: 'להסיע את {name:parentb} לעבודה במשך שבוע (בלוק זמן)', later: 'שבוע של בקרים מוקדמים, ושיחות שלא היו לכם שנים.',
        effects: [{ time: 1 }, { energy: -1 }, { rel: ['parentb', 1] }, { mem: ['parentb', 'showed_up'] }] },
      { id: 'garage', kind: 'check', label: 'ללכת יחד למוסך אחר, לקבל הצעת מחיר שנייה (בלוק זמן)', later: 'אולי ההצעה השנייה תהיה זולה יותר. אולי תהיה זהה.',
        effects: [{ time: 1 }, { trust: ['parentb', 1] }, { mem: ['parentb', 'helped_time'] }] },
      { id: 'stay', kind: 'decline', label: 'לא להתערב. לא ביקשו ממך', effects: [{ mem: ['parentb', 'stayed_out'] }] },
    ], wait: 1, default: 'stay' },

  // ---------------------------------------------------------------- study against work, the mentor
  { id: 'c2_mentor_books', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'ארגז קבלות',
    when: { need: ['chapter>=2', 'rel:mentor>=1', '!flag:mentor_waiting'] }, weight: 2, cast: ['mentor'], amounts: { pay: 350 },
    context: '{name:mentor} {g.mentor:מתקשר|מתקשרת}: "יש לי ארגז קבלות של רבעון שלם, ואף אחד שיסדר אותו. יום שישי בבוקר, {amt:pay}, וקפה. ככה רואים איך עסק נראה מבפנים, לא מהחלון."',
    choices: [
      { id: 'come', kind: 'time', label: 'לבוא לסדר קבלות (תוספת של {amt:pay}, בלוק זמן)',
        effects: [{ in: ['side', 'pay', 'סידור קבלות אצל {name:mentor}'] }, { time: 1 }, { rel: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { flag: 'saw_books' }, { follow: { id: 'c2_mentor_intro', after: [3, 5], chanceBp: 6000 } }] },
      { id: 'trade', kind: 'check', label: 'לבוא בלי תשלום, ולבקש בתמורה שעה של שאלות על הכסף שלך (בלוק זמן)', later: '{name:mentor} לא {g.mentor:נותן|נותנת} תשובות. {g.mentor:הוא מחזיר|היא מחזירה} שאלות טובות יותר.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'came'] }, { flag: 'saw_books' }, { follow: { id: 'c2_mentor_intro', after: [3, 5], chanceBp: 7000 } }] },
      { id: 'no', kind: 'decline', label: 'לומר תודה, ושיום שישי הוא היום היחיד שלך לנוח', effects: [{ mem: ['mentor', 'declined'] }] },
    ], wait: 1, default: 'no' },

  // ---------------------------------------------------------------- the first savings
  { id: 'c2_pay_yourself', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'נשאר, או במקרה לא נגמר',
    when: { need: ['chapter>=2', 'worked>=6'] }, weight: 3, cast: ['parentb'],
    context: 'ארוחת ערב אצל ההורים. {name:parentb} {g.parentb:שואל|שואלת}, בלי להרים את העיניים מהצלחת: "כמה נשאר לך בסוף חודש?" ענית בכנות: תלוי בחודש. "אז זה לא נשאר. זה במקרה לא נגמר."',
    choices: [
      { id: 'order', kind: 'other', label: 'לקבוע סכום קבוע שיורד לצד ביום המשכורת, לפני כל השאר', later: 'סכום קטן שיורד כל חודש מרגיש כמו כלום. בעוד חצי שנה רואים אם הוא נשאר שם.',
        effects: [{ flag: 'pays_self_first' }, { trust: ['parentb', 1] }, { follow: { id: 'c2_half_year', after: [5, 7] } }] },
      { id: 'ask', kind: 'time', label: 'לשאול את {name:parentb} איך זה נעשה אצלם בבית, בגיל שלך (בלוק זמן)', later: 'סיפור ארוך. חלק ממנו עוד לא שמעת.',
        effects: [{ time: 1 }, { rel: ['parentb', 1] }, { mem: ['parentb', 'asked_advice'] }, { follow: { id: 'c2_half_year', after: [5, 7] } }] },
      { id: 'later', kind: 'postpone', label: 'לומר שקודם צריך להרוויח יותר, ואז יהיה מה לשים בצד', effects: [{ flag: 'save_later' }, { follow: { id: 'c2_half_year', after: [5, 7] } }] },
    ], wait: 1, default: 'later' },

  { id: 'c2_overdraft_call', kind: 'story', base: true, tone: 'hard', feel: 'doubt', title: 'להגדיל בלחיצה',
    when: { need: ['chapter>=2', 'overdraft'] }, weight: 3, cast: [], about: ['mentor'],
    context: 'הודעה מהבנק: "צריך עוד מרווח? אפשר להגדיל את המסגרת בלחיצה." החשבון שלך במינוס כבר כמה שבועות, והריבית עליו יורדת כל חודש, בשקט.',
    choices: [
      { id: 'map', kind: 'check', label: 'לשבת ערב אחד על שלושה חודשים של חיובים, שורה אחרי שורה (בלוק זמן)', later: 'ערב לא נעים. לפעמים מוצאים בו כסף, לפעמים רק הרגלים.',
        effects: [{ time: 1 }, { energy: -1 }, { flag: 'mapped_spending' }, { follow: { id: 'c2_subscriptions', after: [1, 2] } }] },
      { id: 'mentor', kind: 'check', label: 'לבקש מ{name:mentor} לעבור איתך על החיובים (בלוק זמן)', need: ['present:mentor'], later: 'להראות למישהו את דף החשבון שלך דורש אומץ. {name:mentor} {g.mentor:ראה|ראתה} גרועים ממנו.',
        effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'mapped_spending' }, { follow: { id: 'c2_subscriptions', after: [1, 2] } }] },
      { id: 'bigger', kind: 'other', label: 'להגדיל את המסגרת. זה פותר את החודש הזה', later: 'מסגרת גדולה יותר היא לא כסף. היא מקום לחוב גדול יותר.',
        effects: [{ flag: 'bigger_frame' }] },
    ], wait: 1, default: 'bigger' },

  // ---------------------------------------------------------------- the first debt temptations
  { id: 'c2_trip_on_card', kind: 'story', base: true, tone: 'neutral', feel: 'joy', title: 'ארבעה ימים באילת',
    when: { need: ['chapter>=2', 'rel:friend>=2', '!flag:owes_friend'] }, weight: 3, cast: ['friend'], amounts: { trip: 1600, short: 650 },
    context: '{name:friend} {g.friend:מצא|מצאה} דיל: ארבעה ימים באילת, כל החבורה. "אני {g.friend:שם|שמה} את הכול על הכרטיס שלי, והכסף יחזור אליי כשיהיה לך. {amt:trip}. לא חושבים על זה עכשיו."',
    choices: [
      { id: 'cash', kind: 'money', label: 'לנסוע, ולהעביר את הכסף עוד היום ({amt:trip})',
        effects: [{ out: ['leisure', 'trip', 'חופשה באילת'] }, { energy: 2 }, { rel: ['friend', 1] }, { mem: ['friend', 'paid_on_time'] }] },
      { id: 'card', kind: 'other', label: 'לנסוע על הכרטיס של {name:friend}, ולהחזיר אחר כך', later: 'חוב {g.friend:לחבר|לחברה} לא נושא ריבית. הוא נושא משהו אחר.',
        effects: [{ energy: 2 }, { rel: ['friend', 1] }, { flag: 'owes_friend' }, { mem: ['friend', 'owed'] }, { follow: { id: 'c2_trip_owed', after: [1, 2] } }] },
      { id: 'short', kind: 'money', label: 'להצטרף רק לסוף השבוע, בתקציב שנקבע מראש ({amt:short})',
        effects: [{ out: ['leisure', 'short', 'סוף שבוע באילת'] }, { energy: 1 }, { mem: ['friend', 'came_short'] }] },
      { id: 'skip', kind: 'decline', label: 'לוותר הפעם, ולהזמין את כולם אליך כשיחזרו', effects: [{ mem: ['friend', 'skipped'] }] },
    ], wait: 1, default: 'skip' },

  { id: 'c2_phone_payments', kind: 'story', base: true, tone: 'neutral', feel: 'humour', title: 'מסך סדוק',
    when: { need: ['chapter>=2'] }, weight: 2, cast: ['rival'], amounts: { fix: 320, first: 800, rest: 2400 },
    context: 'המסך של הטלפון שלך סדוק כבר חודשיים. {name:rival} {g.rival:שולף|שולפת} את הדגם החדש: "ארבעה תשלומים, בלי ריבית, לא מרגישים. מי עוד מסתובב היום עם מסך כזה?"',
    choices: [
      { id: 'fix', kind: 'money', label: 'להחליף מסך במעבדה ({amt:fix})', effects: [{ out: ['home', 'fix', 'החלפת מסך לטלפון'] }, { mem: ['rival', 'ignored'] }] },
      { id: 'pay4', kind: 'money', label: 'לקנות את החדש בתשלומים: {amt:first} עכשיו, ועוד {amt:rest} בהמשך', later: '"בלי ריבית" נכון כל עוד כל תשלום יורד בזמן. והטלפון עולה אותו דבר גם כשלא מרגישים.',
        effects: [{ out: ['leisure', 'first', 'טלפון חדש: תשלום ראשון'] }, { mem: ['rival', 'compared'] }, { flag: 'owes_phone' }, { follow: { id: 'c2_phone_rest', after: [2, 3] } }] },
      { id: 'keep', kind: 'other', label: 'להמשיך עם הסדק. הטלפון עובד', effects: [{ flag: 'cracked_phone' }, { mem: ['rival', 'ignored'] }] },
    ], wait: 1, default: 'keep' },

  { id: 'c2_rival_signals', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'גרף ירוק',
    when: { need: ['chapter>=2', 'cash>=2000'] }, weight: 2, cast: ['rival'], about: ['friend'], amounts: { fee: 1200 },
    context: '{name:rival} {g.rival:שולח|שולחת} לך צילום מסך: גרף ירוק, ומספר עם הרבה אפסים. "קבוצת איתותים סגורה למסחר. {amt:fee} כניסה, וזה מחזיר את עצמו בשבוע. אני שם כבר חודשיים."',
    choices: [
      { id: 'join', kind: 'money', label: 'להיכנס לקבוצה ({amt:fee})', later: 'צילום מסך מראה את היום הטוב. את שאר הימים לא מצלמים. אפשר להפסיד את כל הסכום.',
        effects: [{ out: ['risk', 'fee', 'דמי כניסה לקבוצת איתותים'] }, { mem: ['rival', 'joined'] }, { follow: { id: 'c2_signals_result', after: [2, 4] } }] },
      { id: 'proof', kind: 'check', label: 'לבקש לראות שלושה חודשים מלאים של החשבון, לא צילום מסך אחד', later: 'מי שיש לו מה להראות, מראה.',
        effects: [{ mem: ['rival', 'asked_proof'] }, { follow: { id: 'c2_rival_dodges', after: [1, 2] } }] },
      { id: 'no', kind: 'decline', label: 'לומר שזה לא בשבילך', effects: [{ mem: ['rival', 'passed'] }] },
    ], wait: 1, default: 'no' },

  // ---------------------------------------------------------------- the shop that was not bought
  { id: 'c2_shop_fridays', kind: 'story', base: true, tone: 'good', feel: 'comeback', title: 'מאחורי הדלפק',
    when: { need: ['chapter>=2', 'shop:declined,expired', '!biz'] }, weight: 2, cast: [], amounts: { pay: 520 },
    context: '{shop:owner}, מ{shop:name}, {g.owner:זוכר|זוכרת} אותך. "לא יצא בינינו עסק. קורה. אבל חסרות לי ידיים לשני ימי שישי לפני החג: {amt:pay}. ככה רואים יום שלם מאחורי הדלפק, לא רק את המספרים שעל הדף."',
    choices: [
      { id: 'work', kind: 'time', label: 'לעבוד שני ימי שישי בחנות (תוספת של {amt:pay}, בלוק זמן)', later: 'שני ימים על הרגליים. ומה שרואים מאחורי דלפק לא רואים בשום דף.',
        effects: [{ in: ['side', 'pay', 'שני ימי שישי בחנות'] }, { time: 1 }, { energy: -1 }, { flag: 'knows_counter' }] },
      { id: 'hour', kind: 'check', label: 'לבוא לשעה אחת, רק לראות איך סוגרים קופה (בלוק זמן)', effects: [{ time: 1 }, { flag: 'knows_counter' }] },
      { id: 'no', kind: 'decline', label: 'להודות, ולומר שימי שישי שלך תפוסים', effects: [{ flag: 'passed_counter' }] },
    ], wait: 1, default: 'no' },
]);
