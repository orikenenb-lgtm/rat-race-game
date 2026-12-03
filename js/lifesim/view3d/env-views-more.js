// מסלול חיים · view3d — the scene views of the WORK and LISBON environments for the QA page and the tests, and the table both
// share. Plain data and pure functions: this file imports nothing (the plain view of the QA page shows the action list
// without three.js, a stage or an environment module ever being requested). The real views will come from the scenes' logic
// modules after the merge (CONTRACT-scene.md §3); these have the same shape. In every one of them each 3D point names an
// entry of `actions`: the list is the complete, accessible way to act, and the picture adds nothing to it.
export const ENV2_IDS = Object.freeze(['work-cafe', 'meet-room', 'office-open', 'lisbon-street', 'home-new']);   // [ch7] home-new

const act = (done) => (id, type, label, extra) => ({ id, type, label, state: done.has(id) ? 'done' : 'available', reason: '', cost: { money: 0, days: 0 }, confirm: false, essential: false, exit: false, args: {}, ...extra });
const rest = { visits: 1, facts: [], missing: [], numbers: {}, changes: [], offers: [], advice: null, result: null, save: { safe: true, note: '' } };
/** One view from a description: rows = [[action id, kind, label, anchor]], who = { id, name, role, g, mood, anchor, talk, line } | null */
function make(d, o) {
  const a = act(new Set(o.done || [])), w = o.who === 'none' ? null : d.who;
  return {
    ...rest, scene: d.scene, instance: d.scene + '-qa', level: 'B', title: d.title, status: 'open', intro: d.intro,
    place: { env: d.env, entry: 'door', exit: 'door', variant: (d.variants || []).includes(o.variant) ? o.variant : d.variant },
    cast: w ? [{ id: w.id, name: w.name, role: w.role, g: w.g, mood: w.mood, pose: o.pose === 'sit' ? 'sit' : 'stand' }] : [],
    actions: [...(w ? [a('talk', 'talk', w.talk)] : []), ...d.rows.map(([id, kind, label]) => a(id, kind === 'paper' ? 'inspect' : 'inspect', label)), a('leave', 'leave', d.leave, { exit: true, essential: true })],
    points: [...(w ? [{ id: 'pt-talk', kind: 'talk', label: w.talk, anchor: w.anchor, action: 'talk' }] : []), ...d.rows.map(([id, kind, label, anchor]) => ({ id: 'pt-' + id, kind, label, anchor: anchor || id, action: id })),
      { id: 'pt-exit', kind: 'exit', label: d.leave, anchor: 'door', action: 'leave' }],
    dialogue: o.dialogue && w ? { with: w.id, lines: [{ who: w.id, text: w.line }], options: [] } : null,
  };
}
const VIEWS = {
  'work-cafe': { scene: 'cafe', env: 'work-cafe', variant: 'shift', variants: ['shift', 'branch'], title: 'בית הקפה — מקום העבודה הראשון', intro: 'משמרת בבית הקפה השכונתי.', leave: 'לסיים את המשמרת',
    who: { id: 'manager', name: 'מיכל', role: 'מנהלת המשמרת', g: 'f', mood: 'עסוקה', anchor: 'manager', talk: 'לדבר עם מיכל, מנהלת המשמרת', line: 'איך הולך לך בקופה?' },
    rows: [['till', 'inspect', 'לעמוד בקופה'], ['espresso', 'inspect', 'להכין קפה'], ['clear', 'inspect', 'לפנות שולחן'], ['break', 'inspect', 'לשבת להפסקה'], ['locker', 'inspect', 'לפתוח את הלוקר']] },
  'meet-room': { scene: 'meeting', env: 'meet-room', variant: 'meeting', variants: ['meeting', 'with-rival'], title: 'חדר הישיבות', intro: 'פגישה עסקית.', leave: 'לצאת מהחדר',
    who: { id: 'mentor', name: 'אברהם', role: 'המנטור', g: 'm', mood: 'קשוב', anchor: 'mentor', talk: 'לדבר עם אברהם, המנטור', line: 'ספר לי על התוכנית שלך.' },
    rows: [['chair', 'inspect', 'לשבת ליד השולחן'], ['papers', 'paper', 'לעיין במסמכים'], ['whiteboard', 'inspect', 'להסתכל על הלוח'], ['cooler', 'inspect', 'למזוג כוס מים'], ['window', 'inspect', 'להביט מהחלון']] },
  'office-open': { scene: 'office', env: 'office-open', variant: 'workday', title: 'המשרד', intro: 'יום עבודה במשרד.', leave: 'לצאת מהמשרד',
    who: { id: 'colleague', name: 'תומר', role: 'עמית לעבודה', g: 'm', mood: 'בהפסקה', anchor: 'colleague', talk: 'לדבר עם תומר', line: 'ראית את המייל על הפרויקט החדש?' },
    rows: [['desk', 'inspect', 'לשבת ליד המחשב'], ['printer', 'paper', 'להדפיס מסמך'], ['files', 'inspect', 'לפתוח את ארון התיקים'], ['binders', 'inspect', 'לחפש בקלסרים'], ['clock', 'inspect', 'להחתים שעון נוכחות']] },
  'lisbon-street': { scene: 'lisbon', env: 'lisbon-street', variant: 'evening', title: 'רחוב בליסבון', intro: 'אחר צהריים ברחוב החדש שלך בליסבון.', leave: 'להיכנס הביתה',
    who: { id: 'local', name: 'ז׳ואאו', role: 'שכן מהרחוב', g: 'm', mood: 'נינוח', anchor: 'local', talk: 'לדבר עם ז׳ואאו', line: 'ברוך הבא לשכונה! כבר טעמת פשטל דה נטה?' },
    rows: [['table', 'inspect', 'לשבת בבית הקפה'], ['kiosk', 'inspect', 'לקנות משהו בקיוסק'], ['tramstop', 'inspect', 'לבדוק את לוח החשמלית'], ['lemon', 'inspect', 'להריח את עץ הלימון'], ['suitcase', 'inspect', 'לקחת את המזוודה']] },
  /** [ch7] the player's own flat: the realtor hands over the keys (variant `moving-in`) or shows it (`viewing`) */
  'home-new': { scene: 'home', env: 'home-new', variant: 'viewing', variants: ['viewing', 'moving-in', 'family'], title: 'הדירה שלך', intro: 'הדירה שרכשת, או שאת/ה עומד/ת לראות.', leave: 'לצאת מהדירה',
    who: { id: 'realtor', name: 'מיכל', role: 'מתווכת', g: 'f', mood: 'מקצועית', anchor: 'realtor', talk: 'לדבר עם המתווכת', line: 'הדירה שלפניך היא הדירה שבדף. כל מה שנוגע למחיר כתוב שם.' },
    rows: [['island', 'inspect', 'לבדוק את המטבח'], ['window', 'inspect', 'להסתכל מהחלון'], ['sofa', 'inspect', 'לשבת על הספה'], ['table', 'inspect', 'לראות את פינת האוכל']] },
};
/**
 * What the QA page needs to know about each environment: its module (exports DEF — fetched only when the place is really shown
 * in 3D), who else can be there, which player model it wants, and its view.
 * view(o): o = { who: '<id>' | 'none', pose: 'stand' | 'sit', done: [action ids], dialogue: bool, variant?: one of `variants` }
 */
