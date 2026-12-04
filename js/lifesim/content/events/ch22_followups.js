// מסלול חיים — chapter 22 follow-ups. DATA ONLY (see ch20_followups.js). Five cards that come after something the player did: the young person's first question, the manager's offer, the school's report, the parents' conversation, the mentor's last hour.
// Same rules as ch22_base.js: a card never prints a price, a sum or a date, never promises what giving or mentoring will bring, never says what the right thing to do is, and never mentions illness, death or accident.
export const CH22_FOLLOWUPS = Object.freeze([
  { id: 'c22_after_ask', kind: 'follow-up', tone: 'warm', feel: 'trust', title: 'אחרי השיחה עם תמר', cast: [],
    when: { need: ['chapter>=22'] },
    context: 'שבוע אחרי, תמר שולחת הודעה: רשמה את שלוש השאלות שלה במחברת אחרת, ומחקה אחת. מה שנשאר זה שיחה קבועה או שיחה אחת. אם מדובר בקבועה, היא לוקחת בלוק מהחודש, וצריך לראות אם יש מקום. אם לא, אפשר לתת עוד שעה אחת ולעצור שם.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולבדוק את הזמן', later: 'בכרטיס רואים כמה בלוקים חניכה לוקחת מהחודש, ומה אפשר להפסיק בלי נזק. אין שם המלצה, והמספרים מחכים.', effects: [] },
      { id: 'hour', kind: 'check', label: 'לתת לה עוד שעה אחת', later: 'שעה בלי מחברת. היא מספרת על עבודה ועל חברה שעזבה, והשאלה שהכי חשובה לה בכלל לא הייתה ברשימה.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר לה את ההחלטה אם להמשיך', later: 'היא עונה: "אני אחזור אליך." ההחלטה נשארת בידיים של שניכם.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c22_after_manager', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי השיחה על המכירה', cast: [],
    when: { need: ['chapter>=22', 'lg:shop|lg:succ'] },
    context: 'שבוע אחרי, מי שמנהל את העסק מגיע עם דף: מחיר שהוא מוכן לשלם, תשלום ראשון, ולוח תשלומים. הוא סימן בעיפרון שורה אחת שהוא יודע שצריך לדבר עליה. נשאר רק לבחור אם לנהל את זה כמכירה מהירה, כהעברה לאט, או כמעבר שבו אתה עוד כאן כמה חודשים.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולהשוות', later: 'בכרטיס שלוש דרכים עם מספרים, מס על הרווח, ושכר טרחה. כל דרך נותנת משהו אחר וגם מוותרת על משהו אחר.', effects: [] },
      { id: 'pencil', kind: 'check', label: 'לשאול על השורה שסומנה בעיפרון', later: 'התברר שזה חוזה השכירות. הוא רוצה שהמשכיר יאשר את ההעברה לפני שהוא חותם, וזו בקשה הוגנת.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את הדף לסוף השבוע', later: 'הדף נשאר ליד המחשב. גם הוא לא ממהר, אבל שניכם יודעים שהוא מחכה.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c22_after_school', kind: 'follow-up', tone: 'warm', feel: 'hope', title: 'מכתב מבית הספר', cast: [],
    when: { need: ['chapter>=22'] },
    context: 'מבית הספר בג׳והנסבורג מגיע מכתב קצר ושתי תמונות מצוירות. המנהלת כותבת שבחודש שעבר עוד שלושה תלמידים נרשמו לשעות אחר הצהריים, ושהמורה ביקשה להוסיף יום. היא לא מבקשת דבר, ורק מספרת. בצד הדף רשומה שורה: "אם יש תוכנית, נשמח לדעת מראש."',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס ולבדוק את התוכנית', later: 'בכרטיס רואים כמה הקרן מחלקת בחודש, ולכמה חודשים קדימה היא מכסה. תשובה למנהלת אפשר לכתוב מזה.', effects: [] },
      { id: 'reply', kind: 'check', label: 'לכתוב תשובה קצרה על מה שצפוי', later: 'שלוש שורות: מה צפוי, באיזה חודשים, ושאפשר לשנות. המנהלת עונה: "זה בדיוק מה שהיינו צריכים לדעת."', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'לשמור את המכתב לפעם הבאה', later: 'שני הציורים נתלים ליד השולחן. התשובה יכולה לחכות, והם לא ממהרים.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c22_after_parents', kind: 'follow-up', tone: 'warm', feel: 'trust', title: 'מה שנשאר מערב שישי', cast: ['family'],
    when: { need: ['chapter>=22', 'present:family'] },
    context: 'כמה שבועות אחרי, {name:family} {g.family:מתקשר|מתקשרת} עם שאלה: אם אפשר להוסיף שורה לדף. לא על הבית, על מה שאתם רוצים שיקרה בו. {g.family:הוא מוסיף|היא מוסיפה}: "לא בגלל שמשהו משתנה. בגלל שזה נעים לדעת."',
    choices: [
      { id: 'add', kind: 'check', label: 'לשבת ולהוסיף את השורה ביחד', later: 'שורה אחת, ועוד שורה. הדף מתמלא בשתי כתיבות, וכשהוא חוזר למגירה הוא כבר שייך לשניכם.', effects: [{ time: 1 }, { rel: ['family', 1] }] },
      { id: 'plan', kind: 'other', label: 'להציע שיחה עם עורכת הדין', later: '{name:family} {g.family:שמח|שמחה}. "אם זה לא מסובך." זה לא, והמסמך הוא רק דף אחד עם חתימות.', effects: [{ trust: ['family', 1] }] },
      { id: 'sleep', kind: 'postpone', label: 'להגיד שחוזרים לזה בשבת', later: '{name:family} {g.family:מסכים|מסכימה}. "גם שבת בסדר."', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c22_after_mentor', kind: 'follow-up', tone: 'warm', feel: 'trust', title: 'הפגישה אחרי הפרישה', cast: ['mentor'],
    when: { need: ['chapter>=22', 'present:mentor'] },
    context: 'חודשיים אחרי, {name:mentor} {g.mentor:שולח|שולחת} הודעה: "בא לי לשמוע מה קורה, בלי נושא." {g.mentor:הוא מציע|היא מציעה} בית קפה, פעם בחודש, בלי סדר יום. פעם הפגישות היו עם מחברת. עכשיו מדובר בשניים שמדברים, והמספרים לא מופיעים בהן יותר.',
    choices: [
      { id: 'yes', kind: 'check', label: 'להגיד כן ולקבוע את הפעם הראשונה', later: 'בית הקפה הקבוע, אותו שולחן. {name:mentor} {g.mentor:שואל|שואלת} על תמר לפני כל דבר אחר, וזה אומר הכול.', effects: [{ time: 1 }, { rel: ['mentor', 1] }] },
      { id: 'tell', kind: 'other', label: 'לספר מה הולך במחברת של החניכה', later: '{name:mentor} {g.mentor:מקשיב|מקשיבה} {g.mentor:ושואל|ושואלת} שאלה אחת: "ואצלך, מי היה האדם שלך בהתחלה?" אין צורך לענות, ושניכם מחייכים.', effects: [{ trust: ['mentor', 1] }] },
      { id: 'sleep', kind: 'postpone', label: 'להגיד שחוזרים לזה אחרי החגים', later: '{name:mentor} {g.mentor:כותב|כותבת}: "בסדר גמור." ההזמנה נשארת פתוחה.', effects: [] },
    ], wait: 1, default: 'sleep' },
]);
