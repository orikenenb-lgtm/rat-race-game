// מסלול חיים — UI: the standing month plan (flow.js action `plan`; read by the clock on pay day and bills day). Work,
// hours, lifestyle and the time blocks of js/lifesim/time.js. The preview of a block plan and its rejection reasons come
// from time.planMonth() — the same code the month itself runs.
import { h, rich, money, num, lines, pct } from '../dom.js';
import { L } from '../store.js';
import { LIFESTYLE, HOUSING, LOAN_NO, chanceText, netOf, gg, jobNameOf } from '../text.js';

const LIMIT = { extra: [0, 1, 2], study: [0, 2, 3], side: [0, 1, 2, 3], people: [0, 1] };
const HELP = { extra: 'משמרת נוספת במשרה מלאה: עוד שכר, פחות אנרגיה.', study: 'מסלול לימודים, כשיש אחד פעיל.', side: 'זמן לעסק או לעבודה מהצד. חנות צריכה בלוק אחד לפחות.', people: 'זמן עם אנשים: +1 אנרגיה, והקשרים נשמרים.' };

export function renderPlan(ctx) {
  const st = ctx.st, ui = ctx.ui, ready = st.flow.state === 'board-ready' && st.status === 'active';
  const lock = ready ? null : 'אפשר לשנות את התוכנית כשהלוח מוכן — לא באמצע תור או סצנה.';
  const job = st.job ? L.jobById(st.job.id) : null, jobs = L.openJobs(st), prefs = ctx.store.prefs();
  const cur = st.plan.plan || st.time.plan, draft = ui.planDraft || (ui.planDraft = { extra: cur.extra | 0, study: cur.study | 0, side: cur.side | 0, people: cur.people | 0 });
  const g = gg(st), S = L.money.S, energyNow = L.time.energyOf(st);
  const pm = L.time.planMonth(st, { plan: draft, drop: st.plan.drop }), changed = L.time.PLAN_KEYS.some((k) => draft[k] !== (cur[k] | 0));
  const plan = (choice, msg, focus) => () => { const r = ctx.send({ type: 'plan', choice }, focus); if (r.ok && msg) ctx.toast(msg); return r; };
  const hours = ui.applyHours || 'full';
  const life = st.plan.lifestyle || st.household.lifestyle;
  const next = L.clock.cycleNext(st), payText = L.clock.dateText(st.cycle ? (st.month + 1) * L.CAL.monthDays : next ? next.due : 0);
  const bar = (b) => h('div', { class: 'ls-blocks', role: 'img', 'aria-label': 'חלוקת 8 הבלוקים: ' + ['work', 'extra', 'study', 'side', 'people', 'family', 'remote', 'legacy'].filter((k) => b[k] > 0).map((k) => L.time.NAMES[k] + ' ' + b[k]).concat('פנוי ' + b.free).join(', ') },
    ['work', 'extra', 'study', 'side', 'people', 'family', 'remote', 'legacy'].flatMap((k) => Array.from({ length: Math.max(0, b[k]) }, () => h('i', { class: 'b-' + k, title: L.time.NAMES[k] }))), Array.from({ length: Math.max(0, b.free) }, () => h('i', { class: 'b-free', title: 'פנוי' })));
  return h('div', { class: 'ls-plan' },
    h('h1', { id: 'lsH', tabindex: '-1' }, 'תוכנית החודש'),
    h('p', { class: 'ls-sub' }, h('button', { class: 'ls-link', k: 'pl-help', act: () => { ui.helpOpen = 'plan'; ctx.go('advisor', 'advHelpH'); } }, '❔ איך התוכנית עובדת (חינם)')),
    h('p', { class: 'ls-lead' }, 'מה שנקבע כאן נכנס לתוקף ביום המשכורת הקרוב (', rich(payText), ') ונשאר עד שמשנים אותו. בקשה חד־פעמית — מועמדות, מעבר דירה, הלוואה, פירעון — מתבצעת פעם אחת.'),
    lock ? h('p', { class: 'ls-warn', id: 'lsPlanLock' }, lock) : null,
    h('div', { class: 'ls-cols' },
      h('section', { class: 'ls-panel', 'aria-labelledby': 'plJobH' },
        h('h2', { id: 'plJobH', tabindex: '-1' }, 'עבודה'),
        job ? [h('p', null, g('אתה עובד|את עובדת|העבודה שלך'), ': ', h('b', null, jobNameOf(st, job)), st.job.hours === 'part' ? ' (משרה חלקית)' : ' (משרה מלאה)', ' · שכר נטו ', money(L.netPay(st.job.gross)), ' לחודש.', st.job.ending ? ' הודעת על עזיבה / פוטרת — זה החודש האחרון.' : ''),
          h('div', { class: 'acts' },
            st.job.base != null ? h('button', { k: 'pl-hours', disabledWhy: lock, act: lock ? null : plan({ hours: (st.plan.hours || st.job.hours || 'full') === 'part' ? 'full' : 'part' }, 'שינוי היקף המשרה נרשם.') }, (st.plan.hours || st.job.hours || 'full') === 'part' ? 'לעבור למשרה מלאה' : 'לעבור למשרה חלקית (פחות שכר, יותר זמן)') : null,
            st.plan.quit ? h('button', { k: 'pl-quit', disabledWhy: lock, act: lock ? null : plan({ quit: null }, 'ביטלת את הודעת העזיבה.') }, 'לבטל את הודעת העזיבה') : h('button', { k: 'pl-quit', disabledWhy: lock, act: lock ? null : () => ctx.askQuit() }, 'להתפטר…'))]
          : h('p', null, 'אין לך עבודה כרגע. בלי שכר, החשבון יורד בכל יום חיובים.'),
        st.plan.apply ? h('p', { class: 'ls-ok', id: 'lsApplied' }, '✔ הוגשה מועמדות: ', h('b', null, jobNameOf(st, L.jobById(st.plan.apply))), st.plan.hours === 'part' && !job ? ' (משרה חלקית)' : '', '. התשובה ביום המשכורת (', rich(payText), '). ', h('button', { class: 'ls-link', k: 'pl-unapply', disabledWhy: lock, act: lock ? null : plan({ apply: null }, 'המועמדות בוטלה.') }, 'לבטל')) : null,
        h('h3', null, job ? 'להגיש מועמדות למשרה אחרת' : 'להגיש מועמדות'),
        h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'היקף המשרה המבוקש' }, [['full', 'משרה מלאה'], ['part', 'משרה חלקית']].map(([id, t]) => h('button', { class: 'chip', 'aria-pressed': String(hours === id), k: 'pl-h-' + id, act: () => { ui.applyHours = id; ctx.redraw(); } }, t))),
        h('ul', { class: 'ls-acts' }, jobs.filter((j) => !job || j.id !== job.id).map((j) => h('li', { class: 'ls-act' },
          h('button', { class: 'ls-actbtn', k: 'pl-apply-' + j.id, 'data-job': j.id, disabledWhy: lock, act: lock ? null : plan({ apply: j.id, hours }, 'המועמדות נרשמה. התשובה ביום המשכורת.') },
            h('span', { class: 'ls-act-label' }, jobNameOf(st, j)), h('span', { class: 'ls-act-meta' }, 'נטו בערך ', money(netOf(st, j, hours)), ' · סיכוי בחודש הקרוב ', rich(chanceText(L.hireChanceBp(st, j)))))))),
        L.JOBS.some((j) => !jobs.includes(j)) ? h('p', { class: 'note' }, 'סגור לך כרגע: ', L.JOBS.filter((j) => !jobs.includes(j)).map((j) => jobNameOf(st, j)).join(' · '), '.') : null,
        h('label', { class: 'ls-check' }, h('input', { type: 'checkbox', id: 'lsKeep', k: 'pl-keep', checked: !!prefs.keep, chg: (e, el) => { ctx.store.setPrefs({ keep: el.checked ? (st.plan.apply || prefs.lastApply || (jobs[0] && jobs[0].id) || null) : null, keepHours: hours }); ctx.redraw(); } }), h('span', null, 'להמשיך להגיש כל חודש עד שמתקבלים', prefs.keep ? [' (', (L.jobById(prefs.keep) || {}).name || '', ')'] : null)),
        h('p', { class: 'note' }, 'מועמדות היא בקשה חד־פעמית: בלי הסימון הזה צריך להגיש מחדש אחרי כל תשובה שלילית.')),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'plTimeH' },
        h('h2', { id: 'plTimeH' }, 'הזמן שלך: 8 בלוקים בחודש'),
        bar(pm.blocks),
        h('ul', { class: 'ls-legend' }, [['work', pm.blocks.work], ['extra', pm.blocks.extra], ['study', pm.blocks.study], ['side', pm.blocks.side], ['people', pm.blocks.people], ['family', pm.blocks.family | 0], ['remote', pm.blocks.remote | 0], ['legacy', pm.blocks.legacy | 0]].filter(([, n]) => n > 0).map(([k, n]) => h('li', null, h('i', { class: 'b-' + k }), L.time.NAMES[k], ' ', num(n))), h('li', null, h('i', { class: 'b-free' }), 'פנוי ', num(Math.max(0, pm.blocks.free)))),
        L.time.PLAN_KEYS.map((k) => h('div', { class: 'ls-stepper', role: 'group', 'aria-labelledby': 'plK' + k },
          h('span', { id: 'plK' + k, class: 'ls-stepper-nm' }, h('b', null, L.time.NAMES[k]), h('small', null, HELP[k])),
          h('span', { class: 'ls-stepper-ops' }, LIMIT[k].map((n) => h('button', { class: 'chip', 'aria-pressed': String(draft[k] === n), k: 'pl-' + k + '-' + n, 'data-plan': k + ':' + n, 'aria-label': L.time.NAMES[k] + ': ' + n + ' בלוקים', act: () => { draft[k] = n; ctx.redraw(); } }, num(n)))))),
        pm.rejected.length ? h('ul', { class: 'ls-reject', id: 'lsPlanReject', role: 'alert' }, pm.rejected.map((r) => h('li', null, '✖ ', rich(r.text), r.from === 'kept' ? ' (התוכנית הקיימת צומצמה)' : ''))) : null,
        h('p', { id: 'lsPlanEnergy' }, 'אנרגיה בחודש כזה: ', num(pm.energy.before), ' ← ', num(pm.energy.after), pm.energy.lines.length ? [' (', pm.energy.lines.map(([k, d], i) => [i ? ', ' : '', L.time.NAMES[k], ' ', h('span', { class: 'num' }, (d > 0 ? '+' : '−') + Math.abs(d))]), ')'] : null, '.', pm.extraPay ? [' משמרות נוספות: ', money(pm.extraPay, { sign: true }), ' ברוטו.'] : null),
        energyNow === 0 && (pm.dropped || pm.eased) ? h('div', { class: 'ls-drop', id: 'lsDrop' },
          h('h3', null, 'האנרגיה אפסה: על מה מוותרים בחודש הבא?'),
          pm.eased ? h('p', { class: 'ls-ok' }, 'התוכנית כבר הוקלה לעומת החודש שעבר, ולכן לא נדרש ויתור נוסף.')
            : [h('p', { class: 'note' }, 'חודש שמתחיל באנרגיה 0 עובר בלי פעילות אחת. בלי בחירה מוותרים על הראשונה ברשימה. ויתור על עבודה הוא חודש בלי שכר.'),
              h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'על מה לוותר' }, L.time.DROP_ORDER.filter((k) => (k === 'work' ? pm.load.blocks > 0 : pm.plan[k] > 0)).map((k) =>
                h('button', { class: 'chip', 'aria-pressed': String(pm.dropped === k), k: 'pl-drop-' + k, 'data-drop': k, disabledWhy: lock, act: lock ? null : plan({ drop: k }, 'נרשם: בחודש הבא מוותרים על ' + L.time.NAMES[k] + '.', 'pl-drop-' + k) }, L.time.NAMES[k])))]) : null,
        h('div', { class: 'acts' },
          h('button', { class: 'primary', id: 'lsPlanSave', k: 'pl-save', disabledWhy: lock || (!pm.ok ? 'התוכנית לא אפשרית: ' + pm.rejected.filter((r) => r.from === 'choice').map((r) => r.text).join('; ') : !changed ? 'זו כבר התוכנית שלך.' : null), act: lock || !pm.ok || !changed ? null : () => { const r = ctx.send({ type: 'plan', choice: { plan: { ...draft } } }, 'pl-save'); if (r.ok) { ui.planDraft = null; ctx.toast('תוכנית הזמן נשמרה. היא נכנסת לתוקף ביום המשכורת.'); ctx.redraw(); } } }, 'לשמור את תוכנית הזמן'),
          changed ? h('button', { k: 'pl-reset', act: () => { ui.planDraft = null; ctx.redraw(); } }, 'לבטל שינויים') : null),
        h('details', null, h('summary', null, 'החוקים של זמן ואנרגיה'), lines(L.time.rulesText(st)))),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'plLifeH' },
        h('h2', { id: 'plLifeH' }, 'רמת חיים ומגורים'),
        h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'רמת חיים' }, L.ECON.lifestyles.map((id) => h('button', { class: 'chip', 'aria-pressed': String(life === id), k: 'pl-life-' + id, disabledWhy: lock || (st.arrangement && id === 'comfortable' ? 'לא זמין בזמן הסדר חוב.' : null), act: lock || (st.arrangement && id === 'comfortable') ? null : plan({ lifestyle: id }, 'רמת החיים נרשמה.', 'pl-life-' + id) }, LIFESTYLE[id], ' · ', money(L.livingCost(st, id))))),
        h('p', { class: 'note' }, 'הוצאות המחיה לחודש, בלי מגורים. שינוי נכנס לתוקף ביום החיובים הקרוב.'),
        housing(ctx, lock, plan)),
      credit(ctx, lock, plan, payText)),
  );
}

