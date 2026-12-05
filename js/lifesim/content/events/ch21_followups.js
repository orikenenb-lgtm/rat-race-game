// מסלול חיים — chapter 21 follow-ups. DATA ONLY (see ch19_followups.js). Five cards that come after something the player did: the visit and the data, the boom year, the quiet year, the forward sale, the year that turned.
// Same rules as ch21_base.js: a card never prints a price, a rate or a date, never promises what capacity, a reserve or a forward sale will bring, and never says what the right thing to do is.
export const CH21_FOLLOWUPS = Object.freeze([
  { id: 'c21_after_visit', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי השיחות על הענף', cast: [],
    when: { need: ['chapter>=21'] },
    context: 'הרשימה של מה שנאמר עדיין בכיס: "עכשיו זה הזמן", "עכשיו זה לא הזמן", "בשנה הבאה זה יתהפך". שלושה משפטים שסותרים זה את זה, וכל השלושה נאמרו בביטחון. מה שכן מסתדר הוא החשבון: מה עולה, מה נשאר, ומה אפשר לשלם גם בחודש שבו אין מכירות.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס רואים את כל מה שהקו עולה, ומה כל החלטה משנה, בלי המלצה.', effects: [] },
      { id: 'count', kind: 'check', label: 'לחשב כמה חודשים אפשר להחזיק', later: 'נשאר מספר חודשים. הוא לא יתמחר את הביקוש, אבל הוא ייתן מושג איזה גודל של שנה רעה אפשר לעבור.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה ללילה', later: 'הבוקר כמעט תמיד חד יותר מהערב.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c21_after_boom', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי השנה העמוסה', cast: [],
    when: { need: ['chapter>=21', 'cy:on'] },
    context: 'כמה חודשים אחרי השנה העמוסה. ההזמנות הן עדיין הרבה, אבל כבר לא יותר מהקיבולת. מי שלא הרחיב מחשב כמה פספס. מי שהרחיב מחשב כמה עולה לו כל צעד שעומד. בשני החישובים יש אמת, ושניהם נשמעים מאוחר.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס אפשר לראות מה הקיבולת עושה עכשיו, ומה היא תעלה אם תעמוד.', effects: [] },
      { id: 'look', kind: 'check', label: 'לבדוק מה הביקוש היה לפני כל צעד', later: 'מספר בכל שורה, וליד כל אחד מספר מאוחר יותר. מי שמסתכל ברצף רואה כמה קשה היה לדעת מתי לעצור.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה לחודש הבא', later: 'עוד חודש, עוד מספר.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c21_after_quiet', kind: 'follow-up', tone: 'neutral', feel: 'rest', title: 'אחרי החודשים השקטים', cast: [],
    when: { need: ['chapter>=21', 'cy:on'] },
    context: 'החודשים השקטים עוברים לאט. המכונות עדיין עומדות, העובדים עדיין באים, והדוח של החודש מראה כמה זה עולה בלי מכירות. בקומה למטה כמה מהמתחרים כבר סגרו. אפשר לראות בזה סימן שהשנה רעה, ואפשר לראות בזה סימן שהיא קרובה לסוף.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס רואים את מבנה העלויות ואת הקרן, ומה אפשר לשנות כשהחודשים לא מחזירים.', effects: [] },
      { id: 'talk', kind: 'check', label: 'לדבר עם מי שעוד פתוח בענף', later: 'שיחה קצרה, בלי מסקנה. כולם מרגישים אותו דבר, ואף אחד לא יודע כמה זה יימשך.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'לחכות לחודש הבא', later: 'עוד חודש בדוח.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c21_after_forward', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי ההצעה של הלקוחה', cast: [],
    when: { need: ['chapter>=21', 'cy:on'] },
    context: 'ההצעה של הרשת עדיין על השולחן, או שכבר לא. מי שהסכים לחוזה רואה כל חודש כמות קבועה במחיר קבוע, ובחודשים טובים מרגיש שהוא נותן משהו. מי שלא הסכים רואה כל חודש מה השוק משלם, ובחודשים חלשים מרגיש כמה מחיר ידוע היה עוזר.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס רואים אם יש מכירה עתידית פתוחה, כמה חודשים נשארו בה, ומה אפשר לעשות עכשיו.', effects: [] },
      { id: 'compare', kind: 'check', label: 'להשוות את ההכנסה בחודשים האחרונים', later: 'שתי עמודות: מה שהיה, ומה שהיה אילו המחיר היה פתוח. ההפרש משתנה מחודש לחודש, ולא בכיוון אחד.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'להשאיר את זה לחודש הבא', later: 'עוד חודש בדוח.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c21_after_down', kind: 'follow-up', tone: 'neutral', feel: 'relief', title: 'אחרי שהביקוש התחיל לחזור', cast: [],
    when: { need: ['chapter>=21', 'cy:on'] },
    context: 'ההזמנות חוזרות לאט, חודש אחרי חודש, ואף אחד לא מצהיר שהשנה הרעה נגמרה. מי שהחזיק בקרן כרית ביטחון יכול לספור כמה ממנה נשאר. מי שלא, סופר חשבונות. בכל מקרה, החודשים האחרונים נשארים בדוח כמו שהיו.',
    choices: [
      { id: 'board', kind: 'other', label: 'לפתוח את הכרטיס "מחזור"', later: 'בכרטיס רואים מה נשאר בקרן, איך נראתה התקופה בנתונים, ומה כל מבנה היה עושה בה.', effects: [] },
      { id: 'review', kind: 'check', label: 'לעבור על מה שהיה בחודשים הקשים', later: 'שורות של חודשים, עם מספר ליד כל אחד. נראה איך השנה הרעה התחילה לאט, וגם איך היא נגמרה לאט.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'לנשום ולהמשיך', later: 'יש מקום לנשימה, ואחר כך חוזרים לעבודה.', effects: [] },
    ], wait: 1, default: 'sleep' },
]);
