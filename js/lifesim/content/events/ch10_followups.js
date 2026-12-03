// מסלול חיים — chapter 10 follow-ups. DATA ONLY (see ch4_followups.js, ch8_followups.js). Five cards that come after something the player did: the first email, a container held in port, a dispute over a broken batch,
// the page with the mentor, the visit to the factory. Same rules as ch10_base.js: a card never prints a price, a rate or a date, and never says what the right amount of stock is.
export const CH10_FOLLOWUPS = Object.freeze([
  { id: 'c10_after_email', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי המייל', cast: [],
    when: { need: ['chapter>=10', '!sup:placed'] },
    context: 'התשובה מוולנסיה הגיעה בבוקר, ובה שלוש הצעות לגודל הזמנה ושני נוסחים לתשלום. אין בה שום דבר דחוף. בלוח מחכה הצעה עם מספרים: כמה יוצא מהחשבון עכשיו, כמה בהמשך, ומתי הסחורה מגיעה אם הכול הולך כמתוכנן.',
    choices: [
      { id: 'board', kind: 'check', label: 'לחזור ללוח ולקרוא את שלושת הגדלים', later: 'בכל גודל, שלוש שורות: כמה כסף תקוע במחסן, כמה הוא חוסך ליחידה, ומה קורה אם משהו מתעכב. את השורה הרביעית צריך לכתוב בעצמך.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'לישון על זה', later: 'לילה אחד. ההצעה של הספק לא פגה.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c10_port_after', kind: 'follow-up', tone: 'neutral', feel: 'relief', title: 'התאריך החדש', cast: [],
    when: { need: ['chapter>=10', 'flag:sp_port'] },
    context: 'מהספק מגיע מייל חדש, הפעם עם תאריך: המכולה נכנסה לתור, ויש הערכה לפריקה. הוא מוסיף, בלי להתנצל יותר מדי, שבעונה הזאת עיכוב בנמל לא נדיר, ושכדאי לקחת אותו בחשבון בהזמנה הבאה. אין שם הבטחה, אבל יש תאריך.',
    choices: [
      { id: 'note', kind: 'check', label: 'לרשום כמה ימים זה לקח', later: 'שורה בדף: כמה ימים עיכוב, ובאיזו תקופה. בהזמנה הבאה זה יעזור לדעת כמה להוסיף.', effects: [{ time: 1 }] },
      { id: 'thanks', kind: 'other', label: 'להודות לו, ולהמשיך', later: 'תשובה של שורה אחת. הוא מעריך את זה, והתאריך נשאר כתוב בדף.', effects: [] },
    ], wait: 1, default: 'thanks' },

  { id: 'c10_dispute_after', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'התשובה מהספק', cast: [],
    when: { need: ['chapter>=10', 'flag:sp_quality'] },
    context: 'התשובה מוולנסיה קצרה ומנומסת. הספק כותב שהוא בדק את התמונות ושהוא מודה שחלק מהקרטונים הגיעו עם נזק, ואחרי זה בא משפט שנראה כמו חצי החלטה. מה שנרשם בפועל, אם נרשם משהו, כתוב בכרטיס שבלוח, ולא בנוסח של המייל.',
    choices: [
      { id: 'board', kind: 'check', label: 'לבדוק בלוח מה נרשם בפועל', later: 'הכסף שחזר, אם חזר, מופיע שם בשורה נפרדת. מה שלא חזר נשאר בספרים כהפסד, ואין בזה שום עניין אישי.', effects: [{ time: 1 }] },
      { id: 'next', kind: 'other', label: 'לעבור הלאה, לקראת ההזמנה הבאה', later: 'מה שקרה הוא חלק מהתמונה של הספק הזה, ושל ההזמנה הבאה.', effects: [] },
    ], wait: 1, default: 'next' },

  { id: 'c10_mentor_after', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'שורה על המפית', cast: [],
    when: { need: ['chapter>=10', 'flag:sp_mentor'] },
    context: 'המפית עם שני העמודים עוד בכיס, ועליה שורה שנוספה בכתב יד אחר: "כמה זמן אפשר להחזיק מעמד בלי סחורה?" בבית אפשר להסתכל על המספרים של החודשים האחרונים: כמה נמכר בכל חודש, כמה זמן לקחו הזמנות, וכמה כסף היה בחשבון באותם ימים.',
    choices: [
      { id: 'table', kind: 'check', label: 'לעבור על שלושה חודשים אחורה', later: 'שעה אחת עם הדפים. יוצא שיש חודשים שהמלאי הספיק בקושי, וחודשים שהיה עודף. מזה אפשר לדעת מה כדאי לשנות, אם בכלל.', effects: [{ time: 1 }] },
      { id: 'keep', kind: 'other', label: 'לשמור את המפית בצד', later: 'היא תחכה. לפעמים מוצאים אותה שנה אחר כך, ומבינים שמשהו בה כן עבד.', effects: [] },
    ], wait: 2, default: 'keep' },

  { id: 'c10_visit_after', kind: 'follow-up', tone: 'good', feel: 'hope', title: 'מה נשאר מהביקור', cast: [],
    when: { need: ['chapter>=10', 'flag:sp_visit'] },
    context: 'מהמפעל נשארו תמונות של הקו, כרטיס ביקור של מנהלת הייצור, ורשימה של דברים ששמעו שם בלי שאף אחד שאל: מתי מתחילים עונה עמוסה, מה קורה לפני חגים, ובאיזה שבועות כדאי להזמין מוקדם. שום דבר מזה לא מופיע בקטלוג.',
    choices: [
      { id: 'list', kind: 'check', label: 'לכתוב את הרשימה בלוח הזמנים', later: 'שלוש שורות בלוח השנה, מול חודשי העומס. כשמזמינים, אפשר לראות מתי צפויים עיכובים.', effects: [{ time: 1 }] },
      { id: 'thanks', kind: 'other', label: 'לשלוח מייל תודה, ולהמשיך', later: 'מייל של שלוש שורות. הקשר טוב יותר, והמחירים לא השתנו.', effects: [] },
    ], wait: 1, default: 'thanks' },
]);
