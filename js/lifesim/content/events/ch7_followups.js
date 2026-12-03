// מסלול חיים — chapter 7 follow-ups. DATA ONLY (see ch4_followups.js). The guarantee follow-ups of chapter 2 (c2_guarantee_called / c2_guarantee_quiet) are reused by c7_friend_guarantor.
export const CH7_FOLLOWUPS = Object.freeze([
  { id: 'c7_after_view', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'אחרי הסיור', cast: [],
    when: { need: ['chapter>=7', 'hom:viewed', '!hom:own'] },
    context: 'בדרך הביתה הראש מלא בקירות, בחלונות ובמספר שהמתווכת אמרה בלי להסתכל. לקנות זה לא אותו דבר כמו לאהוב דירה, וליד הדף נשארת שאלה אחת.',
    choices: [
      { id: 'rent', kind: 'check', label: 'להחליט שממשיכים לשכור, ולרשום למה', later: 'ההחלטה נרשמת ואפשר לחזור אליה בכל חודש. שכירות היא לא "עוד לא".', effects: [{ hom: ['rent'] }, { time: 1 }] },
      { id: 'board', kind: 'check', label: 'לחזור ללוח ולבדוק את ההחזר החודשי', later: 'המספרים של שלושת המסלולים מחכים בכרטיס "הבית". את הקניה, אם בכלל, עושים משם.', effects: [{ time: 1 }] },
      { id: 'sleep', kind: 'postpone', label: 'לישון על זה', later: 'לילה אחד. לא מחייב כלום, ולא מוריד את המחיר.', effects: [] },
    ], wait: 1, default: 'sleep' },

  { id: 'c7_refi_offer', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'דף מחזור', cast: [],
    when: { need: ['chapter>=7', 'hom:own'] },
    context: 'הבנק שולח דף: אפשר לבדוק מחזור של המשכנתה. לא כתוב בו כמה זה יחסוך, כי זה תלוי בהתנאי של היום ובעמלה. בלוח, ליד הבית, מופיעים שני המספרים: מה ההחזר היום ומה יהיה אחרי המחזור והעמלה.',
    choices: [
      { id: 'compare', kind: 'check', label: 'לחשב בלוח אם העמלה מחזירה את עצמה', later: 'חישוב של עשר דקות. אם התשובה "לא", זו גם תשובה.', effects: [{ time: 1 }] },
      { id: 'keep', kind: 'other', label: 'להשאיר את המסלולים כמו שהם', later: 'מחזור הוא אפשרות אחת בלבד ולא חובה. העמלה היא כסף שיוצא ביום שחותמים.', effects: [] },
    ], wait: 1, default: 'keep' },

  { id: 'c7_family_strings', kind: 'follow-up', tone: 'neutral', feel: 'doubt', title: 'שיחה על הדירה', cast: ['family'],
    when: { need: ['chapter>=7', 'flag:hom_family_strings', 'present:family'] },
    context: '{name:family} {g.family:מתקשר|מתקשרת}, בלי נימה מיוחדת: "ראיתי מודעה על דירה בשכונה שלנו, שלוש דקות מאיתנו. לא להחליט כלום, רק לראות." העזרה מהחודשים האחרונים לא הוזכרה במילה. אין בה צורך.',
    choices: [
      { id: 'look', kind: 'time', label: 'ללכת לראות, ולהגיד מה דעתך', later: 'ביקור, קפה ושיחה. הדירה אולי באמת מתאימה, ואולי מתאימה להם.', effects: [{ time: 1 }, { rel: ['family', 1] }, { mem: ['family', 'listened'] }] },
      { id: 'kind', kind: 'other', label: 'להודות, ולהגיד שהחיפוש שלך', later: 'משפט אחד, בקול רגוע. ההגדרה של "עזרה" נשארת פתוחה לשני הצדדים.', effects: [{ mem: ['family', 'said_boundary'] }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שתחזור אליהם', effects: [] },
    ], wait: 2, default: 'later' },

  { id: 'c7_committee_after', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'אחרי האסיפה', cast: [],
    when: { need: ['chapter>=7', 'hom:own'] },
    context: 'בכניסה לבניין, שכן מקומה שנייה עוצר אותך: "לא הבנתי למה {g:ביקשת|ביקשת} פירוט, אבל טוב שביקשת." או: "היית באסיפה, אז {g:אתה|את} {g:יודע|יודעת} שהצביעה עולה פחות ממה שחשבו." משהו בבניין השתנה, בקטן.',
    choices: [
      { id: 'chat', kind: 'other', label: 'לעצור לדבר דקה על הבניין', later: 'שיחה בכניסה, בלי נושא. ככה מכירים שכנים.', effects: [{ flag: 'hom_neighbour_known' }] },
      { id: 'nod', kind: 'other', label: 'לחייך ולעלות הביתה', effects: [] },
    ], wait: 1, default: 'nod' },

  { id: 'c7_defect_after', kind: 'follow-up', tone: 'neutral', feel: 'relief', title: 'הקיר אחרי', cast: [],
    when: { need: ['chapter>=7', 'hom:own'] },
    context: 'הקיר שבפינת החדר.',
    variants: [
      { id: 'fixed', need: ['flag:hom_fixed'], context: 'הקיר צבוע, והלחות נעלמה. אפשר לשכוח שהיה כאן משהו. הבית נושם קצת אחרת, ואולי רק נדמה.' },
      { id: 'left', need: ['!flag:hom_fixed'], context: 'הלחות התפשטה קצת. לא הרבה, אבל אפשר לראות. מי שהתקין בעבר לא חזר, והמחיר בכרטיס "הבית" התעדכן.' },
    ],
    choices: [
      { id: 'note', kind: 'other', label: 'לרשום לעצמך לבדוק את הקירות אחרי החורף', later: 'פתק אחד, ובדיקה אחת. זה לא ידחה את התיקון, אבל יצמצם הפתעות.', effects: [{ flag: 'hom_checked' }] },
      { id: 'move', kind: 'other', label: 'להמשיך הלאה', effects: [] },
    ], wait: 1, default: 'move' },
]);
