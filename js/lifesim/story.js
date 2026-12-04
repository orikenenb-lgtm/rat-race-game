// מסלול חיים — the story engine (team 7: T7-01 engine, T7-02 people, T7-03 the central opportunity). Pure: no DOM, no clock,
// no storage, no Math.random. Content is data in ./content/people.js and ./content/events/*.js; this file is the only logic.
//
// CONTRACT with the simulation: docs/life-sim/CONTRACT-story.md (branch work/life-a, v1). Two layers:
//   step(state, input) → { events, effects }     the engine. It changes ONLY state.story and reads no random stream:
//     input.u        {card, followUp, variant, delay}  four numbers in [0,1) supplied by the caller
//     input.answer   {id, choice} | null    the player's answer to the card on the table (state.story.current)
//     input.form     'm' | 'f' | 'n'        Hebrew form for the player (default: state.person.gender; 'n' = neutral wording, lang.js)
//     input.freeBlocks  integer | undefined when given, a choice that needs more time blocks than this is refused
//     input.people   true | <person id> | null   the player gave a time block to people this month (ctx.plan.people)
//     effects (for the simulation to apply — the engine never touches cash, the ledger, time or energy):
//       {type:'pay'|'receive', tag, memo, amount (agorot > 0), account 'X:story:<sub>' | 'I:story:<sub>', src}
//       {type:'time', blocks (> 0 = blocks used), label, src} · {type:'energy', delta, label, src}
//       {type:'asset', op:'open'|'yield'|'close', id, name, amount | value | back, stake, tag, memo, src} — a share in a
//         partnership (the stand): opened, its season settled, or sold. The simulation books it as a real asset (ctx.asset).
//     events (for the UI and the log): {type:'card'|'waiting'|'answered'|'refused'|'withdrawn'|'turn'|'dropped'|'time-with', ...}; the last month's
//     list is also kept in state.story.last, because the simulation ignores the hook's return value.
//   hook(state, ctx)                              the thin adapter = hooks.story of tick(): maps ctx.rng to input.u, calls
//     step(), then sends the effects through ctx.pay / ctx.receive / ctx.spendBlocks / ctx.addEnergy / ctx.note.
//   Sub-accounts used: X:story:{social,leisure,home,study,lent,shop} · I:story:{extra,side,repaid}.
//   Money model: a loan to a friend is an expense when it is paid and income when it returns (no receivables); what is still
//   owed is remembered in state.story.lent. A share in the stand is NOT an expense any more: it is an asset of the
//   simulation (sim/business.js openStake / yieldStake / closeStake, reached through ctx.asset), and state.story.assets
//   only remembers that it exists. (A ctx without `asset` — contract v1 — still gets the old pay / receive entries.)
//   SIGNALS: step() reads state.signals (never writes it) — what the board and the scenes did — and turns each descriptor,
//   once, into memory (state.story.shop, flags) and a due card of content/events/shop_life.js (SIGNAL_CARDS).
//
// RANDOMNESS: the engine never reads or writes state.rng. The month's numbers come from the caller (the simulation draws
// exactly two from the stream `story` every month and derives the rest from the stream position). The cast, the stake and
// the opportunity are derived once from state.seed by a hash (seedU) — no stream is consumed, so creating the story at any
// month gives the same people.
//
// MEMORY (all under state.story): people{} (present, met, closeness, trust, memory[], left) · seen{} count{} chose{} (events
// that already happened and what was chosen) · pending[] (follow-ups, each naming the event and the choice that created it)
// · current (the card on the table) · flags{} · assets{} (a stake that was sold stays 'sold') · lent{} · opp (the central
// opportunity) · turns{} (character developments that already happened) · lastTag{} quietUntil (quiet periods).
import { mix32, hashStr } from './rng.js';
import { mulDiv, fmt } from './money.js';
import { pick as two, formOf } from './lang.js';
import { ECON } from './content/economy.js';
import { ROLES, NAMES, MENTOR_TITLES, TURNS } from './content/people.js';
import { EVENTS, OPPORTUNITIES, SIGNAL_EVENTS, SIGNAL_CARDS, ASSET_NAMES, LATER_EVENTS } from './content/events/index.js';
import { LATER_RULES, LATER_ROLES, LATER_TURNS } from './content/people_later.js';
import { livingTable } from './sim/credit.js';
import { CH5_EVENTS } from './content/events/ch5_all.js';       // [ch5]
import { CH5_RULES, CH5_ROLES } from './content/people_ch5.js';       // [ch5]
import { storyValue as staffValue, storyAtom as staffAtom } from './sim/staff.js';       // [ch5]
import { CH6_EVENTS } from './content/events/ch6_all.js';       // [ch6]
import { CH6_RULES, CH6_ROLES } from './content/people_ch6.js';       // [ch6]
import { storyValue as branchValue, storyAtom as branchAtom } from './sim/branch.js';       // [ch6]
import { opened as xpOpened, currentOffer as xpOffer } from './sim/export.js';      // [ch8]
import { opened as spOpened, currentOffer as spOffer, stockMonthsBp as spCover, openDefect as spDefect, stateOf as spState } from './sim/supply.js';      // [ch10]
import { stateOf as rcState, view as rcView } from './sim/recession.js';      // [ch11]
import { stateOf as lcState, view as lcView } from './sim/licence.js';      // [ch12]
import { stateOf as fxState, exposure as fxExp, moved as fxMoved } from './sim/fx.js';      // [ch13]
import { activeBusiness as fxBiz } from './sim/business.js';      // [ch13]
import { usdAt as usdAtS } from './sim/franchise.js';      // [ch15]
import { stateOf as scState, view as scView, lessonRun as scRunN } from './sim/scale.js';      // [ch15]
import { stateOf as cmState, currentOffer as cmOffer, propOf as cmProp, view as cmView } from './sim/commercial.js';      // [ch16]
import { stateOf as qlState, view as qlView, lessonRun as qlRunN } from './sim/quality.js';      // [ch18]
import { stateOf as hdState, view as hdView } from './sim/holding.js';      // [ch19]
import { stateOf as cyState, view as cyView } from './sim/cycle.js';      // [ch21]
import { stateOf as lgState, view as lgView, lessonRun as lgRunN } from './sim/legacy22.js';      // [ch22]
import { stateOf as rmState, view as rmView, lessonRun as rmRunN, festSoon as rmFest } from './sim/remote.js';      // [ch20]
import { stateOf as voState, view as voView, lessonRun as voRunN, rateAt as voRateAt } from './sim/volatile.js';      // [ch17]
import { stateOf as frState, currentOffer as frOffer, currentOp as frOp, view as frView } from './sim/franchise.js';      // [ch14]
import { famOf, kidAge, activePolicy, activeSupport, planParts, inGap } from './sim/family.js';      // [ch9]

export const STORY_V = 1;
export const CARD_BP = 4000;       // chance that a free month draws a base card at all (the rest are quiet months)
export const HARD_GAP = 2;         // months after a hard card in which no new hard base card is drawn
export const DROP_GRACE = 2;       // a follow-up whose conditions do not hold waits this long, then is dropped
/** A number in [0,1) that depends only on the game seed and a tag (no stream is consumed). */
export const seedU = (seed, tag) => mix32((seed >>> 0) ^ mix32(hashStr('story:' + tag))) / 4294967296;

const BY_ID = Object.freeze(Object.fromEntries([...EVENTS, ...SIGNAL_EVENTS, ...LATER_EVENTS, ...CH5_EVENTS, ...CH6_EVENTS].map((e) => [e.id, e])));
// THE LATER CHAPTERS (content/events/ch2_*.js, ch3_*.js, dream.js · content/people_later.js) exist only for a life on
// rules >= LATER_RULES. An older life keeps its pool, its cast, its turns and therefore every draw, byte for byte.
const ALL_EVENTS = Object.freeze([...EVENTS, ...LATER_EVENTS, ...CH5_EVENTS, ...CH6_EVENTS]), ALL_TURNS = Object.freeze([...TURNS, ...LATER_TURNS]);
export const laterOn = (st) => (st.rules | 0) >= LATER_RULES;
const poolOf = (st) => (laterOn(st) ? ALL_EVENTS : EVENTS), turnsOf = (st) => (laterOn(st) ? ALL_TURNS : TURNS);
/** The people of the later chapters join an existing cast without a draw: a `mirror` role is the other parent of the life. */
function castLater(S) {
  for (const role of LATER_ROLES) {
    if (S.people[role.id]) continue;
    const g = S.people[role.mirror].g === 'm' ? 'f' : 'm';
    S.people[role.id] = { id: role.id, name: two(role.call, g), g, present: true, met: role.met, closeness: role.closeness, trust: role.trust, memory: [], left: null };
  }
}
/** [ch5] The people of chapter 5 join an existing cast once the chapter is open (rules ≥ 6): a name that is a hash of the seed and the role, never one that is taken. */
function castCh5(st, S) {
  if ((st.rules | 0) < CH5_RULES || !st.world || !st.world.opened || st.world.opened[5] == null) return;
  for (const role of CH5_ROLES) {
    if (S.people[role.id]) continue;
    const taken = new Set(Object.values(S.people).map((p) => p.name)), pool = NAMES.filter((n) => !taken.has(n));
    S.people[role.id] = { id: role.id, name: pool[Math.floor(seedU(st.seed, 'cast5:' + role.id) * pool.length)], g: role.g, present: true, met: role.met, closeness: role.closeness, trust: role.trust, memory: [], left: null };
  }
}
/** [ch6] The people of chapter 6 join an existing cast once the chapter is open (rules ≥ 6), by a hash of the seed and the role. */
function castCh6(st, S) {
  if ((st.rules | 0) < CH6_RULES || !st.world || !st.world.opened || st.world.opened[6] == null) return;
  for (const role of CH6_ROLES) {
    if (S.people[role.id]) continue;
    const taken = new Set(Object.values(S.people).map((p) => p.name)), pool = NAMES.filter((n) => !taken.has(n));
    S.people[role.id] = { id: role.id, name: pool[Math.floor(seedU(st.seed, 'cast6:' + role.id) * pool.length)], g: role.g, present: true, met: role.met, closeness: role.closeness, trust: role.trust, memory: [], left: null };
  }
}
export const eventById = (id) => BY_ID[id] || null;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const AG = 100;

/* ---------------------------------------------------------------- creation */
/** Create state.story (idempotent). opts.opp forces the central opportunity (tests, a future "choose" screen). */
export function init(st, opts = {}) {
  if (st.story && st.story.v === STORY_V) return st.story;
  let k = 0; const r = () => seedU(st.seed, 'cast:' + (k++));
  const pool = NAMES.slice(); const names = [];
  for (let i = 0; i < 8; i++) names.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const people = {};
  ROLES.forEach((role, i) => {
    const g = r() < 0.5 ? 'm' : 'f';
    people[role.id] = { id: role.id, name: role.id === 'family' ? (g === 'm' ? 'אבא' : 'אמא') : names[i], g,
      present: role.id !== 'employer', met: role.met, closeness: role.closeness, trust: role.trust, memory: [], left: null };
  });
  const conn = (st.person && st.person.connections) || [];
  people.mentor.title = (MENTOR_TITLES.find((t) => conn.includes(t.conn)) || MENTOR_TITLES[MENTOR_TITLES.length - 1]).id;
  const stake = (6000 + 500 * Math.floor(r() * 7)) * AG;                                            // ₪6,000–9,000
  const fee = (4800 + 200 * Math.floor(r() * 9)) * AG;                                              // ₪4,800–6,400
  const fit = OPPORTUNITIES.filter((o) => o.fit.some((c) => test(c, st, null, {})));
  const list = fit.length ? fit : OPPORTUNITIES.filter((o) => o.fallback);
  const rolled = list[Math.floor(r() * list.length)].id;
  const oppId = OPPORTUNITIES.some((o) => o.id === opts.opp) ? opts.opp : rolled;
  st.story = { v: STORY_V, people, spare: names.slice(6), employers: 0, jobKey: null,
    seen: {}, count: {}, chose: {}, pending: [], current: null, flags: {}, turns: {}, lastTag: {}, quietUntil: 0, lastTime: {},
    assets: {}, lent: {}, vars: { stake, fee },
    opp: { id: oppId, rolled, started: null, ended: null, outcome: null, stage: 0 },
    sig: {}, shop: null,                        // what was already taken from state.signals · the shop the story is about
    history: [], months: 0, quiet: 0 };
  return st.story;
}

