// מסלול חיים — the life board. DATA ONLY (+ `ringFor`, a pure lookup). GAME ASSUMPTIONS (amounts in whole ₪ at the start price level).
// Square types come in the three levels of brief v2 §11:
//   A  short action        income, payment or update; a short animation, no scene            (seconds)
//   B  decision scene      a focused talk or inspection with a few options                   (about ½–2 minutes)
//   C  significant chapter several dependent actions, people and consequences, with save points (a few minutes)
// Only types whose logic is built and tested are on the ring. Level C has its contract (scenes/contract.js) and no square yet.
// The dice decide WHERE the player lands and the small detail of a short square (which errand, how much) — never whether a
// decision succeeds. A turn costs CAL.turnDays days whatever the dice showed.
import { CHAPTERS } from './chapters/index.js';
import { rulesOf } from './economy.js';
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
      memos: ['תיקון פנצ׳ר באופניים', 'מתנה ליום הולדת של חבר', 'מטען חדש לטלפון', 'כרטיסייה לאוטובוס', 'תרופות מבית המרקחת', 'ארוחה בחוץ עם חברים'],
      // RULES ≥ 5 (the second review, M3 / M4). `wants`: the memos (by index) that are a CHOICE — the player pays and gets
      // `energy`, or gives it up and pays nothing. The others are needs: paid from the account only — never from the
      // overdraft and never as an unpaid bill; with too little in the account a cheaper way is found, with nothing it waits.
      wants: [1, 5], energy: 1 },
    refund: { level: 'A', name: 'כסף שחוזר', amount: [30, 180, 10], account: 'I:other',
      memos: ['חבר החזיר חוב קטן', 'זיכוי על חיוב כפול', 'מכרת ספרים ישנים', 'החזר על מוצר שהוחזר לחנות'] },
    news: { level: 'A', name: 'חדשות כלכליות' },
    people: { level: 'A', name: 'פגישה ברחוב', texts: ['פגשת מישהו מוכר ברחוב ועצרתם לדבר.', 'שכן ותיק עצר לשאול מה שלומך.'] },
    shop: { level: 'B', name: 'הזדמנות עסקית — חנות ראשונה', scene: 'shop' },
    // the first year completed (schema 5): three desks (level B, scenes/desk.js) and the yearly talk at work (level A)
    college: { level: 'B', name: 'המכללה', scene: 'college' },
    realty: { level: 'B', name: 'משרד התיווך', scene: 'realty' },
    bank: { level: 'B', name: 'הבנק', scene: 'bank' },
    career: { level: 'A', name: 'שיחה בעבודה' },
    // chapter 4 (08 §0 "The board"): the errand square 1 becomes the partners' table from the month chapter 4 opens (RULES ≥ 6 only; `ringFor`)
    ptn: { level: 'A', name: 'שולחן השותפים' },
    // [ch5] the place of chapter 5 on errand square 6 (rules ≥ 6, only once the chapter is open): a short visit to the shop's team
    // [ch6] the place of chapter 6 on errand square 10 (rules ≥ 6, only once the chapter is open): a short visit to the second branch
    branchday: { level: 'A', name: 'יום בסניף', texts: ['עברת בסניף באמצע היום. המדפים מלאים, ובחנות הראשונה כבר מחכים לך.', 'בסניף השני הכול רץ. השאלה היא מי מחליט כשלא עוברים שם.', 'שלט חדש בחלון הסניף, ושכן שואל מי בעל המקום.'] },
    staffday: { level: 'A', name: 'משמרת בחנות', texts: ['עברת בחנות באמצע משמרת. הקופה סגורה, המדפים מסודרים.', 'ביקור קצר בחנות: מישהו עומד מאחורי הדלפק, וזה לא את.', 'הלקוחות לא שאלו לאן נעלמת. הם התרגלו.'] },
    // chapter 7: the errand square 14 becomes the home (viewings and the decision of the chapter) from the month chapter 7 opens   [ch7]
    hom: { level: 'A', name: 'הבית' },
    // chapter 8: the errand square 19 becomes the client abroad (the offer, a talk, the orders and what they are owed) from the month chapter 8 opens   [ch8]
    exp: { level: 'A', name: 'הלקוח מיוון' },
    // chapter 9: the errand square 23 becomes the household (the plan, the policy, the child's savings, the paper) from the month chapter 9 opens   [ch9]
    fam: { level: 'A', name: 'משק הבית' },
    // chapter 10: the errand square 1 becomes the supplier far away (the offer, the orders and the stock) from the month chapter 10 opens; it replaces chapter 4's table (08 §0 "The board", `ringFor`)   [ch10]
    sup: { level: 'A', name: 'הספק מספרד' },
    // chapter 11: the errand square 6 (chapter 5's) becomes the hard year (the bank, the lease, the worker) from the month chapter 11 opens (the generic ring rule)   [ch11]
    rec: { level: 'A', name: 'שנה קשה' },
    // chapter 12: the errand square 10 (chapter 6's) becomes the licence (the authority, the fit-out, the audit) from the month chapter 12 opens (the generic ring rule)   [ch12]
    lic: { level: 'A', name: 'רישיון בגרמניה' },
    // chapter 13: the errand square 14 (chapter 7's) becomes the third currency (the line to London, its limit and the hedges) from the month chapter 13 opens (the generic ring rule)   [ch13]
    fx: { level: 'A', name: 'מטבע שלישי' },
    // chapter 14: the errand square 19 (chapter 8's) becomes the franchise (a brand owner's offer, the unit's standards, the operator of the player's own concept) from the month chapter 14 opens (the generic ring rule)   [ch14]
    fr: { level: 'A', name: 'זיכיון' },
    // chapter 15: the errand square 23 (chapter 9's) becomes the big market (the step, the loan, the investor, the distributor, the claim) from the month chapter 15 opens (the generic ring rule)   [ch15]
    sc: { level: 'A', name: 'שוק גדול' },
    // chapter 16: the errand square 1 (chapter 4's table and chapter 10's supplier stood there: the later opened chapter of a square wins, the generic ring rule) becomes the commercial property (the broker's listing, the tenants, the mortgage, the cap rate) from the month chapter 16 opens   [ch16]
    cm: { level: 'A', name: 'נכס מסחרי' },
    // chapter 17: the errand square 6 (chapter 11's, by the generic ring rule) becomes the volatile market (the branch in Brazil, its prices, the local money and the transfers home) from the month chapter 17 opens   [ch17]
    vo: { level: 'A', name: 'שוק תנודתי' },
    // chapter 18: the errand square 10 (chapter 12's, by the generic ring rule) becomes quality (the line from Japan, the long-term supplier, returns and the business's reputation) from the month chapter 18 opens   [ch18]
    ql: { level: 'A', name: 'איכות' },
    // chapter 19: the errand square 14 (chapter 13's, by the generic ring rule) becomes the centre (the holding company, its entities, the cash between them) from the month chapter 19 opens   [ch19]
    hd: { level: 'A', name: 'מרכז' },
    // chapter 21: the errand square 23 (chapter 15's, by the generic ring rule) becomes the cycle (the line in Australia, its capacity, its costs, the reserve and the forward sales) from the month chapter 21 opens   [ch21]
    cy: { level: 'A', name: 'מחזור' },
    // chapter 20: the errand square 19 (chapter 14's, by the generic ring rule) becomes the remote team (the desk, the agency or direct hires, the handover and the overlap hours) from the month chapter 20 opens   [ch20]
    rm: { level: 'A', name: 'צוות רחוק' },
    // chapter 22: the errand square 1 (chapter 10's, by the generic ring rule) becomes handing on and giving (mentoring, the fund, continuity, the shop) from the month chapter 22 opens   [ch22]
    lg: { level: 'A', name: 'להחזיר' },
  }),
  // RULES ≥ 5 — A SMALL REAL CHOICE ON THE ONE-LINE SQUARES (03-ECONOMY §24): a quiet day, money that comes back, the
  // economic news and a meeting in the street each offer two ways, with a trade-off the game already models — energy,
  // money, people, knowing. `a` is the first button, `b` the second (both cost no days: a turn is CAL.turnDays whatever
  // is chosen). Amounts in whole ₪ at the start price level. A choice that cannot be paid from the account is not offered:
  // the square then does `b` and says so in one line. Labels ≤ 40 characters (tests/lifesim_depth.test.mjs).
  choices: Object.freeze({
    calm: Object.freeze({ a: { label: 'לנוח בבית', energy: 1 }, b: { label: 'עבודה קטנה מהצד', energy: -1, earn: [80, 240, 10] } }),
    refund: Object.freeze({ a: { label: 'להשאיר את הכסף בחשבון' }, b: { label: 'לפנק את עצמך בזה', energy: 1, spendAll: true } }),
    news: Object.freeze({ a: { label: 'לקרוא ניתוח מלא', cost: 30, learn: true }, b: { label: 'רק את הכותרת' } }),
    people: Object.freeze({ a: { label: 'לשבת לקפה ביחד', cost: 25, energy: 1 }, b: { label: 'להגיד שלום ולהמשיך' } }),
  }),
  /** the two ways of a chapter's own square (RULES ≥ 6) — kept apart so that the squares of rules 5 are exactly the four above */
  chapterChoices: Object.freeze({ branchday: Object.freeze({ a: { label: 'לשבת עם המנהל על הספרים', cost: 20, energy: -1 }, b: { label: 'לסמוך עליו ולהמשיך' } }), staffday: Object.freeze({ a: { label: 'לשבת עם הצוות על קפה', cost: 30, energy: 1 }, b: { label: 'לבדוק את הקופה ולהמשיך' } }), fam: Object.freeze({ a: { label: 'לשבת על התקציב של הבית', energy: -1, plan: true }, b: { label: 'להשאיר את זה לערב' } }), exp: Object.freeze({ a: { label: 'לדבר עם הלקוח ולבקש הפניות', energy: -1, check: true }, b: { label: 'להשאיר את זה למייל' } }), hom: Object.freeze({ a: { label: 'לצאת לראות דירה', energy: -1, view: true }, b: { label: 'להשאיר את זה לטלפון' } }), fx: Object.freeze({ a: { label: 'לבדוק את השער והחשיפה', energy: -1, book: true }, b: { label: 'להשאיר את זה לכרטיס' } }), ptn: Object.freeze({ a: { label: 'לשבת עם השותף על המספרים', energy: -1, sync: true }, b: { label: 'להשאיר את זה לטלפון' } }), sup: Object.freeze({ a: { label: 'לדבר עם הספק ולבקש הפניות', energy: -1, ask: true }, b: { label: 'להשאיר את זה למייל' } }), rec: Object.freeze({ a: { label: 'לעבור על המספרים של החודש', energy: -1, runway: true }, b: { label: 'להשאיר את זה לכרטיס' } }), lic: Object.freeze({ a: { label: 'לעבור על הרשימה של הרשות', energy: -1, checklist: true }, b: { label: 'להשאיר את זה לכרטיס' } }), fr: Object.freeze({ a: { label: 'לעבור על ההסכם ועל המספרים', energy: -1, frbook: true }, b: { label: 'להשאיר את זה לכרטיס' } }), sc: Object.freeze({ a: { label: 'לעבור על המספרים ועל התנאים', energy: -1, scbook: true }, b: { label: 'להשאיר את זה לכרטיס' } }), cm: Object.freeze({ a: { label: 'לעבור על החוזים ועל המספרים', energy: -1, cmbook: true }, b: { label: 'להשאיר את זה לכרטיס' } }), vo: Object.freeze({ a: { label: 'לעבור על המחירון ועל המספרים', energy: -1, vobook: true }, b: { label: 'להשאיר את זה לכרטיס' } }), ql: Object.freeze({ a: { label: 'לעבור על ההחזרות והמוניטין', energy: -1, qlbook: true }, b: { label: 'להשאיר את זה לכרטיס' } }), hd: Object.freeze({ a: { label: 'לעבור על הדוחות של הישויות', energy: -1, hdbook: true }, b: { label: 'להשאיר את זה לכרטיס' } }), cy: Object.freeze({ a: { label: 'לעבור על הנתונים של השנים שעברו', energy: -1, cybook: true }, b: { label: 'להשאיר את זה לכרטיס' } }), rm: Object.freeze({ a: { label: 'לעבור על העבודה שחזרה', energy: -1, rmbook: true }, b: { label: 'להשאיר את זה לכרטיס' } }), lg: Object.freeze({ a: { label: 'לשבת עם המספרים של הנתינה', energy: -1, lgbook: true }, b: { label: 'להשאיר את זה לכרטיס' } }) }),      // [ch22] [ch11] [ch13] [ch14] [ch15] [ch16] [ch17] [ch18] [ch19] [ch21] [ch20]
  // RULES ≥ 5 — THE FIRST SIX TURNS OF A LIFE ARE SCHEDULED, NOT ROLLED (03-ECONOMY §20.3): the pawn visits, in order, a
  // meeting in the street (while the first job application is decided), the college, the bank, a small spend that is a
  // choice, the shop street and one more small choice — so each of the first thirty days has something to decide. The
  // dice shown are the ones that lead there; the three draws of the `board` stream are made as always. `memo`: the errand.
  first: Object.freeze([{ to: 4 }, { to: 8 }, { to: 12 }, { to: 14, memo: 5 }, { to: 17 }, { to: 23, memo: 1 }]),
  // 24 squares. Square 0 is home. Two "רחוב המסחר" squares lead to the shop scene.
  // (schema 5: four of the six "יום רגיל" squares became the college, the bank, the estate agent and the talk at work)
  ring: Object.freeze(['calm', 'errand', 'news', 'refund', 'people', 'career', 'errand', 'shop', 'college', 'refund', 'errand', 'news',
    'bank', 'people', 'errand', 'realty', 'refund', 'shop', 'news', 'errand', 'calm', 'people', 'refund', 'errand']),
});

