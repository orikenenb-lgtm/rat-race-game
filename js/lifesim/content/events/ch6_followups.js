// מסלול חיים — chapter 6 ("סניף שני") follow-ups: what is left of a choice a few weeks later. DATA ONLY: no logic, no imports. Format: see ch5_followups.js.
// Opened by `follow` effects of ch6_base.js. A follow-up whose conditions do not hold waits two months and is dropped. No card says right or wrong; none promises a return.
export const CH6_FOLLOWUPS = Object.freeze([
  { id: 'c6_first_weeks', kind: 'follow-up', tone: 'neutral', feel: 'outcome', title: 'השבועות הראשונים בסניף', when: { need: ['branch'] }, cast: [],
    context: '',   // [ch6] the variants carry the whole text (the engine joins the base and the variant)
    variants: [
      { id: 'near', need: ['brNear'], context: 'המדפים בסניף מלאים, השלט נתלה עקום ותוקן. בימים הראשונים מי שנכנס הוא בעיקר מי שכבר מכיר: לקוחות שבאו מהחנות הראשונה, כי הסניף קרוב אליהם. קצת מהם כבר לא נכנסים לשם.' },
      { id: 'far', need: ['brFar'], context: 'המדפים בסניף מלאים והשלט נתלה. בימים הראשונים כמעט כל מי שנכנס הוא חדש. שאלות אחרות, מחירים שמישהו ידע, וחניה שמישהו שמח עליה. הדרך לשם לקחה שעה.' },
    ],
    choices: [
      { id: 'stay', kind: 'time', label: 'לעמוד שם בעצמך בשבועות הראשונים', later: 'שני בלוקי זמן בחודש בסניף, והחנות הראשונה מקבלת פחות. מי שעומד שם מבין מהר מה חסר.', effects: [{ time: 2 }, { energy: -1 }, { branch: ['visit', 2] }] },
      { id: 'call', kind: 'other', label: 'לבוא פעם בחודש ולהתקשר בין לבין', later: 'ביקור אחד בחודש. מי שנמצא שם מרגיש גם שסומכים עליו וגם שמרחוק.', effects: [{ branch: ['visit', 1] }] },
      { id: 'away', kind: 'other', label: 'לבוא רק כשצריך', later: 'בלי ביקורים קבועים. החנות הראשונה מקבלת את כל הזמן, והסניף מסתדר או לא.', effects: [{ branch: ['visit', 0] }] },
    ], wait: 1, default: 'call' },

  { id: 'c6_manager_after', kind: 'follow-up', tone: 'neutral', feel: 'outcome', title: 'המנהל שמחליט', when: { need: ['branch', 'brMgr'] }, cast: ['staffa', 'staffb'],
    context: '',   // [ch6] the variants carry the whole text (the engine joins the base and the variant)
    variants: [
      { id: 'f', need: ['brMgr:f'], context: 'עברו כמה שבועות מאז ש{name:staffa} {g.staffa:מנהל|מנהלת} את הסניף. {g.staffa:הוא התחיל|היא התחילה} לסדר את המדפים אחרת, ולשאול ספקים שאלות שלא שאלת. כמה דברים השתנו בלי שביקשת, ואחד מהם נראה טוב יותר.' },
      { id: 'm', need: ['brMgr:m'], context: 'עברו כמה שבועות מאז ש{name:staffb} {g.staffb:מנהל|מנהלת} את הסניף. {g.staffb:הוא מכיר|היא מכירה} את השיטה, ובסניף נעשה שקט. החנות הראשונה מרגישה את החסר, וגם יודעים למה.' },
    ],
    choices: [
      { id: 'thank', kind: 'other', label: 'להגיד תודה על משהו מסוים', later: 'משפט אחד על דבר ספציפי שנעשה. אנשים מבחינים בין תודה כללית לתודה שמישהו באמת ראה.', effects: [{ branch: ['mood', 1] }, { flag: 'thanked_manager' }] },
      { id: 'ask', kind: 'check', label: 'לשאול מה חסר לו או לה שם', later: 'שאלה אחת, ותשובה שלא תמיד נעימה. מי שמנהל מקום מרחוק רואה דברים שהבעלים לא.', effects: [{ flag: 'asked_manager' }] },
      { id: 'quiet', kind: 'decline', label: 'להשאיר להם את החלל', later: 'אמון הוא גם להימנע מלעמוד מעל הכתף. הוא גם אומר שאף אחד לא יודע איך הולך.', effects: [{ flag: 'hands_off_branch' }] },
    ], wait: 1, default: 'quiet' },

  { id: 'c6_rival_after', kind: 'follow-up', tone: 'neutral', feel: 'outcome', title: 'אחרי המבצע של ממול', when: { need: ['branch'] }, cast: ['across'],
    context: '',   // [ch6] the variants carry the whole text (the engine joins the base and the variant)
    variants: [
      { id: 'price', need: ['mem:across:matched'], context: 'המבצע של {name:across} נגמר, והמחירים חזרו. מי שהגיע בגלל המחיר ממשיך לבדוק ברחוב. {name:across} נכנס פעם לקנות משהו, והשיחה הייתה נעימה.' },
      { id: 'held', need: ['mem:across:held'], context: 'המבצע של {name:across} נגמר. המחירים בסניף נשארו, ושעה אחת של שירות לקוחות נשארה בזיכרון של כמה לקוחות. {name:across} {g.across:שלח|שלחה} אחד מהם חזרה.' },
      { id: 'none', need: ['!mem:across:matched', '!mem:across:held'], context: 'המבצע של {name:across} נגמר. חלק מהלקוחות חזרו, חלק נשארו שם, ואף אחד לא יגיד לך כמה מהם. המספרים בסוף החודש יגידו.' },
    ],
    choices: [
      { id: 'greet', kind: 'other', label: 'לעבור ולהגיד שלום', later: 'הצעה פשוטה. שכנים עם חנויות ממול לא חייבים להיות חברים, ולא חייבים להיות אויבים.', effects: [{ rel: ['across', 1] }, { mem: ['across', 'greeted'] }] },
      { id: 'watch', kind: 'check', label: 'לעקוב אחרי המחירים שלו', later: 'מחירון על דף, פעם בשבוע. מי שיודע מה קורה ממול מחליט פחות מהבטן.', effects: [{ flag: 'watching_prices' }] },
      { id: 'own', kind: 'decline', label: 'להתעסק רק במה שלך', later: 'חנות אחת מול חנות אחרת. מה שקורה ממול הוא לא תמיד העניין שלך.', effects: [] },
    ], wait: 1, default: 'own' },

  { id: 'c6_closed_after', kind: 'follow-up', tone: 'neutral', feel: 'loss', title: 'השלט ירד', when: { need: ['brClosed'] }, cast: ['lessor'],
    context: 'השלט בסניף ירד, והמפתחות חזרו ל{name:lessor}. הפיקדון חזר, המלאי נמכר, חלק מההתאמה נעלם. זה לא כישלון ולא ניצחון, זה מקום שניסו. החנות הראשונה מקבלת בחזרה את הזמן שהסניף לקח.',
    choices: [
      { id: 'note', kind: 'time', label: 'לכתוב מה למדתם מהניסיון (שעה)', later: 'עמוד אחד: מה היה ברור מראש, מה הפתיע, ומה אפשר לעשות אחרת. מי שכותב לא מחכה שזה יחזור כמו שהיה.', effects: [{ time: 1 }, { flag: 'wrote_lessons' }] },
      { id: 'thanks', kind: 'other', label: 'להגיד תודה למי שעבד שם', later: 'מי שעבד בסניף זוכר איך נסגר המקום: בשקט, בכבוד, או בבהלה.', effects: [{ mem: ['lessor', 'left_clean'] }, { trust: ['lessor', 1] }] },
      { id: 'rest', kind: 'other', label: 'לנוח מזה קצת', later: 'שבוע בלי שום החלטה על מקום. החלטות טובות לא נולדות מהצורך להוכיח משהו.', effects: [{ energy: 1 }] },
    ], wait: 1, default: 'rest' },

  { id: 'c6_partner_after', kind: 'follow-up', tone: 'neutral', feel: 'outcome', title: 'אחרי השיחה עם השותף', when: { need: ['ptn:active'] }, cast: ['partner'],
    context: '',   // [ch6] the variants carry the whole text (the engine joins the base and the variant)
    variants: [
      { id: 'shown', need: ['mem:partner:shown_numbers'], context: 'כמה ימים אחרי הישיבה על שני הדוחות, {name:partner} {g.partner:שלח|שלחה} הודעה קצרה: "הבנתי איפה הלקוחות. נראה אחרי הרבעון." לא הסכמה ולא ויתור, אבל שני הצדדים קוראים את אותם מספרים.' },
      { id: 'moved', need: ['mem:partner:stock_back'], context: 'המלאי חזר חלקית לחנות הראשונה. {name:partner} {g.partner:אמר|אמרה} שרואים כבר מדפים מלאים יותר, ושאל אם לסניף יהיה מספיק. זה שאלה הוגנת, ואין לה עדיין תשובה.' },
      { id: 'dismissed', need: ['mem:partner:dismissed'], context: '{name:partner} לא הזכיר את זה שוב. בשיחה על הרבעון הוא רק {g.partner:שאל|שאלה} אם הסניף כבר מכסה את עצמו. כשהתשובה היא "כמעט", יש בשיחה קצת יותר אוויר מדי.' },
    ],
    choices: [
      { id: 'report', kind: 'check', label: 'לשלוח לו את המספרים בכל חודש', later: 'שורה אחת בחודש. מי שמקבל מספרים לא צריך לשאול.', effects: [{ trust: ['partner', 1] }, { flag: 'monthly_numbers' }] },
      { id: 'meet', kind: 'time', label: 'לקבוע ארוחת בוקר ברבעון (שעה)', later: 'שעה בלי דוחות. לפעמים שיחה על איך מרגישים מועילה יותר ממספרים.', effects: [{ time: 1 }, { trust: ['partner', 1] }] },
      { id: 'none', kind: 'decline', label: 'להמשיך כרגיל', later: 'לא כל שיחה מצריכה שינוי. ההסכם נשאר כמו שהוא.', effects: [] },
    ], wait: 1, default: 'none' },
]);