/* ---------------------------------------------------------------- the condition language (data → boolean, on state only) */
// the estimate of a month's outgo behind `cashMonths`. A life on rules ≥ 5 reads the table bills day really charges
// (credit.livingTable: a room in a shared flat costs more than ECON.living.room says); an older life keeps its estimate.
const outgoOf = (st) => { const h = st.household, table = (st.rules | 0) >= 5 ? livingTable(st) : ECON.living[h.housing.kind === 'own' ? 'rent' : h.housing.kind]; return h.housing.cost + table[h.lifestyle] * AG + (h.obligation ? h.obligation.amount : 0); };
const memCount = (p, tag) => p.memory.reduce((n, x) => n + (x.tag === tag ? 1 : 0), 0);
/** '@shop' = a shop the player runs right now (sim/business.js); any other id = a share the story itself opened. */
const shopActive = (st) => Array.isArray(st.assets) && st.assets.some((a) => a && a.kind === 'business' && a.status === 'active');
const assetActive = (st, S, id) => {
  if (id === '@shop') return shopActive(st);
  if (Array.isArray(st.assets)) { const a = st.assets.find((x) => x && x.id === id); if (a && (a.status === 'sold' || a.status === 'closed')) return false; }
  return !!S.assets[id] && S.assets[id].status === 'active';
};
/** chapter 4 conditions: ptn:active · ptn:written · ptn:open (a proposal waits) · ptn:ended · ptn:shop · ptn:venture · ptn:dispute · ptn:ending */
const ptnOf = (st) => (Array.isArray(st.contracts) ? st.contracts.find((c) => c && c.kind === 'partnership' && c.pt && c.status === 'active') || null : null);
const ptnTest = (st, a) => { const c = ptnOf(st), all = Array.isArray(st.contracts) ? st.contracts.filter((x) => x && x.kind === 'partnership' && x.pt) : [];
  switch (a) { case 'active': return !!c; case 'written': return !!c && c.pt.written; case 'open': return all.some((x) => x.status === 'proposed'); case 'ended': return all.some((x) => x.status === 'ended' || x.status === 'breached');
    case 'shop': return !!c && c.pt.mode === 'shop'; case 'venture': return !!c && c.pt.mode === 'venture'; case 'dispute': return !!c && !!c.pt.dispute; case 'ending': return !!c && !!c.ending; default: throw new Error('story: unknown ptn condition ' + a); } };
/** [ch7] chapter 7 conditions: hom:own · hom:listed · hom:viewed (a viewing happened) · hom:decided · hom:rent (the decision is to keep renting) · hom:prime (a prime-linked mortgage) · hom:rise (the prime is 50 bp or more above the day it was signed)
 *  · hom:defect (a repair waits) · hom:refi (refinanced) · hom:fixed · hom:cpi. Numbers: homeMonths (months in the home). */
const homTest = (st, a) => { const w = st.world, p = w && Array.isArray(w.props) ? w.props.find((x) => x && x.home && x.status !== 'sold') || null : null, r = w && w.home ? w.home : null, l = p && p.loanId != null ? st.loans.find((x) => x.id === p.loanId) : null;
  switch (a) { case 'own': return !!p; case 'listed': return !!p && p.status === 'listed'; case 'viewed': return !!r && r.n > 1; case 'decided': return !!r && !!r.decision; case 'rent': return !!r && !!r.decision && r.decision.choice === 'rent' && !p;
    case 'prime': return !!l && l.track === 'prime'; case 'fixed': return !!l && l.track === 'fixed'; case 'cpi': return !!l && l.track === 'cpi'; case 'rise': return !!l && l.track === 'prime' && st.macro.primeBp >= p.h.primeAt + 50;
    case 'defect': return !!p && !!p.request; case 'refi': return !!p && p.h.refi >= 1; case 'loan': return !!l; default: throw new Error('story: unknown hom condition ' + a); } };
/** [ch12] chapter 12 conditions: lic:none (no application and no licence) · lic:wait (an application at the authority) · lic:failed (an inspection that did not pass) · lic:granted (a licence) · lic:fit (any fit-out) · lic:nofit · lic:full (the full fit-out) · lic:basic (the basic one)
 *  · lic:cons (a local consultant was used) · lic:cert (a certificate in force) · lic:nocert · lic:sell (selling in Germany now) · lic:nosell · lic:risky (selling with no licence or without the full fit-out) · lic:fined (at least one fine) · lic:pend (a fine waiting to be corrected)
 *  · lic:stopped (a stop) · lic:fixed (a fine was corrected in time) · lic:export (an export order of chapter 8 is on its way). Number: licSales (months of selling). */
const lcTest = (st, a) => { const r = lcState(st); if (!r) return false; const v = lcView(st);
  switch (a) { case 'none': return v.stage === 'none'; case 'wait': return v.stage === 'wait'; case 'failed': return v.stage === 'failed'; case 'granted': return v.stage === 'granted'; case 'fit': return r.fit !== 'none'; case 'nofit': return r.fit === 'none'; case 'full': return r.fit === 'full'; case 'basic': return r.fit === 'basic';
    case 'cons': return r.cons; case 'cert': return v.cert.valid; case 'nocert': return !v.cert.valid; case 'sell': return r.op && r.stop === 0; case 'nosell': return !r.op; case 'risky': return r.op && (!r.licence || r.fit !== 'full'); case 'fined': return r.fines > 0; case 'pend': return r.pend != null;
    case 'stopped': return r.stop > 0; case 'fixed': return r.fixes > 0; case 'export': return Array.isArray(st.contracts) && st.contracts.some((c) => c && c.kind === 'export' && c.ex && c.ex.stage === 'prod');
    default: throw new Error('story: unknown lic condition ' + a); } };
/** [ch11] chapter 11 conditions: rec:soon (the downturn has not started: the window to prepare) · rec:down · rec:after · rec:first (its first month) · rec:line (a committed line) · rec:noline · rec:shop (a shop with a worker) · rec:staff (a decision about the worker was made)
 *  · rec:laid (the job was among those that closed) · rec:kept (the layoff draw was made and the job stayed) · rec:search (looking for the next job) · rec:asked (a request to wait was made) · rec:yes / rec:half / rec:refused (an answer of that kind came) · rec:owed (something deferred is still to be paid back) · rec:renter (rent a home)
 *  · rec:tight (the bank is tight) · rec:strain (an unpaid bill, or the overdraft is over half used). Number: recMonth (months into the downturn, 0 before). */
const rcTest = (st, a) => { const r = rcState(st); if (!r) return false; const v = rcView(st), ph = v.phase;
  switch (a) { case 'soon': return ph === 'soon'; case 'down': return ph === 'down'; case 'after': return ph === 'after'; case 'first': return ph === 'down' && v.monthIn <= 1; case 'line': return !!v.line; case 'noline': return !v.line;
    case 'shop': return !!v.staff; case 'staff': return !!r.staff; case 'laid': return !!r.lay && r.lay.hit; case 'kept': return !!r.lay && !r.lay.hit; case 'search': return !!v.lay && v.lay.searching; case 'asked': return Object.keys(r.ren).length > 0; case 'yes': return Object.values(r.ren).some((e) => e.tier === 'full'); case 'half': return Object.values(r.ren).some((e) => e.tier === 'half'); case 'refused': return Object.values(r.ren).some((e) => e.tier === 'no'); case 'owed': return r.owed > 0;
    case 'renter': return st.household.housing.kind === 'rent'; case 'tight': return v.tight; case 'strain': return st.arrears.balance > 0 || (st.overdraft.limit > 0 && st.overdraft.balance * 2 > st.overdraft.limit);
    default: throw new Error('story: unknown rec condition ' + a); } };
/** [ch15] chapter 15 conditions: sc:arm (an arm in the United States runs) · sc:noarm · sc:loan (a bank loan) · sc:noloan · sc:inv (an investor holds a share) · sc:invoffer (an investor's offer is on the table) · sc:dist (a distributor) · sc:nodist · sc:claim (a legal claim waits for an answer)
 *  · sc:fought (a claim is being fought) · sc:breach (the bank's last test failed) · sc:legal (a legal reserve is being built) · sc:nolegal · sc:lv2 / sc:lv3 (the second / third size) · sc:drop / sc:rise (the dollar moved 3 % or more over the last two months) · sc:call (the bank called a loan)
 *  · sc:ratchet (an investor's milestone was missed) · sc:sold · sc:mile (the investor's milestone is within two months) · sc:paid (money from the arm reached the account). Number: scRun (months in a row toward the chapter's lesson). */
const scTest = (st, a) => { const w = scState(st); if (!w) return false; const v = scView(st), has = (t) => w.hist.some((h) => h[1] === t);
  switch (a) { case 'arm': return w.lv > 0 && !w.sold; case 'noarm': return w.lv === 0 && !w.sold; case 'loan': return !!w.loan; case 'noloan': return !w.loan; case 'inv': return !!w.inv; case 'invoffer': return !!v.invOffer && !w.inv && w.lv < 3 && !w.sold; case 'dist': return !!w.dist; case 'nodist': return !w.dist && w.lv > 0;
    case 'claim': return !!w.claim && !w.claim.mode; case 'fought': return !!w.claim && w.claim.mode === 'fight'; case 'breach': return !!w.loan && w.loan.br > 0; case 'legal': return w.lg.bp > 0 || w.lg.bal > 0; case 'nolegal': return w.lg.bp === 0 && w.lg.bal === 0; case 'lv2': return w.lv >= 2; case 'lv3': return w.lv >= 3;
    case 'drop': return w.rate0 > 0 && scMoved(st) < -300; case 'rise': return w.rate0 > 0 && scMoved(st) > 300; case 'call': return has('call'); case 'ratchet': return has('ratchet'); case 'sold': return w.sold; case 'mile': return !!w.inv && w.inv.met == null && w.inv.m0 + 12 - w.am <= 2; case 'paid': return w.paidM >= st.month - 1;
    default: throw new Error('story: unknown sc condition ' + a); } };
/** [ch18] chapter 18 conditions: ql:branch (the line runs) · ql:noline · ql:closed · ql:lt (a long-term contract runs) · ql:nolt · ql:spot (buying from cheap suppliers) · ql:ending (a contract has two months or fewer left) · ql:onboard (the first months of a contract) · ql:inv (quality control runs) · ql:noinv · ql:matured (it has taken effect)
 *  · ql:bad (last month's defects reaching customers were 6 % or more) · ql:clean (3 % or less) · ql:late (a delivery was late last month) · ql:short (a month below the commitment, with a penalty) · ql:dip (a demand dip is running) · ql:high (the reputation is 65 or more of 100) · ql:low (below 40) · ql:rising · ql:falling · ql:ret (the returns of last month cost 2 % of sales or more) · ql:yenup / ql:yendown (the yen stands 8 % above / below where it stood when the line opened). Number: qlRun (months in a row toward the chapter's lesson). */
