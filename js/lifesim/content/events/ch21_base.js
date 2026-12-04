// מסלול חיים — chapter 21 ("מחזור") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch19_base.js.
// The theme is one: a line in Australia whose demand goes up and down over several years, in a way nobody can know in advance. A supplier who wants to double, a quiet year with idle machines, a customer who offers a fixed price, staff who ask for permanent jobs,
// a partner who wants to sell at the top, a mentor who has seen a few cycles, a week in Sydney and one in Perth, a year that turns, a rate that moves.
// The tools themselves are on the board (sim/cycle.js): a card never prints a price, a rate or a date, never promises what capacity, a reserve or a forward sale will bring, and never says what the right thing to do is. Nobody here knows which year is next.
// The people are ordinary people at ordinary firms: no real brand, no word about a country's people. Every card is gated by `chapter>=21`. Labels ≤ 40 characters. No illness, death or accident. No card here is `hard`.
export const CH21_BASE = Object.freeze([
  // ---------------------------------------------------------------- before the line
  { id: 'c21_sydney_visit', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'שבוע בסידני',
    when: { need: ['chapter>=21', 'cy:none', '!flag:cy_syd'] }, weight: 40, cast: [], amounts: {},
    context: 'שבוע בסידני: סיורים באתרי בנייה ובמלונות, וארוחות ערב עם אנשים שמספקים להם חומרים. כולם מדברים על "השנה", ולכל אחד יש משפט אחר: "עכשיו זה הזמן" או "עכשיו זה לא הזמן". בשום שיחה לא מגיע מספר שאפשר לסמוך עליו, רק סיפורים על שנים טובות ושנים רעות שבאו בלי הודעה.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול מתי הענף היה בשיאו', later: 'שלוש תשובות, שלוש שנים שונות. אחד מהם מוסיף שבזמן ההוא כולם היו בטוחים שזה יימשך.', effects: [{ time: 2 }, { flag: 'cy_syd' }, { follow: { id: 'c21_after_visit', after: [2, 3] } }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס רואים כמה עולה לפתוח קו, ומה כל מבנה עלויות עושה בשנה טובה ובשנה רעה. אין שם המלצה.', effects: [{ time: 1 }, { flag: 'cy_syd' }, { follow: { id: 'c21_after_visit', after: [2, 3] } }] },
      { id: 'walk', kind: 'postpone', label: 'לטייל ולהשאיר את זה למחשבה', later: 'נמל, גשר וצהריים ארוכים. הנושא חוזר ברגע שחוזרים הביתה.', effects: [{ time: 1 }, { flag: 'cy_syd' }] },
    ], wait: 1, default: 'walk' },

  { id: 'c21_builder_offer', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'קבלן מציע לספק לו',
    when: { need: ['chapter>=21', 'cy:none', '!flag:cy_bld'] }, weight: 30, cast: [], amounts: {},
    context: 'קבלן באוסטרליה פורס על השולחן רשימה של חומרים שהוא קונה כל חודש. "יש לי ספק שנעלם, ואני מחפש מישהו אחר," הוא אומר. הוא לא מבטיח כמויות: "השנה יש הרבה עבודה. בשנה שעברה היה פחות. לא ידעתי להגיד לך מראש, ואני גם לא יודע להגיד לך עכשיו."',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול איך נראו שלוש השנים האחרונות', later: 'הוא מחשב בקול: שנה מלאה, שנה חצי ריקה, שנה אחת שאי אפשר היה להספיק. בסוף הוא מושך בכתפיים. אין לו דפוס, יש לו זיכרון.', effects: [{ time: 1 }, { flag: 'cy_bld' }, { follow: { id: 'c21_after_visit', after: [2, 3] } }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "מחזור"', later: 'הכרטיס מציג מראש מה עולה לפתוח את הקו ומה עולה לנהל אותו. אין בו הבטחה.', effects: [{ time: 1 }, { flag: 'cy_bld' }] },
      { id: 'later', kind: 'postpone', label: 'לבקש זמן לחשוב', later: 'הרשימה נשארת אצל הקבלן, והדלת נשארת פתוחה.', effects: [{ flag: 'cy_bld' }] },
    ], wait: 1, default: 'later' },

  // ---------------------------------------------------------------- a line that runs
  { id: 'c21_first_months', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'המספרים של החודשים הראשונים',
    when: { need: ['chapter>=21', 'cy:on', 'cy:young', '!flag:cy_first'] }, weight: 35, cast: [], amounts: {},
    context: 'כמה חודשים של מכירות כבר בדוח. החודשים עלו ואחר כך ירדו, ואז עלו שוב. אפשר לצייר מזה קו ישר למעלה או קו ישר למטה, תלוי איפה מתחילים. מי שמסתכל על חצי שנה רואה מגמה. מי שמסתכל על שלוש שנים היה רואה משהו אחר, ואין שלוש שנים.',
    choices: [
      { id: 'table', kind: 'check', label: 'לרשום את המספרים בטבלה', later: 'עמודה של חודשים ועמודה של ביקוש. אחרי שלוש שורות אפשר כבר לנחש, ואחרי שש מבינים כמה הניחוש הזה שביר.', effects: [{ time: 1 }, { flag: 'cy_first' }] },
      { id: 'costs', kind: 'check', label: 'לבדוק מה קבוע ומה משתנה בעלויות', later: 'שכירות ועובדים קבועים לא זזים עם המכירות. חומרים וקבלנים כן. זה כל ההבדל בין חודש חלש לחודש חלש מאוד.', effects: [{ time: 1 }, { flag: 'cy_first' }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות לעוד כמה חודשים', later: 'עוד כמה שורות בטבלה. כנראה שלא יבהירו כלום, אבל לפחות הן יהיו שלמות.', effects: [{ flag: 'cy_first' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c21_perth_visit', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'ביקור בפרת׳',
    when: { need: ['chapter>=21', 'cy:on', '!flag:cy_perth'] }, weight: 22, cast: [], amounts: {},
    context: 'ביקור בפרת׳ אצל לקוח ותיק. הוא מראה מחסן שנבנה בשיא ועומד חצי ריק, ואחרי כמה דקות מראה מחסן אחר, שנסגר לפני שנתיים ונפתח השנה. "אותו עסק," הוא אומר. "רק שבאמצע היה חור של שנה וחצי. מי ששרד אותו לא היה בהכרח חכם יותר. הוא פשוט הצליח לשלם."',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול איך שרדו את החור', later: '"כסף בצד," הוא עונה בלי להסס. "ועלויות שאפשר היה להוריד." אחר כך הוא מוסיף שבזמן ההוא הוא היה בטוח שזה לא יקרה לו.', effects: [{ time: 2 }, { flag: 'cy_perth' }] },
      { id: 'listen', kind: 'check', label: 'לשמוע את הסיפור עד הסוף', later: 'סיפור ארוך עם הרבה פרטים ובלי מוסר השכל. בסוף נשאר רק משפט אחד: איש לא ידע מתי זה יגמר.', effects: [{ time: 1 }, { flag: 'cy_perth' }] },
      { id: 'later', kind: 'postpone', label: 'להמשיך הלאה', later: 'הדרך חזרה ארוכה, והמחסנים נשארים בראש.', effects: [{ flag: 'cy_perth' }] },
    ], wait: 1, default: 'later' },

  { id: 'c21_boom_year', kind: 'story', base: true, tone: 'neutral', feel: 'joy', title: 'שנה עמוסה',
    when: { need: ['chapter>=21', 'cy:boom', 'cy:full', '!flag:cy_boom'] }, weight: 40, cast: [], amounts: {},
    context: 'כל הקיבולת נמכרת, ויש הזמנות שאין לאן לקחת. כולם בענף מרגישים את זה: הטלפון לא עוצר, והמחירים בשוק עולים. בקול של כל מי שמתקשר יש אותה הנחה, שהשנה הזאת היא המצב החדש. קשה להבדיל בין שנה עמוסה לשנה עמוסה שעומדת להסתיים, ואף אחד לא רשם את ההבדל מראש.',
    choices: [
      { id: 'count', kind: 'check', label: 'לספור כמה הזמנות נדחו', later: 'מספר גדול, שמורכב מהרבה חודשים טובים ברצף. מי שרואה אותו חושב על תוספת. מי שזוכר חודשים חלשים חושב גם על מה שיבוא אחריו.', effects: [{ time: 1 }, { flag: 'cy_boom' }, { follow: { id: 'c21_after_boom', after: [3, 5] } }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס רואים כמה עולה צעד של קיבולת, כמה יוצא ממנו אם מוכרים, ומה הוא עולה בחודש שהוא עומד.', effects: [{ time: 1 }, { flag: 'cy_boom' }, { follow: { id: 'c21_after_boom', after: [3, 5] } }] },
      { id: 'hold', kind: 'postpone', label: 'לעבוד כמו שהיה', later: 'עוד חודש מלא, עוד כמה הזמנות שנשארות בחוץ. אפשר לחיות עם זה.', effects: [{ flag: 'cy_boom' }] },
    ], wait: 1, default: 'hold' },

  { id: 'c21_boom_double', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'הצעה להכפיל קיבולת',
    when: { need: ['chapter>=21', 'cy:boom', 'cy:on', '!flag:cy_dbl'] }, weight: 36, cast: [], amounts: {},
    context: 'הקבלן הוותיק מגיע עם הצעה: "תכפיל את הקיבולת ותספק לי הכול." הוא מדבר על פרויקט גדול שמתחיל אחרי הקיץ, ועל עוד שניים שאולי יבואו. כשמבקשים ממנו כתב, הוא אומר שהכול "די בטוח". הוא לא מתכוון להטעות. הוא פשוט מרגיש שהשוק חם, כמו כולם.',
    choices: [
      { id: 'terms', kind: 'check', label: 'לבקש שיכתוב כמה הוא מתחייב לקנות', later: 'הוא שותק רגע. "אני לא יכול להתחייב על כל השנים," הוא אומר. הוא מוכן לשנה, בלי עונש אם יהיה פחות.', effects: [{ time: 1 }, { flag: 'cy_dbl' }, { follow: { id: 'c21_after_boom', after: [3, 5] } }] },
      { id: 'step', kind: 'check', label: 'להציע צעד אחד במקום הכפלה', later: 'הוא לא מתלהב, אבל מבין. "אם יהיה עוד, נדבר." עוד צעד אחד הוא כבר הרבה ליחידת קיבולת קטנה.', effects: [{ time: 1 }, { flag: 'cy_dbl' }, { follow: { id: 'c21_after_boom', after: [3, 5] } }] },
      { id: 'pass', kind: 'postpone', label: 'לוותר על ההצעה הפעם', later: 'הקבלן מושך בכתפיים ומחפש מישהו אחר. אפשר שיחזור, ואפשר שלא.', effects: [{ flag: 'cy_dbl' }] },
    ], wait: 1, default: 'pass' },

  { id: 'c21_partner_sells', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף רוצה למכור בשיא',
    when: { need: ['chapter>=21', 'cy:boom', 'present:partner', 'ptn:active', '!flag:cy_ptn'] }, weight: 26, cast: ['partner'],
    context: '{name:partner} {g.partner:מציעה|מציע} למכור את הקו עכשיו, כשהוא נראה הכי טוב. "כולם קונים בשיא," {g.partner:היא אומרת|הוא אומר}. "זה הזמן." זה נשמע הגיוני, ואולי גם נכון. אבל אף אחד לא יודע אם זה השיא. גם לא מי שמציע לקנות.',
    choices: [
      { id: 'data', kind: 'check', label: 'לפתוח את הנתונים של השנים שעברו', later: 'חודשים עולים וחודשים יורדים. {name:partner} {g.partner:רואה|רואה} שמה ש{g.partner:קראה|קרא} "שיא" היה גם בנקודות קודמות, ואחריהן עוד עלייה.', effects: [{ time: 1 }, { rel: ['partner', 1] }, { flag: 'cy_ptn' }] },
      { id: 'rule', kind: 'other', label: 'להציע כלל במקום ניחוש', later: 'מחליטים בלי קשר למחירי השוק: חלק קבוע מהרווח הולך לקרן בכל חודש. {name:partner} {g.partner:מסכימה|מסכים} לנסות, אפילו שזה פחות מרגש.', effects: [{ time: 1 }, { flag: 'cy_ptn' }] },
      { id: 'wait', kind: 'postpone', label: 'לבקש לחכות עוד קצת', later: '{name:partner} {g.partner:מהנהנת|מהנהן}, ולא מסתירה ש{g.partner:היא לא משוכנעת|הוא לא משוכנע}.', effects: [{ flag: 'cy_ptn' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c21_quiet_year', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שנה שקטה',
    when: { need: ['chapter>=21', 'cy:quiet', 'cy:on', '!flag:cy_quiet'] }, weight: 38, cast: [], amounts: {},
    context: 'חצי מהקיבולת עומדת. המכונות בסדר, העובדים בסדר, ההזמנות לא מגיעות. מי שחשב שזה זמני מחכה לחודש הבא. מי שחשב שזה מתחיל משהו מתחיל לחשב מה אפשר להוריד. שני החישובים נשמעים הגיוניים באותה מידה.',
    choices: [
      { id: 'costs', kind: 'check', label: 'לבדוק מה עולה כשהכול עומד', later: 'שורה אחרי שורה: מה משתלם גם בלי מכירות ומה נעצר. בסוף נשארות שתי עמודות, והפער ביניהן הוא מה שהחודש עולה בשקט.', effects: [{ time: 1 }, { flag: 'cy_quiet' }, { follow: { id: 'c21_after_quiet', after: [2, 4] } }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס רואים את מבנה העלויות, מה עולה לשנות אותו, וכמה זמן אי אפשר לשנות שוב.', effects: [{ time: 1 }, { flag: 'cy_quiet' }, { follow: { id: 'c21_after_quiet', after: [2, 4] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות לחודש הבא', later: 'עוד חודש. אולי יהיה אחרת, ואולי לא.', effects: [{ flag: 'cy_quiet' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c21_forward_offer', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'לקוחה מציעה מחיר קבוע',
    when: { need: ['chapter>=21', 'cy:on', '!cy:contract', '!flag:cy_fwd'] }, weight: 32, cast: [], amounts: {},
    context: 'מנהלת רכש של רשת מלונות מציעה לקנות כמות קבועה כל חודש, לחצי שנה או לשנה, במחיר נמוך קצת מהמחיר של היום. "תקבלו הכנסה שאפשר לתכנן," היא אומרת. היא לא מסתירה מה היא מרוויחה מזה: מחיר ידוע בשנה שהיא לא יודעת מה יהיה.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול מה קורה אם הביקוש יעלה', later: '"אז שילמתם פחות ממה שהשוק היה משלם," היא עונה בפשטות. "ואם הוא ירד, שילמנו יותר." היא לא מוסיפה הסבר, וגם לא צריכה.', effects: [{ time: 1 }, { flag: 'cy_fwd' }, { follow: { id: 'c21_after_forward', after: [2, 4] } }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס מוצגים הכמות, ההנחה והתקופה, ומה זה עושה לקיבולת. אין שם המלצה.', effects: [{ time: 1 }, { flag: 'cy_fwd' }, { follow: { id: 'c21_after_forward', after: [2, 4] } }] },
      { id: 'pass', kind: 'postpone', label: 'להשאיר את ההצעה פתוחה', later: 'היא משאירה כרטיס ואומרת שהמחיר בתוקף עוד כמה שבועות.', effects: [{ flag: 'cy_fwd' }] },
    ], wait: 1, default: 'pass' },

  { id: 'c21_staff_permanent', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'העובדים מבקשים קביעות',
    when: { need: ['chapter>=21', 'cy:on', 'cy:var', '!flag:cy_staff'] }, weight: 28, cast: [], amounts: {},
    context: 'שלושה מהקבלנים עובדים בקו כבר שנה ויותר, והם מבקשים מקום קבוע. "אנחנו מכירים את העבודה," אחד מהם אומר. "וגם לנו יש חשבונות בחודשים שקטים." זה הגיוני. עובד קבוע הוא גם עלות שלא נעצרת כשההזמנות נעצרות.',
    choices: [
      { id: 'one', kind: 'other', label: 'להציע קביעות לאחד מהם', later: 'האחד שמח, והשניים האחרים מבינים. הקו נשאר יציב, ועוד שורה קבועה נכנסת לדוח.', effects: [{ time: 1 }, { flag: 'cy_staff' }] },
      { id: 'bonus', kind: 'other', label: 'להציע תוספת במקום קביעות', later: 'הם מקבלים את זה בלי התלהבות. ברור שזה לא מה שביקשו, וברור שזה לא נגמר פה.', effects: [{ time: 1 }, { flag: 'cy_staff' }] },
      { id: 'later', kind: 'postpone', label: 'לבקש זמן לחשוב', later: 'הם מהנהנים. בחודש הבא ישאלו שוב, אולי בנימוס פחות.', effects: [{ flag: 'cy_staff' }] },
    ], wait: 1, default: 'later' },

  { id: 'c21_mentor_cycles', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'שעה על מחזורים',
    when: { need: ['chapter>=21', 'cy:on', 'present:mentor', 'rel:mentor>=1', '!flag:cy_ment'] }, weight: 20, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מציירת|מצייר} גל על הדף: למעלה, למטה, למעלה. "כולם יודעים שיש מחזורים," {g.mentor:היא אומרת|הוא אומר}. "אף אחד לא יודע באיזו נקודה הוא נמצא." {g.mentor:היא מוחקת|הוא מוחק} את הקו ומציירת {g.mentor:אותו|אותו} שוב, קצר יותר. "מי שמנסה לתזמן, מנחש. מי שבונה כלל, צריך פחות לנחש."',
    choices: [
      { id: 'tried', kind: 'check', label: 'לשאול אם ניסתה לתזמן', later: '"שלוש פעמים," עונה {name:mentor}. "פעם אחת קניתי בשיא. פעם אחת מכרתי בתחתית. פעם אחת יצא לי טוב, וזה היה הגרוע ביותר, כי חשבתי שאני מבין."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'cy_ment' }] },
      { id: 'rule', kind: 'check', label: 'לשאול איך נראה כלל כזה', later: '"קצר," עונה {name:mentor}. "כמה חודשי עלויות בצד, ממה שנכנס כל חודש, בלי קשר לשוק. ועלויות שאפשר להוריד כשצריך. מי שכותב את זה בשנה טובה, מודה לעצמו בשנה רעה."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'cy_ment' }] },
      { id: 'later', kind: 'postpone', label: 'לחשוב על זה בבית', later: 'הדף נשאר על השולחן, עם גל אחד ומחק אחד.', effects: [{ flag: 'cy_ment' }] },
    ], wait: 1, default: 'later' },

  { id: 'c21_down_begins', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הביקוש יורד',
    when: { need: ['chapter>=21', 'cy:down', 'cy:on', '!flag:cy_down'] }, weight: 40, cast: [], amounts: {},
    context: 'כמה חודשים ברצף של ביקוש נמוך מהרגיל. זה כבר לא חודש אחד חלש, אבל גם לא ברור שזה "מחזור" ולא עוד תנודה. בענף כולם מדברים, ואף אחד לא מסכים. כמה לקוחות מאחרים בתשלום. ספק אחד מבקש מקדמה.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לבדוק כמה אפשר להחזיק בלי מכירות', later: 'מחשבון פשוט: עלויות של חודש חלש, מול מה שבקרן ובחשבון. התוצאה היא מספר של חודשים, ולא מספר שמרגיע.', effects: [{ time: 1 }, { flag: 'cy_down' }, { follow: { id: 'c21_after_down', after: [3, 6] } }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס רואים מה נשאר בקרן, מה נעול ומה אפשר למשוך, ומה עולה לשנות את מבנה העלויות.', effects: [{ time: 1 }, { flag: 'cy_down' }, { follow: { id: 'c21_after_down', after: [3, 6] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות עוד חודש', later: 'עוד חודש חלש. המספרים לא משתנים, רק הדאגה.', effects: [{ flag: 'cy_down' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c21_neighbour_reserve', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'ספק שכן מבקש הלוואה',
    when: { need: ['chapter>=21', 'cy:down', 'cy:on', '!flag:cy_nei'] }, weight: 24, cast: [], amounts: {},
    context: 'בעל עסק קטן באזור, שמספק חומרים לאותו ענף, מבקש עזרה לשלם חשבון. "הייתי בטוח שהשנה הזאת תימשך," הוא אומר. הוא לא מבקש רחמים, רק זמן. בעבר הוא היה מהמצליחים, ועכשיו הוא לא יכול לשלם לאף אחד.',
    choices: [
      { id: 'listen', kind: 'check', label: 'לשמוע מה קרה לו', later: 'הוא מספר בלי לייפות: הוא הרחיב בשיא, שכר עובדים קבועים, ולא שמר כלום בצד. אין בסיפור רשע, רק רצף שנשמע הגיוני בזמנו.', effects: [{ time: 1 }, { flag: 'cy_nei' }] },
      { id: 'terms', kind: 'other', label: 'להציע לדחות את התשלום שלו', later: 'הוא מודה, ושניהם מבינים שזה לא פותר את הבעיה. זה רק משאיר לו עוד חודש.', effects: [{ time: 1 }, { flag: 'cy_nei' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שאין מה לעשות עכשיו', later: 'הוא מהנהן ונעלם. השיחה נשארת, בלי תשובה.', effects: [{ flag: 'cy_nei' }] },
    ], wait: 1, default: 'later' },

  { id: 'c21_rate_aud', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השער זז',
    when: { need: ['chapter>=21', 'cy:on', 'cy:fund', '!flag:cy_rate'] }, weight: 22, cast: [], amounts: {},
    context: 'הדולר האוסטרלי זז בחודשים האחרונים, ובשקלים הקרן שווה עכשיו אחרת ממה שהפקידו. יש מי שאומר שזה עוד יחזור, ויש מי שאומר שזה רק יתרחק. אין שום סיבה להאמין לאף אחד מהם. גם הקרן וגם המכירות באוסטרליה נמדדות באותו מטבע, ולכן שניהם זזים יחד.',
    choices: [
      { id: 'value', kind: 'check', label: 'לבדוק כמה הקרן שווה היום', later: 'מספר אחד בשקלים, ולידו מספר בדולרים אוסטרליים. ההפרש ביניהם הוא רק השער, והשער לא החליט כלום.', effects: [{ time: 1 }, { flag: 'cy_rate' }] },
      { id: 'ignore', kind: 'postpone', label: 'לא להסתכל על זה עכשיו', later: 'הספרים ממשיכים כרגיל. השער ימשיך לזוז גם בלי תשומת לב.', effects: [{ flag: 'cy_rate' }] },
    ], wait: 1, default: 'ignore' },

  { id: 'c21_old_timer', kind: 'story', base: true, tone: 'neutral', feel: 'pride', title: 'וותיק בענף',
    when: { need: ['chapter>=21', 'cy:on', 'cy:past', '!flag:cy_old'] }, weight: 30, cast: [], amounts: {},
    context: 'בנקודת פגישה של הענף, וותיק מקשיב לשיחה של כמה צעירים על "הפעם זה אחרת". הוא מחכה שיגמרו ואז אומר שלוש משפטים: שהוא שמע את זה גם לפני עשרים שנה, שהחודשים הטובים והרעים לא הודיעו על עצמם, ושהחזק בענף הוא זה שעוד פה.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול מה הוא היה עושה אחרת', later: '"הייתי שומר יותר בצד בשנים הטובות," הוא עונה. "ולא מתפעל מהשנים הרעות. שתיהן עוברות."', effects: [{ time: 1 }, { flag: 'cy_old' }] },
      { id: 'share', kind: 'other', label: 'לספר מה היה בשנה שעברה', later: 'כמה שניות שקט. אחר כך כמה הנהוני ראש, ואחד מהצעירים מרשים לעצמו לשאול שאלה אמיתית.', effects: [{ time: 1 }, { flag: 'cy_old' }] },
      { id: 'leave', kind: 'postpone', label: 'לחזור לעבודה', later: 'הקו מחכה, והמספרים לא עוצרים.', effects: [{ flag: 'cy_old' }] },
    ], wait: 1, default: 'leave' },
]);
