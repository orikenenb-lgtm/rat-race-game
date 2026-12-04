// מסלול חיים — [life-int2] saved games for tests/lifesim_int2_e2e.py: lives made through the real engine and brought to a story
// card that happens in one of the four work / Lisbon places (content/story_places_work.js), each serialized exactly as the
// game saves it. Same method as tools/lifesim-int-saves.mjs: a steady life on the board clock, the card put on the table the
// way the story's own tests do it (state.story.current); a flag is set by hand only where the card needs it (the person's form is found
// among seeds, never set), and every state is checked healthy (problems() empty).
//   node tools/lifesim-int2-saves.mjs            → JSON on stdout: { name: {text, note, env, …} }
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import { storyPlace } from '../js/lifesim/story_place.js';
import { capital } from './lifesim-pilot.mjs';
import * as PT from '../js/lifesim/sim/partnership.js';
import { fileURLToPath } from 'node:url';

const G = L.game;
const openCh = (st, n) => { const w = st.world; for (let k = 2; k <= n; k++) { if (w.opened[k] != null) continue; w.chapter = k; w.opened[k] = st.month;
  w.goals[k] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: L.netWorth(st), m: st.month }, completed: null }; if (k === 3 && !w.countries.includes('pt')) w.countries.push('pt'); } return st; };
function life(seed, opts, months) {
  const st = L.generateOpening(seed, opts);
  for (let m = 0; m < months; m++) { const c = L.POLICIES.steady(st), plan = {}; if (c.apply) plan.apply = c.apply; if (c.lifestyle !== st.household.lifestyle) plan.lifestyle = c.lifestyle; plan.plan = c.plan; Object.assign(st.plan, plan);
    const card = G.storyCard(st); if (card) { const ch = card.choices.find((x) => x.enabled && x.id === card.default) || card.choices.find((x) => x.enabled); if (ch) st.plan.event = { id: card.id, choice: ch.id }; }
    G.advance(st, 30); }
  G.advance(st, 12);
  return st;
}
function table(st, id, variant = null, from = null) {
  const S = st.story; delete st.plan.event; S.current = { id, shown: st.month, variant, from: from ? from[0] : null, choice: from ? from[1] : null }; S.seen[id] = st.month; S.count[id] = (S.count[id] || 0) + 1;
  S.pending = S.pending.filter((p) => p.id !== id);
  return st;
}
const pack = (st, note, extra = {}) => { const bad = [...L.problems(st), ...Story.problems(st)]; if (bad.length) throw new Error('int2-saves: unhealthy — ' + bad.slice(0, 3).join(' | ')); return { text: L.storage.serialize(st), note, seed: st.seed, month: st.month, rules: st.rules, card: st.story.current ? st.story.current.id : null, ...extra }; };
const viewOf = (st) => { const c = G.storyCard(st); return c ? storyPlace(st, c) : null; };

