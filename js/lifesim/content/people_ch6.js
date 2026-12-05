// מסלול חיים — the people of chapter 6 ("סניף שני"): the owner of the place and the rival who opens nearby. DATA ONLY: no logic, no imports.
// They join an existing cast (story.js castCh6) only for a life on rules ≥ 6 whose chapter 6 is open, without any random draw: the name is a hash of the
// seed and the role (never one somebody else of the cast has), and the FORM is fixed by the role, so no card hangs a trait on a gender.
// lessor — the owner of the place the branch rents (a man) · across — the shop owner who opens near the branch (a man; the model char_rival_real, assets/lifesim/cast).
// The manager of the branch is one of the two employees of chapter 5 (staffa / staffb); the regular customer of chapter 5 comes to the new place too.
// Ids are letters only (the token {g.<id>:…} of story.js reads `[a-z.]+`).
export const CH6_RULES = 6;
export const CH6_ROLES = Object.freeze([
  { id: 'lessor', g: 'm', name: 'בעל הנכס|בעלת הנכס', closeness: 1, trust: 2, met: true,
    wants: 'שכר דירה שמגיע בזמן, ושוכר שלא משאיר אחריו בלגן.',
    limit: 'לא מוריד מחיר בלי סיבה, אבל מקשיב לשוכר שמדבר בגלוי.',
    helps: 'מכיר את הרחוב, ויודע מי מחפש מקום.',
    remembers: 'מי שילם ביום, ומי ביקש ארכה לפני שהיה מאוחר.' },
  { id: 'across', g: 'm', name: 'בעל החנות ממול|בעלת החנות ממול', closeness: 0, trust: 1, met: false,
    wants: 'לקוחות שעוד לא החליטו איפה קונים.',
    limit: 'מוכן להוריד מחיר חודשיים, לא יותר.',
    helps: 'גם לו יש ספקים, ולפעמים הוא יודע מי מאחר.',
    remembers: 'מי הוריד מחיר כדי להרוויח זמן, ומי שמר על המחירים ועל הלקוחות.' },
]);