const qlTest = (st, a) => { const w = qlState(st); if (!w) return false; const v = qlView(st), l = v.last;
  switch (a) { case 'branch': return v.live; case 'noline': return !v.live && !v.closed; case 'closed': return v.closed; case 'lt': return !!w.ct; case 'nolt': return v.live && !w.ct; case 'spot': return v.live && !w.ct; case 'ending': return !!w.ct && w.ct.term - w.ct.k <= 2; case 'onboard': return !!v.ct && v.ct.onboard;
    case 'inv': return !!w.inv; case 'noinv': return v.live && !w.inv; case 'matured': return !!v.inv && v.inv.matured; case 'bad': return !!l && l.d >= 600; case 'clean': return !!l && l.d <= 300; case 'late': return !!l && l.late; case 'short': return !!l && l.short; case 'dip': return v.dip;
    case 'high': return w.rep >= 6500; case 'low': return w.rep < 4000; case 'rising': return !!l && l.dRep > 0; case 'falling': return !!l && l.dRep < 0; case 'ret': return !!l && l.R > 0 && l.ret * 50 >= l.R; case 'yenup': return v.rate * 100 >= v.rate0 * 108; case 'yendown': return v.rate * 100 <= v.rate0 * 92;
    default: throw new Error('story: unknown ql condition ' + a); } };
/** [ch19] chapter 19 conditions: hd:none (no holding yet) · hd:on (it runs) · hd:closed · hd:sub (a branch runs) · hd:nosub (the holding runs with no branch) · hd:eu | hd:uk | hd:br (that branch runs) · hd:nobr (the holding runs, Brazil does not) · hd:low (an entity is under its buffer) · hd:idle (more idle cash than the goal allows)
 *  · hd:trapped (money is stuck in Brazil) · hd:frozen (the group's transfers are frozen) · hd:central (one pool holds 70 % or more of the group's cash) · hd:loan (an intercompany loan is open) · hd:line (credit line) · hd:dep (deposits) · hd:profit | hd:loss (last month's result) · hd:cash (the group holds a month of costs or more) · hd:owed (an unpaid bill) */
/** [ch21] chapter 21 conditions: cy:none (no line yet) · cy:on (it runs) · cy:closed · cy:boom (the last three months asked for 115 % of a normal month or more) · cy:down (they asked for under 90 %) · cy:quiet (the capacity sold under 70 % last month) · cy:full (the capacity sold out last month)
 *  · cy:fund (the reserve holds money) · cy:rule (the reserve is at its rule) · cy:norule · cy:fixed (a lease or staff) · cy:var (both costs by use) · cy:big (capacity above the start) · cy:contract (a forward sale is open) · cy:free (some of the fund is out of its lock) · cy:loss | cy:profit (last month) · cy:owed (an unpaid bill last month) · cy:phase (a down-phase is running) · cy:past (a whole down-phase was lived through) */
const cyTest = (st, a) => { const w = cyState(st); if (!w) return false; const v = cyView(st), l = v.last, on = v.live, p = v.past, a3 = p.length ? p.slice(-3).reduce((s, x) => s + x.d, 0) / Math.min(3, p.length) : 10000;
  switch (a) { case 'none': return !on && !v.closed; case 'on': return on; case 'closed': return v.closed; case 'boom': return on && p.length >= 3 && a3 >= 11500; case 'down': return on && p.length >= 3 && a3 < 9000; case 'quiet': return on && !!l && l.sold < 7000; case 'full': return on && !!l && l.sold >= 9990;
    case 'fund': return on && v.fund.value > 0; case 'rule': return on && v.fund.ok; case 'norule': return on && !v.fund.ok; case 'fixed': return on && (v.prem === 'lease' || v.lab === 'staff'); case 'var': return on && v.prem === 'use' && v.lab === 'contr'; case 'big': return on && v.steps > v.start;
    case 'contract': return on && !!v.contract; case 'free': return on && v.fund.free > 0; case 'loss': return !!l && l.res < 0; case 'profit': return !!l && l.res > 0; case 'owed': return !!l && l.missed; case 'phase': return on && v.phase.phase > 0; case 'past': return v.phase.downs > 0; case 'young': return on && v.am < 14;
    default: throw new Error('story: unknown cy condition ' + a); } };
const hdTest = (st, a) => { const w = hdState(st); if (!w) return false; const v = hdView(st), l = v.last, on = v.live, br = v.ents.find((e) => e.id === 'br');
  switch (a) { case 'none': return !on && !v.closed; case 'on': return on; case 'closed': return v.closed; case 'sub': return on && v.ents.some((e) => e.id !== 'sg' && e.open); case 'nosub': return on && !v.ents.some((e) => e.id !== 'sg' && e.open);
    case 'eu': case 'uk': case 'br': return on && v.ents.find((e) => e.id === a).open; case 'nobr': return on && !br.open; case 'low': return on && v.ents.some((e) => e.open && e.below); case 'idle': return !!l && !l.idleOk; case 'trapped': return on && br.open && br.cash > 0 && v.limit !== 'normal';
    case 'frozen': return v.frozen; case 'central': return on && v.poolBp >= 7000 && v.total > 0; case 'loan': return v.loans.length > 0; case 'line': return on && v.mode === 'line'; case 'dep': return on && v.mode === 'dep'; case 'profit': return !!l && l.op > 0; case 'loss': return !!l && l.op < 0;
    case 'cash': return on && v.total >= v.cost; case 'owed': return on && v.ents.some((e) => e.owed > 0);
    default: throw new Error('story: unknown hd condition ' + a); } };
/** [ch20] chapter 20 conditions: rm:desk (the team runs) · rm:nodesk · rm:closed · rm:ag (through an agency) · rm:di (direct) · rm:team (two or more) · rm:big (three or more) · rm:docs (a playbook is in force) · rm:nodocs (the desk runs with none written) · rm:wide / rm:narrow (the overlap)
 *  · rm:ask (the lead is about to be offered elsewhere: a few months before a possible departure, no raise yet) · rm:raised · rm:gone (the lead has left and the dip runs) · rm:fest (the festival week is next month) · rm:miss (a spec was understood another way last month) · rm:rework (rework was 25 % or more of the units last month) · rm:clean (10 % or less)
 *  · rm:busy (the team takes two blocks or more) · rm:loss (last month's result was below zero) · rm:profit · rm:rupeeup / rm:rupeedown (the rate moved 8 % since the opening). Number: rmRun (months in a row toward the chapter's lesson). */
/** [ch22] chapter 22 conditions: lg:ment (mentoring now) · lg:noment · lg:ment1 … lg:ment5 (her step is at least n) · lg:fund (a fund exists) · lg:nofund · lg:funded (twelve months ahead) · lg:plan (a grant plan) · lg:heirs / lg:noheirs (the plan for continuity)
 *  · lg:shop (a shop that ran long enough to hand on) · lg:noshop · lg:succ (it was handed on) · lg:nosucc · lg:dream (the dream's ending was recorded) · lg:nodream · lg:late (a month without a meeting last month) · lg:long (twelve months of mentoring). Number: lgRun. */
const lgTest = (st, a) => { const w = lgState(st); if (!w) return false; const v = lgView(st);
  switch (a) { case 'ment': return v.ment.on; case 'noment': return !v.ment.on; case 'ment1': case 'ment2': case 'ment3': case 'ment4': case 'ment5': return v.ment.stage >= Number(a.slice(4)); case 'fund': return v.daf.dep > 0; case 'nofund': return v.daf.dep === 0;
    case 'funded': return v.daf.funded; case 'plan': return !!v.daf.plan; case 'heirs': return !!v.heirs; case 'noheirs': return !v.heirs; case 'shop': return !!v.shop && !v.succ; case 'noshop': return !v.shop; case 'succ': return !!v.succ; case 'nosucc': return !v.succ;
    case 'dream': return !!v.dream; case 'nodream': return !v.dream; case 'late': return v.ment.on && v.ment.miss > 0 && v.ment.run === 0; case 'long': return v.ment.m >= 12;
    default: throw new Error('story: unknown lg condition ' + a); } };
const rmTest = (st, a) => { const w = rmState(st); if (!w) return false; const v = rmView(st), l = v.last;
  switch (a) { case 'desk': return v.live; case 'nodesk': return !v.live && !v.closed; case 'closed': return v.closed; case 'ag': return v.live && v.model === 'ag'; case 'di': return v.live && v.model === 'di'; case 'team': return v.live && v.crew >= 2; case 'big': return v.live && v.crew >= 3;
    case 'docs': return v.doc >= 1; case 'nodocs': return v.live && !v.docs[1]; case 'wide': return v.live && v.ov === 'wide'; case 'narrow': return v.live && v.ov === 'narrow';
    case 'ask': return v.live && !v.lead.raised && !v.lead.gone && v.am >= v.lead.at - 3 && v.am < v.lead.at; case 'raised': return v.live && v.lead.raised; case 'gone': return v.live && v.lead.dip; case 'fest': return rmFest(st);
    case 'miss': return !!l && l.fail; case 'rework': return !!l && l.prod > 0 && l.err >= 2500; case 'clean': return !!l && l.prod > 0 && l.err <= 1000; case 'busy': return v.live && v.blocks >= 2; case 'loss': return !!l && l.op < 0; case 'profit': return !!l && l.op > 0;
    case 'rupeeup': return v.rate * 100 >= v.rate0 * 108; case 'rupeedown': return v.rate * 100 <= v.rate0 * 92;
    default: throw new Error('story: unknown rm condition ' + a); } };
/** [ch17] chapter 17 conditions: vo:branch (the branch runs) · vo:nobranch · vo:sold · vo:freeze (transfers are frozen) · vo:tight (a tighter limit) · vo:notice (a freeze or a tighter limit is announced for next month) · vo:ctl (any of the three) · vo:hot (prices rose 1.5 % or more this month) · vo:calm (less than 1 %)
 *  · vo:drop (the real fell 3 % or more over two months) · vo:stale (the price list is 7 % or more below the index) · vo:ct (a contract with a local customer) · vo:noct · vo:stuck (plain reais in the branch worth a month of the household or more) · vo:dep (a deposit tied to the index) · vo:nodep
 *  · vo:sweep (a standing monthly transfer) · vo:usd (the supplier is paid by the dollar) · vo:parc (customers pay in instalments) · vo:sent (money was sent home at least once) · vo:real (last month's real profit was positive). Number: voRun (months in a row toward the chapter's lesson). */
const voTest = (st, a) => { const w = voState(st); if (!w) return false; const v = voView(st);
  switch (a) { case 'branch': return v.live; case 'nobranch': return !v.live && !v.sold; case 'sold': return v.sold; case 'freeze': return v.limit.state === 'freeze'; case 'tight': return v.limit.state === 'tight'; case 'notice': return !!v.limit.notice; case 'ctl': return v.limit.state !== 'normal' || !!v.limit.notice;
    case 'hot': return v.infl >= 150; case 'calm': return v.infl < 100; case 'drop': return voMoved(st) < -300; case 'stale': return v.live && v.rp < 9300; case 'ct': return !!w.ct; case 'noct': return v.live && !w.ct; case 'stuck': return w.cash > 0 && v.cash.ils >= v.unit;
    case 'dep': return !!w.dep; case 'nodep': return !w.dep; case 'sweep': return w.sweep > 0; case 'usd': return !!w.usd; case 'parc': return !!w.parc; case 'sent': return w.repT > 0; case 'real': return !!w.last && w.last.real > 0;
    default: throw new Error('story: unknown vo condition ' + a); } };
