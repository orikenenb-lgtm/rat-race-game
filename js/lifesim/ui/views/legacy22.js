// מסלול חיים — UI of chapter 22 ("להחזיר"): the board card of handing on and giving. Read-only over boardView().lg; every button is a propose → confirm decision (game.js 'lg-set'). No advice, no right choice.   [ch22]
import { h, money, num } from '../dom.js';
import { pc, STAGE_NAME, CAUSE_NAME, GRANT_NAME, KIND_NAME } from '../../content/legacy22.js';

let cause = 'mix';      // the cause the next grant plan is written for (a view choice only; nothing is decided until the sheet is confirmed)
const why0 = (ready) => (ready ? null : 'אפשר להחליט כשהלוח מוכן.');

export function renderLegacy(ctx, lv, ready) {
  const why = why0(ready), c = lv.can, go = (what, extra = {}) => (ready ? () => ctx.propose('lg-set', { what, ...extra }) : null), d = lv.daf, m = lv.ment;
  const btn = (k, label, ok, wy, act) => h('button', { k, class: 'ls-link', disabledWhy: why || (ok ? null : wy), act: ok ? act : null }, label + '…');
  return h('section', { class: 'ls-panel ls-lg', 'aria-labelledby': 'lsLgH', id: 'lsLg' },
    h('h2', { id: 'lsLgH' }, 'להחזיר'),
    h('p', { class: 'note' }, 'סוף הדרך מתקרב, ויש מה להעביר הלאה: זמן לצעירה אחת, קרן שנותנת בלי שיחזרו אליה, תכנון להמשכיות, ובעסק, מי ממשיך אותו. אין כאן בחירה נכונה, ואין כאן תוצאה מובטחת.'),
    h('h3', null, 'חניכה'),
    h('p', null, 'מאיה · ', STAGE_NAME[m.stage], m.on ? ' · הפגישות מתקיימות' : m.m > 0 ? ' · בהפסקה' : ' · עוד לא התחלתם', ' · ', num(m.m), ' חודשי חניכה',
      m.on ? [' · לוקחת ', num(m.blocks), m.blocks === 1 ? ' בלוק' : ' בלוקים', ' בחודש'] : null),
    h('div', { class: 'acts' }, m.on ? btn('lg-ment-off', 'להפסיק את החניכה', m.can, m.why, go('ment-off')) : btn('lg-ment-on', m.m > 0 ? 'לחזור לחניכה' : 'להתחיל חניכה', m.can, m.why, go('ment-on'))),
    h('h3', null, 'קרן נתינה'),
    h('p', null, 'בקרן עכשיו ', money(d.bal), ' · הופרש בסך הכול ', money(d.dep), ' · חולק ', money(d.out), d.plan ? [' · חלוקה של ', money(d.plan.amt), ' בחודש (', CAUSE_NAME[d.plan.causes], ')'] : ' · עוד אין תוכנית חלוקה', d.funded ? ' · הקרן מכסה ' + d.ahead + ' חודשים קדימה' : ''),
    h('div', { class: 'acts' }, [0, 1, 2].map((i) => btn('lg-dep-' + i, 'להפריש ' + ['חודש', '3 חודשי', '6 חודשי'][i] + (i ? ' הוצאות' : ' הוצאות'), c.dep[i], c.whyDep[i], go('dep', { v: i })))),
    h('div', { class: 'acts' }, ['edu', 'com', 'mix'].map((x) => h('button', { k: 'lg-cause-' + x, class: 'ls-link', 'aria-pressed': cause === x ? 'true' : 'false', disabledWhy: null, act: () => { cause = x; ctx.redraw('lsLgH'); } }, (cause === x ? '✓ ' : '') + CAUSE_NAME[x]))),
    h('div', { class: 'acts' }, [0, 1, 2].map((i) => btn('lg-plan-' + i, 'חלוקה ' + GRANT_NAME[i], c.plan, null, go('plan', { v: i, c: cause })))),
    h('h3', null, 'המשכיות'),
    h('p', null, lv.heirs ? 'תכנון ההמשכיות חתום' + (lv.heirs.share > 0 ? ' · חלק לנושאים: ' + pc(lv.heirs.share) : '') : 'תכנון ההמשכיות עוד לא נחתם'),
    lv.heirs ? null : h('div', { class: 'acts' }, [0, 1, 2].map((i) => btn('lg-heirs-' + i, i === 0 ? 'לחתום, הכול למשפחה' : 'לחתום, ' + pc([0, 1000, 2500][i]) + ' לנושאים', c.heirs[i], c.whyHeirs, go('heirs', { v: i })))),
    h('h3', null, 'העסק'),
    lv.succ ? h('p', null, KIND_NAME[lv.succ.kind], ' · ', lv.succ.name, ' · נשאר לקבל ', money(lv.succ.recv)) : lv.shop ? h('p', null, lv.shop.name, ' · שווה לפי השנה האחרונה ', money(lv.shop.value)) : h('p', { class: 'note' }, 'אין עכשיו עסק שרץ מספיק זמן להעברה.'),
    lv.succ || !lv.shop ? null : h('div', { class: 'acts' }, ['sell', 'hand', 'trans'].map((k, i) => btn('lg-succ-' + k, KIND_NAME[k], c.succ[i], c.whySucc, go('succ', { k })))),
    lv.count.run > 0 || lv.count.done ? h('p', { class: 'note' }, 'ספירה: ', num(lv.count.run), ' מתוך ', num(lv.count.need), ' חודשים ברצף.') : null,
    h('p', { class: 'ls-foot' }, btn('lg-end', 'לסיים את החיים האלה ולראות סיכום', c.end, null, go('end'))));
}
