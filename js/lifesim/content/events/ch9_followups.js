// מסלול חיים — chapter 9 follow-ups. DATA ONLY (see ch4_followups.js, ch8_followups.js). Five cards that come after something the player did: the call from the daycare, the grandparents' rules, a friend
// who came over, the papers of the insurance company, the parents' first month of help. G10 tone as in ch9_base.js; every card is gated by `chapter>=9`; labels ≤ 40 characters.
export const CH9_FOLLOWUPS = Object.freeze([
  { id: 'c9_daycare_call', kind: 'follow-up', tone: 'neutral', feel: 'relief', title: 'שיחה מהמעון', cast: [],
    when: { need: ['chapter>=9', 'flag:fm_daycare'] },
    context: 'מספר לא מוכר על המסך, וקול נעים: "יש מקום מתחילת החודש הבא, אם עדיין מתאים." אחרי חודשים של "בקרוב" זה נשמע כמעט מוזר. מי שכבר סידר פתרון אחר צריך להחליט עכשיו. מי שחיכה, יכול פשוט להגיד כן.',
    choices: [
      { id: 'yes', kind: 'other', label: 'להגיד כן, ולהתחיל מהחודש הבא', later: 'שיחה של דקה, ותאריך ביומן. הבוקר הבא ייראה אחרת, והחשבון גם.', effects: [{ flag: 'fm_daycare_in' }] },
      { id: 'keep', kind: 'other', label: 'להודות, ולהישאר עם מה שיש', later: 'הקול נשאר נעים. "נשמור את הפרטים." הפתרון שיש עובד, ולפעמים זה מספיק.', effects: [] },
    ], wait: 2, default: 'keep' },

  { id: 'c9_grand_rules', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'יום חמישי אצלם', cast: ['family'],
    when: { need: ['chapter>=9', 'flag:fm_grand_rules', 'present:family'] },
    context: 'הדף עם הכללים נתלה על המקרר שלהם, עם מגנט בצורת חמוץ. ביום חמישי הילד חוזר עם גלידה על החולצה ועם מילה חדשה, ו{name:family} {g.family:מחכה|מחכה} על המדרגות עם חיוך של מי שניצח. שום דבר לא התפרק. רק הדף כבר צהוב קצת בקצוות.',
    choices: [
      { id: 'laugh', kind: 'other', label: 'לצחוק, ולהוסיף כלל אחד חדש', later: 'כלל אחד: גלידה רק אחרי ארוחה. הם הסכימו מיד, וכולם ידעו שזה לא יחזיק כל שבוע.', effects: [{ rel: ['family', 1] }] },
      { id: 'thanks', kind: 'other', label: 'להודות, בלי להתעכב על הכללים', later: 'תודה ארוכה במדרגות. הדף על המקרר נשאר איפה שהוא.', effects: [{ trust: ['family', 1] }] },
    ], wait: 2, default: 'thanks' },

  { id: 'c9_friend_later', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'חבר בסלון', cast: ['friend'],
    when: { need: ['chapter>=9', 'present:friend', 'flag:fm_friend'] },
    context: '{name:friend} {g.friend:שלח|שלחה} הודעה, שלושה ימים אחרי הערב השקט: "תודה שהזמנת. לא הבנתי כמה {g.friend:אני צריך|אני צריכה} שיהיה לי מקום להיות סתם שם." אין בה שום דבר מיוחד, וההודעה מגיעה בדיוק כשהיום היה ארוך. ההודעה הבאה כבר על תוכנית לסוף שבוע.',
    choices: [
      { id: 'plan', kind: 'time', label: 'לקבוע ארוחת שבת אצלך בבית', later: 'שבת, ארוחה, צחוקים בלחש. הילד התעורר פעם אחת, וגם זה היה בסדר.', effects: [{ time: 1 }, { trust: ['friend', 1] }] },
      { id: 'text', kind: 'other', label: 'לענות בקצרה, ולהשאיר את זה פתוח', later: 'מילה אחת בחזרה, ולב. הערב הזה נשאר טוב, גם בלי תוכנית.', effects: [] },
    ], wait: 2, default: 'text' },

  { id: 'c9_agent_after', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'הדפים מהמגירה', cast: [],
    when: { need: ['chapter>=9', 'flag:fm_agent', '!fam:insured'] },
    context: 'שני הדפים של נציגת הביטוח עוד במגירה, ואף אחד לא פתח אותם מאז. בצד אחד כתובה הפרמיה, ובצד השני מה היא מכסה. מי שקורא רק את הראשון מרגיש כאילו שילם על שום דבר. מי שקורא את השני מבין למה זו שאלה שאין לה תשובה אחת.',
    choices: [
      { id: 'read', kind: 'check', label: 'לשבת עם שני הדפים ועם המחשבון', later: 'חצי שעה. בשורה האחרונה נשאר בלוח מה שחסר: כמה חודשים של כרית ביטחון מחליפים את הפרמיה, ומתי.', effects: [{ time: 1 }, { flag: 'fm_agent_read' }] },
      { id: 'other', kind: 'other', label: 'לבקש הצעה נוספת, לפני שמחליטים', later: 'הצעה שנייה, מחברה אחרת, עם אותן אותיות קטנות במקום קצת אחר. ההשוואה שווה את הזמן, ולא תמיד משנה את ההחלטה.', effects: [{ time: 1 }] },
      { id: 'drawer', kind: 'postpone', label: 'להחזיר אותם למגירה', later: 'המגירה סגורה. הדפים לא ממהרים.', effects: [] },
    ], wait: 3, default: 'drawer' },

  { id: 'c9_parents_after', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'החודש הראשון של העזרה', cast: ['family'],
    when: { need: ['chapter>=9', 'fam:parents', 'present:family'] },
    context: 'ההעברה הראשונה יצאה, וההורים לא אמרו כלום. בשבת {name:family} {g.family:שולח|שולחת} תמונה של שולחן מסודר, עם כיסא נוסף. "רק שתדעו שיש מקום." אין שום חשבון שמחכה לגבות. יש רק הרגשה מוזרה, של תפקידים שהתהפכו קצת.',
    choices: [
      { id: 'visit', kind: 'time', label: 'לבוא לארוחה, עם הילד', later: 'ערב שלם אצלם. הילד עבר מיד לשבת על הברכיים של מי שהכי רצה, וההורים נראו צעירים מכמה חודשים אחורה.', effects: [{ time: 1 }, { rel: ['family', 1] }, { trust: ['family', 1] }] },
      { id: 'check', kind: 'other', label: 'לשאול בנימוס אם הסכום מתאים להם', later: 'שיחה קצרה בטלפון. "כן, זה בדיוק מה שצריך." אפשר להמשיך כמו שהיה.', effects: [{ trust: ['family', 1] }] },
    ], wait: 2, default: 'check' },
]);
