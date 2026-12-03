// מסלול חיים — chapter 9 ("משפחה") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch4_base.js, ch7_base.js, ch8_base.js.
// The theme is one: people who depend on the household. A child who costs a different amount every year and takes hours that were somebody's; grandparents who help and ask for something back; a friend who
// is in another stage of life; a mentor who asks for one page; a business and a job that want more time; a person from the insurance company who tells honestly what is and is not covered; parents who ask
// for a fixed sum; a birthday with a budget. The decisions that move money (a leave, a policy, the child's deposit, the family paper) are made on the board (sim/family.js): a card never prints a price,
// a premium or a promise, and never recommends a product. A card can only open the parents' monthly help (`fam` effect `support`, story contract v1.7: ctx.fam).
// G10 TONE: no illness, death or accident (also not as the reason for insurance), no family described by its poverty, no choice labelled right or wrong; the other adult of the household appears only as
// "בן/בת הזוג", in one line, and there is no romance. Every card is gated by `chapter>=9`. Labels ≤ 40 characters.
export const CH9_BASE = Object.freeze([
  // ---------------------------------------------------------------- the first months
  { id: 'c9_first_month', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'החודש הראשון',
    when: { need: ['chapter>=9', 'fam:open', 'fam:baby', '!flag:fm_first'] }, weight: 40, cast: [], amounts: {},
    context: 'השעון מראה 03:40, והבית שקט בצורה שמרגישה כמו הפסקה בין שני צלצולים. החודש הראשון עבר בלי רצף שינה של יותר משלוש שעות, ובעבודה מחכה שולחן עם מסמך שצריך להיגמר עד סוף השבוע. אף אחד לא שואל אם {g:אתה מסתדר|את מסתדרת}. כולם מניחים שכן.',
    choices: [
      { id: 'rest', kind: 'time', label: 'לקחת שבוע חופש ולהישאר בבית', later: 'שבוע בלי מסך. המסמך חיכה, והלילות נשארו כמו שהיו, אבל הימים נראו אחרת.', effects: [{ time: 1 }, { energy: 1 }, { flag: 'fm_first' }] },
      { id: 'split', kind: 'check', label: 'לחלק את הלילות ולהגיד בעבודה "עד עשר"', later: 'שיחה של שתי דקות עם המנהל, ולוח לילות שכתוב על המקרר. בעשר בבוקר {g:אתה בעבודה|את בעבודה}, ובדרך כלל זה מספיק.', effects: [{ time: 1 }, { flag: 'fm_first' }, { flag: 'fm_split' }] },
      { id: 'push', kind: 'other', label: 'להמשיך כרגיל ולנסות לישון בין לבין', later: 'המסמך הוגש בזמן. בעבודה לא ראו כלום, ובבית ראו הכול.', effects: [{ energy: -1 }, { flag: 'fm_first' }] },
    ], wait: 1, default: 'push' },

  { id: 'c9_daycare_list', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'רשימת המתנה',
    when: { need: ['chapter>=9', 'fam:open', 'famAge>=3', 'famAge<=22', '!flag:fm_daycare'] }, weight: 22, cast: [], amounts: { deposit: 2400 },
    context: 'המעון הציבורי שליד הבית מחזיק רשימת המתנה, ובמקום הראשון שבו הילד מופיע יש מספר שעוד לא נראה כמו תאריך. מעון פרטי, שלוש רחובות משם, אומר שיש מקום מהחודש הבא, בתנאי שמשלמים מקדמה היום. אין בכוונת איש לרמות: כך מנהלים רשימות.',
    choices: [
      { id: 'private', kind: 'money', label: 'לשלם מקדמה למעון הפרטי', need: ['cash>=3000'], later: 'המקדמה ({amt:deposit}) סגרה את המקום. התשלום החודשי הגבוה ביותר בדרך מתחיל, והבוקר מתארגן פתאום.', effects: [{ out: ['fam', 'deposit', 'מקדמה למעון'] }, { flag: 'fm_daycare' }, { flag: 'fm_daycare_private' }, { follow: { id: 'c9_daycare_call', after: [3, 5] } }] },
      { id: 'public', kind: 'check', label: 'להישאר ברשימה של המעון הציבורי', later: 'התשלום יהיה נמוך יותר, והתאריך עוד לא ידוע. עד אז צריך פתרון של זמן, ויש לו עלות משלו.', effects: [{ time: 1 }, { flag: 'fm_daycare' }, { follow: { id: 'c9_daycare_call', after: [4, 7] } }] },
      { id: 'family', kind: 'other', label: 'לבקש מההורים לשמור כמה ימים בשבוע', later: 'הם אמרו כן לפני שסיימת את המשפט. מה שלא נאמר עדיין הוא כמה ימים, ועד מתי.', effects: [{ flag: 'fm_daycare' }, { flag: 'fm_daycare_family' }] },
    ], wait: 1, default: 'public' },

  { id: 'c9_grandparents', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'סבא וסבתא מציעים',
    when: { need: ['chapter>=9', 'fam:open', 'present:family', '!flag:fm_grand'] }, weight: 16, cast: ['family'],
    context: '{name:family} {g.family:מזמין|מזמינה} אותך לקפה, ואחרי חמש דקות של שיחה על כלום מגיעה ההצעה: יומיים בשבוע אצלם, בלי תשלום. "אנחנו רוצים. באמת." ואחרי הפסקה קצרה: "רק שנסכים מה אוכלים, מתי ישנים, ושלא יהיו מסכים." שום דבר מזה לא נשמע כמו תנאי. כולם ידעו שזה תנאי.',
    choices: [
      { id: 'yes', kind: 'other', label: 'להסכים, ולהסכים על הכללים', later: 'יום שלישי ויום חמישי. הכללים נכתבו על דף, ועל הדף יש גם מקום לשינויים.', effects: [{ flag: 'fm_grand' }, { flag: 'fm_grand_rules' }, { mem: ['family', 'helped_time'] }, { follow: { id: 'c9_grand_rules', after: [3, 5] } }] },
      { id: 'clear', kind: 'other', label: 'להסכים, ולהגיד שהכללים של הבית שלך', later: 'שיחה קצרה, בנימה רגועה. הם הנהנו, וזה נשמע כמו כן.', effects: [{ flag: 'fm_grand' }, { mem: ['family', 'helped_time'] }, { mem: ['family', 'said_boundary'] }] },
      { id: 'thanks', kind: 'decline', label: 'להודות, ולהגיד שזה יסתדר בלי', later: 'ההצעה נשארה פתוחה. זה לא כלום, וגם לא הכול.', effects: [{ flag: 'fm_grand' }, { mem: ['family', 'declined_help'] }] },
    ], wait: 1, default: 'thanks' },

  // ---------------------------------------------------------------- the people around
  { id: 'c9_friend_stage', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ערב אחר',
    when: { need: ['chapter>=9', 'fam:open', 'present:friend', 'rel:friend>=1', '!flag:fm_friend'] }, weight: 14, cast: ['friend'], amounts: { sitter: 320 },
    context: '{name:friend} {g.friend:כותב|כותבת}: "יש הופעה ביום חמישי, מי שבא, בא. ואם לא, גם בסדר." יום חמישי הוא היום שבו הילד נרדם בתשע, אם יש מזל. {name:friend} עוד בשלב שבו ערב נקבע בעשר דקות. לא טוב ולא רע, רק שלב אחר, וכל אחד מנסה לא להרגיש את המרחק.',
    choices: [
      { id: 'go', kind: 'money', label: 'להזמין שמרטף וללכת', need: ['cash>=500'], later: 'ערב עם מוזיקה חזקה מדי, ועם מבט על השעון בעשר. השמרטף ({amt:sitter}) אמר שהכול היה בסדר.', effects: [{ out: ['fam', 'sitter', 'שמרטף'] }, { energy: 1 }, { trust: ['friend', 1] }, { flag: 'fm_friend' }] },
      { id: 'home', kind: 'time', label: 'להזמין אותו אליכם, ערב שקט', later: 'פיצה, שיחה בלחש כי הילד ישן, וחבר שמסתכל על חדר שהיה פעם משרד. אמר שזה נראה לו טוב.', effects: [{ time: 1 }, { trust: ['friend', 1] }, { flag: 'fm_friend' }, { follow: { id: 'c9_friend_later', after: [3, 5] } }] },
      { id: 'next', kind: 'postpone', label: 'להגיד שפעם הבאה', later: '"בטח." נשארה הודעה אחת פתוחה בטלפון.', effects: [{ flag: 'fm_friend' }] },
    ], wait: 1, default: 'next' },

  { id: 'c9_mentor_page', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'דף אחד',
    when: { need: ['chapter>=9', 'fam:open', 'present:mentor', 'rel:mentor>=1', '!flag:fm_mentor'] }, weight: 12, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:שומע|שומעת} שיש בבית ילד, ו{g.mentor:מניח|מניחה} את הכוס. "אני לא {g.mentor:נותן|נותנת} עצות על ילדים. אני רק {g.mentor:מבקש|מבקשת} דף אחד: מה נכנס בחודש, מה יוצא, ומה קורה לחודש אם התלוש יוצא קצר פעם אחת. מי שכתב את זה, בדרך כלל כבר יודע מה חסר."',
    choices: [
      { id: 'write', kind: 'check', label: 'לכתוב את הדף, ולחזור לבקש מבט', later: 'דף אחד, שלוש שורות. כשמסתכלים עליו יחד רואים מה חסר, ומה לא.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'fm_mentor' }, { flag: 'fm_wrote' }] },
      { id: 'board', kind: 'check', label: 'לכתוב אותו בלוח, בכרטיס "משק הבית"', later: 'המספרים כבר שם: מה הילד עולה, מה נכנס, כמה חודשים יש בחשבון. הדף שלך הוא מה שיוצא מהם.', effects: [{ time: 1 }, { mem: ['mentor', 'asked_advice'] }, { flag: 'fm_mentor' }, { flag: 'fm_wrote' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שעוד לא {g:מוכן|מוכנה}', later: '{name:mentor} {g.mentor:ימתין|תמתין}. הדף נשאר ריק, וגם זה סוג של תשובה.', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'fm_mentor' }] },
    ], wait: 1, default: 'later' },

  { id: 'c9_partner_time', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'עוד בקשה לזמן',
    when: { need: ['chapter>=9', 'fam:open', 'present:partner', 'rel:partner>=1', '!flag:fm_partner'] }, weight: 12, cast: ['partner'],
    context: '{name:partner} {g.partner:מבקש|מבקשת} עוד שני ערבים בשבוע עד סוף הרבעון: "אחרי זה זה נרגע, {g.partner:אני נשבע|אני נשבעת}." יש בקשה כזאת בכל רבעון. הערבים האלה כבר נקבעו, אבל בבית. בבית כבר נאמר פעם אחת, בנימה שקטה, שהשבוע מלא.',
    choices: [
      { id: 'one', kind: 'time', label: 'להסכים לערב אחד, ולהגיד שזה הגבול', later: 'ערב אחד, ושורה אחת שמגינה על הבית. {name:partner} {g.partner:הסכים|הסכימה}, והרבעון עבר.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { flag: 'fm_partner' }] },
      { id: 'two', kind: 'time', label: 'להסכים לשניים, ולארגן את הבית סביב זה', later: 'שני ערבים, ולוח זמנים חדש שמחלק את השבוע. העסק מקבל את מה שביקש, והבית מקבל פחות.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'fm_partner' }, { flag: 'fm_partner_two' }] },
      { id: 'no', kind: 'decline', label: 'להגיד שעכשיו לא', later: '"{g.partner:אני מבין|אני מבינה}," {g.partner:אמר|אמרה} {name:partner}, ואחרי רגע: "אסתדר." זה גם משהו שנשאר.', effects: [{ mem: ['partner', 'declined'] }, { flag: 'fm_partner' }] },
    ], wait: 1, default: 'no' },

  // ---------------------------------------------------------------- what protects what
  { id: 'c9_agent', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'נציגת ביטוח',
    when: { need: ['chapter>=9', 'fam:open', '!fam:insured', '!flag:fm_agent'] }, weight: 16, cast: [],
    context: 'נציגת ביטוח מגיעה עם תיק דק ושני דפים, ופותחת באמירה שלא רגילים לשמוע: "אני אספר קודם מה הפוליסה לא מכסה." הפוליסה מכסה הפסקה זמנית בתלוש, כשהסיבה אינה בידי הבית. לא פיטורים, לא סיום עסק, ולא בחודשים הראשונים. "ורוב המשפחות," מוסיפה הנציגה, "משלמות שנים ולא מקבלות כלום. זה הרעיון."',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול מה בדיוק קורה בחודש הראשון', later: 'חצי שעה של שאלות. תקופת ההמתנה, התקרה, ומה כתוב באותיות הקטנות, בקול רגיל.', effects: [{ time: 1 }, { flag: 'fm_agent' }, { flag: 'fm_agent_asked' }, { follow: { id: 'c9_agent_after', after: [2, 3] } }] },
      { id: 'home', kind: 'other', label: 'לקחת את הדפים הביתה', later: 'שני דפים על המקרר, ומקום פנוי ללוח. ההחלטה, אם תהיה, תהיה בכרטיס "משק הבית".', effects: [{ flag: 'fm_agent' }, { follow: { id: 'c9_agent_after', after: [2, 3] } }] },
      { id: 'no', kind: 'decline', label: 'להודות ולהגיד שלא עכשיו', later: 'הנציגה השאירה כרטיס. בלי לחץ, וגם בלי הנחה.', effects: [{ flag: 'fm_agent' }] },
    ], wait: 1, default: 'no' },

  { id: 'c9_bank_saving', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'חיסכון על שם הילד',
    when: { need: ['chapter>=9', 'fam:open', '!fam:saving', '!flag:fm_bank'] }, weight: 14, cast: [],
    context: 'בסניף מחכה פקידה עם דף מודפס: חשבון חיסכון על שם הילד, הפקדה קבועה בחודש, והכסף נשאר בחשבון. הפקידה אומרת את המשפט הזה בלי חיוך מתוכנן: "אין דרך להבטיח כמה יהיה שם בעוד שנים. אפשר להגיד כמה יהיה שם אם יופקד כל חודש." הדף עצמו לא מבטיח כלום, וזה בסדר.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול כמה זה לוקח מהחשבון בכל חודש', later: 'שלושה סכומים אפשריים על הדף, וחישוב קצר: מה נשאר אחרי ההפקדה, ומה צריך להישאר כדי שההפקדה בכלל תתבצע.', effects: [{ time: 1 }, { flag: 'fm_bank' }] },
      { id: 'board', kind: 'other', label: 'לבחור את הסכום בלוח, בכרטיס "משק הבית"', later: 'את ההפקדה קובעים בלוח, ואפשר לשנות אותה בכל חודש. הדף יישאר על המקרר.', effects: [{ flag: 'fm_bank' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שעוד לא החלטתי', later: 'הפקידה קיפלה את הדף ואמרה שהוא שמור.', effects: [{ flag: 'fm_bank' }] },
    ], wait: 1, default: 'later' },

  { id: 'c9_family_paper', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'נייר שאף אחד לא אוהב לכתוב',
    when: { need: ['chapter>=9', 'fam:open', '!fam:paper', 'famAge>=4', '!flag:fm_paper'] }, weight: 12, cast: [],
    context: 'עורך דין מהשכונה מסביר במשפט אחד מה זה "מסמך הסדרים משפחתי": ייפוי כוח, ורשימה של מי מחליט במה כשאי אפשר לשאול. "זה לא נייר דרמטי, זה נייר של סדר." אצל רוב האנשים המסמך נשאר ברשימת "בקרוב" שנתיים, ואז נחתם בחצי שעה.',
    choices: [
      { id: 'sign', kind: 'check', label: 'לקבוע פגישה, ולחתום בלוח', later: 'חצי שעה במשרד קטן. המסמך עצמו נחתם בלוח, בכרטיס "משק הבית".', effects: [{ time: 1 }, { flag: 'fm_paper' }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה בדיוק כתוב בו', later: 'שלושה עמודים, בשפה פשוטה. מה שלא כתוב שם, פשוט עוד לא הוחלט.', effects: [{ flag: 'fm_paper' }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לחודש הבא', later: 'הרשימה נשארה, והעורך דין לא ברח.', effects: [] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- the year of the child
  { id: 'c9_back_to_work', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'חזרה לעבודה',
    when: { need: ['chapter>=9', 'fam:open', 'fam:leave', 'famAge>=5', '!flag:fm_back'] }, weight: 30, cast: [],
    context: 'החופשה נגמרה, והתלוש חוזר למה שהיה. בבוקר הראשון {g:אתה לובש|את לובשת} חולצה שלא נגעה בה חודשים, והחולצה יושבת קצת אחרת. בעבודה מחכה חיוך, ערימת מיילים, ושאלה אחת: מה שעות העבודה עכשיו?',
    choices: [
      { id: 'flex', kind: 'check', label: 'לבקש שעות גמישות', later: 'שיחה קצרה עם המנהל. יצא הסכם בעל פה: שבעה ימים בחודש מהבית, בלי לדבר על זה יותר מדי.', effects: [{ time: 1 }, { flag: 'fm_back' }] },
      { id: 'usual', kind: 'other', label: 'לחזור כרגיל', later: 'שמונה בבוקר, כמו קודם. הבית השתנה, והמשרד נשאר אותו משרד.', effects: [{ flag: 'fm_back' }] },
      { id: 'less', kind: 'check', label: 'לבקש הפחתת משרה לתקופה', later: 'המנהל חשב, ואמר שאפשר לדבר על זה בעוד חודש. התלוש של אותו חודש יראה את זה.', effects: [{ time: 1 }, { flag: 'fm_back' }, { flag: 'fm_less' }] },
    ], wait: 1, default: 'usual' },

  { id: 'c9_pay_pause', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'תלוש קצר',
    when: { need: ['chapter>=9', 'fam:open', 'fam:pause', '!flag:fm_pause'] }, weight: 60, cast: [],
    context: 'התלוש הגיע, והמספר בשורה האחרונה קטן ממה שהיה. יש הסבר בשורה אחת: הפסקה זמנית בחלק מהשכר, בהחלטה שלא נוגעת לאף אחד באופן אישי. זה אמור להימשך כמה חודשים, ועד אז הילד עולה אותו דבר, והשכירות לא יודעת.',
    choices: [
      { id: 'policy', kind: 'check', label: 'לבדוק מה הפוליסה (אם יש) אומרת', later: 'הדף מהמגירה. אם הפוליסה כבר הייתה בתוקף כשזה התחיל, הפוליסה משלמת חלק ממה שחסר. אם לא, אז לא.', effects: [{ time: 1 }, { flag: 'fm_pause' }] },
      { id: 'cut', kind: 'check', label: 'לעבור על ההוצאות ולצמצם את החודש', later: 'שעה עם מחברת. היו שלושה סעיפים שאפשר לוותר עליהם, ושניים שלא.', effects: [{ time: 1 }, { flag: 'fm_pause' }, { flag: 'fm_cut' }] },
      { id: 'wait', kind: 'other', label: 'להמשיך כרגיל ולראות מה יהיה', later: 'התלוש הבא נראה אותו דבר. הבית המשיך כרגיל, והחשבון קצת פחות.', effects: [{ flag: 'fm_pause' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c9_parents_ask', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'ארוחה ביום שישי',
    when: { need: ['chapter>=9', 'fam:open', 'present:family', '!fam:parents', '!flag:fm_parents'] }, weight: 12, cast: ['family'],
    context: 'ארוחת שישי אצל {name:family}, והשולחן כבר ערוך, והתנור עוד חם. אחרי הקינוח: "שמנו לב שהתקציב אחרי הפרישה נראה אחרת. לא דחוף, ולא בהיסטריה, רק שאלה: אפשר סכום קבוע בחודש? כמו שאנחנו עזרנו לך פעם, ואולי יותר מזה." הילד ישן בחדר, והמשפט נשאר באוויר.',
    choices: [
      { id: 'small', kind: 'other', label: 'להסכים על סכום קטן וקבוע', later: 'הסכום קבוע, כתוב בהסכם קטן. אפשר להפסיק בהודעה של חודשיים. {name:family} {g.family:אמר|אמרה} "תודה" פעם אחת, ואחרי זה לא דיברו על זה.', effects: [{ fam: ['support', 0] }, { mem: ['family', 'helped_money'] }, { flag: 'fm_parents' }, { follow: { id: 'c9_parents_after', after: [3, 5] } }] },
      { id: 'big', kind: 'other', label: 'להסכים על סכום גדול יותר', later: 'הסכום גדול, והבית של ההורים ישקף את זה. אפשר להפסיק בהודעה של חודשיים.', effects: [{ fam: ['support', 2] }, { mem: ['family', 'helped_money'] }, { flag: 'fm_parents' }, { follow: { id: 'c9_parents_after', after: [3, 5] } }] },
      { id: 'when', kind: 'other', label: 'להציע עזרה כשצריך, בלי סכום קבוע', later: 'הצעה פתוחה, בלי נייר. בפעם הבאה שישאלו, יהיה על מה לדבר.', effects: [{ mem: ['family', 'offered_help'] }, { flag: 'fm_parents' }] },
      { id: 'no', kind: 'decline', label: 'להגיד שעכשיו אי אפשר', later: 'שקט קצר, ואחרי זה: "בסדר, שאלנו." משהו נשאר, וזה לא קונפליקט.', effects: [{ mem: ['family', 'declined_help'] }, { flag: 'fm_parents' }] },
    ], wait: 1, default: 'no' },

  { id: 'c9_birthday', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'יום הולדת',
    when: { need: ['chapter>=9', 'fam:open', 'famAge>=11', '!flag:fm_birthday'] }, weight: 20, cast: [], amounts: { party: 1800, home: 450 },
    context: 'יום ההולדת הראשון של הילד מתקרב, והרשימה של מי יבוא כבר ארוכה יותר מהרשימה של מי שהילד מכיר. כולם שואלים "מה מתכננים?", והמשפט הזה יכול להיות מסיבה של חמישים איש, או ארוחה של שבעה. התקציב נקבע בשאלה אחת: מה חשוב שיהיה.',
    choices: [
      { id: 'party', kind: 'money', label: 'מסיבה בגן אירועים, עם כולם', need: ['cash>=3000'], later: 'אולם, בלונים, ושלושים איש שבאו. הילד ישן באמצע. זה עלה {amt:party}, והתמונות יפות.', effects: [{ out: ['fam', 'party', 'יום הולדת לילד'] }, { flag: 'fm_birthday' }, { energy: -1 }] },
      { id: 'home', kind: 'money', label: 'ארוחה בבית, עם המשפחה הקרובה', need: ['cash>=600'], later: 'עוגה, שולחן מורחב, שבעה אנשים. זה עלה {amt:home}, ונגמר בשמונה.', effects: [{ out: ['fam', 'home', 'יום הולדת בבית'] }, { flag: 'fm_birthday' }] },
      { id: 'sea', kind: 'time', label: 'יום בים, עוגה אחת, בלי תכנית', later: 'חול, שמיכה ועוגה מהמכולת. הילד אכל את הנייר. לא עלה כמעט כלום.', effects: [{ time: 1 }, { energy: 1 }, { flag: 'fm_birthday' }] },
    ], wait: 1, default: 'sea' },

  { id: 'c9_kinder', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'איזה גן',
    when: { need: ['chapter>=9', 'fam:open', 'famAge>=34', 'famAge<=42', '!flag:fm_kinder'] }, weight: 22, cast: [], amounts: { extra: 700 },
    context: 'שני גנים: האחד שלוש דקות מהבית, ישן, עם גננת שכולם מדברים עליה בחיבה. השני קרוב לעבודה, חדש, עם שעות ארוכות יותר ותוספת בתשלום החודשי. בשני יש מקום, והבחירה היא בין מה שנוח לבוקר לבין מה שנוח לשעה ארבע.',
    choices: [
      { id: 'home', kind: 'other', label: 'הגן ליד הבית', later: 'שלוש דקות הליכה. הבוקר קצר יותר, והיום נגמר מוקדם. בשעה ארבע מישהו צריך לצאת.', effects: [{ flag: 'fm_kinder' }, { flag: 'fm_kinder_home' }] },
      { id: 'work', kind: 'money', label: 'הגן ליד העבודה, עם שעות ארוכות', need: ['cash>=900'], later: 'ההפרש ({amt:extra}) מצטרף למה שהילד עולה בכל חודש. שעה ארבע כבר לא לוחצת, ושעת הבוקר כן.', effects: [{ out: ['fam', 'extra', 'ההפרש לגן'] }, { flag: 'fm_kinder' }, { flag: 'fm_kinder_work' }] },
    ], wait: 1, default: 'home' },
]);