/** Where one lives: a renter may move to a room in a shared flat, or back (choice.move — sim/credit.js stepMove). */
function housing(ctx, lock, plan) {
  const st = ctx.st, hh = st.household.housing, H = L.ECON.housing, S = L.money.S, ix = (x) => L.money.indexed(S(x), st.macro.cpiPpm);
  if (hh.kind === 'family') return [h('h3', null, 'מגורים'), h('p', { class: 'note', id: 'lsMoveNo' }, HOUSING.family, ' · ', money(hh.cost), ' לחודש. מעבר דירה אפשרי כאן רק למי שכבר משלם שכירות.')];
  const to = hh.kind === 'room' ? 'rent' : 'room', why = lock || (to === 'rent' && st.arrangement ? 'בזמן הסדר חוב אי אפשר לעבור לדירה יקרה יותר.' : null), asked = st.plan.move === to;
  return [h('h3', { id: 'plMoveH' }, 'מגורים'),
    h('p', null, 'עכשיו: ', h('b', null, HOUSING[hh.kind]), ' · ', money(hh.cost), ' לחודש.'),
    asked ? h('p', { class: 'ls-ok', id: 'lsMoveAsked' }, '✔ המעבר ל', HOUSING[to], ' יתבצע ביום המשכורת הקרוב. ', h('button', { class: 'ls-link', k: 'pl-move-undo', disabledWhy: lock, act: lock ? null : plan({ move: null }, 'המעבר בוטל.', 'pl-move') }, 'לבטל'))
      : h('button', { class: 'ls-actbtn', k: 'pl-move', id: 'lsMove', 'data-move': to, disabledWhy: why, act: why ? null : plan({ move: to }, 'המעבר נרשם. הוא יתבצע ביום המשכורת הקרוב.', 'pl-move-undo') },
        h('span', { class: 'ls-act-label' }, to === 'room' ? 'לעבור לחדר בדירת שותפים' : 'לעבור לדירה משלך'),
        h('span', { class: 'ls-act-meta' }, 'שכירות ', money(ix(H[to].rent)), ' לחודש (', ix(H[to].rent) < hh.cost ? ['חיסכון של ', money(hh.cost - ix(H[to].rent))] : ['תוספת של ', money(ix(H[to].rent) - hh.cost)], ') · המעבר עצמו עולה ', money(ix(H[to].cost)), ' פעם אחת')),
    why && !lock ? h('p', { class: 'ls-why' }, '✖ ', why) : null];
}