const voMoved = (st) => { const a = voRateAt(st, Math.max(0, st.month - 2)), b = voRateAt(st, st.month); return a > 0 ? Math.round((b - a) * 10000 / a) : 0; };
const scMoved = (st) => { const a = usdAtS(st, Math.max(0, st.month - 2)), b = usdAtS(st, st.month); return Math.round((b - a) * 10000 / a); };
/** [ch16] chapter 16 conditions: cm:offer (a broker's listing is on the table) · cm:prop (a commercial property is owned) · cm:noprop · cm:void (a unit stands empty) · cm:newt (a tenant asks for an empty unit) · cm:late (a tenant paid late last month) · cm:gone (a tenant went out of business in the last three months)
 *  · cm:ask (the big tenant asks for a cut) · cm:anchor (one tenant pays 60 % of the rent or more) · cm:spread (two or more tenants, none above 55 %) · cm:flat (a lease is not indexed) · cm:mgr / cm:nomgr (a property manager) · cm:checked (the tenants' references were checked)
 *  · cm:listed (the property is on sale) · cm:cad (the Canadian dollar moved 3 % or more in two months) · cm:rate (the prime is 100 bp or more above the cap rate's reference). Number: cmRun (months of the property). */
const cmTest = (st, a) => { const w = cmState(st); if (!w) return false; const v = cmView(st), p = v.prop;
  switch (a) { case 'offer': return !!cmOffer(st) && !p; case 'prop': return !!p; case 'noprop': return !p; case 'void': return !!p && p.voids.length > 0; case 'newt': return !!p && p.voids.some((x) => x.ready); case 'late': return w.lateM >= st.month - 1; case 'gone': return w.goneM >= st.month - 3;
    case 'ask': return !!p && !!p.ask; case 'anchor': return !!p && p.tenants.some((t) => t.shareBp >= 6000); case 'spread': return !!p && p.tenants.length >= 2 && p.tenants.every((t) => t.shareBp <= 5500); case 'flat': return !!p && p.tenants.some((t) => !t.idx);
    case 'mgr': return !!p && p.mgr; case 'nomgr': return !!p && !p.mgr; case 'checked': return !!p ? p.tenants.some((t) => t.known) : !!v.offer && v.offer.known; case 'listed': return !!p && !!p.sale; case 'cad': return Math.abs(v.moved) >= 300; case 'rate': return st.macro.primeBp >= 700;
    default: throw new Error('story: unknown cm condition ' + a); } };
/** [ch14] chapter 14 conditions: fr:offer (a brand owner's offer is on the table) · fr:unit (a unit runs under a brand) · fr:nounit · fr:open (its territory clause is open) · fr:prot · fr:hit (the owner opened another unit nearby) · fr:lean (the unit is kept to the minimum) · fr:full · fr:audit (an audit happened) · fr:fine (one was failed)
 *  · fr:renew (a renewal is offered) · fr:fin (the entry fee is still being paid to the owner) · fr:biz (a business exists to give as a concept) · fr:opoffer (an operator asks for the concept) · fr:op (an operator runs it) · fr:noop · fr:checked (the operator's references were checked) · fr:late (the operator was late last month)
 *  · fr:found (an audit of the operator found shortcuts) · fr:paid (money from the chapter reached the account). Number: frRun (months of the chapter's clock). */
const frTest = (st, a) => { const w = frState(st); if (!w) return false; const v = frView(st), u = v.unit, o = v.oper;
  switch (a) { case 'offer': return !!frOffer(st) && !u; case 'unit': return !!u; case 'nounit': return !u; case 'open': return !!u && u.terr === 'open'; case 'prot': return !!u && u.terr === 'prot'; case 'hit': return !!u && u.hit; case 'lean': return !!u && u.std === 'lean'; case 'full': return !!u && u.std === 'full';
    case 'audit': return w.aud.pass + w.aud.fail > 0; case 'fine': return w.aud.fail > 0; case 'renew': return !!u && !!u.ren; case 'fin': return !!u && u.fin > 0; case 'biz': return !!fxBiz(st); case 'opoffer': return !!frOp(st) && !o && !!fxBiz(st); case 'op': return !!o; case 'noop': return !o;
    case 'checked': return !!o ? o.known : w.chk === w.on; case 'late': return !!o && !!o.last && o.last.late; case 'found': return !!o && o.found > 0; case 'paid': return w.paidM >= st.month - 1; default: throw new Error('story: unknown fr condition ' + a); } };
/** [ch13] chapter 13 conditions: fx:line (the line to London is open) · fx:noline · fx:uk (new invoices are bought from a UK supplier) · fx:invoice (an invoice from London is not yet paid) · fx:bill (a supplier bill in pounds is not yet paid) · fx:hedged (a forward, floor or ceiling is open)
 *  · fx:limit (a limit was set) · fx:nolimit · fx:acct (pounds are held in the account) · fx:exposed (the net open exposure is over half an invoice) · fx:paid (an invoice was paid) · fx:worker (a business with a worker on the payroll) · fx:drop / fx:rise (the pound moved 3 % or more over the last two months). Number: fxRun (months the line has been open). */
const fxTest = (st, a) => { const w = fxState(st); if (!w) return false; const L = w.line;
  switch (a) { case 'line': return !!L && L.on; case 'noline': return !L || !L.on; case 'uk': return !!L && L.uk; case 'invoice': return w.inv.length > 0; case 'bill': return w.pay.length > 0; case 'hedged': return w.hed.some((h) => h.open);
    case 'limit': return !!L && L.limit != null; case 'nolimit': return !L || L.limit == null; case 'acct': return w.acct.gbp > 0; case 'exposed': return fxExp(st).bp >= 5000; case 'paid': return w.paidN > 0; case 'worker': { const b = fxBiz(st); return !!b && b.model && b.model.wages > 0; } case 'drop': return fxMoved(st) < 0; case 'rise': return fxMoved(st) > 0;
    default: throw new Error('story: unknown fx condition ' + a); } };
/** [ch10] chapter 10 conditions: sup:open (an order that has not closed) · sup:prod (in production) · sup:sea (on the way) · sup:port (held in port) · sup:owed (supplier credit not yet paid) · sup:defect (an unsellable part that can still be disputed) · sup:cheap (the offer on the table is the cheaper supplier's)
 *  · sup:checked (the supplier's record was asked for) · sup:line (stock has arrived: the line sells) · sup:empty (the shelf was empty last month) · sup:thin (under a month and a half of stock) · sup:full (over four months of stock) · sup:hedged (a fixed rate on an unpaid balance) · sup:placed (an order was placed) · sup:rise / sup:drop (the euro is 3 % above / below the day the first order was placed). Number: supOrders. */
const supList = (st) => (Array.isArray(st.contracts) ? st.contracts.filter((c) => c && c.kind === 'import' && c.po) : []);
const supTest = (st, a) => { const L = supList(st), w = spState(st), live = L.filter((c) => c.status === 'active'), first = L[0] ? L[0].po.rate0 : 0, now = st.world && st.world.market ? st.world.market.eurPpm : 0;
  switch (a) { case 'open': return live.length > 0; case 'prod': return live.some((c) => c.po.stage === 'prod'); case 'sea': return live.some((c) => c.po.stage === 'sea'); case 'port': return live.some((c) => c.po.stage === 'port'); case 'owed': return live.some((c) => c.po.stage === 'owed');
    case 'defect': return spDefect(st) > 0; case 'cheap': return spOpened(st) && spOffer(st).kind === 'cheap'; case 'checked': return !!w && spOpened(st) && w.chk === w.n; case 'line': return !!w && w.on; case 'empty': return !!w && !!w.last && w.last.out && w.last.m >= st.month - 1;
    case 'thin': return !!w && w.on && spCover(st) < 15000; case 'full': return !!w && w.on && spCover(st) > 40000; case 'hedged': return live.some((c) => !!c.po.hedge && !c.po.hedge.settled); case 'placed': return L.length > 0;
    case 'rise': return first > 0 && now * 100 >= first * 103; case 'drop': return first > 0 && now * 100 <= first * 97; default: throw new Error('story: unknown sup condition ' + a); } };
/** [ch8] chapter 8 conditions: exp:open (an order that has not closed) · exp:prod (goods on the way) · exp:due (delivered, waiting for payment) · exp:late (the payment did not come on the day) · exp:unpaid (a part or all of a balance was not paid)
 *  · exp:hedged (a fixed rate on an open order) · exp:paid (an order was paid in full) · exp:checked (the client's record was asked for) · exp:ninety (the offer on the table asks for 90 days) · exp:rise / exp:drop (the euro is 3 % above / below the day the first order was placed). Number: expOrders. */
const expList = (st) => (Array.isArray(st.contracts) ? st.contracts.filter((c) => c && c.kind === 'export' && c.ex) : []);
const expTest = (st, a) => { const L = expList(st), w = st.world && st.world.exp ? st.world.exp : null, live = L.filter((c) => c.status === 'active'), first = L[0] ? L[0].ex.rate0 : 0, now = st.world && st.world.market ? st.world.market.eurPpm : 0;
  switch (a) { case 'open': return live.length > 0; case 'prod': return live.some((c) => c.ex.stage === 'prod'); case 'due': return live.some((c) => c.ex.stage === 'due'); case 'late': return L.some((c) => ['late', 'part', 'lost'].includes(c.ex.stage));
    case 'unpaid': return L.some((c) => c.ex.wo > 0 || ['part', 'lost'].includes(c.ex.stage)); case 'hedged': return live.some((c) => !!c.ex.hedge && !c.ex.hedge.settled); case 'paid': return L.some((c) => c.ex.stage === 'closed' && c.ex.wo === 0 && c.ex.got >= c.ex.balEur);
    case 'checked': return !!w && xpOpened(st) && w.chk === w.n; case 'ninety': return xpOpened(st) && xpOffer(st).ask === 90;
    case 'rise': return first > 0 && now * 100 >= first * 103; case 'drop': return first > 0 && now * 100 <= first * 97; default: throw new Error('story: unknown exp condition ' + a); } };
/** [ch9] chapter 9 conditions: fam:open (the household record exists) · fam:baby (the child is under a year) · fam:daycare · fam:kinder · fam:school (the age band) · fam:leave (a leave was booked) · fam:paper (the family paper is signed)
 *  · fam:insured (a policy is active) · fam:inforce (and past its waiting period) · fam:saving (a monthly deposit for the child is set) · fam:funded (it was made this month or last) · fam:parents (the parents' help is set)
 *  · fam:pause (the pay slip is cut right now) · fam:pausedone (a pause started) · fam:plan (the plan holds this month). Numbers: famAge (the child's age in months), famCushion (months of the household's costs in the account). */
const famTest = (st, a) => { const f = famOf(st); if (a === 'open') return !!f; if (!f) return false; const age = kidAge(st), pp = () => planParts(st);
  switch (a) { case 'baby': return age < 12; case 'daycare': return age >= 12 && age < 36; case 'kinder': return age >= 36 && age < 72; case 'school': return age >= 72; case 'leave': return !!f.leave; case 'paper': return f.will != null;
    case 'insured': return !!activePolicy(st); case 'inforce': return pp().policy; case 'saving': return f.sv.lvl > 0; case 'funded': return pp().funded; case 'parents': return !!activeSupport(st);
    case 'pause': return inGap(st) && !!st.job; case 'pausedone': return !!f.gap && st.month >= f.gap.from; case 'plan': return pp().holds; default: throw new Error('story: unknown fam condition ' + a); } };
