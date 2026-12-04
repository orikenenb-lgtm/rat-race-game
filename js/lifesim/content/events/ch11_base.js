// מסלול חיים — chapter 11 ("שנה קשה") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch4_base.js, ch10_base.js.
// The theme is one: a year in which the economy slows and nobody asks. News that arrives before it does, a bank adviser who still has a window, a first month with less in it, a landlord who may or may not agree to wait, a worker who offers to cut hours,
// a job that is among those that close — or one that is not — a rival who shuts down, a partner who wants to sell, parents who offer help, a mentor with one line on how many months the money lasts. The tools themselves are on the board
// (sim/recession.js): a card never prints a price, a rate or a date, never promises what a request or a line will bring, and never says what the right thing to do is. A card can only open the committed line the player asks for (`rec` effect `line`),
// ask the landlord to wait (`ask`) or agree with the worker to cut hours (`hours`) — story contract v1.10: ctx.recession — and says in plain words that the answer belongs to someone else.
// A job that ends is told as something that happened to the job: never shame, never a verdict. Every card is gated by `chapter>=11`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty.
// Tone: no card here is `hard` (the pool allows three of those for the whole game): the year is hard by its numbers, and the cards tell it plainly.
export const CH11_BASE = Object.freeze([
  // ---------------------------------------------------------------- before it starts
  { id: 'c11_news', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'החדשות של הבוקר',
    when: { need: ['chapter>=11', 'rec:soon', '!flag:rc_news'] }, weight: 40, cast: [], amounts: {},
    context: 'בחדשות של הבוקר שלושה אנשים מדברים על אותם מספרים: הביקוש יורד, הבנקים מהדקים, והמילה "האטה" חוזרת בכל משפט. בלי מספר חודשים, כי אף אחד לא יודע. זה נשמע כמו משהו שקורה למישהו אחר, עד שנזכרים שהחשבון שלך חי באותו משק, ושהשכר, השכירות והמכירות זזים איתו.',
    choices: [
      { id: 'read', kind: 'check', label: 'לקרוא את הניתוח עד הסוף', later: 'שני עמודים. בהאטה ההכנסות יורדות לפני שההוצאות זזות, והבנק מצמצם בדיוק ברגע שהכי צריכים אותו. אין שם הוראה מה לעשות, רק רשימה של מה שאנשים מכינים לפני.', effects: [{ time: 1 }, { flag: 'rc_news' }, { follow: { id: 'c11_after_news', after: [1, 2] } }] },
      { id: 'numbers', kind: 'other', label: 'לפתוח את הכרטיס "שנה קשה" בלוח', later: 'שם רואים מה עוד פתוח: מסגרת אשראי שהבנק עדיין מוכן לסכם, בקשות לבעלי הבית, והעובד בחנות. כל כלי כתוב עם מה שהוא עולה.', effects: [{ flag: 'rc_news' }] },
      { id: 'later', kind: 'postpone', label: 'להמשיך את היום כרגיל', later: 'חדשות נשארות חדשות עד שהן מגיעות הביתה.', effects: [] },
    ], wait: 1, default: 'later' },

  { id: 'c11_bank_calls', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'היועצת מהבנק מתקשרת',
    when: { need: ['chapter>=11', 'rec:soon', 'rec:noline', '!flag:rc_bank'] }, weight: 30, cast: [], amounts: {},
    context: 'היועצת מהבנק מזמינה לחצי שעה. על השולחן דף אחד, ובו משפטים בלי מכירה: "בחודשים הקרובים מקצרים מסגרות רגילות. מי שסיכם מסגרת מחויבת לפני שזה מתחיל, המסגרת שלו נשארת. יש עמלה, גם אם לא משתמשים בה, ואי אפשר לדעת מראש אם {g:תצטרך|תצטרכי}." אין לחץ בשיחה, ובכל זאת החלון לא יישאר פתוח הרבה זמן.',
    choices: [
      { id: 'small', kind: 'other', label: 'לבקש מסגרת קטנה', later: 'הבקשה נרשמת. אם הבנק מאשר, המסגרת מופיעה בכרטיס "שנה קשה" בלוח, עם העמלה שהיא עולה כבר מהחודש הזה.', effects: [{ flag: 'rc_bank' }, { time: 1 }, { rec: ['line', 'a'] }, { follow: { id: 'c11_bank_after', after: [1, 2] } }] },
      { id: 'big', kind: 'other', label: 'לבקש מסגרת גדולה', later: 'הבקשה נרשמת. אם הבנק מאשר, המסגרת מופיעה בכרטיס "שנה קשה" בלוח, עם העמלה שלה, והעמלה על מסגרת גדולה גדולה יותר.', effects: [{ flag: 'rc_bank' }, { time: 1 }, { rec: ['line', 'b'] }, { follow: { id: 'c11_bank_after', after: [1, 2] } }] },
      { id: 'home', kind: 'check', label: 'לקחת את הדף הביתה ולחשוב', later: 'הדף נשאר איתך. החלון באמת לא פתוח לתמיד, וזה נאמר בלי להלחיץ.', effects: [{ flag: 'rc_bank' }, { follow: { id: 'c11_bank_after', after: [1, 2] } }] },
      { id: 'no', kind: 'decline', label: 'להגיד תודה, ולא עכשיו', later: 'היועצת מחייכת. "אם {g:תשנה|תשני} את דעתך, יש לך עוד קצת זמן."', effects: [{ flag: 'rc_bank' }] },
    ], wait: 1, default: 'no' },

  { id: 'c11_mentor_runway', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'כמה חודשים זה מחזיק',
    when: { need: ['chapter>=11', 'rec:soon|rec:down', 'present:mentor', 'rel:mentor>=1', '!flag:rc_mentor'] }, weight: 14, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:כותב|כותבת} על דף שורה אחת: כסף בחשבון, חלקי ההוצאות של חודש. "זה כל החשבון," {g.mentor:הוא אומר|היא אומרת}. "כמה חודשים אפשר לעבור בלי שום הכנסה, ובלי להתחיל לקצץ בדברים שקשה להחזיר. כרית ביטחון היא לא הבטחה שלא יהיה קשה. היא הזמן שיש לך להחליט בלי לחץ." {g.mentor:הוא שואל|היא שואלת}: "אצלך, כמה זה?"',
    choices: [
      { id: 'calc', kind: 'check', label: 'לחשב ביחד את המספר', later: 'שעה עם דף ועט. המספר לא מנחם ולא מפחיד, הוא פשוט המספר. הכרטיס "שנה קשה" בלוח מראה אותו כל חודש מחדש.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'rc_mentor' }, { follow: { id: 'c11_after_news', after: [2, 3] } }] },
      { id: 'line', kind: 'check', label: 'לשאול על מסגרת של הבנק', later: '"מסגרת היא כסף של מישהו אחר שמחכה," {name:mentor} {g.mentor:אומר|אומרת}. "היא קונה זמן, והיא עולה, גם כשהיא יושבת. אני לא {g.mentor:יודע|יודעת} אם היא מתאימה לך. את זה רק המספרים שלך יגידו."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'rc_mentor' }] },
      { id: 'own', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהן|מהנהנת}. "בסדר. אם {g:תרצה|תרצי} לעבור על זה, אני כאן."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'rc_mentor' }] },
    ], wait: 1, default: 'own' },

  // ---------------------------------------------------------------- the first bad month
  { id: 'c11_first_month', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'החודש הראשון שמרגישים',
    when: { need: ['chapter>=11', 'rec:first', '!flag:rc_first'] }, weight: 40, cast: [], amounts: {},
    context: 'זה לא קרה בבת אחת. הזמנה שלא הגיעה, שעות שנגרעו מהמשמרת, חשבון שנכנס יום אחרי מה שציפית. בסוף החודש מסתכלים על הסכום ורואים שהוא קטן ממה שהיה, ושההוצאות לא ירדו איתו. זה החודש הראשון, וכנראה לא האחרון.',
    choices: [
      { id: 'three', kind: 'check', label: 'לשבת על שלושה חודשים קדימה', later: 'דף ועט, ושלוש עמודות: מה נכנס, מה יוצא, ומה אפשר להחליט עכשיו ולא בעוד חודשיים. זה לא פותר שום דבר, אבל הוא עושה סדר.', effects: [{ time: 1 }, { flag: 'rc_first' }, { follow: { id: 'c11_after_news', after: [1, 2] } }] },
      { id: 'where', kind: 'other', label: 'לעבור על כל ההוצאות הקבועות', later: 'חלק קבוע באמת, וחלק שפשוט נשאר מהרגל. כדאי לדעת איזה מהם איזה, לפני שמחליטים משהו.', effects: [{ time: 1 }, { energy: -1 }, { flag: 'rc_first' }] },
      { id: 'tell', kind: 'other', label: 'לספר למישהו קרוב איך החודש היה', later: 'שיחה קצרה, בלי פתרון. קל יותר כשיודעים שמישהו יודע.', effects: [{ rel: ['friend', 1] }, { flag: 'rc_first' }] },
      { id: 'wait', kind: 'postpone', label: 'לראות מה יקרה בחודש הבא', later: 'חודש אחד הוא לא מגמה, וגם לא ההפך. זה גם ויתור על חודש שבו אפשר היה כבר לעשות משהו.', effects: [] },
    ], wait: 1, default: 'wait' },

  // ---------------------------------------------------------------- the lease, the landlord, the worker
  { id: 'c11_landlord', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'בעל הדירה שואל מה שלומך',
    when: { need: ['chapter>=11', 'rec:renter', 'rec:soon|rec:down', '!rec:asked', '!flag:rc_landlord'] }, weight: 28, cast: [], amounts: {},
    context: 'בעל הדירה מתקשר, ולא בגלל שכר הדירה. השאלה הראשונה שלו היא איך היו החודשים האחרונים, ואחריה משפט על אנשים ששילמו לו שנים בדיוק, ואז בא חודש קשה. בסוף השיחה נאמר: "שום הבטחה אין לי, אבל למי שמדבר איתי לפני שיש בעיה, יש אוזן אחרת." זו שיחה, לא הצעה.',
    choices: [
      { id: 'ask', kind: 'other', label: 'לבקש להוריד חלק מהשכר לחצי שנה', later: 'הוא שותק רגע. התשובה שלו, ואיך היא נראית במספרים, מופיעה בכרטיס "שנה קשה" בלוח. מה שנדחה לא נמחק: הוא חוזר בתשלומים, עם תוספת.', effects: [{ time: 1 }, { flag: 'rc_landlord' }, { rec: ['ask', 'home'] }, { follow: { id: 'c11_ask_answer', after: [1, 1] } }] },
      { id: 'talk', kind: 'check', label: 'רק לספר לו איך המצב', later: 'שיחה של עשר דקות. אף אחד לא מציע ואף אחד לא מבקש, והדלת נשארת פתוחה.', effects: [{ time: 1 }, { flag: 'rc_landlord' }] },
      { id: 'fine', kind: 'decline', label: 'להודות לו, ולהגיד שהכול בסדר', later: 'השיחה נגמרת בחום. "אם משהו ישתנה, {g:תתקשר|תתקשרי}."', effects: [{ flag: 'rc_landlord' }] },
    ], wait: 1, default: 'fine' },

  { id: 'c11_shop_lease', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השכירות של החנות',
    when: { need: ['chapter>=11', 'rec:shop', 'rec:soon|rec:down', '!rec:asked', '!flag:rc_lease'] }, weight: 24, cast: [], amounts: {},
    context: 'בחנות ריק בשעות שהיו מלאות, ובסוף כל יום הקופה אומרת מספר קטן מהקודם. השכירות לא יודעת על זה: הסכום והיום נשארים. בעל המקום ידוע כמי שמקשיב לדיירים שמדברים איתו מוקדם. אפשר לבקש לדחות חלק מהתשלום, והתשובה יכולה להיות כן, חצי או לא.',
    choices: [
      { id: 'ask', kind: 'other', label: 'לבקש מבעל המקום להמתין עם חלק', later: 'שיחה בטלפון, ויחזרו אליך. התשובה מופיעה בכרטיס "שנה קשה" בלוח. מה שנדחה חוזר אחר כך, עם תוספת.', effects: [{ time: 1 }, { flag: 'rc_lease' }, { rec: ['ask', 'shop'] }, { follow: { id: 'c11_ask_answer', after: [1, 1] } }] },
      { id: 'books', kind: 'check', label: 'לעבור על ספרי החנות לפני שמבקשים', later: 'הספרים מראים כמה חודשים אפשר להחזיק. עם המספר ביד, בקשה נראית אחרת, גם אם לא נשלחת היום.', effects: [{ time: 1 }, { flag: 'rc_lease' }] },
      { id: 'later', kind: 'postpone', label: 'לחכות עוד חודש ולראות', later: 'החוזה לא מתחדש היום, ואף אחד לא דוחק. השאלה פשוט נשארת.', effects: [] },
    ], wait: 1, default: 'later' },

  { id: 'c11_worker_offers', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'העובד מציע לקצר משמרות',
    when: { need: ['chapter>=11', 'rec:shop', 'rec:soon|rec:down', '!rec:staff', '!flag:rc_worker'] }, weight: 30, cast: [], amounts: {},
    context: 'העובד שלך ניגש בסוף משמרת, בלי הקדמה: "ראיתי איך החודש היה. אפשר לצמצם לי שעות, אם זה עוזר לשמור על החנות. לא רוצה שיהיה צריך לוותר עליי." אין כאן בקשה. על השולחן מונח מה שיש לעובד לתת, וממתינים לראות מה עושים בזה.',
    choices: [
      { id: 'agree', kind: 'other', label: 'להסכים, בהסכם ברור לכמה חודשים', later: 'שעות מקוצרות, שכר מתאים, והבנה ששניהם חוזרים לרגיל כשזה נגמר. פחות שעות בחנות הן גם פחות מכירות, והכרטיס "שנה קשה" כותב כמה.', effects: [{ time: 1 }, { flag: 'rc_worker' }, { rec: ['hours'] }, { follow: { id: 'c11_worker_after', after: [2, 3] } }] },
      { id: 'thanks', kind: 'other', label: 'להודות לו, ולהשאיר הכול כמו שהוא', later: 'העובד מהנהן. "אם משהו ישתנה, {g:תגיד|תגידי}." הצעה כזאת נשארת, ואף אחד לא שוכח אותה.', effects: [{ flag: 'rc_worker' }, { mem: ['employer', 'worker_offered'] }] },
      { id: 'think', kind: 'postpone', label: 'לבקש יומיים לחשוב', later: 'העובד לא נעלב. "בטח."', effects: [] },
    ], wait: 1, default: 'think' },

  // ---------------------------------------------------------------- a job, kept or closed
  { id: 'c11_job_rumor', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שמועה על קיצוצים',
    when: { need: ['chapter>=11', 'rec:soon|rec:down', 'jobMonths>=3', '!rec:laid', '!rec:kept', '!flag:rc_rumor'] }, weight: 28, cast: ['employer'],
    context: 'בקפה של המשרד מדברים בשקט. מישהו שמע שיש "סבב", מישהו אחר שמע שלא. המעסיק, {name:employer}, עובר במסדרון עם חצי חיוך, בלי מילה. כשמישהו בצוות שואל אותך אם {g:אתה יודע משהו|את יודעת משהו}, {g:אתה מבין|את מבינה} שלא. ושהאי־ידיעה הזאת היא החלק הקשה.',
    choices: [
      { id: 'ask', kind: 'check', label: 'לשאול את {name:employer} ישירות', later: '{name:employer} עונה בכנות מה שאפשר: "אין לי כרגע החלטה לספר עליה. כשתהיה, תשמעו אותה ממני ולא מהמסדרון." זו תשובה, ואפשר להעריך אותה.', effects: [{ time: 1 }, { trust: ['employer', 1] }, { flag: 'rc_rumor' }] },
      { id: 'cv', kind: 'time', label: 'לעדכן קורות חיים ולדבר עם אנשים', later: 'שעה בערב. לא כי משהו קרה, אלא כי אם יקרה, זה כבר מוכן. אף אחד לא צריך לדעת.', effects: [{ time: 1 }, { flag: 'rc_rumor' }] },
      { id: 'wait', kind: 'postpone', label: 'לעשות את העבודה, ולא להקשיב', later: 'עוד יום. המסדרון ימשיך לדבר בלעדיך.', effects: [] },
    ], wait: 1, default: 'wait' },

  { id: 'c11_laid_off', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'התפקיד נסגר',
    when: { need: ['chapter>=11', 'rec:laid', '!flag:rc_laid'] }, weight: 90, cast: ['employer'],
    context: '{name:employer} {g.employer:מזמין|מזמינה} אותך לשיחה קצרה, והמשפט הראשון הוא מה שחשוב: "זה לא קשור אליך. החברה קיצצה תפקידים, והתפקיד שלך בין אלה שנסגרו." החודש הנוכחי משולם, ויש פיצויים. {g.employer:הוא מציע|היא מציעה} מכתב המלצה, ושאלה אחת בסוף: מה {g:אתה צריך|את צריכה} ממנו עכשיו? זו לא שיחה נעימה, וזה גם לא סוף. זה תפקיד שנגמר.',
    choices: [
      { id: 'search', kind: 'time', label: 'להתחיל לחפש כבר מחר', later: 'רשימה של עשרה מקומות ושלושה אנשים לדבר איתם. החיפוש לוקח זמן בכל משק, ובהאטה יותר. הפיצויים נכנסו לחשבון, והם הזמן שיש.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'rc_laid' }, { follow: { id: 'c11_search_after', after: [2, 3] } }] },
      { id: 'letter', kind: 'check', label: 'לבקש מכתב המלצה, ולשאול על שמות', later: '{name:employer} {g.employer:כותב|כותבת} באותו יום, ונותן שלושה שמות של מי שמחפשים אנשים. אף אחד לא מבטיח, והמכתב כבר בתיבה.', effects: [{ time: 1 }, { trust: ['employer', 1] }, { flag: 'rc_laid' }, { follow: { id: 'c11_search_after', after: [2, 3] } }] },
      { id: 'rest', kind: 'other', label: 'לקחת סוף שבוע להרגיש, ואז להתחיל', later: 'שלושה ימים בלי רשימות. מי שמתחיל לחפש מיד מרגיש יותר שליטה, ומי שעוצר קצת מגיע בהמשך עם יותר כוח. גם זו החלטה.', effects: [{ energy: 1 }, { flag: 'rc_laid' }, { follow: { id: 'c11_search_after', after: [2, 3] } }] },
    ], wait: 1, default: 'rest' },

  { id: 'c11_kept', kind: 'story', base: true, tone: 'neutral', feel: 'relief', title: 'הפעם התפקיד נשאר',
    when: { need: ['chapter>=11', 'rec:kept', 'rec:down', 'jobMonths>=1', '!flag:rc_kept'] }, weight: 60, cast: ['employer'],
    context: 'הסבב קרה, והשם שלך לא ברשימה. שני אנשים מהצוות כן. {name:employer} {g.employer:אומר|אומרת} לכולם בישיבה קצרה שהמקום ממשיך, ושהעבודה מתחלקת מחדש. בהפסקה, מי שנשארו עומדים בשקט. הקלה ועצב באותה ארוחת צהריים, וגם עוד משימות על השולחן.',
    choices: [
      { id: 'help', kind: 'time', label: 'להציע לעבור עם מי שיצאו על קשרים', later: 'שיחה על מי מכיר מי, ושם אחד או שניים שמישהו ייתן להם. זה לא משנה את הרשימה, וזה כן משנה משהו.', effects: [{ time: 1 }, { rel: ['employer', 1] }, { flag: 'rc_kept' }] },
      { id: 'take', kind: 'other', label: 'לקחת על עצמך חלק מהעבודה שהתפנתה', later: 'עוד משימות, ועוד עייפות. הן גם נראות, והמקום זוכר מי עזר כשהיה קשה. אין הבטחה לשכר או לתפקיד.', effects: [{ time: 1 }, { energy: -1 }, { trust: ['employer', 1] }, { flag: 'rc_kept' }] },
      { id: 'quiet', kind: 'other', label: 'לעשות את העבודה, ולשמור על הכוח', later: 'אחרי חודש כזה זו לא החלטה גרועה. מי שנשאר צריך לשמור אנרגיה לשנה שלא נגמרה.', effects: [{ flag: 'rc_kept' }] },
    ], wait: 1, default: 'quiet' },

  // ---------------------------------------------------------------- people around
  { id: 'c11_rival_closes', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'המתחרה סוגר',
    when: { need: ['chapter>=11', 'rec:down', 'recMonth>=4', 'present:rival', '!flag:rc_rival'] }, weight: 22, cast: ['rival'],
    context: '{name:rival} {g.rival:שלח|שלחה} הודעה קצרה, בלי אמוג׳י: סוגרים. המקום {g.rival:שלו|שלה} היה תמיד הצד השני של אותה שאלה, מי מוכר יותר ובכמה, ועכשיו פשוט אין שם כלום. הלקוחות {g.rival:שלו|שלה} יחפשו מקום, ומישהו יצטרך להחליט אם להחזיר להם שיחה. לא כתוב בהודעה שום דבר על ניצחון.',
    choices: [
      { id: 'wish', kind: 'other', label: 'לכתוב משפט טוב, בלי יותר מדי', later: 'משפט אחד, אנושי. {name:rival} עונה אחרי שעה: "תודה. זה לא מובן מאליו."', effects: [{ rel: ['rival', 1] }, { mem: ['rival', 'kind_word'] }, { flag: 'rc_rival' }] },
      { id: 'customers', kind: 'check', label: 'לבדוק אם יש לקוחות שנשארו בלי מקום', later: 'שיחה עם שניים מהלקוחות של המקום. לא לוקחים אותם בכוח: מציעים בנימוס, ומי שרוצה יבוא. כל לקוח חדש בהאטה הוא גם משהו שצריך לשרת.', effects: [{ time: 1 }, { flag: 'rc_rival' }] },
      { id: 'silent', kind: 'postpone', label: 'לא להגיב עכשיו', later: 'ההודעה נשארת ללא מענה. אפשר לחזור אליה, וצריך לדעת שהיא שם.', effects: [] },
    ], wait: 1, default: 'silent' },

  { id: 'c11_partner_sells', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף רוצה לצאת',
    when: { need: ['chapter>=11', 'rec:down', 'ptn:active', 'present:partner', '!flag:rc_partner'] }, weight: 22, cast: ['partner'],
    context: '{name:partner} {g.partner:מזמין|מזמינה} אותך לקפה ואומר ישר: "יש לי מחשבה למכור את החלק שלי. לא כי משהו הידרדר בינינו. החודשים האלה משנים לי חישובים." מה שכתוב בסעיף היציאה של השותפות קיים גם עכשיו, באותן מילים. זה לא ריב. זו החלטה של מי שמסתכל על המספרים שלו.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לעבור יחד על המספרים של השנה', later: 'שעתיים עם הדפים. {name:partner} לא משנה את {g.partner:דעתו|דעתה}, ובכל זאת כל צד מבין יותר מה הצד השני רואה. זה לא מעט.', effects: [{ time: 2 }, { trust: ['partner', 1] }, { mem: ['partner', 'worked_together'] }, { flag: 'rc_partner' }] },
      { id: 'wait', kind: 'other', label: 'לבקש להמתין עם ההחלטה עד סוף ההאטה', later: '{name:partner} שותק רגע. "אפשר לחכות, בלי הבטחה." זה כנה, והסעיף של השותפות עוד שם.', effects: [{ trust: ['partner', 1] }, { flag: 'rc_partner' }] },
      { id: 'clause', kind: 'check', label: 'לפתוח את הסעיף ולקרוא אותו ביחד', later: 'מי משלם למי, ובאיזה סדר. כשקוראים אותו בקול, בלי כעס, הוא כבר לא נראה כמו איום. הוא נראה כמו מה שהוא: הוראות.', effects: [{ time: 1 }, { flag: 'rc_partner' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c11_family_offers', kind: 'story', base: true, tone: 'good', feel: 'trust', title: 'המשפחה מציעה עזרה',
    when: { need: ['chapter>=11', 'rec:down', 'recMonth>=3', 'present:family', 'rec:strain|recMonth>=6', '!flag:rc_family'] }, weight: 22, cast: ['family'],
    context: '{name:family} {g.family:מתקשר|מתקשרת} בלי סיבה מוגדרת. אחרי כמה משפטים על כלום, זה יוצא: "אנחנו רואים מה קורה בכל מקום. אם צריך משהו, אנחנו פה. לא צריך להסביר." {g.family:הוא לא שואל|היא לא שואלת} כמה, ולא מתי. זו הצעה פתוחה, והיא באה בלי תנאים.',
    choices: [
      { id: 'thanks', kind: 'other', label: 'להודות, ולהשאיר את זה פתוח', later: '"תודה. {g:אני יודע|אני יודעת} שזה שם." לפעמים זה כל מה שצריך לשמוע, ועדיין לא צריך יותר.', effects: [{ rel: ['family', 1] }, { trust: ['family', 1] }, { flag: 'rc_family' }] },
      { id: 'tell', kind: 'check', label: 'לספר איך המצב באמת', later: 'שעה בשיחה. {name:family} {g.family:מקשיב|מקשיבה} ולא נבהל. לא יוצא מזה כסף, ויוצא משהו שקשה להסביר, שקט.', effects: [{ time: 1 }, { rel: ['family', 1] }, { trust: ['family', 1] }, { mem: ['family', 'helped_time'] }, { flag: 'rc_family' }] },
      { id: 'no', kind: 'decline', label: 'להגיד שמסתדרים בינתיים, וזה המצב', later: '{name:family} משאיר את זה כך. "בסדר. ההצעה לא פגה."', effects: [{ flag: 'rc_family' }] },
    ], wait: 1, default: 'no' },

  // ---------------------------------------------------------------- the end of it
  { id: 'c11_recovery', kind: 'story', base: true, tone: 'good', feel: 'relief', title: 'המספרים חוזרים לאט',
    when: { need: ['chapter>=11', 'rec:after', '!flag:rc_recovery'] }, weight: 40, cast: [], amounts: {},
    context: 'אין יום אחד שבו זה נגמר. יש בוקר שבו הזמנה מגיעה בלי שביקשו, ותשלום שמגיע בזמן, ועוד אחד. הבנק עוד זהיר, והמספרים עוד לא כמו שהיו. מי שעבר את השנה מסתכל אחורה על מה שעשה, ועל מה שלא, ומבין שזו הייתה שנה שבה כל החלטה הייתה על זמן: כמה יש, ועל מה שמים אותו.',
    choices: [
      { id: 'review', kind: 'check', label: 'לעבור על השנה: מה עזר ומה לא', later: 'דף אחד. לא ציון, רק עובדות: מה נכנס, מה יצא, ואיפה הזמן נגמר או נשאר. הדף הזה שווה יותר מזיכרון.', effects: [{ time: 1 }, { flag: 'rc_recovery' }] },
      { id: 'thank', kind: 'other', label: 'להודות למי שעזרו, בשם', later: 'שלוש הודעות. לא יפה, ישר. מי שהיה שם בשנה כזאת זוכר מי אמר תודה.', effects: [{ rel: ['friend', 1] }, { flag: 'rc_recovery' }] },
      { id: 'rest', kind: 'other', label: 'פשוט לנוח קצת', later: 'שבוע בלי חישובים. אין בו כסף שחוזר, אבל כוח כן.', effects: [{ energy: 1 }, { flag: 'rc_recovery' }] },
    ], wait: 1, default: 'rest' },
]);
