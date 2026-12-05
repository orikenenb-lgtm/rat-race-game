// מסלול חיים · view3d — the scene views of the room environments for the QA page and the tests, and the ids both share.
// Plain data and two pure functions: this file imports nothing (so the plain view of the QA page shows the action list
// without three.js ever being requested). The real views will come from the scenes' logic modules after the merge
// (CONTRACT-scene.md §3); these have the same shape. In every one of them each 3D point names an entry of `actions`:
// the list is the complete, accessible way to act, and the picture adds nothing to it.
export const ENV_IDS = Object.freeze(['home-room', 'flat-first']);
export const ENV_TITLE = Object.freeze({ 'home-room': 'החדר בבית ההורים', 'flat-first': 'הדירה השכורה הראשונה' });
/** The dressings of the home: the family background of the life (the ids of content/openings.js BACKGROUNDS). */
export const BACKGROUND_IDS = Object.freeze(['rich', 'middle', 'poor']);
/** The dressings of the flat: `place.variant`. */
export const VARIANT_IDS = Object.freeze(['moving-in', 'settled']);

const act = (done) => (id, type, label, extra) => ({ id, type, label, state: done.has(id) ? 'done' : 'available', reason: '', cost: { money: 0, days: 0 }, confirm: false, essential: false, exit: false, args: {}, ...extra });
const rest = { intro: '', visits: 1, facts: [], missing: [], numbers: {}, changes: [], offers: [], advice: null, result: null, save: { safe: true, note: '' } };

/** The bedroom. o: { background, parent: 'f' | 'm' | null, pose: 'stand' | 'sit', done: [action ids], dialogue: bool } */
export function homeView(o = {}) {
  const g = o.parent === undefined ? 'f' : o.parent, who = g === 'm' ? 'אבא' : 'אמא', a = act(new Set(o.done || []));
  const rows = [['desk', 'לשבת מול המחשב'], ['bed', 'לשבת על המיטה'], ['wardrobe', 'לפתוח את הארון'], ['backpack', 'לבדוק את התיק']];
  return {
    ...rest, scene: 'home', instance: 'home-qa', level: 'B', title: ENV_TITLE['home-room'], status: 'open', intro: 'החדר שלך בבית ההורים.',
    place: { env: 'home-room', entry: 'door', exit: 'door', variant: 'age-18', background: BACKGROUND_IDS.includes(o.background) ? o.background : 'middle' },
    cast: g ? [{ id: 'parent', name: g === 'm' ? 'יוסי' : 'רונית', role: who, g, mood: 'רגוע', pose: o.pose === 'sit' ? 'sit' : 'stand' }] : [],
    actions: [...(g ? [a('talk', 'talk', 'לדבר עם ' + who)] : []), ...rows.map(([id, label]) => a(id, 'inspect', label)), a('leave', 'leave', 'לצאת מהחדר', { exit: true, essential: true })],
    points: [...(g ? [{ id: 'pt-talk', kind: 'talk', label: 'לדבר עם ' + who, anchor: 'parent', action: 'talk' }] : []), ...rows.map(([id, label]) => ({ id: 'pt-' + id, kind: 'inspect', label, anchor: id, action: id })),
      { id: 'pt-exit', kind: 'exit', label: 'לצאת מהחדר', anchor: 'door', action: 'leave' }],
    dialogue: o.dialogue && g ? { with: 'parent', lines: [{ who: 'parent', text: 'איך היה היום?' }], options: [] } : null,
  };
}
/** The flat. o: { variant, friend: bool, pose: 'stand' | 'sit', done: [action ids], dialogue: bool } */
export function flatView(o = {}) {
  const friend = !!o.friend, f = o.g === 'f', who = f ? 'מאיה' : 'עומר', a = act(new Set(o.done || []));   // [life-rc] the friend of either form (friend-f, life-int)
  const rows = [['kitchen', 'להכין משהו לאכול'], ['fridge', 'לבדוק מה יש במקרר'], ['washer', 'להפעיל מכונת כביסה'], ['table', 'לשבת ליד השולחן'], ['mattress', 'לסדר את המזרן']];
  return {
    ...rest, scene: 'flat', instance: 'flat-qa', level: 'B', title: ENV_TITLE['flat-first'], status: 'open', intro: 'הדירה השכורה הראשונה שלך.',
    place: { env: 'flat-first', entry: 'door', exit: 'door', variant: VARIANT_IDS.includes(o.variant) ? o.variant : 'moving-in' },
    cast: friend ? [{ id: 'friend', name: who, role: f ? 'חברה' : 'חבר', g: f ? 'f' : 'm', mood: f ? 'באה לבקר' : 'בא לבקר', pose: o.pose === 'sit' ? 'sit' : 'stand' }] : [],
    actions: [...(friend ? [a('talk', 'talk', 'לדבר עם ' + who)] : []), ...rows.map(([id, label]) => a(id, 'inspect', label)), a('leave', 'leave', 'לצאת מהדירה', { exit: true, essential: true })],
    points: [...(friend ? [{ id: 'pt-talk', kind: 'talk', label: 'לדבר עם ' + who, anchor: 'friend', action: 'talk' }] : []), ...rows.map(([id, label]) => ({ id: 'pt-' + id, kind: 'inspect', label, anchor: id, action: id })),
      { id: 'pt-exit', kind: 'exit', label: 'לצאת מהדירה', anchor: 'door', action: 'leave' }],
    dialogue: o.dialogue && friend ? { with: 'friend', lines: [{ who: 'friend', text: 'נו, איך זה לגור לבד?' }], options: [] } : null,
  };
}
