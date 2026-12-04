// מסלול חיים — UI: the summary of a life (brief v2 §19: where it started, what was built, the people, the crises that
// were passed) — and the end screen of a life that stopped (only a life on the first rules can stop: a collapse there is
// the end; on later rules it becomes a debt arrangement). Read-only: every line is a field of the saved state.
import { h, rich, money, num, lines } from '../dom.js';
import { L, story } from '../store.js';
import { BG_NAME, HOUSING, jobNameOf } from '../text.js';
import { storyNote } from './board.js';
import { renderEnding } from './ending.js';      // [ch22]

const row = (a, b, cls = '') => h('div', { class: 'row ' + cls }, h('span', null, a), h('b', null, b));
const CLOSE = ['עוד רחוק', 'מכרים', 'קשר רגיל', 'קשר טוב', 'קרובים', 'קרובים מאוד'];
const monthsText = (n) => (n === 1 ? 'חודש אחד' : n + ' חודשים');

export function renderSummary(ctx) {
  if (ctx.st.status === 'complete') return renderEnding(ctx);      // [ch22] the story of the life ended: the life summary
  const st = ctx.st, p = st.person, O = L.openings, ended = st.status !== 'active';
  const tpl = O.TEMPLATES.find((t) => t.id === p.tpl) || { name: '' }, dream = O.DREAMS.find((d) => d.id === p.dream) || { name: p.dream };
  // every chapter that was played, not only the first (game.js playedChapters); `ch` is the one being played now
  const played = L.game.playedChapters(st), ch = played[played.length - 1], nw = L.netWorth(st), open = st.goals.openNetWorth, job = st.job ? L.jobById(st.job.id) : null;
  const owned = st.assets || [], people = story.peopleView(st).filter((x) => x.met), notes = ctx.journal().items;
  const answered = st.story && Array.isArray(st.story.history) ? st.story.history.filter((x) => x.choice != null).length : 0;
  const rec = st.record || {}, crises = [];
  if (st.shock && st.shock.count > 0) crises.push(`${st.shock.count === 1 ? 'הוצאה לא צפויה אחת' : st.shock.count + ' הוצאות לא צפויות'} — שולמו או נרשמו.`);
  if (st.work.lastLayoff != null) crises.push(`פיטורים (האחרונים בחודש ${st.work.lastLayoff + 1})` + (st.job ? ' — ומאז יש שוב עבודה.' : '.'));
  if (rec.arrangements > 0) crises.push(`${rec.arrangements === 1 ? 'הסדר חוב אחד' : rec.arrangements + ' הסדרי חוב'}` + (st.arrangement ? ' — אחד מהם עדיין פעיל.' : ' — כולם נסגרו.'));
  if (rec.written > 0) crises.push(`חוב שנמחק מעל התקרה: ${L.money.fmt(rec.written)}.`);
  for (const a of owned.filter((x) => x.status !== 'active')) crises.push(`${a.kind === 'business' ? 'חנות שנסגרה' : 'שותפות שהסתיימה'}: ${a.name}.`);
  if (st.arrears.balance > 0) crises.push(`יש עכשיו חשבונות שלא שולמו: ${L.money.fmt(st.arrears.balance)}.`);
  const lost = played.reduce((a, c) => a.concat(c.rows.filter((r) => r.lost != null && !r.done).map((r) => c.chapter + ':' + r.id)), []);
  if (lost.length) crises.push(`${lost.length === 1 ? 'יעד אחד שהושג הפסיק' : lost.length + ' יעדים שהושגו הפסיקו'} להיספר, ומחכים לחזור.`);
  return h('div', { class: 'ls-summary', id: 'lsSummary', 'data-ended': ended ? '1' : '0' },
    h('p', { class: 'ls-kicker' }, ended ? 'סוף הדרך של החיים האלה' : 'סיכום החיים עד עכשיו'),
    h('h1', { id: 'lsH', tabindex: '-1' }, ended ? 'החיים האלה נעצרו' : 'גיל ' + L.ageYears(st) + (st.month ? ' — ' + monthsText(st.month) + ' מאז גיל 18' : ' — החודש הראשון')),
    ended ? h('section', { class: 'ls-panel ls-end', 'aria-labelledby': 'endH', id: 'lsEnd' },
      h('h2', { id: 'endH' }, 'מה קרה'),
      h('p', null, 'בחודש ', num((st.endedMonth == null ? st.month : st.endedMonth) + 1), ' החובות עברו את הסף: חשבונות שלא שולמו בגובה שלושה חודשי הוצאות, או שלושה תשלומי הלוואה שלא שולמו ברצף. בכללים שהחיים האלה התחילו בהם, זה היה הסוף.'),
      h('p', null, h('b', null, 'בכללים של היום קריסה כזאת היא לא סוף.'), ' היא הופכת להסדר חוב: כל החובות מתאחדים לחוב אחד בתשלום קבוע, והחיים ממשיכים — עם הגבלות, ועם דרך חזרה.'),
      h('div', { class: 'acts col' },
        h('button', { class: 'primary', k: 'end-upgrade', id: 'lsEndUpgrade', act: () => ctx.askUpgrade() }, 'להמשיך לפי הכללים החדשים…'),
        h('button', { k: 'end-new', id: 'lsEndNew', act: () => ctx.askNewLife() }, 'להתחיל חיים חדשים…'),
        h('a', { class: 'ls-btn', href: ctx.lobby }, 'חזרה ללובי'))) : null,
    h('div', { class: 'ls-cols' },
      h('section', { class: 'ls-panel', 'aria-labelledby': 'smStartH', id: 'lsSumStart' },
        h('h2', { id: 'smStartH' }, 'מאיפה התחלת'),
        h('div', { class: 'grid' },
          row('הבית', [BG_NAME[p.bg] || p.bg, tpl.name ? ' · ' + tpl.name : '']),
          row('שווי נקי בגיל 18', money(open)),
          row('החלום', dream.name),
          row('קוד החיים', num(st.seed)))),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'smBuiltH', id: 'lsSumBuilt' },
        h('h2', { id: 'smBuiltH' }, 'מה בנית'),
        h('div', { class: 'grid' },
          row('שווי נקי היום', money(nw), 'big-row'),
          row('השינוי מאז גיל 18', money(nw - open, { sign: true })),
          row('בחשבון', money(st.household.cash)),
          row('עבודה', job ? jobNameOf(st, job) + ' · מאז חודש ' + (st.job.since + 1) : 'בלי עבודה כרגע'),
          row('חודשים עם משכורת', num(st.work.employedMonths)),
          row('מגורים', HOUSING[st.household.housing.kind] || st.household.housing.kind),
          played.map((c) => row(['פרק ', num(c.chapter), ' — ', rich(c.name)], h('span', { 'data-sum-chapter': c.chapter, 'data-done': c.done.length, 'data-total': c.total }, num(c.done.length), ' מתוך ', num(c.total), ' יעדים',
            c.completedMonth != null ? [' · הושלם בחודש ', num(c.completedMonth + 1)] : c.chapter === ch.chapter ? ' · הפרק הנוכחי' : '')))),
        owned.length ? [h('h3', null, 'עסקים'), h('ul', { class: 'ls-lines' }, owned.map((a) => h('li', null, rich(a.name), ' — ', a.status === 'active' ? [a.kind === 'business' ? 'חנות פעילה' : 'שותפות פעילה', ', שווה היום ', money(L.realisable(a))] : 'נסגר')))] : h('p', { class: 'note' }, 'עוד אין עסק או נכס.')),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'smPplH', id: 'lsSumPeople' },
        h('h2', { id: 'smPplH' }, 'האנשים'),
        people.length ? h('ul', { class: 'ls-people' }, people.map((x) => h('li', null, h('b', null, x.name), ' · ', x.role, ' — ', x.left != null ? 'כבר לא בסביבה' : CLOSE[Math.max(0, Math.min(5, x.closeness))]))) : h('p', { class: 'empty' }, 'עוד לא נוצר קשר שנזכר.'),
        h('p', { class: 'note' }, 'כרטיסים שנענו עד עכשיו: ', num(answered), '.')),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'smCrisisH', id: 'lsSumCrises' },
        h('h2', { id: 'smCrisisH' }, 'משברים בדרך'),
        crises.length ? lines(crises) : h('p', { class: 'empty' }, 'עד עכשיו בלי משבר: בלי פיטורים, בלי הסדר חוב ובלי הוצאה לא צפויה.'))),
    notes.length ? h('section', { class: 'ls-panel ls-journal', 'aria-labelledby': 'smStoryH' }, h('h2', { id: 'smStoryH' }, 'רגעים מהדרך'),
      h('div', { class: 'ls-notes' }, notes.slice(-8).reverse().map((n) => h('div', { class: 'ls-note-wrap' }, h('p', { class: 'ls-note-d' }, rich(n.date)), storyNote(n))))) : null,
    ended ? null : h('div', { class: 'acts' }, h('button', { class: 'primary', k: 'sum-back', id: 'lsSumBack', act: () => ctx.go('board', 'lsH') }, 'חזרה ללוח ←'),
      st.rules >= 6 && st.flow.state === 'board-ready' ? h('button', { k: 'sum-end', id: 'lsSumEnd', act: () => { ctx.go('board', 'lsH'); ctx.propose('lg-set', { what: 'end' }); } }, 'לסיים את החיים האלה…') : null),      // [ch22] the player may end the life and see the short summary
  );
}
