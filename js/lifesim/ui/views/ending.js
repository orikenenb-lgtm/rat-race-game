// מסלול חיים — UI: THE END OF A LIFE (the screen after chapter 22, the age cap or the player's choice). A life summary: the path through the chapters (and the age at each), the people and where each relationship ended up, the dream, the money lessons this life itself shows,
// the final net worth in plain terms, what was given and handed on, and the life code to share. Read-only over the saved state (js/lifesim/ending.js); every line is derived, nothing here is the same for every life. Buttons: a new life (asks first), the journal (on this screen), the lobby.   [ch22]
import { h, rich, money, num } from '../dom.js';
import { endingView } from '../../ending.js';
import { storyNote } from './board.js';

let showJournal = false;      // a view choice only
const monthsText = (n) => (n === 1 ? 'חודש אחד' : n === 2 ? 'חודשיים' : n + ' חודשים');
const yearsText = (n) => (n === 1 ? 'שנה אחת' : n === 2 ? 'שנתיים' : n + ' שנים');
const HEAD = { chapter: ['סיכום חיים', 'החיים האלה, עד כאן'], age: ['סיכום חיים', 'הסיפור נסגר כאן'], choice: ['סיכום חיים', 'בחרת לסיים כאן'] };
const SUB = { chapter: 'הפרק האחרון הושלם, וכל מה שנבנה בדרך עומד לפניך.', age: 'הגעת לגיל שבו הסיפור נסגר. זה מה שנשאר מהדרך.', choice: 'אפשר להתחיל מחדש בכל רגע. זה מה שנשאר מהדרך הזאת.' };

async function copyCode(ctx, code) {
  try { await navigator.clipboard.writeText(String(code)); ctx.toast('הקוד הועתק.'); }
  catch (e) { ctx.toast('אי אפשר להעתיק כאן. הקוד כתוב על המסך.'); }
}

export function renderEnding(ctx) {
  const st = ctx.st, v = endingView(st), notes = ctx.journal().items, hd = HEAD[v.kind] || HEAD.choice, mo = v.money, g = v.giving;
  const sec = (id, title, ...kids) => h('section', { class: 'ls-endsec', 'aria-labelledby': id + 'H', id }, h('h2', { id: id + 'H' }, title), ...kids);
  return h('div', { class: 'ls-summary ls-end22', id: 'lsSummary', 'data-ended': '1', 'data-ending': v.kind },
    h('header', { class: 'ls-endhero' },
      h('p', { class: 'ls-kicker' }, hd[0]),
      h('h1', { id: 'lsH', tabindex: '-1' }, hd[1]),
      h('p', { class: 'ls-endsub' }, SUB[v.kind] || SUB.choice),
      h('p', { class: 'ls-endage' }, 'גיל ', num(v.age), ' · ', yearsText(Math.max(1, Math.round(v.months / 12))), ' מאז גיל 18')),
    sec('lsEndPath', 'הדרך',
      h('ol', { class: 'ls-endpath' }, v.path.map((c) => h('li', { 'data-chapter': c.n },
        h('span', { class: 'ls-enddot', 'aria-hidden': 'true' }),
        h('div', null, h('b', null, 'פרק ', num(c.n), ' · ', rich(c.name)), h('small', null, 'נפתח בגיל ', num(c.age), c.done != null ? ' · הושלם בגיל ' + c.done : ' · לא הושלם')))))),
    v.people.length ? sec('lsEndPeople', 'האנשים בדרך',
      h('ul', { class: 'ls-endpeople' }, v.people.map((x) => h('li', { 'data-person': x.id }, h('b', null, x.name), h('span', null, ' · ', x.role), h('small', null, x.text))))) : null,
    sec('lsEndDream', 'החלום מההתחלה',
      h('p', { class: 'ls-enddream' }, h('b', null, v.dream.name), v.dream.line ? ' — ' + v.dream.line : ''),
      v.dream.outText ? h('p', null, v.dream.outText, '.') : null, v.dream.fact ? h('p', { class: 'note' }, v.dream.fact) : null),
    v.lessons.length ? sec('lsEndLessons', 'מה החיים האלה לימדו', h('ul', { class: 'ls-lines ls-endlessons' }, v.lessons.map((t) => h('li', null, t)))) : null,
    sec('lsEndMoney', 'הכסף בסוף',
      h('p', { class: 'ls-endnw' }, money(mo.nw)),
      h('p', { class: 'note' }, 'שווי נקי: מה שיש, פחות מה שחייבים. בגיל 18 זה היה ', money(mo.open), mo.delta >= 0 ? ', והיום יותר ב־' + money(mo.delta).textContent.replace('-', '') : ', והיום פחות ב־' + money(mo.delta).textContent.replace('-', ''), '.'),
      h('div', { class: 'grid' }, [['בחשבון', money(mo.cash)], ['חובות', money(mo.debts)], mo.years > 0 ? ['מה שיש מכסה', yearsText(mo.years) + ' של הוצאות'] : null].filter(Boolean).map(([a, b]) => h('div', { class: 'row' }, h('span', null, a), h('b', null, b))))),
    g && (g.dep > 0 || g.ment > 0 || g.heirs || g.succ) ? sec('lsEndGive', 'מה עבר הלאה',
      h('ul', { class: 'ls-lines' }, [
        g.ment > 0 ? h('li', null, 'חניכה: ', monthsText(g.ment), ' עם תמר') : null,
        g.dep > 0 ? h('li', null, 'קרן נתינה: הופרש ', money(g.dep), ', חולק ', money(g.out), g.plan ? ' · ' + g.plan.causes : '') : null,
        g.heirs ? h('li', null, 'תכנון להמשכיות: ', g.heirs.text) : null,
        g.succ ? h('li', null, 'העסק ', g.succ.name, ': ', g.succ.text) : null].filter(Boolean))) : null,
    sec('lsEndCode', 'קוד החיים',
      h('p', { class: 'note' }, 'אפשר לשתף את הקוד: מי שמתחיל איתו מקבל את אותו פתיח.'),
      h('p', { class: 'ls-endcode', id: 'lsEndCode' }, num(v.seed)),
      h('div', { class: 'acts' }, h('button', { k: 'end-copy', id: 'lsEndCopy', act: () => copyCode(ctx, v.seed) }, 'להעתיק את הקוד'))),
    h('div', { class: 'acts col ls-endacts' },
      h('button', { class: 'primary', k: 'end-new', id: 'lsEndNew', act: () => ctx.askNewLife() }, 'להתחיל חיים חדשים…'),
      h('button', { k: 'end-journal', id: 'lsEndJournalBtn', 'aria-expanded': showJournal ? 'true' : 'false', act: () => { showJournal = !showJournal; ctx.redraw('lsEndJ'); } }, showJournal ? 'להסתיר את היומן' : 'לראות את היומן'),
      h('a', { class: 'ls-btn', href: ctx.lobby }, 'חזרה ללובי')),
    showJournal ? h('section', { class: 'ls-endsec ls-journal', 'aria-labelledby': 'lsEndJ', id: 'lsEndJournal' }, h('h2', { id: 'lsEndJ', tabindex: '-1' }, 'היומן'),
      notes.length ? h('div', { class: 'ls-notes' }, notes.slice(-40).reverse().map((n) => h('div', { class: 'ls-note-wrap' }, h('p', { class: 'ls-note-d' }, rich(n.date)), storyNote(n)))) : h('p', { class: 'empty' }, 'אין עדיין רגעים ביומן.')) : null);
}