const working = (st) => !!st.job && !st.job.ending;                 // in the notice month the employer no longer asks for anything
const castOk = (st, S, pid) => { const p = S.people[pid]; return !!p && p.present && p.met && (pid !== 'employer' || working(st)); };
function value(key, st, S, x) {
  const h = st.household, parts = key.split(':'), k = parts[0], a = parts[1], b = parts[2];
  switch (k) {
    case 'month': return st.month;
    case 'chapter': return (st.world && st.world.chapter) || 1;
    case 'cash': return Math.floor(h.cash / AG);
    case 'cashMonths': return Math.floor(h.cash / Math.max(1, outgoOf(st)));
    case 'jobMonths': return working(st) ? st.month - st.job.since : 0;
    case 'worked': return st.work.employedMonths;
    case 'skill': return (st.person.skills && st.person.skills[a]) || 0;
    case 'rel': return S.people[a].closeness;
    case 'trust': return S.people[a].trust;
    case 'memCount': return memCount(S.people[a], b);
    case 'since': return S.flags[a] == null ? -1 : st.month - S.flags[a];
    case 'count': return S.count[a] || 0;
    case 'lent': return Math.floor((S.lent[a] || 0) / AG);
    case 'staked': return S.assets[a] && S.assets[a].status === 'active' ? Math.floor(S.assets[a].stake / AG) : 0;
    case 'expOrders': return expList(st).length;      // [ch8]
    case 'supOrders': return supList(st).length;      // [ch10]
    case 'licSales': { const r = lcState(st); return r ? r.opMonths : 0; }      // [ch12]
    case 'fxRun': { const w = fxState(st); return w ? w.run : 0; }      // [ch13]
    case 'scRun': return scRunN(st);      // [ch15]
    case 'cmRun': { const w = cmState(st); return w ? w.k : 0; }      // [ch16]
    case 'voRun': return voRunN(st);      // [ch17]
    case 'qlRun': return qlRunN(st);      // [ch18]
    case 'rmRun': return rmRunN(st);      // [ch20]
    case 'lgRun': return lgRunN(st);      // [ch22]
    case 'frRun': { const w = frState(st); return w ? w.k : 0; }      // [ch14]
    case 'recMonth': { const r = rcState(st); return r ? rcView(st).monthIn : 0; }      // [ch11]
    case 'famAge': return kidAge(st);      // [ch9]
    case 'famCushion': return Math.floor(planParts(st).cushionM);      // [ch9]
    case 'homeMonths': { const w = st.world, p = w && Array.isArray(w.props) ? w.props.find((x) => x && x.home && x.status !== 'sold') : null; return p ? Math.max(0, st.month - p.sinceM) : 0; }      // [ch7]
    case 'ptnMonths': { const c = ptnOf(st); return c ? Math.max(0, st.month - c.pt.since) : 0; }          // chapter 4: months of the running partnership
    case 'energy': return st.time && Number.isInteger(st.time.energy) ? st.time.energy : 7;
    default: { const v = staffValue(key, st); if (v != null) return v; const v6 = branchValue(key, st); if (v6 != null) return v6; throw new Error('story: unknown number "' + key + '"'); }       // [ch5] [ch6]
  }
}
function atom(c, st, S, x) {
  const cmp = /^(.+?)(>=|<=)(-?\d+)$/.exec(c);
  if (cmp) { const v = value(cmp[1], st, S, x), n = Number(cmp[3]); return cmp[2] === '>=' ? v >= n : v <= n; }
  const parts = c.split(':'), k = parts[0], a = parts[1], b = parts[2], h = st.household;
  switch (k) {
    case 'job': return a ? !!st.job && st.job.id === a : !!st.job;
    case 'housing': return h.housing.kind === a || (a === 'rent' && h.housing.kind === 'room');      // a room in a shared flat is rented too
    case 'has': return a === 'loan' ? st.loans.length > 0 : !!h[a];
    case 'tpl': return st.person.tpl === a;
    case 'dream': return st.person.dream === a;
    case 'conn': return st.person.connections.includes(a);
    case 'present': return castOk(st, S, a);
    case 'met': return S.people[a].met;
    case 'flag': return S.flags[a] != null;
    case 'seen': return S.seen[a] != null;
    case 'chose': { const [id, list] = a.split('='); return S.chose[id] != null && list.split(',').includes(S.chose[id]); }
    case 'mem': return memCount(S.people[a], b) > 0;
    case 'asset': return assetActive(st, S, a);
    case 'biz': return shopActive(st);
    case 'ptn': return ptnTest(st, a);
    case 'hom': return homTest(st, a);                                  // [ch7]
    case 'exp': return expTest(st, a);                                  // [ch8]
    case 'sup': return supTest(st, a);                                  // [ch10]
      case 'rec': return rcTest(st, a);                                   // [ch11]
      case 'lic': return lcTest(st, a);                                   // [ch12]
      case 'fx': return fxTest(st, a);                                    // [ch13]
      case 'sc': return scTest(st, a);                                    // [ch15]
      case 'fr': return frTest(st, a);                                    // [ch14]
      case 'cm': return cmTest(st, a);                                    // [ch16]
      case 'vo': return voTest(st, a);                                    // [ch17]
      case 'cy': return cyTest(st, a);                                    // [ch21]
      case 'hd': return hdTest(st, a);                                    // [ch19]
      case 'ql': return qlTest(st, a);                                    // [ch18]
      case 'rm': return rmTest(st, a);                                    // [ch20]
      case 'lg': return lgTest(st, a);                                    // [ch22]
    case 'fam': return famTest(st, a);                                  // [ch9]
    case 'shop': return !!S.shop && a.split(',').includes(S.shop.state);
    case 'opp': return a === 'idle' ? S.opp.started == null || S.opp.ended != null : a === 'active' ? S.opp.started != null && S.opp.ended == null : S.opp.id === a;
    case 'variant': return !!x.variant && a.split(',').includes(x.variant);
    case 'regime': return st.macro.regime === a;
    case 'shockRecent': return (!!st.shock && st.shock.quiet > 0) || (Array.isArray(st.log) && st.log.some((e) => e.t === 'shock' && st.month - e.m <= 2));
    case 'arrears': return st.arrears.balance > 0;
    case 'overdraft': return st.overdraft.balance > 0;
    default: { const v = staffAtom(c, st); if (v != null) return v; const v6 = branchAtom(c, st); if (v6 != null) return v6; throw new Error('story: unknown condition "' + c + '"'); }       // [ch5] [ch6]
  }
}
/** One condition: alternatives separated by "|" ; a leading "!" negates an alternative. Before the story exists only the
 *  person-level conditions (skill, conn, tpl) may be used — init() uses them to fit the opportunity. */
export function test(c, st, S, x = {}) { return c.split('|').some((alt) => (alt[0] === '!' ? !atom(alt.slice(1), st, S, x) : atom(alt, st, S, x))); }
const all = (list, st, S, x) => !list || list.every((c) => test(c, st, S, x));

/* ---------------------------------------------------------------- amounts, text */
function amountOf(S, ev, vr, key) {
  const src = vr && vr.amounts && vr.amounts[key] != null ? vr.amounts[key] : ev.amounts && ev.amounts[key];
  if (src == null) throw new Error('story: amount "' + key + '" is not defined in ' + ev.id);
  if (typeof src === 'number') return src * AG;
  return src.bp ? mulDiv(S.vars[src.var], src.bp, 10000) : S.vars[src.var];
}
const rateOf = (ev, vr, key) => (typeof key === 'number' ? key : vr && vr.rates && vr.rates[key] != null ? vr.rates[key] : ev.rates[key]);
const variantOf = (ev, id) => (ev.variants && ev.variants.find((v) => v.id === id)) || null;
/** Tokens: {name:friend} · {title:mentor} · {g:זכר|נקבה|ניטרלי} (the player; the third part is optional) · {g.friend:זכר|נקבה} (a character) · {amt:key}. */
export function renderText(str, st, ev, vr, form = formOf(st)) {
  const S = st.story;
  // the shop a card is about: the one named by the card on the table, else the last one the story heard of. Only what the
  // player knows is read from it (its name, its former owner's name and form) — CONTRACT-story §7.
  const ref = (S.current && S.current.ref) || (S.shop && S.shop.instance), shop = ref && st.scenes && st.scenes.list ? st.scenes.list[ref] : null;
  return String(str).replace(/\{([a-z.]+):([^{}]*)\}/g, (whole, k, body) => {
    if (k === 'shop') return shop ? (body === 'owner' ? shop.owner.name : shop.name) : body === 'owner' ? 'בעל/ת החנות לשעבר' : 'החנות';
    if (k === 'g.owner') return two(body, shop ? shop.owner.g : 'm');
    if (k === 'name') return S.people[body].name;
    if (k === 'title') return two(MENTOR_TITLES.find((t) => t.id === S.people[body].title).text, S.people[body].g);
    if (k === 'g') return two(body, form);
    if (k.startsWith('g.')) return two(body, S.people[k.slice(2)].g);
    if (k === 'amt') return fmt(amountOf(S, ev, vr, body));
    return whole;
  });
}

