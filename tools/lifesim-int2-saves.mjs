// מסלול חיים — [life-int2] saved games for tests/lifesim_int2_e2e.py: lives made through the real engine and brought to a story
// card that happens in one of the four work / Lisbon places (content/story_places_work.js), each serialized exactly as the
// game saves it. Same method as tools/lifesim-int-saves.mjs: a steady life on the board clock, the card put on the table the
// way the story's own tests do it (state.story.current); a flag is set by hand only where the card needs it (the person's form is found
// among seeds, never set), and every state is checked healthy (problems() empty).
//   node tools/lifesim-int2-saves.mjs            → JSON on stdout: { name: {text, note, env, …} }
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import { storyPlace } from '../js/lifesim/story_place.js';
import { WORK_CAST } from '../js/lifesim/content/story_places_work.js';
import { capital } from './lifesim-pilot.mjs';
import * as PT from '../js/lifesim/sim/partnership.js';
import * as W from '../tests/lib/lifesim_world.mjs';
import { startChapter6 } from '../tests/lib/lifesim_ch6_seam.mjs';
import * as SF from '../js/lifesim/sim/staff.js';
import * as BR from '../js/lifesim/sim/branch.js';
import { life as chLife } from './lifesim-chapters.mjs';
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
/** One life played in the real order by the chapters bot until chapter 16 is open; the state (serialized) one month after each chapter in `want` opened. The first (seed, background) that gets there. */
let PLAYED = null, OPENED = {}, WHICH = null;
function playedSnapshots(want) {
  if (PLAYED) return PLAYED;
  for (let seed = 1; seed <= 80; seed++) for (const bg of ['rich', 'middle']) {
    const snap = {}, opened = {};
    chLife(seed, bg, 'mixed', 720, 'cautious', { stop: (st) => { const o = st.world.opened; for (const n of want) if (snap[n] == null && o[n] != null && st.month >= o[n] + 1) { snap[n] = L.storage.serialize(st); opened[n] = o[n]; } if (snap.end == null && st.world.end) { snap.end = L.storage.serialize(st); opened.end = st.month; } return want.every((n) => snap[n] != null) && snap.end != null; } });      // [ch22] 'end': the state in the month the life ended (the summary)
    if (want.every((n) => snap[n] != null) && snap.end != null) { OPENED = opened; WHICH = { seed, bg }; return (PLAYED = snap); }
  }
  throw new Error('int2-saves: no played life reached chapter ' + Math.max(...want));
}
export function saves() {
  const out = {};
  const put = (name, st, note, extra = {}) => { const v = viewOf(st); if (!v) throw new Error('int2-saves: ' + name + ' has no place'); out[name] = pack(st, note, { env: v.place.env, cast: v.cast[0].g, person: v.cast[0].name, hero: st.person.gender, aged: !!v.place.aged, dress: v.place.variant || null, model: v.cast[0].model || (WORK_CAST[v.place.env] && WORK_CAST[v.place.env][v.cast[0].g]) || null, ...extra }); };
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
  // 3c. [ch7] [ch8] [ch10] [ch11] [ch12] [ch13] [ch14] [ch15] [ch16] [ch17] [ch18] [ch19] [ch20] [ch21] [ch22] the late chapters on the REAL chapter table: one life PLAYED by the chapters bot (tools/lifesim-chapters.mjs, real order 4 → 22, nothing opened by hand),
  //     snapshotted in the first month after each chapter opened; the card goes on the table of that snapshot. `problems()` accepts them because the life really opened every chapter before.
  //     The month each chapter opened in that life (the pacing signal) is in the note of its card.
  { const snap = playedSnapshots([7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]), at = (n) => L.storage.parse(snap[n]).state, mo = (n) => ' · chapter ' + n + ' opened in month ' + OPENED[n];
    put('home_viewing', table(at(7), 'c7_open_house'), 'home-new, dressed as a viewing: "בית פתוח" in chapter 7 (the agent; a life that played chapters 4–6)');
    put('meet_video', table(at(8), 'c8_video_call'), 'meet-room: "שיחה בווידאו" in chapter 8 (the client abroad; a life that played chapters 4–7)');
    put('meet_supplier', table(at(10), 'c10_first_call'), 'meet-room: "שיחה עם הספק" in chapter 10 (the supplier, the aged hero; a life that played chapters 4–9)');
    put('meet_bank', table(at(11), 'c11_bank_calls'), 'meet-room: the bank adviser calls in chapter 11 (a life that played chapters 4–10)');
    put('meet_consultant', table(at(12), 'c12_consultant'), 'meet-room: "יועצת שמכירה את המסדרונות" in chapter 12 (the local consultant, the aged hero)');
    put('office_form', table(at(12), 'c12_form'), 'office-open: "הטופס הראשון, בגרמנית" in chapter 12 (the accountant, the aged hero)');
    put('meet_inspector', table(at(12), 'c12_visit', null, ['c12_competitor_note', 'ignore']), 'meet-room: "מבקר בלי הודעה" in chapter 12 (the inspector, the aged hero)');
    put('meet_fx', table(at(13), 'c13_buyer_pays'), 'meet-room: "הקונה מלונדון" in chapter 13 (the UK buyer, the aged hero; a life that played chapters 4–12)');
    put('meet_fr', table(at(14), 'c14_owner_offer'), 'meet-room: "נציג של בעל מותג" in chapter 14 (the brand owner, the aged hero; a life that played chapters 4–13)');
    put('meet_sc', table(at(15), 'c15_investor_pitch'), 'meet-room: "משקיע בשוק גדול" in chapter 15 (the investor, the aged hero; a life that played chapters 4–14)');
    put('meet_cm', table(at(16), 'c16_broker'), 'meet-room: "מתווכת עם מבנה בקנדה" in chapter 16 (the broker, the aged hero; a life that played chapters 4–15)');
    put('meet_vo', table(at(17), 'c17_manager_reprice'), 'meet-room: "המנהל המקומי" in chapter 17 (the branch manager in Brazil, the aged hero; a life that played chapters 4–16)' + mo(17));
    put('meet_ql', table(at(18), 'c18_supplier_five_years'), 'meet-room: "הספק מבקש חמש שנים" in chapter 18 (the long-term supplier, the aged hero; a life that played chapters 4–17)' + mo(18));
    put('meet_hd', table(at(19), 'c19_accountant_hub'), 'meet-room: "רואה החשבון מציע מבנה" in chapter 19 (the accountant, the aged hero; a life that played chapters 4–18)' + mo(19));
    put('meet_rm', table(at(20), 'c20_bangalore_pitch'), 'meet-room: "הצעה מסוכנות בבנגלור" in chapter 20 (the agency\'s representative, the aged hero; a life that played chapters 4–19)' + mo(20));
    put('meet_cy', table(at(21), 'c21_boom_double'), 'meet-room: "הצעה להכפיל קיבולת" in chapter 21 (the builder, the aged hero; a life that played chapters 4–20)' + mo(21));
    put('meet_ch22', table(at(22), 'c22_young_asks'), 'meet-room: "מישהי שואלת איך מתחילים" in chapter 22 (the young person, the aged hero; a life that played chapters 4–21)' + mo(22));
    { const en = L.storage.parse(snap.end).state; out.life_end = pack(en, 'the life summary of the played life: chapters 4–22 in the real order, ended in month ' + OPENED.end + ' (the end screen; seed ' + WHICH.seed + ', ' + WHICH.bg + ')', { ended: true }); } }      // [ch22]
  // 4. Lisbon: the written offer for a life that flew there (variant `saw`), one life per form of the player (the aged model of that form)
  for (const g of ['m', 'f', 'n']) {
    const st = openCh(life(80 + ['m', 'f', 'n'].indexOf(g), { bg: 'middle', tpl: 'm1', gender: g }, 16), 3); capital(st, 2000000);
    st.story.flags.saw_lisbon = st.month - 3; st.story.chose.c3_lisbon_offer = 'fly'; put('lisbon_' + g, table(st, 'c3_lisbon_after', 'saw', ['c3_lisbon_offer', 'fly']), 'lisbon-street: "ההצעה מליסבון, בכתב" (saw), the player ' + g);
  }
  // 6. [ch6] the second branch: the same café, dressed as the new place; one life, three cards (the rival across the street, the manager alone, the regular)
  { const st = W.employed(7, { bg: 'middle', months: 3, cash: 16000000 }); startChapter6(st); SF.openStall(st); SF.hire(st, 'f'); BR.act(st, 'open', 'near', 'even'); BR.act(st, 'mgr', 'f'); G.advance(st, 30 * 9);
    const s1 = L.storage.parse(L.storage.serialize(st)).state, s2 = L.storage.parse(L.storage.serialize(st)).state, s3 = L.storage.parse(L.storage.serialize(st)).state;
    put('branch_rival', table(s1, 'c6_rival'), 'work-cafe, dressed as the second branch: "מישהו פתח מולך" with the rival across the street');
    put('branch_manager', table(s2, 'c6_manager_alone', 'f'), 'work-cafe, the second branch: the manager decides alone');
    put('branch_regular', table(s3, 'c6_regular_branch'), 'work-cafe, the second branch: the regular customer comes to the new place'); }
  // 5. a life on rules 4 with the same café card on the table: never a picture
  { const st = withJob('service', { bg: 'middle', tpl: 'm1', gender: 'f', rules: 4 }, 14, 40, 'f', ['c2_team_trial']);
    table(st, 'c2_team_trial'); out.rules4_cafe = pack(st, 'rules 4: "חודש ניסיון" on the table — the plain card', { env: null, view: viewOf(st) }); }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(JSON.stringify(saves()));
