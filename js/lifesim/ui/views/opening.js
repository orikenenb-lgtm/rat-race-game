// מסלול חיים — UI: the opening (brief v2 §16). Three short steps: the family background (drawn or chosen), the person and
// the dream, the first decision. Everything shown comes from generateOpening(seed, opts) — the same call that starts the game.
import { h, rich, money, num } from '../dom.js';
import { L } from '../store.js';
import { BG_NAME, BG_LINE, HOUSING, GENDERS, chanceText, netOf, jobName } from '../text.js';

const O = L.openings;
const pips = (n, max = 3) => h('span', { class: 'pips', role: 'img', 'aria-label': n + ' מתוך ' + max }, Array.from({ length: max }, (_, i) => h('i', { class: i < n ? 'on' : '' })));
export const newSeed = () => { const a = new Uint32Array(1); (globalThis.crypto || { getRandomValues: (x) => { x[0] = Date.now() >>> 0; } }).getRandomValues(a); return (a[0] % 999999) + 1; };
const preview = (o) => L.generateOpening(o.seed, { bg: o.bg || undefined, dream: o.dream || undefined, gender: o.gender || 'n' });
const pick = (o, body) => L.lang.pick(body, o.gender || 'n');

function steps(n) {
  const names = ['הרקע', 'מי אני', 'ההחלטה הראשונה'];
  return h('ol', { class: 'ls-steps', 'aria-label': 'שלבי הפתיחה' }, names.map((t, i) => h('li', { class: i + 1 === n ? 'on' : i + 1 < n ? 'done' : '', 'aria-current': i + 1 === n ? 'step' : null }, h('span', { class: 'num' }, String(i + 1)), ' ', t)));
}

function stepBackground(ctx, o) {
  const setSeed = (e, el) => { const v = Math.floor(Number(el.value)); if (Number.isSafeInteger(v) && v > 0 && v < 4294967296) { o.seed = v; o.seedErr = null; } else o.seedErr = 'קוד חיים הוא מספר שלם חיובי.'; ctx.redraw(); };
  const go = (bg) => () => { if (o.seedErr) return; o.bg = bg; o.dream = null; o.step = 2; ctx.redraw('lsH'); };
  return [
    h('h1', { id: 'lsH', tabindex: '-1' }, 'מסלול חיים'),
    h('p', { class: 'ls-lead' }, pick(o, 'אתה בן 18|את בת 18|גיל 18'), '. אין עדיין משכורת, יש חלום, ויש בית שממנו יצאת. מכאן כל החלטה שלך — עבודה, זמן, כסף, אנשים — נרשמת ומשפיעה על ההמשך.'),
    h('div', { class: 'ls-form', role: 'group', 'aria-labelledby': 'opFormH' },
      h('span', { id: 'opFormH', class: 'ls-form-nm' }, 'איך לפנות אליך?'),
      h('span', { class: 'ls-radio' }, GENDERS.map(([id, name, eg]) => h('button', { class: 'chip', 'aria-pressed': String((o.gender || 'n') === id), k: 'op-g-' + id, 'data-gender': id, title: eg, act: () => { o.gender = id; ctx.store.setPrefs({ form: id }); ctx.redraw(); } }, name)))),
    h('section', { class: 'ls-panel', 'aria-labelledby': 'opBgH' },
      h('h2', { id: 'opBgH' }, 'מאיזה בית יצאת?'),
      h('p', { class: 'note' }, 'הרקע קובע מה המשפחה יכולה לתת ומה היא מבקשת: כסף, מגורים, תמיכה, קשרים והתחייבויות. הוא לא קובע מי יוצא ממנו: הכישורים, האופי והחלום מוגרלים בנפרד.'),
      h('button', { class: 'primary wide ls-big', k: 'op-roll', act: go(null) }, '🎲 להגריל רקע'),
      h('p', { class: 'ls-or' }, 'או לבחור:'),
      h('div', { class: 'ls-cards3' }, O.BACKGROUNDS.map((b) => h('button', { class: 'ls-choice', k: 'op-bg-' + b.id, act: go(b.id) }, h('b', null, b.name), h('span', null, BG_LINE[b.id])))),
    ),
    h('details', { class: 'ls-panel ls-seed' },
      h('summary', null, 'קוד החיים האלה: ', num(o.seed)),
      h('p', { class: 'note' }, 'אותו קוד עם אותן בחירות נותן בדיוק אותה פתיחה. אפשר לרשום אותו כדי לשחזר, או להקליד קוד שקיבלת מחבר או מחברה.'),
      h('label', { for: 'opSeed' }, 'קוד חיים'),
      h('input', { id: 'opSeed', k: 'op-seed', type: 'text', inputmode: 'numeric', autocomplete: 'off', dir: 'ltr', value: String(o.seed), 'aria-describedby': 'opSeedErr', chg: setSeed }),
      h('p', { class: 'err', id: 'opSeedErr', role: 'alert' }, o.seedErr || ''),
    ),
  ];
}