/* ---------------------------------------------------------------- effects of a choice / a turn */
// run(...) applies a list of effect ops to S and collects the outgoing effects. With S = a copy it is a dry run.
function run(st, S, ev, vr, src, list, r5, out) {
  const m = st.month; let n = 0;
  const tag = () => ev.id + '-' + src.choice.replace(/[^a-z0-9_-]/g, '') + '-' + (n++);
  const pay = (sub, amount, memo) => { if (amount > 0) out.push({ type: 'pay', tag: tag(), memo: renderText(memo || ev.title || ev.id, st, ev, vr), amount, account: 'X:story:' + sub, src }); };
  const receive = (sub, amount, memo) => { if (amount > 0) out.push({ type: 'receive', tag: tag(), memo: renderText(memo || ev.title || ev.id, st, ev, vr), amount, account: 'I:story:' + sub, src }); };
  const asset = (op, id, nums, memo) => out.push({ type: 'asset', op, id, name: ASSET_NAMES[id] || id, ...nums, tag: tag(), memo: renderText(memo || ev.title || ev.id, st, ev, vr), src });
  const bump = (pid, field, d) => { const p = S.people[pid]; p[field] = clamp(p[field] + d, 0, 5); };
  for (const e of list || []) {
    if (e.if && !all(e.if, st, S, { variant: vr && vr.id })) continue;
    if (e.rel) bump(e.rel[0], 'closeness', e.rel[1]);
    else if (e.trust) bump(e.trust[0], 'trust', e.trust[1]);
    else if (e.mem) { const p = S.people[e.mem[0]]; p.memory.push({ m, tag: e.mem[1] }); if (p.memory.length > 40) p.memory.shift(); }
    else if (e.flag) S.flags[e.flag] = m;
    else if (e.unflag) delete S.flags[e.unflag];
    else if (e.time != null) out.push({ type: 'time', blocks: e.time, label: ev.title || ev.id, src });
    else if (e.energy != null) out.push({ type: 'energy', delta: e.energy, label: ev.title || ev.id, src });
    else if (e.out) pay(e.out[0], amountOf(S, ev, vr, e.out[1]), e.out[2]);
    else if (e.in) receive(e.in[0], amountOf(S, ev, vr, e.in[1]), e.in[2]);
    else if (e.lend) { const a = amountOf(S, ev, vr, e.lend[1]); S.lent[e.lend[0]] = (S.lent[e.lend[0]] || 0) + a; pay('lent', a, e.lend[2]); }
    else if (e.repay) { const owed = S.lent[e.repay[0]] || 0, a = mulDiv(owed, rateOf(ev, vr, e.repay[1]), 10000); S.lent[e.repay[0]] = owed - a; receive('repaid', a, e.repay[2]); }
    else if (e.writeoff) S.lent[e.writeoff] = 0;                    // nothing in the books: the loan was an expense when it was given
    // A share in a partnership is a REAL asset (sim/business.js, through ctx.asset): what is paid for it stays in the books
    // as an asset, a season's gain is business income, a loss is a write-down. state.story.assets keeps only the memory.
    else if (e.invest) { const a = amountOf(S, ev, vr, e.invest[1]); S.assets[e.invest[0]] = { status: 'active', stake: a, since: m, ended: null }; asset('open', e.invest[0], { amount: a, stake: a }, e.invest[2]); }
    else if (e.grant) { S.assets[e.grant] = { status: 'active', stake: 0, since: m, ended: null }; asset('open', e.grant, { amount: 0, stake: 0 }, null); }   // a share earned with work, not money
    else if (e.payout || e.dividend) {                      // payout: leave with rate × stake · dividend: stay, take (or absorb) the difference
      const [id, rk, memo] = e.payout || e.dividend, A = S.assets[id], stake = A.stake, back = mulDiv(stake, rateOf(ev, vr, rk), 10000);
      if (e.payout) { asset('close', id, { back, stake }, memo); A.stake = 0; A.status = 'sold'; A.ended = m; }
      else { asset('yield', id, { value: back, stake }, memo); if (back < stake) A.stake = back; }
    }
    else if (e.fam) out.push({ type: 'fam', op: e.fam[0], args: e.fam.slice(1), tag: tag(), src });           // [ch9] chapter 9: the story asks the household module (ctx.fam)
    else if (e.lic) out.push({ type: 'lic', op: e.lic[0], args: e.lic.slice(1), tag: tag(), src });           // [ch12] chapter 12: the story asks the licence module (ctx.licence)
    else if (e.sc) out.push({ type: 'sc', op: e.sc[0], args: e.sc.slice(1), tag: tag(), src });           // [ch15] chapter 15: the story asks the big-market module (ctx.sc)
    else if (e.cm) out.push({ type: 'cm', op: e.cm[0], args: e.cm.slice(1), tag: tag(), src });           // [ch16] chapter 16: the story asks the commercial property's module (ctx.cm)
    else if (e.lg) out.push({ type: 'lg', op: e.lg[0], args: e.lg.slice(1), tag: tag(), src });           // [ch22] chapter 22: the story asks the legacy module (ctx.lg): the dream's ending only
    else if (e.rm) out.push({ type: 'rm', op: e.rm[0], args: e.rm.slice(1), tag: tag(), src });           // [ch20] chapter 20: the story asks the remote-team module (ctx.rm)
    else if (e.ql) out.push({ type: 'ql', op: e.ql[0], args: e.ql.slice(1), tag: tag(), src });           // [ch18] chapter 18: the story asks the quality module (ctx.ql)
    else if (e.vo) out.push({ type: 'vo', op: e.vo[0], args: e.vo.slice(1), tag: tag(), src });           // [ch17] chapter 17: the story asks the volatile-market module (ctx.vo)
    else if (e.fr) out.push({ type: 'fr', op: e.fr[0], args: e.fr.slice(1), tag: tag(), src });           // [ch14] chapter 14: the story asks the franchise module (ctx.fr)
    else if (e.fx) out.push({ type: 'fx', op: e.fx[0], args: e.fx.slice(1), tag: tag(), src });           // [ch13] chapter 13: the story asks the third currency's module (ctx.fx)
    else if (e.rec) out.push({ type: 'rec', op: e.rec[0], args: e.rec.slice(1), tag: tag(), src });           // [ch11] chapter 11: the story asks the hard year's module (ctx.recession)
    else if (e.sup) out.push({ type: 'sup', op: e.sup[0], args: e.sup.slice(1), tag: tag(), src });           // [ch10] chapter 10: the story asks the supplier module (ctx.supply)
    else if (e.exp) out.push({ type: 'exp', op: e.exp[0], args: e.exp.slice(1), tag: tag(), src });           // [ch8] chapter 8: the story asks the client module (ctx.xport)
    else if (e.hom) out.push({ type: 'hom', op: e.hom[0], args: e.hom.slice(1), tag: tag(), src });           // [ch7] chapter 7: the story asks the home module (ctx.home)
    else if (e.ptn) out.push({ type: 'ptn', op: e.ptn[0], args: e.ptn.slice(1), tag: tag(), src });           // chapter 4: the story asks the partnership module (ctx.partner)
    else if (e.meet) S.people[e.meet].met = true;
    else if (e.leave) { const p = S.people[e.leave]; p.present = false; p.left = m; S.flags[e.leave + '_left'] = m; }
    else if (e.back) { const p = S.people[e.back]; p.present = true; p.left = null; delete S.flags[e.back + '_left']; S.flags[e.back + '_back'] = m; }
    else if (e.branch) out.push({ type: 'branch', op: e.branch[0], arg: e.branch[1], arg2: e.branch[2], src });       // [ch6] open / manager / visit / split / rival / rent / close (sim/branch.js through ctx.branch)
    else if (e.staff) out.push({ type: 'staff', op: e.staff[0], arg: e.staff[1], arg2: e.staff[2], src });       // [ch5] hire / raise / mood / dismiss / stall (sim/staff.js through ctx.staff)
    else if (e.oppEnd) { if (S.opp.ended == null) { S.opp.ended = m; S.opp.outcome = e.oppEnd; } }
    else if (e.follow) {                                    // {follow: {id, after:[lo,hi], chanceBp?, else?: {id, after}}}
      const f = e.follow, at = (a) => m + a[0] + Math.floor(r5 * (a[1] - a[0] + 1));
      const p = { id: f.id, due: at(f.after), from: ev.id, choice: src.choice };
      if (S.current && S.current.ref) p.ref = S.current.ref;
      if (f.chanceBp != null) { p.chanceBp = f.chanceBp; if (f.else) p.alt = { id: f.else.id, due: at(f.else.after) }; }
      if (S.jobKey && (BY_ID[f.id].cast || []).includes('employer')) p.jobKey = S.jobKey;
      S.pending.push(p);
    }
    else throw new Error('story: unknown effect in ' + ev.id + ': ' + JSON.stringify(e));
  }
  return out;
}
/** What a choice would do, without doing it: {effects, cash (net agorot), out (agorot leaving), blocks, energy}. */
function dry(st, ev, vr, ch) {
  const S = JSON.parse(JSON.stringify(st.story));
  const fx = run(st, S, ev, vr, { event: ev.id, choice: ch.id }, ch.effects, 0, []);
  const o = { effects: fx, cash: 0, out: 0, blocks: 0, energy: 0 };
  for (const e of fx) {
    if (e.type === 'pay') { o.cash -= e.amount; o.out += e.amount; } else if (e.type === 'receive') o.cash += e.amount;
    else if (e.type === 'time') o.blocks += e.blocks; else if (e.type === 'energy') o.energy += e.delta;
    else if (e.type === 'asset') {                              // what the account feels now (a gain is shown before its tax)
      if (e.op === 'open') { o.cash -= e.amount; o.out += e.amount; } else if (e.op === 'close') o.cash += e.back; else if (e.value > e.stake) o.cash += e.value - e.stake;
    }
  }
  return o;
}
function choiceState(st, ev, vr, ch, ctx) {
  const S = st.story;
  if (!all(ch.need, st, S, { variant: vr && vr.id })) return { shown: false };
  const d = dry(st, ev, vr, ch);
  let why = null;
  if (d.out > st.household.cash) why = 'cash';
  else if (ctx && Number.isInteger(ctx.freeBlocks) && d.blocks > ctx.freeBlocks) why = 'time';
  return { shown: true, enabled: !why, why, now: { cash: d.cash, blocks: d.blocks, energy: d.energy } };
}

/* ---------------------------------------------------------------- eligibility */
function eligible(ev, st, S, base) {
  const m = st.month, w = ev.when || {};
  if (w.minMonth != null && m < w.minMonth) return false;
  if (base && w.maxMonth != null && m > w.maxMonth) return false;
  if (ev.opp && S.opp.id !== ev.opp) return false;
  if ((S.count[ev.id] || 0) >= (ev.max || 1)) return false;
  const nw = w.notWithin || {};
  if (S.seen[ev.id] != null && m - S.seen[ev.id] < (nw.self || 999)) return false;
  if (base) for (const [tag, n] of nw.tags || []) if (S.lastTag[tag] != null && m - S.lastTag[tag] < n) return false;
  for (const pid of ev.cast || []) if (!castOk(st, S, pid)) return false;
  for (const id of ev.assets || []) if (!assetActive(st, S, id)) return false;
  if (!all(w.need, st, S, {})) return false;
  if (base && ev.tone === 'hard' && m <= S.quietUntil) return false;
  return true;
}
/** Pick the variant of an event for this showing: the first whose `need` holds among those drawn by weight (weights can be
 *  moved by conditions: mod: [['regime:boom', +2]]). One number in [0,1) decides. */
function pickVariant(ev, st, S, u) {
  if (!ev.variants) return null;
  const list = [];
  for (const v of ev.variants) {
    if (!all(v.need, st, S, {})) continue;
    let w = v.w == null ? 1 : v.w;
    for (const [c, d] of v.mod || []) if (test(c, st, S, {})) w += d;
    if (w > 0) list.push([v, w]);
  }
  if (!list.length) return null;
  let total = 0; for (const x of list) total += x[1];
  let r = Math.floor(u * total);
  for (const x of list) { r -= x[1]; if (r < 0) return x[0]; }
  return list[list.length - 1][0];
}

/* ---------------------------------------------------------------- the month */
function observe(st, S) {
  const m = st.month, emp = S.people.employer;
  const jobKey = st.job ? st.job.id + '@' + st.job.since : null;
  if (jobKey !== S.jobKey) {
    if (S.jobKey) { S.flags.job_ended = m; if (!jobKey) S.flags.rough = m; }
    if (jobKey) {
      if (S.employers > 0) {                                    // a new workplace is a new person: nothing carries over
        emp.name = S.spare[(S.employers - 1) % S.spare.length]; emp.g = emp.g === 'm' ? 'f' : 'm';
        emp.closeness = 2; emp.trust = 2; emp.memory = [];
        for (const t of TURNS) if (t.person === 'employer') delete S.turns[t.id];
      }
      S.employers += 1;
    }
    S.jobKey = jobKey;
  }
  emp.present = working(st);
  if (st.arrears.balance > 0) S.flags.rough = m;
  if (S.shop && S.shop.state === 'bought' && !shopActive(st)) S.shop.state = 'closed';
  for (const id in S.assets) if (S.assets[id].status === 'active' && !assetActive(st, S, id)) { S.assets[id].status = 'sold'; S.assets[id].ended = m; }   // sold through the sim
}
/**
 * Take what is new in state.signals (CONTRACT-story §7): each descriptor once. A descriptor never carries text or money —
 * here it becomes memory (state.story.shop, flags) and, through SIGNAL_CARDS, a card that is due. The engine only reads
 * state.signals; what it used is remembered in state.story.sig.
 */
