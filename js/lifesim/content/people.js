// מסלול חיים — the six recurring characters (brief §13, GDD §8). DATA ONLY: no logic, no imports.
// A character is not a vending machine for money or for trouble: each one wants something, has a limit, helps in a
// particular way, remembers, and changes over time (three "turns" each — scripted developments that fire once, keyed to
// what the player actually did). Nothing here depends on the economic background: a role starts with the same closeness and
// trust in every family (tests/lifesim_story.test.mjs, section G).
//
// Text tokens (rendered by story.js): {name:friend} · {g:זכר|נקבה} = the player's form · {g.friend:זכר|נקבה} = the
// character's form (each character's form is fixed per life from the seed; the names below are all used for both).

/** Names that are common for both men and women. None refers to a real person. */
export const NAMES = Object.freeze(['טל', 'נועם', 'עדי', 'שחר', 'יובל', 'רוני', 'עומר', 'ליאור', 'גל', 'חן', 'אריאל', 'עמית', 'רותם', 'סתיו', 'מעיין', 'שי']);

// name: {זכר|נקבה} by the character's own form. closeness / trust: 0–5. met: false = the player has not met this person yet (they join through an event).
export const ROLES = Object.freeze([
  { id: 'family', name: 'הורה|הורה', closeness: 3, trust: 3, met: true,
    wants: 'לראות אותך {g:עומד|עומדת} על הרגליים, ולדעת מה קורה איתך בלי לחקור.',
    limit: '{g.family:דואג|דואגת} מהר, ולא תמיד {g.family:יודע|יודעת} לשאול בלי שזה יישמע כמו ביקורת.',
    helps: 'שיחה, ארוחה חמה, ומה שהבית יכול לתת. לא מעבר לזה.',
    remembers: 'מי הגיע ומי לא, ומה הובטח ליד השולחן.' },
  { id: 'friend', name: 'חבר קרוב|חברה קרובה', closeness: 3, trust: 2, met: true,
    wants: '{g:שותף|שותפה} לרעיונות, ו{g:מישהו שיגיד|מישהי שתגיד|מי שיגיד} את האמת.',
    limit: '{g.friend:נדלק|נדלקת} מהר, והכסף {g.friend:אצלו|אצלה} תמיד קצר.',
    helps: 'זמן, ידיים, והיכרות עם חצי עיר.',
    remembers: 'הלוואות {g.friend:שביקש|שביקשה} ומה קרה איתן, ומי התייצב כשהיה צריך.' },
  { id: 'employer', name: 'מעסיק|מעסיקה', closeness: 2, trust: 2, met: true,
    wants: 'שיהיה על מי לסמוך במשמרת.',
    limit: 'העסק קודם לכול; סבלנות יש, עד גבול מסוים.',
    helps: 'משמרות טובות, המלצה, ולפעמים ללמד משהו.',
    remembers: 'מי לקח משמרת כשהיה לחוץ, ואיך עוזבים.' },
  { id: 'mentor', name: 'מנטור|מנטורית', closeness: 2, trust: 3, met: true,
    wants: 'לראות אותך {g:חושב|חושבת} לבד.',
    limit: 'שעה בחודש, לא יותר. לא {g.mentor:נותן|נותנת} כסף ולא {g.mentor:מחליט|מחליטה} במקומך.',
    helps: 'שאלה טובה, והיכרות אחת כשזה בשל.',
    remembers: 'אם חזרת אחרי עצה, גם כשלא קיבלת אותה.' },
  { id: 'partner', name: 'שותף|שותפה', closeness: 1, trust: 2, met: false,
    wants: 'חלוקה הוגנת, ושמה שסוכם יהיה כתוב.',
    limit: 'מעט זמן פנוי ואין רזרבות; לא {g.partner:נכנס|נכנסת} למה שלא {g.partner:בדק|בדקה}.',
    helps: 'ציוד, ניסיון של עונה אחת, וסדר.',
    remembers: 'מי בדק מספרים, ומי עמד במה שסיכמו.' },
  { id: 'rival', name: 'מתחרה|מתחרה', closeness: 1, trust: 1, met: true,
    wants: 'להיות צעד אחד לפניך.',
    limit: 'קשה {g.rival:לו|לה} להודות כשמשהו לא הולך.',
    helps: 'כמעט בכלום; לפעמים, בלי לשים לב, במידע.',
    remembers: 'מי ניצח בהשוואה האחרונה, ומי לא צחק כש{g.rival:נפל|נפלה}.' },
]);

