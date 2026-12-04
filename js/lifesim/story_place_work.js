// מסלול חיים — [life-int2] the story card on the table as a SCENE VIEW for one of the four work / Lisbon places
// (content/story_places_work.js). The same shape and the same parity as story_place.js (the rooms): two points — the person
// ("לענות ל…": the focus goes to the card's choices) and the door ("לסגור את התמונה") — each also a button of the card; the
// choices exist only in the list; nothing is decided, charged or timed in 3D. Pure: reads the state, changes nothing.
//   workPlace(st, card) → null (the plain card) | the view
import { WORK_PLACES, WORK_CAST, PERSON_CAST, WORK_DRESS, WORK_ANCHOR } from './content/story_places_work.js';
import { LATER_RULES } from './content/people_later.js';
import { CH5_PLACES } from './content/story_places_ch5.js';       // [ch5]
import { CH6_PLACES } from './content/story_places_ch6.js';       // [ch6]

const ROLE = { 'work-cafe': 'מנהלת המשמרת', 'office-open': 'עמית לעבודה', 'meet-room': 'המנטור', 'lisbon-street': 'שכן מהרחוב' };
const working = (st, id) => !!st.job && !st.job.ending && st.job.id === id;
/** The first place of the card whose conditions hold for this life, with the person it shows, or null. */
function pick(st, card) {
  for (const P of WORK_PLACES[card.id] || CH5_PLACES[card.id] || CH6_PLACES[card.id] || []) {
    if (P.job && !working(st, P.job)) continue;
    if (P.variant && card.variant !== P.variant) continue;
    if (P.flag && st.story.flags[P.flag] == null) continue;
    let p;
    if (P.who) { p = st.story.people[P.who]; if (!p || !card.cast.some((c) => c.id === P.who)) continue; p = { name: p.name, g: p.g, person: P.who }; }
    else p = { ...P.npc, person: null };
    if (!(P.model || p.model || ((PERSON_CAST[P.env] && PERSON_CAST[P.env][p.person] && PERSON_CAST[P.env][p.person][p.g]) || (!(PERSON_CAST[P.env] && PERSON_CAST[P.env][p.person]) && WORK_CAST[P.env][p.g])))) continue;                                  // no model for this person ([ch5]: an entry names its own model)'s form
    return { P, p };
  }
  return null;
}
export const hasWorkPlace = (id) => Object.prototype.hasOwnProperty.call(WORK_PLACES, id) || Object.prototype.hasOwnProperty.call(CH5_PLACES, id) || Object.prototype.hasOwnProperty.call(CH6_PLACES, id);       // [ch5] [ch6]
export function workPlace(st, card) {
  if (!card || !hasWorkPlace(card.id) || !st || !st.story || !st.story.people || (st.rules | 0) < LATER_RULES) return null;
  const hit = pick(st, card); if (!hit) return null;
  const { P, p } = hit, anchor = WORK_ANCHOR[P.env];
  const act = (id, type, label, extra = {}) => ({ id, type, label, state: 'available', reason: null, cost: { money: 0, days: 0 }, confirm: false, essential: false, exit: false, args: {}, ...extra });
  const answer = P.answer || 'לענות ל' + p.name, plain = 'לסגור את התמונה ולהישאר עם הכרטיס';
  return {
    scene: 'story', instance: 'story:' + card.id + '@' + card.shown, level: 'B', title: card.title, status: 'open', intro: card.context, visits: 1,
    place: { env: P.env, entry: 'door', exit: 'door', variant: P.dress || WORK_DRESS[P.env], ...(P.aged ? { aged: true } : {}) },      // [ch8] `aged`: the player model is thirty in this card   // [ch7] a place may have two dressings: P.dress
    cast: [{ id: anchor, person: p.person, name: p.name, role: (p.g === 'f' && P.roleF) || P.role || p.role || ROLE[P.env], g: p.g, ...(p.model || P.model ? { model: p.model || P.model } : {}), mood: card.tone === 'hard' ? 'רציני' : 'רגוע', pose: P.pose }],
    actions: [act('answer', 'talk', answer),
      ...card.choices.map((c) => act('choice-' + c.id, 'decide', c.label, { state: c.enabled ? 'available' : 'blocked', reason: c.enabled ? null : c.why === 'time' ? 'אין בלוק זמן פנוי החודש.' : 'אין מספיק כסף בחשבון לבחירה הזאת.', args: { choice: c.id } })),
      act('plain', 'leave', plain, { exit: true, essential: true })],
    points: [{ id: 'pt-talk', kind: 'talk', label: answer, anchor, action: 'answer' }, { id: 'pt-exit', kind: 'exit', label: plain, anchor: 'door', action: 'plain' }],
    facts: [], missing: [], numbers: {}, changes: [], offers: [], advice: null, result: null, dialogue: null, save: { safe: true, note: 'הכרטיס מחכה לתשובה שלך. התמונה לא משנה דבר.' },
  };
}