function absorb(st, S, events) {
  const m = st.month, list = Array.isArray(st.signals) ? st.signals : [];
  if (!S.sig) S.sig = {}; if (S.shop === undefined) S.shop = null;
  const live = new Set(list.map((x) => x.id));
  for (const id of Object.keys(S.sig)) if (!live.has(id)) delete S.sig[id];          // the simulation keeps the last 80; no need to remember more
  const due = (card, ref, sig, after = 0) => {
    if (!BY_ID[card] || S.pending.some((p) => p.id === card) || (S.current && S.current.id === card)) return;
    S.pending.push({ id: card, due: m + after, from: null, choice: null, sig, ref: ref || null });
  };
  for (const sg of list) {
    if (S.sig[sg.id] != null) continue; S.sig[sg.id] = m;
    const d = sg.data || {};
    let key = sg.type;
    if (sg.type === 'shop.bought') { S.shop = { instance: d.instance, asset: d.asset, state: 'bought', since: m }; S.flags.shop_owner = m; }
    else if (sg.type === 'shop.declined') { S.shop = { instance: d.instance, asset: null, state: 'declined', since: m }; S.flags.shop_declined = m; }
    else if (sg.type === 'shop.expired') { S.shop = { instance: d.instance, asset: null, state: 'expired', since: m }; }
    else if (sg.type === 'shop.followup') key += ':' + d.outcome + (d.outcome === 'declined' ? ':' + d.after : '');
    else if (sg.type === 'business.closed') {
      if (S.shop && S.shop.asset === d.asset) S.shop.state = 'closed';
      S.flags.shop_closed = m;
      for (let i = S.pending.length - 1; i >= 0; i--) if ((BY_ID[S.pending[i].id].assets || []).includes('@shop')) { events.push({ type: 'dropped', id: S.pending[i].id, from: S.pending[i].from }); S.pending.splice(i, 1); }
    }
    const rule = SIGNAL_CARDS[key]; if (!rule) continue;
    if (rule.needs === 'shop-active' && !shopActive(st)) continue;                    // the follow-up of a shop that was closed meanwhile is not told
    due(rule.card, d.instance || (S.shop && S.shop.instance) || null, sg.id, rule.after || 0);
  }
}
function show(st, S, ev, u, from, out) {
  const m = st.month, vr = pickVariant(ev, st, S, u);
  if (ev.variants && !vr) return false;
  S.current = { id: ev.id, shown: m, variant: vr ? vr.id : null, from: from ? from.from : null, choice: from ? from.choice : null };
  if (from && (from.ref || from.sig)) { S.current.ref = from.ref || null; S.current.sig = from.sig || null; }
  if ((ev.cast || []).includes('employer')) S.current.jobKey = S.jobKey;
  S.seen[ev.id] = m; S.count[ev.id] = (S.count[ev.id] || 0) + 1;
  for (const t of ev.tags || []) S.lastTag[t] = m;
  if (ev.tone === 'hard') S.quietUntil = m + HARD_GAP;
  if (ev.opp && S.opp.id === ev.opp) { if (S.opp.started == null) S.opp.started = m; S.opp.stage = Math.max(S.opp.stage, ev.stage || 0); }
  run(st, S, ev, vr, { event: ev.id, choice: '@show' }, ev.onShow, 0, []);          // onShow may only touch people / flags (no money)
  out.push({ type: 'card', id: ev.id, kind: ev.kind, variant: S.current.variant, from: S.current.from, choice: S.current.choice });
  return true;
}
function answer(st, S, chId, auto, r5, events, effects) {
  const cur = S.current, ev = BY_ID[cur.id], vr = variantOf(ev, cur.variant);
  const ch = ev.choices.find((c) => c.id === chId);
  run(st, S, ev, vr, { event: ev.id, choice: ch.id }, ch.effects, r5, effects);
  S.chose[ev.id] = ch.id; S.current = null;
  S.history.push({ m: st.month, id: ev.id, choice: ch.id, auto }); if (S.history.length > 80) S.history.shift();
  events.push({ type: 'answered', id: ev.id, choice: ch.id, auto });
}

export function step(st, ctx = {}) {
  const events = [], effects = [];
  if (st.status !== 'active') return { events, effects };
  const S = init(st, ctx), m = st.month;
  if (laterOn(st)) { castLater(S); castCh5(st, S); castCh6(st, S); }
  const u = ctx.u || {};
  for (const k of ['card', 'followUp', 'variant', 'delay']) if (!(u[k] >= 0 && u[k] < 1)) throw new Error('story.step: input.u.' + k + ' must be a number in [0,1)');
  const gate = CARD_BP / 10000, uPick = u.card < gate ? u.card / gate : 0;      // one number: "is there a card" and "which"
  const uChance = u.followUp, uVariant = u.variant, uDelay = u.delay;
  observe(st, S);
  absorb(st, S, events);
  S.months += 1;
  // 0 — a time block given to people (the simulation already counted its energy): it goes to the named person, or to the one
  //     of family / friend / mentor who has been seen least; closeness moves at most once in six months per person, and
  //     time alone brings it to 4 at most (5 takes something done together)
  if (ctx.people) {
    const around = ['family', 'friend', 'mentor'].filter((pid) => castOk(st, S, pid));
    const pid = typeof ctx.people === 'string' && castOk(st, S, ctx.people) ? ctx.people
      : around.sort((a, b) => (S.lastTime[a] == null ? -1 : S.lastTime[a]) - (S.lastTime[b] == null ? -1 : S.lastTime[b]))[0];
    if (pid) {
      const p = S.people[pid], moved = S.lastTime[pid] == null || m - S.lastTime[pid] >= 6;
      if (moved) { p.closeness = Math.max(p.closeness, Math.min(4, p.closeness + 1)); S.lastTime[pid] = m; }
      events.push({ type: 'time-with', person: pid, closer: moved });
    }
  }

  // 1 — the card on the table. First: is it still true? A card whose person left, whose job ended or whose asset was sold
  //     is withdrawn without any effect (the player never answers a request from someone who is no longer there).
  if (S.current) {
    const ev = BY_ID[S.current.id];
    if ((ev.cast || []).some((pid) => !castOk(st, S, pid)) || (S.current.jobKey && S.current.jobKey !== S.jobKey) || (ev.assets || []).some((id) => !assetActive(st, S, id))) {
      S.history.push({ m, id: ev.id, choice: null, withdrawn: true }); if (S.history.length > 80) S.history.shift();
      events.push({ type: 'withdrawn', id: ev.id });
      if (ev.opp && S.opp.id === ev.opp && S.opp.ended == null) { S.opp.ended = m; S.opp.outcome = 'lapsed'; }
      S.current = null;
    }
  }
  //     Then: the player's answer, or the default when the waiting time is over
  if (S.current) {
    const ev = BY_ID[S.current.id], vr = variantOf(ev, S.current.variant), a = ctx.answer;
    let answered = false;
    if (a && a.id === ev.id) {
      const ch = ev.choices.find((c) => c.id === a.choice), cs = ch ? choiceState(st, ev, vr, ch, ctx) : { shown: false };
      if (cs.shown && cs.enabled) { answer(st, S, ch.id, false, uDelay, events, effects); answered = true; }
      else events.push({ type: 'refused', id: ev.id, choice: a.choice, reason: !ch ? 'unknown' : !cs.shown ? 'not-offered' : cs.why });
    }
    if (!answered && m - S.current.shown > (ev.wait == null ? 2 : ev.wait)) {
      const def = defaultChoice(st, ev, vr);
      answer(st, S, def, true, uDelay, events, effects);
    }
  }
  // 2 — a character's development (at most one a month; a note, not a decision)
  for (const t of turnsOf(st)) {
    if (S.turns[t.id] != null || !castOk(st, S, t.person) || !all(t.need, st, S, {})) continue;
    if (S.current && t.effects.some((e) => e.leave) && (BY_ID[S.current.id].cast || []).includes(t.person)) continue;   // nobody leaves in the middle of their own card
    S.turns[t.id] = m;
    run(st, S, { id: t.id }, null, { event: t.id, choice: '@turn' }, t.effects, uDelay, []);
    events.push({ type: 'turn', id: t.id, person: t.person });
    break;
  }
  // 3 — still waiting for an answer: nothing new this month
  if (S.current) { events.push({ type: 'waiting', id: S.current.id, left: (BY_ID[S.current.id].wait == null ? 2 : BY_ID[S.current.id].wait) - (m - S.current.shown) }); return done(S, events, effects); }
  // 4 — a follow-up that is due (it names the event and the choice that created it)
  S.pending.sort((a, b) => a.due - b.due);
  for (let i = 0; i < S.pending.length; i++) {
    const p = S.pending[i]; if (p.due > m) break;
    const ev = BY_ID[p.id];
    if (p.chanceBp != null && !p.rolled) {
      if (Math.floor(uChance * 10000) < p.chanceBp) p.rolled = true;
      else { S.pending.splice(i, 1); i--; if (p.alt) { const q = { id: p.alt.id, due: Math.max(p.alt.due, m + 1), from: p.from, choice: p.choice }; if (p.jobKey !== undefined) q.jobKey = p.jobKey; if (p.ref !== undefined) q.ref = p.ref; S.pending.push(q); /* no key with the value `undefined`: a state is equal to its own save */ S.pending.sort((a, b) => a.due - b.due); } continue; }
    }
    const gone = (p.jobKey && p.jobKey !== S.jobKey) || (ev.cast || []).some((pid) => S.people[pid].left != null) || (ev.assets || []).some((id) => !assetActive(st, S, id));
    const same = p.from == null || S.chose[p.from] === p.choice;      // a card started by a signal has no choice behind it
    const okNow = !gone && eligible(ev, st, S, false) && same;
    if (okNow && show(st, S, ev, uVariant, p, events)) { S.pending.splice(i, 1); return done(S, events, effects); }
    if (gone || !same || m - p.due >= DROP_GRACE) {
      S.pending.splice(i, 1); i--; events.push({ type: 'dropped', id: p.id, from: p.from });
      if (ev.opp && S.opp.id === ev.opp && S.opp.ended == null) { S.opp.ended = m; S.opp.outcome = 'lapsed'; }
    }
  }
  // 5 — the central opportunity's opening and other "must" cards; then the ordinary draw (many months are quiet)
  const must = poolOf(st).find((e) => e.base && e.must && eligible(e, st, S, true));
  if (must && show(st, S, must, uVariant, null, events)) return done(S, events, effects);
  if (u.card < gate) {
    const pool = poolOf(st).filter((e) => e.base && !e.must && eligible(e, st, S, true));
    let total = 0; for (const e of pool) total += e.weight || 1;
    if (total > 0) {
      let k = Math.floor(uPick * total), pick = pool[pool.length - 1];
      for (const e of pool) { k -= e.weight || 1; if (k < 0) { pick = e; break; } }
      show(st, S, pick, uVariant, null, events);
    }
  }
  return done(S, events, effects);
}
function done(S, events, effects) {
  S.last = { events };
  if (!events.some((e) => e.type === 'card' || e.type === 'waiting' || e.type === 'turn')) S.quiet += 1;
  return { events, effects };
}
/** The default of an unanswered card: its declared default when that choice is on offer and affordable, else the first
 *  offered choice that costs nothing. */
function defaultChoice(st, ev, vr) {
  const ok = (c) => { const s = choiceState(st, ev, vr, c, null); return s.shown && s.enabled; };
  const d = ev.choices.find((c) => c.id === ev.default);
  if (d && ok(d)) return d.id;
  const free = ev.choices.find((c) => ok(c) && dry(st, ev, vr, c).out === 0);
  return (free || ev.choices.find(ok) || ev.choices[0]).id;
}