/** Who the mentor is, by the contact the person started with (first match; the last is the default). {זכר|נקבה} */
export const MENTOR_TITLES = Object.freeze([
  { id: 'teacher', conn: 'teacher', text: 'המורה שלך מהתיכון|המורה שלך מהתיכון' },
  { id: 'lawyer', conn: 'family_lawyer', text: 'עורך הדין של המשפחה|עורכת הדין של המשפחה' },
  { id: 'community', conn: 'community', text: 'המכר מהקהילה|המכרה מהקהילה' },
  { id: 'ex_boss', conn: 'ex_boss', text: 'בעל העסק מהשכונה|בעלת העסק מהשכונה' },
  { id: 'neighbour', conn: null, text: 'השכן הוותיק מהבניין|השכנה הוותיקה מהבניין' },
]);

// A turn: {id, person, need: [conditions — story.js], effects: [people / flag effects only — never money], text}.
// It fires once, in the first month its conditions hold and the person is around. Order = priority.
export const TURNS = Object.freeze([
  // ---- family: trust grows · the grip loosens · hurt (which a later talk can mend)
  { id: 'family_asks_less', person: 'family', need: ['trust:family>=4', 'month>=8'], effects: [{ rel: ['family', 1] }],
    text: 'שמת לב ש{name:family} כבר לא {g.family:שואל|שואלת} כל ערב מה נשאר בחשבון. {g.family:הוא שואל|היא שואלת} איך היה היום, ומחכה לתשובה.' },
  { id: 'family_loosens', person: 'family', need: ['worked>=14', 'trust:family>=3'], effects: [{ flag: 'family_loosened' }, { trust: ['family', 1] }],
    text: 'שנה של עבודה רצופה. {name:family}: "אני כבר לא {g.family:צריך|צריכה} לבדוק. {g:אתה מסתדר|את מסתדרת}." זה נאמר כאילו בדרך אגב, ליד הכיור.' },
  { id: 'family_hurt', person: 'family', need: ['memCount:family:missed>=2', '!flag:family_mended'], effects: [{ trust: ['family', -1] }, { flag: 'family_hurt' }],
    text: '{name:family} לא {g.family:אמר|אמרה} כלום, אבל בפעם השלישית כבר לא {g.family:שאל|שאלה} אם {g:תבוא|תבואי}. הכיסא שלך ליד השולחן נשאר ריק, ואף אחד לא העיר על זה.' },
  // ---- friend: leans on you · drifts away after repeated "no" · grows up
  { id: 'friend_leans', person: 'friend', need: ['rel:friend>=4', 'trust:friend>=3'], effects: [{ trust: ['friend', 1] }],
    text: '{name:friend} {g.friend:התחיל|התחילה} לשלוח לך כל רעיון לפני ש{g.friend:הוא רץ|היא רצה} איתו. "אם {g:אתה אומר|את אומרת} שזה שטויות, אני לפחות אדע למה."' },
  { id: 'friend_drifts', person: 'friend', need: ['memCount:friend:declined>=3', 'rel:friend<=2', 'opp:idle', '!lent:friend>=1'], effects: [{ leave: 'friend' }],
    text: '{name:friend} {g.friend:מצא|מצאה} מישהו אחר לרעיונות. אין ריב ואין הודעה כועסת, רק פחות ופחות תשובות. גם זה קורה.' },
  { id: 'friend_grows', person: 'friend', need: ['month>=18', 'mem:friend:repaid|mem:friend:reconciled|mem:friend:budget'], effects: [{ trust: ['friend', 1] }],
    text: '{name:friend} {g.friend:מנהל|מנהלת} עכשיו פנקס הוצאות בטלפון, ומראה לך אותו בגאווה של מי שגילה את הגלגל. "ממך למדתי. אל {g:תגיד|תגידי} לאף אחד."' },
  // ---- employer: relies on you · cools after repeated refusals · teaches
  { id: 'employer_relies', person: 'employer', need: ['memCount:employer:took_shift>=2'], effects: [{ trust: ['employer', 1] }, { flag: 'key_holder' }],
    text: '{name:employer} {g.employer:השאיר|השאירה} אצלך את המפתח של הקופה. בלי טקס: "{g:אתה סוגר|את סוגרת} היום, נכון?"' },
  { id: 'employer_cools', person: 'employer', need: ['memCount:employer:declined_shift>=3'], effects: [{ trust: ['employer', -1] }],
    text: 'המשמרות הנוחות הולכות בזמן האחרון לאחרים. {name:employer} לא {g.employer:כועס|כועסת}; {g.employer:הוא פשוט מפסיק|היא פשוט מפסיקה} לשאול אותך {g:ראשון|ראשונה}.' },
  { id: 'employer_teaches', person: 'employer', need: ['mem:employer:asked_goal|mem:employer:learning', 'jobMonths>=10'], effects: [{ rel: ['employer', 1] }, { flag: 'more_responsibility' }],
    text: '{name:employer} {g.employer:מושיב|מושיבה} אותך מול דף ההזמנות: "מי שיודע להזמין סחורה שווה יותר ממי שיודע רק למכור אותה." שעה של הסבר, על חשבון העסק.' },
  // ---- mentor: opens a door · steps back (the player can come back) · shares a failure
  { id: 'mentor_opens', person: 'mentor', need: ['memCount:mentor:came>=2'], effects: [{ trust: ['mentor', 1] }],
    text: '{name:mentor} כבר לא מחכה {g:שתקבע|שתקבעי}. "יום שלישי הראשון בכל חודש, אותה שעה. אם לא מתאים, רק {g:תגיד|תגידי}."' },
  { id: 'mentor_waits', person: 'mentor', need: ['memCount:mentor:declined>=2', '!mem:mentor:came'], effects: [{ flag: 'mentor_waiting' }],
    text: '{name:mentor}: "אני לא ארדוף אחריך. הדלת פתוחה, והקפה עליי, כש{g:תרצה|תרצי}."' },
  { id: 'mentor_confides', person: 'mentor', need: ['trust:mentor>=4', 'rel:mentor>=3', 'month>=10'], effects: [{ rel: ['mentor', 1] }],
    text: '{name:mentor} {g.mentor:מספר|מספרת} לך בפעם הראשונה על העסק ש{g.mentor:סגר|סגרה} בגיל 30. "לא נפלתי על רעיון רע. נפלתי על זה שלא ספרתי כמה חודשים אני {g.mentor:יכול|יכולה} להחזיק בלי הכנסה."' },
  // ---- partner: puts things in writing · offers more · moves on
  { id: 'partner_writes', person: 'partner', need: ['memCount:partner:worked_together>=2'], effects: [{ trust: ['partner', 1] }],
    text: 'אחרי כל שיחה מגיעה מ{name:partner} הודעה קצרה: מה סוכם, מי עושה מה, עד מתי. בהתחלה זה נראה מוגזם. אחרי חודש כבר קשה בלי זה.' },
  { id: 'partner_offers', person: 'partner', need: ['trust:partner>=4', 'memCount:partner:worked_together>=3'], effects: [{ flag: 'partner_trusts' }, { rel: ['partner', 1] }],
    text: '{name:partner}: "בפעם הבאה שיש לי משהו רציני, {g:אתה הראשון|את הראשונה} שאני {g.partner:מתקשר|מתקשרת} {g:אליו|אליה}. לא {g.partner:מבטיח|מבטיחה} שיהיה כדאי. {g.partner:מבטיח|מבטיחה} שיהיה כתוב."' },
  { id: 'partner_moves_on', person: 'partner', need: ['memCount:partner:declined>=2', 'opp:idle', 'rel:partner<=1'], effects: [{ leave: 'partner' }],
    text: '{name:partner} {g.partner:נכנס|נכנסה} לשותפות עם מישהו אחר ו{g.partner:עדכן|עדכנה} אותך בהודעה מנומסת. בלי טינה: פשוט אין {g.partner:לו|לה} זמן לשניים.' },
  // ---- rival: softens · gets ahead (and it matters less) · moves away
  { id: 'rival_softens', person: 'rival', need: ['mem:rival:was_there', 'rel:rival>=2'], effects: [{ trust: ['rival', 1] }],
    text: '{name:rival} עדיין משווה, אבל עכשיו זה נשמע אחרת: "קיבלת העלאה? יפה. כמה? לא, באמת, אני {g.rival:צריך|צריכה} לדעת מה לבקש."' },
  { id: 'rival_ahead', person: 'rival', need: ['month>=10', 'mem:rival:ignored|mem:rival:compared'], effects: [{ flag: 'rival_ahead' }],
    text: '{name:rival} {g.rival:קיבל|קיבלה} קידום, והפעם שמעת על זה ממישהו אחר. מוזר: זה מזיז לך פחות ממה שחשבת.' },
  { id: 'rival_moves', person: 'rival', need: ['month>=24', 'rel:rival<=1'], effects: [{ leave: 'rival' }],
    text: '{name:rival} {g.rival:עבר|עברה} לעיר אחרת בשביל עבודה. ההודעה האחרונה בקבוצה: "נתראה כשאהיה {g.rival:מנכ״ל|מנכ״לית}." אף אחד לא בטוח אם זו בדיחה.' },
]);