export const ENV2 = Object.freeze(Object.fromEntries(ENV2_IDS.map((id) => {
  const d = VIEWS[id];
  return [id, Object.freeze({
    id, title: d.title, mod: { 'work-cafe': './env-cafe.js', 'meet-room': './env-meet.js', 'office-open': './env-office.js', 'lisbon-street': './env-lisbon.js', 'home-new': './env-home-new.js' }[id],
    who: Object.freeze([[d.who.id, { manager: 'המנהלת במשמרת', mentor: 'המנטור בחדר', colleague: 'עמית במשרד', local: 'שכן ליד הקפה', realtor: 'מתווכת בדירה' }[d.who.id]], ['none', 'לבד']]), whoDefault: d.who.id,
    poseLabel: { manager: 'המנהלת יושבת ליד השולחן', mentor: 'המנטור יושב מול השחקן', colleague: 'העמית יושב ליד המחשב שלו', local: 'השכן יושב ליד שולחן הקפה', realtor: 'המתווכת יושבת ליד שולחן האוכל' }[d.who.id],
    /** The player's model: ten years older on the Lisbon street (chapter 3). */
    /** [life-env3] the dressings a view may ask for (`place.variant`), with their labels for the QA page */
    variants: Object.freeze((d.variants || [d.variant]).map((v) => [v, { meeting: 'פגישה', 'with-rival': 'פגישה עם המתחרה', branch: 'הסניף השני', viewing: 'בית פתוח', 'moving-in': 'יום ראשון' }[v] || v])),
    hero: (form) => 'hero-' + form + (id === 'lisbon-street' || id === 'home-new' ? '-30' : ''),
    view: (o = {}) => make(d, o),
  })];
})));
export const ENV2_TITLE = Object.freeze(Object.fromEntries(ENV2_IDS.map((id) => [id, VIEWS[id].title])));