/* ---------------------------------------------------------------- what the UI reads */
/** The card on the table, rendered: text, who is in it, the choices with their immediate cost. null when there is none. */
export function card(st, ctx = {}) {
  const S = st.story; if (!S || !S.current || S.v == null) return null;
  const form = ctx.form || formOf(st);
  const ev = BY_ID[S.current.id], vr = variantOf(ev, S.current.variant);
  const T = (s) => (s == null ? null : renderText(s, st, ev, vr, form));
  const choices = [];
  for (const ch of ev.choices) {
    const cs = choiceState(st, ev, vr, ch, ctx); if (!cs.shown) continue;
    choices.push({ id: ch.id, label: T(ch.label), later: T(ch.later), kind: ch.kind || null, enabled: cs.enabled, why: cs.why, now: cs.now });
  }
  const wait = ev.wait == null ? 2 : ev.wait;
  return { id: ev.id, kind: ev.kind, tone: ev.tone, title: T(ev.title), variant: S.current.variant,
    context: [T(ev.context), vr ? T(vr.context) : null].filter(Boolean).join(' '),
    cast: (ev.cast || []).map((pid) => ({ id: pid, name: S.people[pid].name })), about: ev.about || [],
    from: S.current.from, fromChoice: S.current.choice, sig: S.current.sig || null, shown: S.current.shown, waitLeft: wait - (st.month - S.current.shown),
    // `default`: the declared default, as always, for a life on rules ≤ 4 (its card is byte for byte what it was). For a
    // later-rules life it always names a choice that is ON the card: the declared one when this variant offers it, else
    // the choice the engine itself falls back to (defaultChoice) — so the screen can say what "no answer" means.
    // `bill` (later chapters only): a debt falling due — no choice is free. `unpaid` is set when nothing on it can be
    // afforded: the choice the engine will then charge by the simulation's rule for any bill (the account, then the
    // overdraft up to its limit, and the rest becomes "חשבון שלא שולם").
    default: !laterOn(st) || choices.some((c) => c.id === ev.default) ? ev.default || null : defaultChoice(st, ev, vr),
    ...(ev.bill ? { bill: true, unpaid: choices.every((c) => !c.enabled) ? defaultChoice(st, ev, vr) : null } : {}), choices };
}
/** The text of a character's development (events of type 'turn'). */
export function turnText(st, id, ctx = {}) {
  const t = ALL_TURNS.find((x) => x.id === id); if (!t) return null;
  return renderText(t.text, st, { id }, null, ctx.form || formOf(st));
}
/** The people as the screens show them (no meters: GDD §4 — relationships are shown as people). */
/**
 * INSTALMENTS THAT ARE STILL TO COME (07-STORY §8 item 3; the status screen lists them with the loans): every waiting
 * follow-up that is a bill with a payment of its own — the second and third payment of the washing machine, the phone's
 * next ones. Read only. → [{id, title, amount (agorot), month (the pay day it is due on)}]
 */
export function obligations(st) {
  const S = st.story; if (!S || !Array.isArray(S.pending)) return [];
  return S.pending.filter((p) => BY_ID[p.id] && BY_ID[p.id].bill && BY_ID[p.id].amounts && BY_ID[p.id].amounts.pay != null)
    .map((p) => { const ev = BY_ID[p.id]; let amount = 0; try { amount = amountOf(S, ev, null, 'pay'); } catch (e) { amount = 0; } return { id: p.id, title: ev.title, amount, month: p.due }; })
    .filter((x) => x.amount > 0).sort((a, b) => a.month - b.month);
}
export function peopleView(st, ctx = {}) {
  const S = st.story; if (!S || !S.people) return [];
  const form = ctx.form || formOf(st), T = (x) => renderText(x, st, { id: 'people' }, null, form);
  return [...ROLES, ...LATER_ROLES, ...CH5_ROLES, ...CH6_ROLES].filter((role) => S.people[role.id]).map((role) => { const p = S.people[role.id]; return { id: p.id, role: two(role.name, p.g), name: p.name, present: castOk(st, S, p.id), met: p.met, left: p.left, closeness: p.closeness, trust: p.trust, title: p.title ? T('{title:' + p.id + '}') : null, wants: T(role.wants), limit: T(role.limit), helps: T(role.helps), remembers: T(role.remembers), memory: p.memory.slice(-5) }; });
}

/** Every rule a healthy story state obeys. → list of problems ([] = healthy). */
export function problems(st) {
  const S = st.story, p = []; if (!S || S.v == null) return p;          // not created yet (the simulation's empty stub)
  const bad = (x) => p.push('story: ' + x), isInt = Number.isSafeInteger;
  if (S.v !== STORY_V) bad('version');
  for (const role of ROLES) { const q = S.people[role.id]; if (!q) { bad('missing ' + role.id); continue; }
    if (!isInt(q.closeness) || q.closeness < 0 || q.closeness > 5 || !isInt(q.trust) || q.trust < 0 || q.trust > 5) bad(role.id + ' meters');
    if (q.left != null && q.present) bad(role.id + ' left but present'); }
  if (S.current) { const ev = BY_ID[S.current.id]; if (!ev) bad('current unknown ' + S.current.id);
    else { for (const pid of ev.cast || []) if (S.people[pid].left != null) bad('current card casts ' + pid + ' who left'); if (S.seen[ev.id] !== S.current.shown) bad('current not in seen'); } }
  for (const q of S.pending) { if (!BY_ID[q.id]) bad('pending unknown ' + q.id); if (q.from != null && !BY_ID[q.from]) bad('pending from unknown ' + q.from); if (q.from == null && q.sig == null) bad('pending ' + q.id + ' with no origin'); if (!isInt(q.due)) bad('pending due'); }
  for (const id in S.count) if (S.count[id] > ((BY_ID[id] && BY_ID[id].max) || 1)) bad(id + ' shown too often');
  for (const k in S.lent) if (!isInt(S.lent[k]) || S.lent[k] < 0) bad('lent ' + k);
  for (const k in S.assets) { const a = S.assets[k]; if (!isInt(a.stake) || a.stake < 0) bad('stake ' + k); if (a.status !== 'active' && a.stake !== 0) bad('stake left in a sold asset ' + k); }
  if (S.opp.ended != null && S.opp.started == null && S.opp.outcome !== 'lapsed') bad('opportunity ended before it started');
  return p;
}

/* ---------------------------------------------------------------- the adapter (the only code that knows the sim's hook) */
/** hooks.story of tick(state, choice, hooks) — CONTRACT-story.md v1. The return value is for tests; the simulation ignores it. */
export function hook(st, ctx) {
  const a = ctx.answer && typeof ctx.answer === 'object' ? ctx.answer : null;
  const input = { answer: a, freeBlocks: typeof ctx.freeBlocks === 'function' ? ctx.freeBlocks() : undefined,
    people: ctx.plan && ctx.plan.people > 0 ? (a && typeof a.with === 'string' ? a.with : true) : null,
    u: { card: ctx.rng.card, followUp: ctx.rng.followUp, variant: ctx.rng.extra('variant'), delay: ctx.rng.extra('delay') } };
  const res = step(st, input);
  for (const e of res.effects) {
    if (e.type === 'pay') ctx.pay(e.tag, e.memo, e.amount, e.account);
    else if (e.type === 'receive') ctx.receive(e.tag, e.memo, e.amount, e.account);
    else if (e.type === 'time') { if (e.blocks > 0 && ctx.spendBlocks) ctx.spendBlocks(e.blocks, e.label); }
    else if (e.type === 'energy') { if (ctx.addEnergy) ctx.addEnergy(e.delta, e.label); }
    else if (e.type === 'fam') { if (ctx.fam && typeof ctx.fam[e.op] === 'function') ctx.fam[e.op](...e.args); }      // [ch9]
    else if (e.type === 'lic') { if (ctx.licence && typeof ctx.licence[e.op] === 'function') ctx.licence[e.op](...e.args); }      // [ch12]
    else if (e.type === 'sc') { if (ctx.sc && typeof ctx.sc[e.op] === 'function') ctx.sc[e.op](...e.args); }      // [ch15]
    else if (e.type === 'cm') { if (ctx.cm && typeof ctx.cm[e.op] === 'function') ctx.cm[e.op](...e.args); }      // [ch16]
    else if (e.type === 'lg') { if (ctx.lg && typeof ctx.lg[e.op] === 'function') ctx.lg[e.op](...e.args); }      // [ch22]
    else if (e.type === 'rm') { if (ctx.rm && typeof ctx.rm[e.op] === 'function') ctx.rm[e.op](...e.args); }      // [ch20]
    else if (e.type === 'ql') { if (ctx.ql && typeof ctx.ql[e.op] === 'function') ctx.ql[e.op](...e.args); }      // [ch18]
    else if (e.type === 'vo') { if (ctx.vo && typeof ctx.vo[e.op] === 'function') ctx.vo[e.op](...e.args); }      // [ch17]
    else if (e.type === 'fr') { if (ctx.fr && typeof ctx.fr[e.op] === 'function') ctx.fr[e.op](...e.args); }      // [ch14]
    else if (e.type === 'fx') { if (ctx.fx && typeof ctx.fx[e.op] === 'function') ctx.fx[e.op](...e.args); }      // [ch13]
    else if (e.type === 'rec') { if (ctx.recession && typeof ctx.recession[e.op] === 'function') ctx.recession[e.op](...e.args); }      // [ch11]
    else if (e.type === 'sup') { if (ctx.supply && typeof ctx.supply[e.op] === 'function') ctx.supply[e.op](...e.args); }      // [ch10]
    else if (e.type === 'exp') { if (ctx.xport && typeof ctx.xport[e.op] === 'function') ctx.xport[e.op](...e.args); }      // [ch8]
    else if (e.type === 'hom') { if (ctx.home && typeof ctx.home[e.op] === 'function') ctx.home[e.op](...e.args); }      // [ch7]
    else if (e.type === 'ptn') { if (ctx.partner && typeof ctx.partner[e.op] === 'function') ctx.partner[e.op](...e.args); }
    else if (e.type === 'staff') { if (ctx.staff) ctx.staff.act(e.op, e.arg, e.arg2); }       // [ch5]
    else if (e.type === 'branch') { if (ctx.branch) ctx.branch.act(e.op, e.arg, e.arg2); }       // [ch6]
    else if (e.type === 'asset') {
      if (ctx.asset) {                                          // CONTRACT-story v1.2: a real asset in the simulation's books
        if (e.op === 'open') ctx.asset.open(e.id, e.name, e.amount, e.memo); else if (e.op === 'yield') ctx.asset.yield(e.id, e.value, e.memo); else ctx.asset.close(e.id, e.back, e.memo);
      } else if (e.op === 'open') { if (e.amount > 0) ctx.pay(e.tag, e.memo, e.amount, 'X:story:stake'); }           // a v1 ctx without assets: the money model of v1
      else if (e.op === 'close') { if (Math.min(e.back, e.stake) > 0) ctx.receive(e.tag, e.memo, Math.min(e.back, e.stake), 'I:story:stake'); if (e.back > e.stake) ctx.receive(e.tag + 'g', e.memo, e.back - e.stake, 'I:story:side'); }
      else if (e.value > e.stake) ctx.receive(e.tag, e.memo, e.value - e.stake, 'I:story:side');
    }
  }
  if (ctx.note) for (const e of res.events) if (e.type === 'card' || e.type === 'turn') ctx.note('story-' + e.type, e.id);   // 'story-card' / 'story-turn' in state.log
  return res;
}
