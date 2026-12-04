// מסלול חיים — chapter 13 follow-ups. DATA ONLY (see ch11_followups.js). Five cards that come after something the player did: a buyer who is asked for references, the first month of the line, the pages from the bank's desk, the morning after the pound fell,
// the business cards from London. Same rules as ch13_base.js: a card never prints a price, a rate or a date, never promises what a hedge or an open position will bring, and never says what the right thing to do is.
export const CH13_FOLLOWUPS = Object.freeze([
  { id: 'c13_buyer_again', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'ההצעה עדיין על השולחן', cast: [],
    when: { need: ['chapter>=13', 'fx:noline'] },
    context: 'שתי חברות ענו על ההפניות, בשני משפטים כל אחת: הקונה מלונדון משלם, ובזמן. ההצעה שלו עוד עומדת, באותם תנאים: חשבונית בחודש, תשלום בלירות שלושה חודשים אחרי. החלק שלא השתנה הוא השער.',
    choices: [
      { id: 'small', kind: 'other', label: 'לפתוח קו קטן', later: 'הקו נפתח כשהחשבון מכסה את העמלה, ומופיע בכרטיס "מטבע שלישי" בלוח.', effects: [{ time: 1 }, { fx: ['open', 'a'] }] },
      { id: 'big', kind: 'other', label: 'לפתוח קו גדול', later: 'הקו נפתח כשהחשבון מכסה את העמלה, ומופיע בכרטיס בלוח. הסכום שמחכה לשער גדול פי שניים.', effects: [{ time: 1 }, { fx: ['open', 'b'] }] },
      { id: 'no', kind: 'decline', label: 'להודות לו, ולא עכשיו', later: 'הוא מבין. שיחות כאלה חוזרות, או לא, ושתי האפשרויות בסדר.', effects: [] },
    ], wait: 1, default: 'no' },

  { id: 'c13_after_buyer', kind: 'follow-up', tone: 'neutral', feel: 'hope', title: 'ההזמנה הראשונה בדרך', cast: [],
    when: { need: ['chapter>=13', 'fx:line'] },
    context: 'ההסכם עם הקונה מלונדון נכתב בעמוד אחד. מה שקיים שם: סכום בלירות, תאריך תשלום, ושום משפט על השער. את החלק הזה כל צד מחזיק לעצמו. החשבונית הראשונה תצא בקרוב, והכרטיס "מטבע שלישי" כבר מוכן להראות אותה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות מה בו', later: 'השער, החשבוניות, והכלים כולם, עם מה שהם עולים. הכול כתוב, ושום דבר לא מסומן כמומלץ.', effects: [{ time: 1 }] },
      { id: 'read', kind: 'other', label: 'לקרוא שוב את ההסכם, לאט', later: 'עמוד אחד, ואחרי הקריאה השנייה מבינים שהוא בעצם שאלה על מי נושא בסיכון, והתשובה היא: מי שמחכה לכסף.', effects: [{ time: 1 }] },
      { id: 'on', kind: 'postpone', label: 'להמשיך, החשבונית תבוא', later: 'היא תבוא.', effects: [] },
    ], wait: 1, default: 'on' },

  { id: 'c13_after_desk', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'שלושה דפים בתיק', cast: [],
    when: { need: ['chapter>=13'] },
    context: 'בערב הדפים עוד בתיק. קיבוע: ודאות בעמלה, והתחייבות. רצפה: זכות בפרמיה, וכסף שלא חוזר. והדף הריק, שהוא גם אפשרות. לכל אחד מהם יש יתרון שהשני אין לו, ואף אחד לא מנצח בכל מצב.',
    choices: [
      { id: 'table', kind: 'check', label: 'לכתוב לכל אחד מהם שורה אחת', later: 'שלוש שורות על פתק. "ודאות," "הגנה בפרמיה," "בלי עלות עד שיש." הפתק נשאר על השולחן.', effects: [{ time: 1 }] },
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס בלוח', later: 'אותם שלושה דפים, על כל חשבונית, עם המספרים של היום.', effects: [] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה למחר', later: 'הדפים נשארים איפה שהם.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c13_after_drop', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי הבוקר ההוא', cast: [],
    when: { need: ['chapter>=13'] },
    context: 'כמה ימים אחרי שהלירה ירדה, השער עדיין ליד מה שהיה. אין חדשות טובות או רעות בזה. יש חשבוניות שעוד לא שולמו, ושני דברים שאפשר לעשות עם מה שנשאר פתוח, ואחד שאפשר לא לעשות.',
    choices: [
      { id: 'list', kind: 'check', label: 'לעבור על החשבוניות הפתוחות אחת אחת', later: 'לכל אחת כתוב מה הסכום בלירות, מה הוא היום בשקלים, ואם יש עליה הגנה. שלוש שורות בלבד.', effects: [{ time: 1 }] },
      { id: 'friend', kind: 'other', label: 'לספר למישהו קרוב איך הבוקר היה', later: 'שיחה קצרה, בלי פתרון. קל יותר כשמישהו יודע.', effects: [{ rel: ['friend', 1] }] },
      { id: 'on', kind: 'postpone', label: 'להמשיך, ולראות בחודש הבא', later: 'חודש הוא זמן ארוך בשערים.', effects: [] },
    ], wait: 1, default: 'on' },

  { id: 'c13_after_show', kind: 'follow-up', tone: 'neutral', feel: 'hope', title: 'כרטיסי הביקור מלונדון', cast: [],
    when: { need: ['chapter>=13'] },
    context: 'שני כרטיסי ביקור על השולחן מהתערוכה. אחד כתב מייל שלא עונים עליו בשתי שורות, והשני עוד שותק. שניהם ישלמו בלירות, כמו כולם שם. מי שיענה ראשון, קובע את הקצב.',
    choices: [
      { id: 'write', kind: 'other', label: 'לכתוב לשניהם מייל קצר', later: 'שני מיילים של ארבע שורות. אחד מהם עונה אחרי יומיים, והשני לא.', effects: [{ time: 1 }] },
      { id: 'one', kind: 'other', label: 'לענות רק לזה ששלח מייל', later: 'מי שכתב ראשון קיבל תשובה ראשונה. השני, אם ירצה, יכתוב.', effects: [{ time: 1 }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לשבוע הבא', later: 'כרטיסי ביקור לא מתקלקלים מהר, אבל גם לא מחכים לנצח.', effects: [] },
    ], wait: 1, default: 'later' },
]);
