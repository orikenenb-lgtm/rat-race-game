// מסלול חיים — UI: the journal of "what happened". The engine applies a story answer on pay day and keeps only the list of
// the last month's events (state.story.last); the text of a card is gone once it is answered. So this layer takes a picture
// of what was on the table BEFORE an action, compares with the state AFTER it, and writes down what the engine really did:
// the answer that was taken (or the default), the money the ledger moved, the time and energy the month record shows, and
// how the people of the story changed. Nothing here is decided, guessed or invented — every line is read from the state.
// The entries are kept by store.js under rr2-life:log:main so that they survive a reload.
import { L, story } from './store.js';

const fmt = L.money.fmt;
const peopleOf = (st) => Object.fromEntries(story.peopleView(st).map((p) => [p.id, { name: p.name, role: p.role, present: p.present, met: p.met, left: p.left, closeness: p.closeness, trust: p.trust }]));

/** What must be remembered before an action is sent. */
export function snap(st) {
  if (!st) return null;
  let card = null; try { card = L.game.storyCard(st); } catch (e) { card = null; }
  return { month: st.month, day: st.clock.day, card: card ? { id: card.id, title: card.title, tone: card.tone, choices: card.choices.map((c) => ({ id: c.id, label: c.label, later: c.later })) } : null,
    people: peopleOf(st), quota: st.advisor.quota, chapterOpen: st.goals.completedMonth != null, chapters: chaptersOf(st) };
}
/** Which chapters were opened and which were completed — the picture the chapter lines of the journal compare. */
const chaptersOf = (st) => { const out = {}; try { for (const c of L.game.boardView(st).chapters || []) out[c.n] = { name: c.name, opened: c.opened != null, done: c.status === 'done' }; } catch (e) { /* a save without chapters */ } return out; };
const REFUSED = { cash: 'לא היה מספיק כסף בחשבון לבחירה הזאת', time: 'לא נשאר בלוק זמן פנוי לבחירה הזאת', unknown: 'הבחירה הזאת כבר לא קיימת בכרטיס', 'not-offered': 'הבחירה הזאת לא הוצעה במצב הזה' };
/** Title of a card that is no longer on the table: the picture taken before, or the content rendered without its variant. */
function titleOf(st, before, id) {
  if (before.card && before.card.id === id) return before.card.title;
  const ev = story.eventById(id); if (!ev) return id;
  try { return story.renderText(ev.title, st, ev, null); } catch (e) { return id; }
}
function choiceOf(st, before, id, choice) {
  if (before.card && before.card.id === id) { const c = before.card.choices.find((x) => x.id === choice); if (c) return c; }
  const ev = story.eventById(id), ch = ev && ev.choices.find((x) => x.id === choice); if (!ch) return { label: choice, later: null };
  try { return { label: story.renderText(ch.label, st, ev, null), later: ch.later ? story.renderText(ch.later, st, ev, null) : null }; } catch (e) { return { label: choice, later: null }; }
}
/** How the people changed between two pictures — as people, not as meters (GDD §4). */
function peopleLines(before, st) {
  const now = peopleOf(st), out = [];
  for (const id of Object.keys(now)) {
    const a = before.people[id], b = now[id]; if (!a) continue;
    if (!a.met && b.met) out.push(`הכרת את ${b.name} (${b.role}).`);
    if (a.left == null && b.left != null) { out.push(`${b.name} כבר לא בסביבה.`); continue; }
    if (a.left != null && b.left == null) out.push(`${b.name} שוב בתמונה.`);
    if (b.closeness > a.closeness) out.push(`הקשר עם ${b.name} התחזק.`); else if (b.closeness < a.closeness) out.push(`נוצר מרחק בינך לבין ${b.name}.`);
    if (b.trust > a.trust) out.push(`האמון של ${b.name} בך גדל.`); else if (b.trust < a.trust) out.push(`האמון של ${b.name} בך נפגע.`);
  }
  return out;
}
/** What the story moved in the ledger this month: every entry of kind `story` posted on this pay day. */
function moneyLines(st) {
  const out = [];
  for (const e of L.ledger.entriesOf(st, st.month)) {
    if (e.kind !== 'story' && !/^m\d+:story:/.test(e.key)) continue;
    const sum = (acct) => e.lines.filter((l) => l[0] === acct).reduce((s, l) => s + l[1], 0);
    const cash = sum('A:cash'), od = -sum('L:overdraft'), unpaid = -sum('L:arrears');
    out.push(e.memo + ': ' + (cash > 0 ? '+' + fmt(cash) + ' לחשבון' : cash < 0 ? fmt(-cash) + ' מהחשבון' : 'בלי תנועה במזומן') + (od > 0 ? ' · ' + fmt(od) + ' מהמינוס' : '') + (unpaid > 0 ? ' · ' + fmt(unpaid) + ' נרשמו כחשבון שלא שולם' : '') + '.');
  }
  return out;
}
function timeLines(st) {
  const rec = st.cycle && st.cycle.rec ? st.cycle.rec : null, out = [];             // the open month: what the story took on pay day
  if (rec && rec.blocks && rec.blocks.story > 0) out.push(rec.blocks.story === 1 ? 'זה לקח בלוק זמן אחד מהחודש.' : `זה לקח ${rec.blocks.story} בלוקים של זמן מהחודש.`);
  if (rec && rec.storyEnergy) out.push(`אנרגיה: ${rec.storyEnergy > 0 ? '+' : '−'}${Math.abs(rec.storyEnergy)}` + (rec.storyLabels && rec.storyLabels.length ? ` (${rec.storyLabels.join(', ')})` : '') + '.');
  return out;
}

