// מסלול חיים — the people of the later chapters (2 and 3): one more person, and the developments ("turns") that carry
// the five arcs across chapters 1–3. DATA ONLY: no logic, no imports. Format of a turn: see people.js.
//
// LATER_RULES — the rules number from which a life gets the later chapters' story (this file and events/later.js).
// A life on older rules keeps its cast, its turns and its monthly pool exactly as they were, so nothing it draws moves.
export const LATER_RULES = 5;

// The second parent. `mirror: 'family'` — the engine gives this person the OTHER form and name of the parent the life
// started with (no random draw is consumed): where {name:family} is "אבא", {name:parentb} is "אמא", and the other way
// round. Which of the two is the father is decided by the seed, so no card can hang a trait on a parent's gender.
// call: the name by the person's own form {זכר|נקבה}.
export const LATER_ROLES = Object.freeze([
  { id: 'parentb', name: 'הורה|הורה', call: 'אבא|אמא', mirror: 'family', closeness: 3, trust: 3, met: true,
    wants: 'לדעת שיש לך על מה לעמוד, בלי שיצטרכו לשאול.',
    limit: '{g.parentb:מדבר|מדברת} מעט, ולא {g.parentb:מבקש|מבקשת} עזרה גם כש{g.parentb:צריך|צריכה} אותה.',
    helps: 'ניסיון של שנים עם חשבונות הבית, וידיים כשמשהו נשבר.',
    remembers: 'מי שם לב בלי שביקשו, ומה הוחזר בזמן.' },
]);

export const LATER_TURNS = Object.freeze([]);