const AMOUNTS = [2000, 5000, 10000, 20000], MONTHS = [12, 24, 36], REPAY = [500, 1000, 2500];
/** rules ≥ 5 — the bank refused because of ITS limit: a lender outside the bank offers the same sum (sim/nonbank.js). The
 *  terms and the risk are on the screen before the button; the sheet that the button opens repeats every term. */
function nonbankOffer(ctx, lock, offer, d) {
  const st = ctx.st, ui = ctx.ui;
  if (!L.rulesOf(st).v5 || offer.ok || !['dti', 'too-large', 'too-many-loans'].includes(offer.reason)) return null;
  const subs = L.business.activeBusiness(st) ? ['card', 'guarantee'] : ['card'], sub = subs.includes(ui.nbSub) ? ui.nbSub : 'card';
  const q = L.nonbank.quote(st, { sub, amount: d.amount, months: Math.max(12, d.months) });
  if (!q.ok && (q.reason === 'bank-no' || q.reason === 'rules')) return null;
  return h('div', { class: 'ls-nb', id: 'lsNb' },
    h('h3', { id: 'plNbH' }, 'אשראי חוץ־בנקאי'),
    h('p', { class: 'note' }, 'הבנק הגיע לגבול שלו. מלווים אחרים מוכנים לתת יותר — ביוקר. ההלוואה מהבנק נשארת הדרך הזולה והבטוחה.'),
    subs.length > 1 ? h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'איזה מלווה' }, subs.map((x) => h('button', { class: 'chip', 'aria-pressed': String(sub === x), k: 'pl-nb-' + x, act: () => { ui.nbSub = x; ctx.redraw(); } }, L.nonbank.LABEL[x]))) : null,
    q.ok ? [h('p', { id: 'lsNbOffer' }, rich(L.nonbank.LABEL[sub]), ': החזר של ', h('b', null, money(q.payment)), ' בחודש, ריבית שנתית ', rich(pct(q.rateBp)), ' (פריים ועוד ', rich(pct(q.spreadBp)), '), עמלת פתיחה ', money(q.fee), '. עלות כוללת בריבית של היום: ', h('b', null, money(q.total)), '.'),
      h('p', { class: 'ls-risk', id: 'lsNbRisk' }, '⚠ ', rich(`הסיכון: אחרי ${L.ECON.v5.nonbank.callMissed} תשלומים שלא שולמו, גם לא ברצף, המלווה דורש את כל היתרה בבת אחת, ועוד הוצאות גבייה.`)),
      h('button', { k: 'pl-nb-take', id: 'lsNbTake', disabledWhy: lock, act: lock ? null : () => ctx.propose('nonbank-take', { sub, amount: d.amount, months: Math.max(12, d.months) }) }, 'לראות את כל התנאים לפני חתימה')]
      : h('p', { class: 'ls-why', id: 'lsNbNo' }, '✖ ', rich(q.text)));
}

