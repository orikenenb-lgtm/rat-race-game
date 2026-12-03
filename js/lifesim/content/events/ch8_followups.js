// מסלול חיים — chapter 8 follow-ups. DATA ONLY (see ch4_followups.js, ch7_followups.js). Five cards that come after something the player did: the call, the replacement sample, the fair, the late payment.
export const CH8_FOLLOWUPS = Object.freeze([
  { id: 'c8_after_call', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי השיחה', cast: [],
    when: { need: ['chapter>=8', '!exp:open'] },
    context: 'המסך כבר כבוי, והמחשבה ממשיכה לעבוד. הלקוח נשמע נחמד, והוא גם יתרגם את "נחמד" לתנאי תשלום, אם לא יעצרו אותו. בלוח מחכה ההצעה, עם שלושה נוסחים של תנאים. אין צורך להחליט הלילה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לחזור ללוח ולקרוא את שלושת הנוסחים', later: 'בכל נוסח, שתי שורות: כמה כסף מגיע מראש, וכמה מחכה. את השורה השלישית צריך לכתוב בעצמך.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'לישון על זה', later: 'לילה אחד. ההצעה של הלקוח לא פגה.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c8_sample_again', kind: 'follow-up', tone: 'neutral', feel: 'relief', title: 'הדוגמה השנייה', cast: [],
    when: { need: ['chapter>=8', 'flag:xp_sample'] },
    context: 'התמונה השנייה מאתונה: קופסה סגורה, ושלושה מוצרים שלמים על השולחן. הלקוח כותב שורה אחת: "תודה, זה הגיע כמו שצריך." לפעמים זה כל מה שצריך כדי שמשהו יתחיל.',
    choices: [
      { id: 'thanks', kind: 'other', label: 'לענות בקצרה, ולשאול על ההצעה', later: 'מייל של שתי שורות. הלקוח מחכה לשמוע מחיר.', effects: [{ flag: 'xp_sample_ok' }] },
      { id: 'pack', kind: 'check', label: 'לשנות את האריזה לכל ההזמנות הבאות', later: 'ארבע שעות על אריזה אחרת. זה לא מבטל משלוח שבור, וזה מוריד את הסיכוי.', effects: [{ time: 1 }, { flag: 'xp_sample_ok' }] },
    ], wait: 1, default: 'thanks' },

  { id: 'c8_fair_after', kind: 'follow-up', tone: 'neutral', feel: 'hope', title: 'כרטיסי ביקור', cast: [],
    when: { need: ['chapter>=8', 'flag:xp_fair'] },
    context: 'מהתערוכה נשארו חבילת כרטיסי ביקור ושלוש שיחות שנגמרו ב"נחזור אליך". שניים מהם שלחו מייל. אחד שאל על מחיר. אחד שאל על "קונסיגנציה", שזה לא אותו דבר, ושווה לברר מה זה לפני שעונים.',
    choices: [
      { id: 'price', kind: 'check', label: 'לענות לזה ששאל על מחיר', later: 'מחיר, תנאים, ובקשה אחת קטנה: הפניות. אותה שאלה, אותם כללים.', effects: [{ time: 1 }, { exp: ['check'] }] },
      { id: 'consign', kind: 'check', label: 'לברר מה זו "קונסיגנציה" לפני שעונים', later: 'סחורה שמונחת אצלו ומשולמת רק כשהיא נמכרת. זה אפשרי, וזה לא מה שהיה בהזמנה הראשונה.', effects: [{ time: 1 }] },
      { id: 'none', kind: 'other', label: 'לשים את הכרטיסים במגירה', later: 'המגירה זוכרת. לפעמים מתקשרים אחרי חצי שנה.', effects: [] },
    ], wait: 2, default: 'none' },

  { id: 'c8_late_after', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'יום אחרי התזכורת', cast: [],
    when: { need: ['chapter>=8', 'exp:late'] },
    context: 'עונים לך באותו ערב: "מצטערים, ההעברה נתקעה, נשלח בימים הקרובים." לא נאמר באיזה יום, ולא נאמר כמה. אפשר להמשיך להזכיר בנימוס, ואפשר גם להתחיל לחשב כמה זה משנה אם התשלום יגיע מאוחר, או חלקי.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לחשב בלוח כמה חשוף אם זה יימשך', later: 'בכרטיס "מה חייבים לך" רואים את מה שלא שולם. הכסף נספר בשווי הנקי בחלקו, ולא בכולו.', effects: [{ time: 1 }] },
      { id: 'keep', kind: 'other', label: 'להמשיך להזכיר, כל כמה ימים', later: 'מכתב נעים, בלי לחץ. רוב הלקוחות מגיעים לשם.', effects: [] },
    ], wait: 1, default: 'keep' },

  { id: 'c8_unpaid_talk', kind: 'follow-up', tone: 'hard', feel: 'disappointment', title: 'חשבונית שלא שולמה במלואה', cast: [],
    when: { need: ['chapter>=8', 'exp:unpaid'] },
    context: 'חלק מהכסף הגיע, והשאר לא. הלקוח כותב "אנחנו בבעיה עם התזרים, נחזור אליך", ובשבועות הקרובים לא חוזר. אפשר לדרוש, לגשר או לוותר, ויש גם אפשרות רביעית שהיא לרשום בספרים מה שקרה ולהמשיך לעבוד. מי שמחכה זמן רב מדי נשאר עם חשבונית שמעולם לא הייתה כסף.',
    choices: [
      { id: 'demand', kind: 'check', label: 'לשלוח מכתב רשמי, עם פירוט החוב', later: 'מכתב של עמוד אחד. הוא לא משנה את המספרים, והוא מראה שהם נרשמו.', effects: [{ time: 1 }] },
      { id: 'plan', kind: 'check', label: 'להציע לו תשלום בשני חלקים', later: 'הלקוח מקבל ברצון. מה שחשוב הוא שזה כתוב, ושמישהו יזכור בתאריך.', effects: [{ time: 1 }] },
      { id: 'write', kind: 'other', label: 'לרשום את זה ולהמשיך לעבוד', later: 'בספרים זה נרשם כחשבון שלא שולם. מה שהוא לימד נשאר.', effects: [] },
    ], wait: 1, default: 'write' },
]);
