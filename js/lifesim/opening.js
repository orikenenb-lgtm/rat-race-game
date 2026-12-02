// מסלול חיים — the age-18 opening (brief §7). Pure. Every attribute is rolled from ITS OWN stream, and every stream is
// consumed the same number of times whatever was rolled or chosen — so choosing a background by hand (opts.bg) changes the
// family circumstances only: the dream, personality, education, base skills and rolled connection of that seed stay the same.
//   generateOpening(seed, {bg?, tpl?, dream?, gender?, rules?}) → a full state at month 0 (age 18), with the opening ledger entry.
//   gender: 'm' | 'f' | 'n' — the Hebrew form the game speaks in (default 'n', neutral wording; lang.js). rules: an older
//   rules number, for the golden tests of lives that started on it (default: the current rules).
import { blankState } from './state.js';
import { post } from './ledger.js';
import { next, int, intStep, weighted } from './rng.js';
import { S, annuity } from './money.js';
import { ECON, RULES } from './content/economy.js';
import { FORMS, DEFAULT_FORM } from './lang.js';
import { BACKGROUNDS, TEMPLATES, EDUCATION, SKILLS, EXPERIENCE_MONTHS, CONNECTIONS, DREAMS, PERSONA } from './content/openings.js';

const range = (st, stream, r) => (r ? intStep(st, stream, r[0], r[1], r[2] || 1) : (next(st, stream), 0));
const SKILL_W = [{ v: 0, w: 2 }, { v: 1, w: 4 }, { v: 2, w: 3 }, { v: 3, w: 1 }];

export const templatesOf = (bg) => TEMPLATES.filter((t) => t.bg === bg);

export function generateOpening(seed, opts = {}) {
  const rules = RULES[opts.rules] ? opts.rules : ECON.rules, fair = !!RULES[rules].fairOpen;
  const st = blankState(seed, rules);
  // 1. background and template (one draw each, always)
  const bgRoll = weighted(st, 'open.bg', BACKGROUNDS).id;
  const bg = BACKGROUNDS.some((b) => b.id === opts.bg) ? opts.bg : bgRoll;
  const list = templatesOf(bg);
  const tplRoll = list[int(st, 'open.tpl', 0, list.length - 1)];
  const tpl = list.find((t) => t.id === opts.tpl) || tplRoll;
  // 2. money and home (cash 1 draw · housing 2 draws · support 2 draws · debt 1 draw)
  const cash = S(range(st, 'open.cash', tpl.cash));
  const hOpt = weighted(st, 'open.housing', tpl.housing);
  const hCost = S(range(st, 'open.housing', hOpt.cost));
  const supAmt = S(range(st, 'open.support', tpl.support ? tpl.support.amount : null));
  const oblAmt = S(range(st, 'open.support', tpl.obligation ? tpl.obligation.amount : null));
  const debtAmt = S(range(st, 'open.debt', tpl.debt ? tpl.debt.principal : null));
  // 3. the person — tables that do not depend on the background
  const edu = weighted(st, 'open.edu', EDUCATION).id;
  const skills = {}; for (const k of SKILLS) skills[k] = weighted(st, 'open.skills', SKILL_W).v;
  const expBase = int(st, 'open.exp', EXPERIENCE_MONTHS[0], EXPERIENCE_MONTHS[1]);
  const expExtra = range(st, 'open.exp', tpl.expBonus ? [tpl.expBonus[0], tpl.expBonus[1], 1] : null);
  const rolledConn = weighted(st, 'open.conn', CONNECTIONS.filter((c) => c.rolled)).id;
  const dreamRoll = weighted(st, 'open.dream', DREAMS).id;
  const dream = DREAMS.some((d) => d.id === opts.dream) ? opts.dream : dreamRoll;
  const traits = {}; for (const k of Object.keys(PERSONA)) traits[k] = int(st, 'open.persona', 0, PERSONA[k].length - 1);
  // 4. rules ≤ 2 only: two poor templates added experience and a skill floor. Since rules 3 (`fairOpen`) a background
  //    never touches who the person is — the draw above is still made, so the streams of a seed stay where they were.
  if (!fair && tpl.skillFloor) for (const k in tpl.skillFloor) skills[k] = Math.max(skills[k], tpl.skillFloor[k]);
  const connections = [...new Set([...(tpl.connections || []), ...(rolledConn !== 'none' ? [rolledConn] : [])])];

  st.person = { bg, tpl: tpl.id, bgRolled: bgRoll, chosen: { bg: bg !== bgRoll, tpl: tpl !== tplRoll, dream: dream !== dreamRoll },
    edu, skills, traits, dream, connections, gender: FORMS.includes(opts.gender) ? opts.gender : DEFAULT_FORM };   // the Hebrew form is a choice, never a roll
  st.work.expMonths = fair ? expBase : expBase + expExtra;
  const h = st.household;
  h.cash = cash;
  h.housing = { kind: hOpt.kind, cost: hCost, cpiAt: st.macro.cpiPpm, since: 0 };
  h.support = tpl.support ? { amount: supAmt, monthsLeft: tpl.support.months, condition: tpl.support.condition } : null;
  h.obligation = tpl.obligation ? { amount: oblAmt, label: tpl.obligation.label } : null;
  h.guarantor = !!tpl.guarantor;
  st.overdraft.limit = S(RULES[rules].v5 ? ECON.v5.overdraftBase : ECON.credit.overdraftBase);
  const lines = [['A:cash', cash]]; let equity = -cash;
  if (tpl.debt) {
    const id = st.nextLoanId++; const rateBp = st.macro.primeBp + tpl.debt.spreadBp;
    st.loans.push({ id, kind: 'opening', label: tpl.debt.label, principal: debtAmt, balance: debtAmt, spreadBp: tpl.debt.spreadBp, rateBp,
      months: tpl.debt.months, monthsLeft: tpl.debt.months, payment: annuity(debtAmt, rateBp, tpl.debt.months), start: 0, missed: 0, paidPrincipal: 0, paidInterest: 0 });
    lines.push(['L:loan:' + id, -debtAmt]); equity += debtAmt;
  }
  lines.push(['Q:opening', equity]);
  post(st, 'm0:opening', 'opening', 'מצב פתיחה בגיל 18', lines);
  st.goals.openNetWorth = cash - (tpl.debt ? debtAmt : 0);
  return st;
}
