// Sim policies for the `public` module (w24 אוצר המדינה) — a tools/sim.mjs plug-in (I8). Decisions from the PUBLIC view only:
// E.worldActions (the panel's actions with their `suggested` flags), the described 'W' card and static world data. Module actions through
// E.worldAction (action code Z), like a player's panel taps.
//
//   smart / guideTapper   the panel's suggested plan: programmes early; the fiscal rule once the 12-month deficit fits under it; in a
//                         recession hold the levers; otherwise the lever that moves the binding ratio at the least cost to the others;
//                         privatise only when the debt is far above the goal; the global fund only when the spread is very high.
//   naive = spendAlways   taxes low, services and transfers high, every programme; takes every offer (W24-rg) ·
//   austerityAlways       taxes high, services and transfers low, no programmes (W24-rg) · ruleBreaker: the plan, but announces the rule
//                         at once and spends through it (W24-cred) · privatiseAll: the plan + sells every state company at once (ablation).
export function make({ E, POLICIES }) {
  const Z = (st, id, param) => (st.over ? { ok: false } : E.worldAction(st, id, param));
  const smartBase = POLICIES.smart;
  const acts = (st) => E.worldActions(st);
  const set = (st, k, v) => { const a = acts(st).find((x) => x.id === k && x.param === String(v) && x.enabled); if (a) Z(st, k, String(v)); };
  function manage(st, v) {
    if (st.over) return;
    if (v.spend) { set(st, 'tax', 0); set(st, 'svc', 2); set(st, 'tr', 2); for (const k of ['infra', 'edu']) set(st, 'prog', k); if (v.rule) set(st, 'rule', 'on'); }
    else if (v.aust) { set(st, 'tax', 2); set(st, 'svc', 0); set(st, 'tr', 0); }
    else {
      if (v.breaker) { set(st, 'rule', 'on'); set(st, 'svc', 2); for (const k of ['infra', 'edu']) set(st, 'prog', k); }
      if (v.privAll) for (let i = 0; i < 3; i++) set(st, 'priv', i);
      for (let g = 0; g < 8 && !st.over; g++) { const a = acts(st).find((x) => x.enabled && x.suggested && !(v.breaker && ['tax', 'tr', 'svc', 'priv'].includes(x.id))); if (!a || Z(st, a.id, a.param).ok === false) break; }
    }
    const m = E.metrics(st); if (st.credit && st.cash > st.credit + m.expenses) E.payCredit(st);
    let g = 0; while (!st.over && st.loans > 0 && st.cash - m.loanUnit >= m.expenses * 3 && g++ < 40) { const r = E.repayLoan(st); if (!r.ok) break; }
    if (v.maxDebt) { let k = 0; while (!st.over && k++ < 40) { const r = E.takeLoan(st); if (r.ok === false) break; } }
  }
  function smartLike(v = {}) {
    return {
      mentor: 'guide', quiz: 'smart', story: 'smart',
      decide(st, ev, ctx) {
        if (ev.type === 'mech') { const t = ev.options.find((o) => o.id === 'take' && o.enabled); if (v.spend) return [t ? 'take' : 'pass']; if (v.aust) return ['pass']; const pr = ev.options.find((o) => o.primary && o.enabled); return [pr ? pr.id : 'pass']; }
        if (ev.type === 'trade') return ['done'];
        const pr = ev.options.find((o) => o.primary && o.enabled); if (pr) return [pr.id, pr.needsQty ? { qty: 1 } : undefined];
        return smartBase.decide(st, ev, ctx);
      },
      between(st) { if (st.over) return; const L = E.metrics(st).life; E.setPlan(st, L.energy < 35 || (L.plan === 'rest' && L.energy < 70) || (L.happinessBase < 57 && st.month > 6) ? 'rest' : 'work'); manage(st, v); },
    };
  }
  const tap = (st) => { for (let g = 0; g < 8 && !st.over; g++) { const a = acts(st).find((x) => x.suggested && x.enabled); if (!a || Z(st, a.id, a.param).ok === false) break; } };
  const P = {
    smart: smartLike(), adaptive: smartLike(),
    spendAlways: smartLike({ spend: true }), austerityAlways: smartLike({ aust: true }), ruleBreaker: smartLike({ breaker: true }), privatiseAll: smartLike({ privAll: true }),
    maxDebt: smartLike({ maxDebt: true }), 'f:frugal': smartLike(), 'f:none': smartLike(),
    naive: { ...smartLike({ spend: true, rule: true }), mentor: 'hint', quiz: 'tapper', story: undefined },
    guideTapper: {
      mentor: 'guide', story: 'tapper',
      decide(st, ev, ctx) {
        if (ev.type === 'trade') return ['done'];
        const en = ev.options.filter((x) => x.enabled);
        if ((ev.type === 'payday' || ev.type === 'edu') && ctx.n === 0) { if (ev.data.focus && !ev.data.focus.locked) { const s = ev.data.focus.options.find((x) => x.suggested && x.enabled); if (s && s.id !== 'none') E.setFocus(st, s.id, 0); } tap(st); }
        const o = ev.options.find((x) => x.primary) || en[Math.floor(ctx.r() * en.length)]; return [o.id, o.needsQty ? { qty: 1 } : undefined];
      },
      between(st) { if (!st.over) tap(st); },
    },
  };
  for (const f of ['frugal', 'none']) { const base = P['f:' + f]; P['f:' + f] = { ...base, between(st, c) { base.between(st, c); if (st.over) return; const fo = E.metrics(st).focus; if (fo && !fo.locked) { const o = fo.options.find((x) => x.id === f); if (o && o.enabled && f !== 'none') E.setFocus(st, f, 0); } } }; }
  const ARCH = { saver: { aust: true }, founder: { breaker: true }, diversified: {}, gambler: { spend: true } };
  for (const a of Object.keys(ARCH)) { const base = POLICIES[a]; if (!base) continue; const S = smartLike(ARCH[a]);
    P[a] = { ...base, decide(st, ev, ctx) { if (ev.type === 'mech') return S.decide(st, ev, ctx); return base.decide(st, ev, ctx); }, between(st, c) { if (base.between) base.between(st, c); if (!st.over) manage(st, ARCH[a]); } }; }
  P.__gates = {
    policies: ['spendAlways', 'austerityAlways', 'ruleBreaker', 'privatiseAll'],
    ablations: ['privatiseAll'],
    gates: [
      (of, S, Pc) => { const sm = S(of('smart')); const a = S(of('austerityAlways')); const sp = S(of('spendAlways'));
        return { id: 'W24-rg', what: 'austerityAlways and spendAlways both lose to smart by ≥ 10 pp in time', status: sm.inTime - a.inTime >= 0.1 && sm.inTime - sp.inTime >= 0.1 ? 'met' : 'NOT met', text: `smart ${Pc(sm.inTime)} · austerityAlways ${Pc(a.inTime)} · spendAlways ${Pc(sp.inTime)}` }; },
      (of, S, Pc) => { const avg = (rs) => rs.reduce((s, r) => s + (r[14] || 0), 0) / Math.max(1, rs.length); const d = avg(of('ruleBreaker')) - avg(of('smart'));
        return { id: 'W24-cred', what: 'ruleBreaker average spread ≥ smart + 1 pp', status: d >= 100 ? 'met' : 'NOT met', text: `ruleBreaker ${(avg(of('ruleBreaker')) / 100).toFixed(2)}% · smart ${(avg(of('smart')) / 100).toFixed(2)}% · Δ ${(d / 100).toFixed(2)} pp` }; },
    ],
  };
  return P;
}