function stepPerson(ctx, o) {
  const st = preview(o), p = st.person, hh = st.household, tpl = O.TEMPLATES.find((t) => t.id === p.tpl);
  const dream = O.DREAMS.find((d) => d.id === p.dream), rolledDream = preview({ ...o, dream: null }).person.dream;
  const conns = p.connections.map((c) => (O.CONNECTIONS.find((x) => x.id === c) || {}).name).filter(Boolean);
  const row = (a, b) => h('div', { class: 'row' }, h('span', null, a), h('b', null, b));
  return [
    h('h1', { id: 'lsH', tabindex: '-1' }, BG_NAME[p.bg]),
    h('p', { class: 'ls-lead' }, p.chosen.bg ? ['בחרת את הרקע הזה. (ההגרלה של הקוד הזה נתנה: ', BG_NAME[p.bgRolled], '.)'] : 'זה הרקע שהוגרל לך.'),
    h('section', { class: 'ls-panel', 'aria-labelledby': 'opTplH' },
      h('h2', { id: 'opTplH' }, 'הבית: ', tpl.name),
      h('p', null, rich(tpl.line)),
      tpl.pressure ? h('p', { class: 'ls-pressure' }, rich(tpl.pressure)) : null,
      h('div', { class: 'grid' },
        row('בחשבון ביום הראשון', money(hh.cash)),
        row('מגורים: ' + HOUSING[hh.housing.kind], [money(hh.housing.cost), ' לחודש']),
        hh.support ? row('תמיכה מהמשפחה' + (hh.support.condition === 'active' ? ' (רק בחודש עם עבודה)' : '') + (hh.support.monthsLeft ? ' · ' + hh.support.monthsLeft + ' חודשים' : ''), [money(hh.support.amount), ' לחודש']) : null,
        hh.obligation ? row('התחייבות: ' + hh.obligation.label, [money(hh.obligation.amount), ' לחודש']) : null,
        st.loans.length ? row('חוב פתיחה: ' + st.loans[0].label, [money(st.loans[0].balance), ' · ', money(st.loans[0].payment), ' לחודש']) : null,
        row('ערבות של המשפחה להלוואה', hh.guarantor ? 'יש' : 'אין'),
      ),
    ),
    h('section', { class: 'ls-panel', 'aria-labelledby': 'opMeH' },
      h('h2', { id: 'opMeH' }, pick(o, 'מי אתה|מי את|מי אני')),
      h('p', { class: 'note' }, 'הוגרל בנפרד מהרקע: אותו אדם היה יוצא גם מבית אחר.'),
      h('div', { class: 'grid' },
        row('השכלה', (O.EDUCATION.find((e) => e.id === p.edu) || {}).name),
        O.SKILLS.map((k) => row(O.SKILL_NAMES[k], pips(p.skills[k]))),
        row('ניסיון בעבודה עד היום', [num(st.work.expMonths), ' חודשים']),
        row('אופי', Object.keys(O.PERSONA).map((k) => O.PERSONA[k][p.traits[k]]).join(' · ')),
        row('קשרים', conns.length ? conns.join(' · ') : 'עוד אין קשר שפותח דלתות'),
      ),
    ),
    h('section', { class: 'ls-panel', 'aria-labelledby': 'opDrH' },
      h('h2', { id: 'opDrH' }, 'החלום'),
      h('p', { class: 'ls-dream' }, h('b', null, dream.name), ' — ', dream.line),
      h('p', { class: 'note' }, 'החלום הוא הכיוון, לא תנאי ניצחון. אפשר להישאר עם מה שהוגרל או לבחור אחר:'),
      h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'בחירת חלום' }, O.DREAMS.map((d) => h('button', { class: 'chip', 'aria-pressed': String(d.id === p.dream), k: 'op-dream-' + d.id, act: () => { o.dream = d.id === rolledDream ? null : d.id; ctx.redraw(); } }, d.name, d.id === rolledDream ? ' (הוגרל)' : ''))),
    ),
    h('div', { class: 'acts ls-stick' },
      h('button', { k: 'op-back', act: () => { o.step = 1; ctx.redraw('lsH'); } }, '› חזרה'),
      h('button', { class: 'primary', k: 'op-next', act: () => { o.step = 3; ctx.redraw('lsH'); } }, 'זה אני — ממשיכים ←'),
    ),
  ];
}