/** RULES ≥ 6 (08-CHAPTERS-4-9 §0 "The board"): the ring squares that a chapter turns into its own place. Chapter n introduces the
 *  errand square `CHAPTER_SQUARES[n]`; from the month it is opened the square is that chapter's `place` (a key of BOARD.types
 *  that the chapter's team registers) and stays so. Nothing else of the ring, and none of the three draws of a roll, changes. */
export const CHAPTER_SQUARES = Object.freeze({ 4: 1, 5: 6, 6: 10, 7: 14, 8: 19, 9: 23 });
/** [ch10] The errand square a chapter's place takes. Chapters 4–9 own the six errand squares; from chapter 10 on, chapter n takes the square of chapter n−6 (10 → 1, 11 → 6, 12 → 10, 13 → 14, 14 → 19, 15 → 23, 16 → 1 …),
 *  and the older chapter's place is retired for that life (the later opened chapter of a square wins). Generic: chapters 11–22 reuse it without a change. null for chapters 1–3 and for anything that is not a chapter number. */
export const squareOfChapter = (n) => (Number.isInteger(n) && n >= 4 ? CHAPTER_SQUARES[((n - 4) % 6) + 4] : null);
/**
 * The ring this life plays on. → BOARD.ring itself (the same array) when nothing is changed — always for a life on rules ≤ 5,
 * for a life with no opened chapter ≥ 4, and for the scheduled first six turns of a life (BOARD.first) — else a new frozen array.
 * `chapters` / `types` are only for tests (a fake chapter); the game reads the real ones.
 */
export function ringFor(st, chapters = CHAPTERS, types = BOARD.types) {
  const ring = BOARD.ring;
  if (!st || !rulesOf(st).v6 || !st.world || !st.world.opened) return ring;
  if (st.board && st.board.laps === 0 && st.board.turn < BOARD.first.length) return ring;
  let out = null; const taken = {};                                        // [ch10] taken[square] = the chapter whose place stands there (a later chapter replaces an older one)
  for (const c of chapters.slice().sort((a, b) => a.n - b.n)) {
    const at = squareOfChapter(c.n);
    if (at == null || c.status !== 'built' || !c.place || !types[c.place] || (c.fromRules != null && st.rules < c.fromRules) || st.world.opened[c.n] == null) continue;
    if (ring[at] !== 'errand') continue;                                   // only an errand square is ever replaced (and later, a place of an older chapter)
    out = out || ring.slice(); out[at] = c.place; taken[at] = c.n;
  }
  return out ? Object.freeze(out) : ring;
}
