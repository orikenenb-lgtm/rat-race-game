// מסלול חיים — UI: the standing month plan (flow.js action `plan`; read by the clock on pay day and bills day). Work,
// hours, lifestyle and the time blocks of js/lifesim/time.js. The preview of a block plan and its rejection reasons come
// from time.planMonth() — the same code the month itself runs.
import { h, rich, money, num, lines } from '../dom.js';
import { L } from '../store.js';
import { LIFESTYLE, chanceText, netOf } from '../text.js';

const LIMIT = { extra: [0, 1, 2], study: [0, 2, 3], side: [0, 1, 2, 3], people: [0, 1] };
const HELP = { extra: 'משמרת נוספת במשרה מלאה: עוד שכר, פחות אנרגיה.', study: 'מסלול לימודים, כשיש אחד פעיל.', side: 'זמן לעסק או לפרויקט צד. חנות צריכה בלוק אחד לפחות.', people: 'זמן עם אנשים: +1 אנרגיה, והקשרים נשמרים.' };

export function renderPlan(ctx) {
  const st = ctx.st, ui = ctx.ui, ready = st.flow.state === 'board-ready' && st.status === 'active';
  const lock = ready ? null : 'אפשר לשנות את התוכנית כשהלוח מוכן — לא באמצע תור או סצנה.';
  const job = st.job ? L.jobById(st.job.id) : null, jobs = L.openJobs(st), prefs = ctx.store.prefs();
  const cur = st.plan.plan || st.time.plan, draft = ui.planDraft || (ui.planDraft = { extra: cur.extra | 0, study: cur.study | 0, side: cur.side | 0, people: cur.people | 0 });
  const pm = L.time.planMonth(st, { plan: draft }), changed = L.time.PLAN_KEYS.some((k) => draft[k] !== (cur[k] | 0));
  const plan = (choice, msg, focus) => () => { const r = ctx.send({ type: 'plan', choice }, focus); if (r.ok && msg) ctx.announce(msg); return r; };
  const hours = ui.applyHours || 'full';
  const life = st.plan.lifestyle || st.household.lifestyle;
  const next = L.clock.cycleNext(st), payText = L.clock.dateText(st.cycle ? (st.month + 1) * L.CAL.monthDays : next ? next.due : 0);
  const bar = (b) => h('div', { class: 'ls-blocks', role: 'img', 'aria-label': 'חלוקת 8 הבלוקים: ' + ['work', 'extra', 'study', 'side', 'people'].filter((k) => b[k] > 0).map((k) => L.time.NAMES[k] + ' ' + b[k]).concat('פנוי ' + b.free).join(', ') },
    ['work', 'extra', 'study', 'side', 'people'].flatMap((k) => Array.from({ length: Math.max(0, b[k]) }, () => h('i', { class: 'b-' + k, title: L.time.NAMES[k] }))), Array.from({ length: Math.max(0, b.free) }, () => h('i', { class: 'b-free', title: 'פנוי' })));
  return h('div', { class: 'ls-plan' },
    h('h1', { id: 'lsH', tabindex: '-1' }, 'תוכנית החודש'),
    h('p', { class: 'ls-lead' }, 'מה שנקבע כאן נכנס לתוקף ביום המשכורת הקרוב (', rich(payText), ') ונשאר עד שתשנה.'),
    lock ? h('p', { class: 'ls-warn', id: 'lsPlanLock' }, lock) : null,
    h('div', { class: 'ls-cols' },
      h('section', { class: 'ls-panel', 'aria-labelledby': 'plJobH' },
        h('h2', { id: 'plJobH' }, 'עבודה'),
        job ? [h('p', null, 'אתה עובד: ', h('b', null, job.name), st.job.hours === 'part' ? ' (משרה חלקית)' : ' (משרה מלאה)', ' · שכר נטו ', money(L.netPay(st.job.gross)), ' לחודש.', st.job.ending ? ' הודעת על עזיבה / פוטרת — זה החודש האחרון.' : ''),
          h('div', { class: 'acts' },
            st.job.base != null ? h('button', { k: 'pl-hours', disabledWhy: lock, act: lock ? null : plan({ hours: (st.plan.hours || st.job.hours || 'full') === 'part' ? 'full' : 'part' }, 'שינוי היקף המשרה נרשם.') }, (st.plan.hours || st.job.hours || 'full') === 'part' ? 'לעבור למשרה מלאה' : 'לעבור למשרה חלקית (פחות שכר, יותר זמן)') : null,
            st.plan.quit ? h('button', { k: 'pl-quit', disabledWhy: lock, act: lock ? null : plan({ quit: null }, 'ביטלת את הודעת העזיבה.') }, 'לבטל את הודעת העזיבה') : h('button', { k: 'pl-quit', disabledWhy: lock, act: lock ? null : () => ctx.askQuit() }, 'להתפטר…'))]
          : h('p', null, 'אין לך עבודה כרגע. בלי שכר, החשבון יורד בכל יום חיובים.'),
        st.plan.apply ? h('p', { class: 'ls-ok', id: 'lsApplied' }, '✔ הוגשה מועמדות: ', h('b', null, (L.jobById(st.plan.apply) || {}).name), st.plan.hours === 'part' && !job ? ' (משרה חלקית)' : '', '. התשובה ביום המשכורת (', rich(payText), '). ', h('button', { class: 'ls-link', k: 'pl-unapply', disabledWhy: lock, act: lock ? null : plan({ apply: null }, 'המועמדות בוטלה.') }, 'לבטל')) : null,
        h('h3', null, job ? 'להגיש מועמדות למשרה אחרת' : 'להגיש מועמדות'),
        h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'היקף המשרה המבוקש' }, [['full', 'משרה מלאה'], ['part', 'משרה חלקית']].map(([id, t]) => h('button', { class: 'chip', 'aria-pressed': String(hours === id), k: 'pl-h-' + id, act: () => { ui.applyHours = id; ctx.redraw(); } }, t))),
        h('ul', { class: 'ls-acts' }, jobs.filter((j) => !job || j.id !== job.id).map((j) => h('li', { class: 'ls-act' },
          h('button', { class: 'ls-actbtn', k: 'pl-apply-' + j.id, 'data-job': j.id, disabledWhy: lock, act: lock ? null : plan({ apply: j.id, hours }, 'המועמדות נרשמה. התשובה ביום המשכורת.') },
            h('span', { class: 'ls-act-label' }, j.name), h('span', { class: 'ls-act-meta' }, 'נטו בערך ', money(netOf(st, j, hours)), ' · סיכוי בחודש הקרוב ', rich(chanceText(L.hireChanceBp(st, j)))))))),
        L.JOBS.some((j) => !jobs.includes(j)) ? h('p', { class: 'note' }, 'סגור לך כרגע: ', L.JOBS.filter((j) => !jobs.includes(j)).map((j) => j.name).join(' · '), '.') : null,
        h('label', { class: 'ls-check' }, h('input', { type: 'checkbox', id: 'lsKeep', k: 'pl-keep', checked: !!prefs.keep, chg: (e, el) => { ctx.store.setPrefs({ keep: el.checked ? (st.plan.apply || prefs.lastApply || (jobs[0] && jobs[0].id) || null) : null, keepHours: hours }); ctx.redraw(); } }), h('span', null, 'להמשיך להגיש כל חודש עד שמתקבלים', prefs.keep ? [' (', (L.jobById(prefs.keep) || {}).name || '', ')'] : null)),
        h('p', { class: 'note' }, 'מועמדות היא בקשה חד־פעמית: בלי הסימון הזה צריך להגיש מחדש אחרי כל תשובה שלילית.')),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'plTimeH' },
        h('h2', { id: 'plTimeH' }, 'הזמן שלך: 8 בלוקים בחודש'),
        bar(pm.blocks),
        h('ul', { class: 'ls-legend' }, [['work', pm.blocks.work], ['extra', pm.blocks.extra], ['study', pm.blocks.study], ['side', pm.blocks.side], ['people', pm.blocks.people]].filter(([, n]) => n > 0).map(([k, n]) => h('li', null, h('i', { class: 'b-' + k }), L.time.NAMES[k], ' ', num(n))), h('li', null, h('i', { class: 'b-free' }), 'פנוי ', num(Math.max(0, pm.blocks.free)))),
        L.time.PLAN_KEYS.map((k) => h('div', { class: 'ls-stepper', role: 'group', 'aria-labelledby': 'plK' + k },
          h('span', { id: 'plK' + k, class: 'ls-stepper-nm' }, h('b', null, L.time.NAMES[k]), h('small', null, HELP[k])),
          h('span', { class: 'ls-stepper-ops' }, LIMIT[k].map((n) => h('button', { class: 'chip', 'aria-pressed': String(draft[k] === n), k: 'pl-' + k + '-' + n, 'data-plan': k + ':' + n, 'aria-label': L.time.NAMES[k] + ': ' + n + ' בלוקים', act: () => { draft[k] = n; ctx.redraw(); } }, num(n)))))),
        pm.rejected.length ? h('ul', { class: 'ls-reject', id: 'lsPlanReject', role: 'alert' }, pm.rejected.map((r) => h('li', null, '✖ ', rich(r.text), r.from === 'kept' ? ' (התוכנית הקיימת צומצמה)' : ''))) : null,
        h('p', { id: 'lsPlanEnergy' }, 'אנרגיה בחודש כזה: ', num(pm.energy.before), ' ← ', num(pm.energy.after), pm.energy.lines.length ? [' (', pm.energy.lines.map(([k, d], i) => [i ? ', ' : '', L.time.NAMES[k], ' ', h('span', { class: 'num' }, (d > 0 ? '+' : '−') + Math.abs(d))]), ')'] : null, '.', pm.extraPay ? [' משמרות נוספות: ', money(pm.extraPay, { sign: true }), ' ברוטו.'] : null),
        pm.dropped ? h('p', { class: 'ls-warn' }, 'האנרגיה אפסה: בחודש הבא מוותרים על ', L.time.NAMES[pm.dropped], '.') : null,
        h('div', { class: 'acts' },
          h('button', { class: 'primary', id: 'lsPlanSave', k: 'pl-save', disabledWhy: lock || (!pm.ok ? 'התוכנית לא אפשרית: ' + pm.rejected.filter((r) => r.from === 'choice').map((r) => r.text).join('; ') : !changed ? 'זו כבר התוכנית שלך.' : null), act: lock || !pm.ok || !changed ? null : () => { const r = ctx.send({ type: 'plan', choice: { plan: { ...draft } } }, 'pl-save'); if (r.ok) { ui.planDraft = null; ctx.announce('תוכנית הזמן נשמרה.'); ctx.redraw(); } } }, 'לשמור את תוכנית הזמן'),
          changed ? h('button', { k: 'pl-reset', act: () => { ui.planDraft = null; ctx.redraw(); } }, 'לבטל שינויים') : null),
        h('details', null, h('summary', null, 'החוקים של זמן ואנרגיה'), lines(L.time.RULES_TEXT))),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'plLifeH' },
        h('h2', { id: 'plLifeH' }, 'רמת חיים'),
        h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'רמת חיים' }, L.ECON.lifestyles.map((id) => h('button', { class: 'chip', 'aria-pressed': String(life === id), k: 'pl-life-' + id, disabledWhy: lock, act: lock ? null : plan({ lifestyle: id }, 'רמת החיים נרשמה.', 'pl-life-' + id) }, LIFESTYLE[id], ' · ', money(L.livingCost(st, id))))),
        h('p', { class: 'note' }, 'הוצאות המחיה לחודש, בלי מגורים. שינוי נכנס לתוקף ביום החיובים הקרוב.'))),
  );
}
