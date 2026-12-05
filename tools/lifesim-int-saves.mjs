// מסלול חיים — saved games for the browser suite of the integration (tests/lifesim_int_e2e.py): lives made through the real
// engine and brought to a moment worth looking at, each serialized exactly as the game saves it (storage.serialize).
//   node tools/lifesim-int-saves.mjs            → JSON on stdout: { name: {text, note, …} }
// A card is put on the table the way the story's own tests do it (state.story.current), after the life was played there;
// money that a moment needs is given through the ledger (opening equity), so every state is healthy (problems() empty).
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import { capital } from './lifesim-pilot.mjs';
import { fileURLToPath } from 'node:url';

const G = L.game, U = { card: 0.99, followUp: 0, variant: 0.5, delay: 0 };
const openCh = (st, n) => { const w = st.world; for (let k = 2; k <= n; k++) { if (w.opened[k] != null) continue; w.chapter = k; w.opened[k] = st.month;
  w.goals[k] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: L.netWorth(st), m: st.month }, completed: null }; if (k === 3 && !w.countries.includes('pt')) w.countries.push('pt'); } return st; };
/** A steady life of `months` months on the board clock, the story on. */
function life(seed, opts, months) {
  const st = L.generateOpening(seed, opts);
  for (let m = 0; m < months; m++) { const c = L.POLICIES.steady(st), plan = {}; if (c.apply) plan.apply = c.apply; if (c.lifestyle !== st.household.lifestyle) plan.lifestyle = c.lifestyle; plan.plan = c.plan; Object.assign(st.plan, plan);
    const card = G.storyCard(st); if (card) { const ch = card.choices.find((x) => x.enabled && x.id === card.default) || card.choices.find((x) => x.enabled); if (ch) st.plan.event = { id: card.id, choice: ch.id }; }
    G.advance(st, 30); }
  G.advance(st, 12);                                              // past the bills day: the month is closed, the board is ready
  return st;
}
/** Put a card on the table (no card is waiting, nothing is pending for it). */
function table(st, id, variant = null, from = null) {
  const S = st.story; delete st.plan.event; S.current = { id, shown: st.month, variant, from: from ? from[0] : null, choice: from ? from[1] : null }; S.seen[id] = st.month; S.count[id] = (S.count[id] || 0) + 1;
  S.pending = S.pending.filter((p) => p.id !== id);
  return st;
}
const pack = (st, note, extra = {}) => { const bad = [...L.problems(st), ...Story.problems(st)]; if (bad.length) throw new Error('int-saves: unhealthy — ' + bad.slice(0, 3).join(' | ')); return { text: L.storage.serialize(st), note, seed: st.seed, month: st.month, rules: st.rules, card: st.story.current ? st.story.current.id : null, ...extra }; };

export function saves() {
  const out = {};
  // 1. chapter 2, a base card of chapter 2 with a parent at home (rules 5)
  for (let seed = 11; seed < 40 && !out.ch2_card; seed++) { const st = openCh(life(seed, { bg: 'middle', tpl: 'm1', gender: 'f' }, 14), 2); if (!st.job || st.job.ending) continue;      // a life that has a job now: the employer is among the people
    capital(st, 2000000); st.story.people.partner.met = true;      // (the partner is met through the stand's card; here by hand, so that the list shows all seven)
    table(st, 'c2_home_share', 'm'); out.ch2_card = pack(st, 'chapter 2: the card "מי שגר בבית" is on the table'); }
  // 2. a follow-up card (it names the card and the choice that created it)
  { const st = openCh(life(12, { bg: 'middle', tpl: 'm1', gender: 'm' }, 14), 2); capital(st, 2000000); st.story.chose.c2_home_share = 'bill'; st.story.people.family.memory.push({ m: st.month - 3, tag: 'took_bill' }); table(st, 'c2_bill_switched', null, ['c2_home_share', 'bill']); out.followup = pack(st, 'chapter 2: the follow-up "חשבון על המקרר"'); }
  // 3. a bill card with an empty account
  { const st = openCh(life(13, { bg: 'poor', tpl: 'p1', gender: 'n' }, 14), 2); const cash = st.household.cash;
    if (cash > 0) { L.ledger.post(st, 'm' + st.month + ':test:spend', 'test', 'הוצאה לבדיקה', [['X:living', cash], ['A:cash', -cash]]); st.household.cash = 0; }
    st.story.flags.owes_machine = st.month - 1; st.story.chose.c2_machine_self = 'pay3'; table(st, 'c2_machine_rest', null, ['c2_machine_self', 'pay3']); out.bill_empty = pack(st, 'a bill card ("תשלום שני מתוך שלושה") with ₪0 in the account'); }
  // 4. the home room: a parent's card while living in the family home (the other parent, by form)
  for (const [name, seed] of [['home_a', 21], ['home_b', 25]]) { const st = openCh(life(seed, { bg: 'middle', tpl: 'm1', gender: 'f' }, 13), 2); st.story.lent.parentb = 150000; table(st, 'c2_parent_repays'); const p = st.story.people.parentb;
    out[name] = pack(st, 'home-room: "מעטפה על השולחן" with ' + p.name, { parent: p.g, housing: st.household.housing.kind }); }
  // 5. the first flat: the friend at the door (a friend whose form has a model)
  for (let seed = 30; seed < 80 && !out.flat; seed++) { const st0 = L.generateOpening(seed, { bg: 'middle', tpl: 'm2', gender: 'm' }); Story.init(st0); if (st0.story.people.friend.g !== 'm') continue;
    const st = life(seed, { bg: 'middle', tpl: 'm2', gender: 'm' }, 8); st.story.lent.friend = 60000; st.story.chose.friend_asks_loan = 'lend'; table(st, 'friend_pays_part', 'half', ['friend_asks_loan', 'lend']);
    let ok = true; try { if (!G.storyCard(st).choices.length) ok = false; } catch (e) { ok = false; } if (!ok) continue;
    out.flat = pack(st, 'flat-first: "דפיקה בדלת" with ' + st.story.people.friend.name, { housing: st.household.housing.kind }); }
  // 5b. [life-int] the same card with a friend whose form is f — the model friend-f (before it, the plain card)
  for (let seed = 30; seed < 120 && !out.flat_f; seed++) { const st0 = L.generateOpening(seed, { bg: 'middle', tpl: 'm2', gender: 'f' }); Story.init(st0); if (st0.story.people.friend.g !== 'f') continue;
    const st = life(seed, { bg: 'middle', tpl: 'm2', gender: 'f' }, 8); st.story.lent.friend = 60000; st.story.chose.friend_asks_loan = 'lend'; table(st, 'friend_pays_part', 'half', ['friend_asks_loan', 'lend']);
    let ok = true; try { if (!G.storyCard(st).choices.length) ok = false; } catch (e) { ok = false; } if (!ok) continue;
    out.flat_f = pack(st, 'flat-first: "דפיקה בדלת" with ' + st.story.people.friend.name + ' (form f)', { housing: st.household.housing.kind }); }
  // 6. chapter 3: the status screen with the chapter's goals (rules 5: fourteen months of growth, at least the opening net worth)
  { const st = openCh(life(14, { bg: 'rich', tpl: 'r3', gender: 'n' }, 16), 3); st.story.current = null; out.ch3_status = pack(st, 'chapter 3 is open: the goals of the chapter on the status screen'); }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(JSON.stringify(saves()));