/** A loan request and an early repayment (choice.borrow / choice.repay): both are carried out once, on bills day. */
function credit(ctx, lock, plan, payText) {
  const st = ctx.st, ui = ctx.ui, S = L.money.S, cash = st.household.cash;
  const d = ui.loan || (ui.loan = { amount: S(AMOUNTS[1]), months: MONTHS[0] }), offer = L.loanOffer(st, d.amount, d.months);
  const debts = st.loans.filter((l) => l.balance > 0).map((l) => ({ id: l.id, name: l.label || 'הלוואה', balance: l.balance, payment: l.payment }));
  if (st.arrangement) debts.unshift({ id: 'arrangement', name: 'הסדר החוב', balance: st.arrangement.balance, payment: L.arrangementDue(st) });
  const rp = ui.repay && debts.some((x) => x.id === ui.repay.loanId) ? ui.repay : (ui.repay = debts.length ? { loanId: debts[0].id, amount: S(REPAY[0]) } : null);
  const target = rp ? debts.find((x) => x.id === rp.loanId) : null, payNow = rp ? Math.min(rp.amount, cash, target.balance) : 0;
  const asked = st.plan.borrow, askedRp = st.plan.repay, askedDebt = askedRp ? debts.find((x) => x.id === askedRp.loanId) : null;
  return h('section', { class: 'ls-panel', 'aria-labelledby': 'plDebtH', id: 'lsCredit' },
    h('h2', { id: 'plDebtH', tabindex: '-1' }, 'הלוואה ופירעון'),
    h('h3', null, 'לבקש הלוואה מהבנק'),
    asked ? h('p', { class: 'ls-ok', id: 'lsLoanAsked' }, '✔ ביקשת ', money(asked.amount), ' ל־', num(asked.months), ' חודשים. הבנק מחליט ביום החיובים הקרוב, לפי המצב באותו יום. ', h('button', { class: 'ls-link', k: 'pl-loan-undo', disabledWhy: lock, act: lock ? null : plan({ borrow: null }, 'בקשת ההלוואה בוטלה.', 'pl-loan') }, 'לבטל'))
      : [h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'סכום ההלוואה' }, AMOUNTS.map((a) => h('button', { class: 'chip', 'aria-pressed': String(d.amount === S(a)), k: 'pl-la-' + a, 'data-loan-amount': a, act: () => { d.amount = S(a); ctx.redraw(); } }, money(S(a))))),
        h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'לכמה חודשים' }, MONTHS.map((m) => h('button', { class: 'chip', 'aria-pressed': String(d.months === m), k: 'pl-lm-' + m, 'data-loan-months': m, act: () => { d.months = m; ctx.redraw(); } }, num(m), ' חודשים'))),
        offer.ok ? h('p', { id: 'lsLoanOffer' }, 'לפי המצב היום הבנק היה מאשר: החזר של ', h('b', null, money(offer.payment)), ' בחודש, ריבית שנתית ', rich(pct(offer.rateBp)), ' (פריים ועוד ', rich(pct(offer.rateBp - st.macro.primeBp)), '), עמלה חד־פעמית ', money(offer.fee), '. סך הכול יוחזרו בערך ', money(offer.payment * d.months), '.')
          : h('p', { class: 'ls-why', id: 'lsLoanNo' }, '✖ לפי המצב היום הבנק היה מסרב: ', rich(LOAN_NO[offer.reason] || offer.reason), offer.reason === 'dti' && offer.maxPayment > 0 ? [' ההחזר הגבוה ביותר שאפשר: ', money(offer.maxPayment), '.'] : null),
        h('button', { k: 'pl-loan', id: 'lsLoanAsk', disabledWhy: lock || (!offer.ok ? 'הבנק היה מסרב לבקשה הזאת היום.' : null), act: lock || !offer.ok ? null : plan({ borrow: { amount: d.amount, months: d.months } }, 'הבקשה נרשמה. הבנק מחליט ביום החיובים.', 'pl-loan-undo') }, 'לבקש את ההלוואה'),
        h('p', { class: 'note' }, 'הלוואה היא התחייבות קבועה גם אם ההכנסה נפסקת. שאלה ליועץ על זה: במסך "יועץ ועזרה".'),
        nonbankOffer(ctx, lock, offer, d)],
    h('h3', null, 'פירעון מוקדם'),
    !debts.length ? h('p', { class: 'empty', id: 'lsRepayNone' }, 'אין כרגע הלוואה או הסדר חוב לפרוע.')
      : askedRp && askedDebt ? h('p', { class: 'ls-ok', id: 'lsRepayAsked' }, '✔ ביום החיובים הקרוב יירדו עד ', money(askedRp.amount), ' על חשבון ', rich(askedDebt.name), ' — מהמזומן בלבד, ולא יותר ממה שיהיה בחשבון. ', h('button', { class: 'ls-link', k: 'pl-repay-undo', disabledWhy: lock, act: lock ? null : plan({ repay: null }, 'הפירעון בוטל.', 'pl-repay') }, 'לבטל'))
        : [debts.length > 1 ? h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'איזה חוב' }, debts.map((x) => h('button', { class: 'chip', 'aria-pressed': String(rp.loanId === x.id), k: 'pl-rd-' + x.id, act: () => { rp.loanId = x.id; ctx.redraw(); } }, rich(x.name), ' · ', money(x.balance)))) : h('p', null, rich(target.name), ': נשארו ', money(target.balance), ' · ', money(target.payment), ' לחודש.'),
          h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'כמה לפרוע' }, [...REPAY.map((a) => [S(a), money(S(a))]), [target.balance, 'הכול']].map(([amt, label], i) => h('button', { class: 'chip', 'aria-pressed': String(rp.amount === amt), k: 'pl-ra-' + i, 'data-repay': String(amt), act: () => { rp.amount = amt; ctx.redraw(); } }, label))),
          h('p', { id: 'lsRepayNote', class: payNow < Math.min(rp.amount, target.balance) ? 'ls-warn' : 'note' }, payNow < Math.min(rp.amount, target.balance) ? ['בחשבון יש היום ', money(cash), ' — יירד רק מה שיהיה בו ביום החיובים.'] : ['יירד ביום החיובים (אחרי ', rich(payText), '), מהמזומן בלבד. מה שנפרע מראש מקטין את הריבית ומקצר את החוב.']),
          h('button', { k: 'pl-repay', id: 'lsRepayAsk', disabledWhy: lock || (cash <= 0 ? 'אין מזומן בחשבון.' : null), act: lock || cash <= 0 ? null : plan({ repay: { loanId: rp.loanId, amount: rp.amount } }, 'הפירעון נרשם ליום החיובים.', 'pl-repay-undo') }, 'לפרוע ביום החיובים')]);
}