/**
 * The journal entries of an action that crossed a pay day. before = snap() taken before the action.
 * → [{m, date, kind: 'answer'|'turn'|'note'|'mile', title, lines[], tone?}]
 */
export function notes(before, st) {
  if (!before || !st) return [];
  const out = [], payDay = st.month !== before.month && st.story && st.story.last;
  const base = { m: st.month, date: L.clock.dateText(payDay ? st.month * L.CAL.monthDays : st.clock.day) };
  const events = payDay ? st.story.last.events || [] : [], ppl = payDay ? peopleLines(before, st) : [];
  let usedPeople = false;
  const withPeople = (lines) => { if (usedPeople) return lines; usedPeople = true; return lines.concat(ppl); };
  for (const e of events) {
    if (e.type === 'answered') {
      const ch = choiceOf(st, before, e.id, e.choice), lines = [e.auto ? `לא נשלחה תשובה בזמן, ולכן נבחרה ברירת המחדל: ${ch.label}.` : `הבחירה שלך: ${ch.label}.`];
      if (ch.later) lines.push('מה שנאמר על ההמשך: ' + ch.later);
      const money = moneyLines(st), time = timeLines(st);
      lines.push(...money, ...time);
      const all = withPeople(lines);
      if (!money.length && !time.length && all.length === lines.length) all.push('בלי כסף ובלי זמן. מה שנבחר נזכר, ויכול לחזור בהמשך.');
      out.push({ ...base, kind: 'answer', title: titleOf(st, before, e.id), lines: all, auto: !!e.auto });
    } else if (e.type === 'turn') {
      const p = story.peopleView(st).find((x) => x.id === e.person), text = story.turnText(st, e.id);
      if (text) out.push({ ...base, kind: 'turn', title: p ? `${p.name} — משהו השתנה` : 'משהו השתנה', lines: withPeople([text]) });
    } else if (e.type === 'withdrawn') out.push({ ...base, kind: 'note', title: titleOf(st, before, e.id), lines: ['הכרטיס ירד מהשולחן: מה שהוא נשען עליו כבר לא קיים. שום דבר לא חויב ושום דבר לא נבחר.'] });
    else if (e.type === 'refused') out.push({ ...base, kind: 'note', title: titleOf(st, before, e.id), lines: [`התשובה לא התקבלה: ${REFUSED[e.reason] || 'היא לא אפשרית כרגע'}. הכרטיס עדיין מחכה, ואפשר לבחור אחרת.`] });
    else if (e.type === 'time-with') { const p = story.peopleView(st).find((x) => x.id === e.person); if (p) out.push({ ...base, kind: 'note', title: 'זמן עם ' + p.name, lines: withPeople([e.closer ? 'בלוק הזמן שהקדשת לאנשים הלך לפגישה הזאת.' : 'בלוק הזמן שהקדשת לאנשים הלך לפגישה הזאת. הקשר נשמר כמו שהוא.']) }); }
  }
  // a line for EVERY chapter that was completed or opened by this action, not only the first one
  const now = chaptersOf(st), was = before.chapters || {};
  for (const n of Object.keys(now).map(Number).sort((a, b) => a - b)) {
    const c = now[n], b = was[n] || { opened: false, done: false };
    if (c.done && !b.done) out.push({ ...base, kind: 'mile', chapter: n, what: 'done', title: n === 1 ? 'הפרק הראשון הושלם' : `פרק ${n} הושלם: ${c.name}`, lines: ['מספיק יעדים התקיימו יחד ביום החיובים, בלי חשבון שלא שולם ובלי הסדר חוב. מה שהושג נשאר.'] });
    if (n > 1 && c.opened && !b.opened) out.push({ ...base, kind: 'mile', chapter: n, what: 'opened', title: `נפתח פרק ${n}: ${c.name}`, lines: ['היעדים החדשים נמצאים במסך "המצב שלי" ובמסך "גלובוס". מה שנבנה עד עכשיו נשאר שלך.'] });
  }
  if (!Object.keys(now).length && !before.chapterOpen && st.goals.completedMonth != null) out.push({ ...base, kind: 'mile', chapter: 1, what: 'done', title: 'הפרק הראשון הושלם', lines: ['מספיק יעדים התקיימו יחד ביום החיובים. פרק שהושלם נשאר כזה.'] });
  if (st.advisor.quota > before.quota) out.push({ ...base, kind: 'mile', title: 'אבן דרך', lines: [`קיבלת ${st.advisor.quota - before.quota === 1 ? 'שאלה נוספת' : (st.advisor.quota - before.quota) + ' שאלות נוספות'} ליועץ. נשארו ${L.advisor.left(st)}.`] });
  return out;
}