function stepFirst(ctx, o) {
  const st = preview(o), jobs = L.openJobs(st), closed = L.JOBS.filter((j) => !jobs.includes(j));
  if (o.job === undefined) o.job = jobs.length ? jobs[0].id : null;
  const v = L.view(st);
  const choose = (id) => () => { o.job = id; ctx.redraw(); };
  const card = (j) => h('button', { class: 'ls-choice', 'aria-pressed': String(o.job === j.id), k: 'op-job-' + j.id, act: choose(j.id) },
    h('b', null, jobName(j, o.gender || 'n')), h('span', null, 'שכר נטו בערך ', money(netOf(st, j)), ' לחודש · ', num(j.hoursWeek), ' שעות בשבוע'), h('span', null, 'סיכוי להתקבל בחודש הקרוב: ', rich(chanceText(L.hireChanceBp(st, j)))));
  return [
    h('h1', { id: 'lsH', tabindex: '-1' }, 'ההחלטה הראשונה'),
    h('p', { class: 'ls-lead' }, 'בלי הכנסה, ההוצאות שלך הן בערך ', money(v.outgo), ' בחודש, ובחשבון יש ', money(st.household.cash), '. מה עושים בחודש הראשון?'),
    h('section', { class: 'ls-panel', 'aria-labelledby': 'opJobH' },
      h('h2', { id: 'opJobH' }, 'להגיש מועמדות לעבודה'),
      h('p', { class: 'note' }, 'התשובה מגיעה ביום המשכורת, ב־', num(1), ' בחודש הבא. מי שמתקבל מקבל שכר ראשון חודש אחר כך.'),
      h('div', { class: 'ls-cards3', role: 'group', 'aria-label': 'איזו עבודה' },
        jobs.map(card),
        h('button', { class: 'ls-choice', 'aria-pressed': String(o.job === null), k: 'op-job-none', act: choose(null) }, h('b', null, 'עוד לא'), h('span', null, 'קודם להסתכל סביב. אפשר להגיש בכל חודש במסך "תוכנית".')),
      ),
      closed.length ? h('p', { class: 'note' }, 'סגור לך כרגע: ', closed.map((j) => jobName(j, o.gender || 'n')).join(' · '), ' — חסרים כישור, תעודה או קשר מתאים.') : null,
      o.job ? h('label', { class: 'ls-check' }, h('input', { type: 'checkbox', k: 'op-keep', checked: o.keep !== false, chg: (e, el) => { o.keep = el.checked; } }), h('span', null, 'להמשיך להגיש כל חודש עד שמתקבלים')) : null,
    ),
    h('div', { class: 'acts ls-stick' },
      h('button', { k: 'op-back2', act: () => { o.step = 2; ctx.redraw('lsH'); } }, '› חזרה'),
      h('button', { class: 'primary', k: 'op-start', act: () => ctx.startLife(o) }, 'להתחיל את החיים ←'),
    ),
    h('p', { class: 'note c' }, 'קוד החיים: ', num(o.seed), ' · המשחק נשמר במכשיר הזה אחרי כל פעולה.'),
  ];
}

export function renderOpening(ctx) {
  const o = ctx.ui.opening;
  return h('div', { class: 'ls-open' }, steps(o.step), o.step === 1 ? stepBackground(ctx, o) : o.step === 2 ? stepPerson(ctx, o) : stepFirst(ctx, o));
}
