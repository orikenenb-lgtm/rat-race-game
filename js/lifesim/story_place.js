// מסלול חיים — the story card on the table as a SCENE VIEW for a 3D room (CONTRACT-scene §3 shape: place, cast, actions,
// points). Pure: reads the state and the rendered card, changes nothing, imports no 3D code. The UI (ui/views/story3d.js)
// hands this view to view3d/stage-room.js; the same `actions` are the buttons of the plain card, so every point of the
// picture has its entry in the accessible list (tests/lifesim_int.test.mjs F).
//   storyPlace(st, card) → null (no room for this card in this life: the plain card) | the view
// The room never decides anything: `answer` only brings the player to the list of choices, `plain` closes the picture.
import { STORY_PLACES, PLACE_CAST, SETTLED_AFTER } from './content/story_places.js';
import { workPlace, hasWorkPlace } from './story_place_work.js';   // [life-int2] the work / meeting / Lisbon places

const BG = ['rich', 'middle', 'poor'];
/** Is the life at the place the card is told in? The family home: living there. The flat: a rented place of one's own or a room. */
const atPlace = (st, env) => { const h = st.household.housing; return env === 'home-room' ? h.kind === 'family' : h.kind === 'rent' || h.kind === 'room'; };
export function storyPlace(st, card) {
  if (card && hasWorkPlace(card.id)) return workPlace(st, card);   // [life-int2]
  const P = card && Object.prototype.hasOwnProperty.call(STORY_PLACES, card.id) ? STORY_PLACES[card.id] : null;
  if (!P || !st || !st.story || !st.story.people) return null;
  const p = st.story.people[P.who]; if (!p || !card.cast.some((c) => c.id === P.who)) return null;
  if (!PLACE_CAST[P.env][p.g] || !atPlace(st, P.env)) return null;             // no model for this person's form, or the life is not there
  const anchor = P.env === 'home-room' ? 'parent' : 'friend', h = st.household.housing;
  const role = P.env === 'home-room' ? (p.g === 'm' ? 'אבא' : 'אמא') : (p.g === 'm' ? 'חבר' : 'חברה');
  const act = (id, type, label, extra = {}) => ({ id, type, label, state: 'available', reason: null, cost: { money: 0, days: 0 }, confirm: false, essential: false, exit: false, args: {}, ...extra });
  const answer = 'לענות ל' + p.name, plain = 'לסגור את התמונה ולהישאר עם הכרטיס';
  return {
    scene: 'story', instance: 'story:' + card.id + '@' + card.shown, level: 'B', title: card.title, status: 'open', intro: card.context, visits: 1,
    place: { env: P.env, entry: 'door', exit: 'door', ...(P.env === 'home-room' ? { variant: 'age-18', background: BG.includes(st.person.bg) ? st.person.bg : 'middle' } : { variant: st.month - (h.since | 0) < SETTLED_AFTER ? 'moving-in' : 'settled' }) },
    cast: [{ id: anchor, person: P.who, name: p.name, role, g: p.g, mood: card.tone === 'hard' ? 'רציני' : 'רגוע', pose: P.pose }],
    actions: [act('answer', 'talk', answer),
      ...card.choices.map((c) => act('choice-' + c.id, 'decide', c.label, { state: c.enabled ? 'available' : 'blocked', reason: c.enabled ? null : c.why === 'time' ? 'אין בלוק זמן פנוי החודש.' : 'אין מספיק כסף בחשבון לבחירה הזאת.', args: { choice: c.id } })),
      act('plain', 'leave', plain, { exit: true, essential: true })],
    points: [{ id: 'pt-talk', kind: 'talk', label: answer, anchor, action: 'answer' }, { id: 'pt-exit', kind: 'exit', label: plain, anchor: 'door', action: 'plain' }],
    facts: [], missing: [], numbers: {}, changes: [], offers: [], advice: null, result: null, dialogue: null, save: { safe: true, note: 'הכרטיס מחכה לתשובה שלך. התמונה לא משנה דבר.' },
  };
}
