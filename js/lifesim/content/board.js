// מסלול חיים — the life board. DATA ONLY. GAME ASSUMPTIONS (amounts in whole ₪ at the start price level).
// Square types come in the three levels of brief v2 §11:
//   A  short action        income, payment or update; a short animation, no scene            (seconds)
//   B  decision scene      a focused talk or inspection with a few options                   (about ½–2 minutes)
//   C  significant chapter several dependent actions, people and consequences, with save points (a few minutes)
// Only types whose logic is built and tested are on the ring. Level C has its contract (scenes/contract.js) and no square yet.
// The dice decide WHERE the player lands and the small detail of a short square (which errand, how much) — never whether a
// decision succeeds. A turn costs CAL.turnDays days whatever the dice showed.
export const BOARD = Object.freeze({
  dice: 2, sides: 6,
  levels: Object.freeze({
    A: Object.freeze({ name: 'פעולה קצרה', scene: false, target: 'שניות בודדות' }),
    B: Object.freeze({ name: 'סצנת החלטה', scene: true, target: 'כחצי דקה עד שתי דקות' }),
    C: Object.freeze({ name: 'פרק משמעותי', scene: true, target: 'כמה דקות, עם נקודות שמירה' }),
  }),
  types: Object.freeze({
    calm: { level: 'A', name: 'יום רגיל', texts: ['יום רגיל. שום דבר מיוחד לא קרה — וגם זה בסדר.', 'ערב שקט בבית.', 'הליכה בשכונה, בלי תוכניות.'] },
    errand: { level: 'A', name: 'סידור קטן', amount: [40, 240, 10], account: 'X:errand',
      memos: ['תיקון פנצ׳ר באופניים', 'מתנה ליום הולדת של חבר', 'מטען חדש לטלפון', 'כרטיסייה לאוטובוס', 'תרופות מבית המרקחת', 'ארוחה בחוץ עם חברים'] },
    refund: { level: 'A', name: 'כסף שחוזר', amount: [30, 180, 10], account: 'I:other',
      memos: ['חבר החזיר חוב קטן', 'זיכוי על חיוב כפול', 'מכרת ספרים ישנים', 'החזר על מוצר שהוחזר לחנות'] },
    news: { level: 'A', name: 'חדשות כלכליות' },
    people: { level: 'A', name: 'פגישה ברחוב', texts: ['פגשת מישהו מוכר ברחוב ועצרתם לדבר.', 'שכן ותיק עצר לשאול מה שלומך.'] },
    shop: { level: 'B', name: 'הזדמנות עסקית — חנות ראשונה', scene: 'shop' },
    // the first year completed (schema 5): three desks (level B, scenes/desk.js) and the yearly talk at work (level A)
    college: { level: 'B', name: 'המכללה — לימודי תעודה', scene: 'college' },
    realty: { level: 'B', name: 'משרד התיווך — נכס להשקעה', scene: 'realty' },
    bank: { level: 'B', name: 'הבנק — דלפק ההשקעות', scene: 'bank' },
    career: { level: 'A', name: 'שיחה במקום העבודה' },
  }),
  // 24 squares. Square 0 is home. Two "רחוב המסחר" squares lead to the shop scene.
  // (schema 5: four of the six "יום רגיל" squares became the college, the bank, the estate agent and the talk at work)
  ring: Object.freeze(['calm', 'errand', 'news', 'refund', 'people', 'career', 'errand', 'shop', 'college', 'refund', 'errand', 'news',
    'bank', 'people', 'errand', 'realty', 'refund', 'shop', 'news', 'errand', 'calm', 'people', 'refund', 'errand']),
});