/** A life with a job of this id now, found among seeds (the steady player applies for what the opening allows). */
function withJob(jobId, opts, months, from, empG, fresh = []) {
  for (let seed = from; seed < from + 600; seed++) { const st = life(seed, opts, months); if (st.job && !st.job.ending && st.job.id === jobId && st.story.people.employer.g === empG && fresh.every((id) => st.story.seen[id] == null)) return st; }
  throw new Error('int2-saves: no life with the job ' + jobId);
}
export function saves() {
  const out = {};
  const put = (name, st, note, extra = {}) => { const v = viewOf(st); if (!v) throw new Error('int2-saves: ' + name + ' has no place'); out[name] = pack(st, note, { env: v.place.env, cast: v.cast[0].g, person: v.cast[0].name, hero: st.person.gender, ...extra }); };
  // 1. the café: the shift manager's card in chapter 2 (a shift job whose employer is a woman — the café has one manager model)
  { const st = openCh(withJob('service', { bg: 'middle', tpl: 'm1', gender: 'f' }, 14, 40, 'f', ['c2_team_trial', 'c2_first_contract']), 2); capital(st, 2000000);
    put('cafe_trial', table(st, 'c2_team_trial'), 'work-cafe: "חודש ניסיון" with the shift manager');
    const s2 = L.storage.parse(L.storage.serialize(st)).state; put('cafe_contract', table(s2, 'c2_first_contract'), 'work-cafe: "שלושה עמודים וחתימה", the manager seated'); }
  // 2. the office: the employer's card (chapter 3) and the newcomer's request
  { const st = openCh(withJob('office', { bg: 'rich', tpl: 'r1', gender: 'm' }, 16, 60, 'm', ['c3_first_team', 'c3_team_crisis']), 3); capital(st, 2000000);
    put('office_team', table(st, 'c3_first_team'), 'office-open: "שני חדשים" with the manager');
    const s2 = L.storage.parse(L.storage.serialize(st)).state; s2.story.flags.lead_raw = s2.month - 2; s2.story.chose.c3_first_team = 'go'; put('office_crisis', table(s2, 'c3_team_crisis', 'raw', ['c3_first_team', 'go']), 'office-open: "בקשה מהדלת האחורית", the newcomer'); }
  // 3. the meeting room: the mentor (a man — the room has the mentor-m model) brings the offer from Lisbon; the dream in a number
  { let st = null; for (let seed = 71; seed < 200 && !st; seed++) { const s = openCh(life(seed, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 3); const M = s.story.people.mentor; if (M.g === 'm' && M.met && M.present && s.story.seen.c3_lisbon_offer == null && s.story.seen.dream_price == null) st = s; } capital(st, 2000000);
    put('meet_lisbon', table(st, 'c3_lisbon_offer'), 'meet-room: "מכר מליסבון" with the mentor');
    const s2 = L.storage.parse(L.storage.serialize(st)).state; put('meet_dream', table(s2, 'dream_price', s2.person.dream), 'meet-room: "החלום, במספר"'); }
  // 3b. chapter 4: the partner of a shop at the table of the meeting room — one life per form of the partner (found among seeds, never set)
  for (const g of ['f', 'm']) {
    let st = null;
    for (let seed = 201; seed < 400 && !st; seed++) { const s0 = openCh(life(seed, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 4); if (s0.story.people.partner && s0.story.people.partner.g === g) st = s0; }
    if (!st) throw new Error('int2-saves: no life with a partner of form ' + g);
    capital(st, 9000000);
    L.business.openBusiness(st, { id: 'shop-t', name: 'המכולת', type: 'x', sub: 12345, offer: 1, price: 3000000, down: 3000000, finance: null, payment: 0, model: { rev: 2400000, cogsBp: 5500, rent: 300000, wages: 250000, other: 120000 }, liquidation: 1800000, events: [] });
    const pr = PT.propose(st, { tag: 'a', mode: 'shop', written: true }); PT.confirm(st, pr.id); G.advance(st, 30 * 6);
    const pe = st.story.people.partner; pe.met = true; pe.present = true;
    put('meet_partner_' + g, table(st, 'c4_money_disagree'), 'meet-room: "' + 'שיחה על הרווח' + '" with the partner (' + g + ')');
  }
  // 3c. chapter 10 [ch10]: the supplier's first call at the table of the meeting room (the supplier is a cast entry of its own, the hero is aged). Needs chapters 5–6 built (the seam of tests/lifesim_ch10.test.mjs):
  //     on the real table a life cannot be in chapter 10 yet, so this save is made only where the table has them (tools: the scratch copy of the e2e run) and is left out otherwise.
  if (L.chapters && L.chapters.chapterOf(5, 6) && L.chapters.chapterOf(5, 6).status === 'built') { const st = openCh(life(91, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 10); capital(st, 9000000); st.story.flags.sp_email = st.month - 1;
    put('meet_supplier', table(st, 'c10_first_call'), 'meet-room: "שיחה עם הספק" in chapter 10 (the supplier, the aged hero)'); }
  // 3d. chapter 13 [ch13]: the London buyer pays in pounds at the table of the meeting room (cast entry local-m, the hero is aged). Needs chapters 5, 6 and 12 built too (a life in chapter 13 has played them): left out where the table lacks them (this branch; the seam of tests/lifesim_ch13.test.mjs).
  if (L.chapters && [5, 6, 12, 13].every(k => L.chapters.chapterOf(k, 6) && L.chapters.chapterOf(k, 6).status === 'built')) { const st = openCh(life(93, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 13); capital(st, 9000000);
    put('meet_fx', table(st, 'c13_buyer_pays'), 'meet-room: "הקונה מלונדון" in chapter 13 (the UK buyer, the aged hero)'); }
  // 3e. chapter 14 [ch14]: the brand owner's representative at the table of the meeting room (cast entry buyer-m, the hero is aged). Needs chapters 5, 6, 12 and 13 built too: left out where the table lacks them (the seam of tests/lifesim_ch14.test.mjs).
  if (L.chapters && [5, 6, 12, 13, 14].every(k => L.chapters.chapterOf(k, 6) && L.chapters.chapterOf(k, 6).status === 'built')) { const st = openCh(life(94, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 14); capital(st, 9000000);
    put('meet_fr', table(st, 'c14_owner_offer'), 'meet-room: "נציג של בעל מותג" in chapter 14 (the brand owner, the aged hero)'); }
  // 3f. [ch15] the investor's pitch: the investor at the table of the meeting room (cast entry partner-m, aged hero). Left out where chapters 5, 6, 12 are not built.
  if (L.chapters && [5, 6, 12, 13, 14, 15].every(k => L.chapters.chapterOf(k, 6) && L.chapters.chapterOf(k, 6).status === 'built')) { const st = openCh(life(95, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 15); capital(st, 9000000);
    put('meet_sc', table(st, 'c15_investor_pitch'), 'meet-room: "משקיע בשוק גדול" in chapter 15 (the investor, the aged hero)'); }
  // 3g. [ch17] the manager who asks to reprice: the branch's manager at the table of the meeting room (cast entry local-m, aged hero). Left out where chapters 5, 6, 12, 16 are not built.
  if (L.chapters && [5, 6, 12, 13, 14, 15, 16, 17].every(k => L.chapters.chapterOf(k, 6) && L.chapters.chapterOf(k, 6).status === 'built')) { const st = openCh(life(96, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 17); capital(st, 9000000);
    put('meet_vo', table(st, 'c17_manager_reprice'), 'meet-room: "המנהל של הסניף בברזיל" in chapter 17 (the local manager, the aged hero)'); }
  // 3h. [ch18] the supplier's representative who asks for five years: the long-term supplier at the table of the meeting room (cast entry buyer-m, aged hero). Left out where chapters 5, 6, 12, 16 are not built.
  if (L.chapters && [5, 6, 12, 13, 14, 15, 16, 17, 18].every(k => L.chapters.chapterOf(k, 6) && L.chapters.chapterOf(k, 6).status === 'built')) { const st = openCh(life(97, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 18); capital(st, 9000000);
    put('meet_ql', table(st, 'c18_supplier_five_years'), 'meet-room: "הספק היפני מבקש חמש שנים" in chapter 18 (the long-term supplier, the aged hero)'); }
  // 3i. [ch19] the accountant who proposes the structure: the accountant at the table of the meeting room (cast entry buyer-m, aged hero). Left out where chapters 5, 6, 12, 16 are not built.
  if (L.chapters && [5, 6, 12, 13, 14, 15, 16, 17, 18, 19].every(k => L.chapters.chapterOf(k, 6) && L.chapters.chapterOf(k, 6).status === 'built')) { const st = openCh(life(98, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 19); capital(st, 9000000);
    put('meet_hd', table(st, 'c19_accountant_hub'), 'meet-room: "רואה החשבון מציע מבנה" in chapter 19 (the accountant, the aged hero)'); }
  // 3j. [ch21] the builder who asks to double the capacity: the builder at the table of the meeting room (cast entry buyer-m, aged hero). Left out where chapters 5, 6, 12, 16, 20 are not built (the real table cannot load the save); `--force-table` writes it anyway for a scratch copy.
  if (L.chapters && [5, 6, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21].every(k => L.chapters.chapterOf(k, 6) && L.chapters.chapterOf(k, 6).status === 'built')) { const st = openCh(life(97, { bg: 'middle', tpl: 'm2', gender: 'n' }, 16), 21); capital(st, 9000000);
    put('meet_cy', table(st, 'c21_boom_double'), 'meet-room: "הצעה להכפיל קיבולת" in chapter 21 (the builder, the aged hero)'); }
  // 4. Lisbon: the written offer for a life that flew there (variant `saw`), one life per form of the player (the aged model of that form)
  for (const g of ['m', 'f', 'n']) {
    const st = openCh(life(80 + ['m', 'f', 'n'].indexOf(g), { bg: 'middle', tpl: 'm1', gender: g }, 16), 3); capital(st, 2000000);
    st.story.flags.saw_lisbon = st.month - 3; st.story.chose.c3_lisbon_offer = 'fly'; put('lisbon_' + g, table(st, 'c3_lisbon_after', 'saw', ['c3_lisbon_offer', 'fly']), 'lisbon-street: "ההצעה מליסבון, בכתב" (saw), the player ' + g);
  }
  // 5. a life on rules 4 with the same café card on the table: never a picture
  { const st = withJob('service', { bg: 'middle', tpl: 'm1', gender: 'f', rules: 4 }, 14, 40, 'f', ['c2_team_trial']);
    table(st, 'c2_team_trial'); out.rules4_cafe = pack(st, 'rules 4: "חודש ניסיון" on the table — the plain card', { env: null, view: viewOf(st) }); }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(JSON.stringify(saves()));
