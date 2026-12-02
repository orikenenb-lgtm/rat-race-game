// מסלול חיים — UI: the story card on the table (game.storyCard(state) — CONTRACT-scene §8.1). The answer is sent as the standing plan's
// `event` (CONTRACT-story §5, §7): it reaches the story engine on the next pay day, once. Until then it can be changed.
import { h, rich, money, num } from '../dom.js';
import { L } from '../store.js';
import { story3d, setCardReader } from './story3d.js';
setCardReader((st) => L.game.storyCard(st));

const TONE = { good: 'הזדמנות', neutral: 'משהו קרה', hard: 'רגע לא פשוט' };
const WHY = { cash: 'אין מספיק כסף בחשבון לבחירה הזאת.', time: 'אין בלוק זמן פנוי החודש. אפשר לפנות זמן במסך "תוכנית".' };
const nowCost = (n) => { const out = []; if (n && n.cash) out.push(n.cash < 0 ? ['עולה ', money(-n.cash)] : ['מכניס ', money(n.cash)]); if (n && n.blocks) out.push(['בלוק זמן: ', num(n.blocks)]); if (n && n.energy) out.push(['אנרגיה ', h('span', { class: 'num' }, (n.energy > 0 ? '+' : '−') + Math.abs(n.energy))]); return out; };

export function renderStoryCard(ctx) {
  const st = ctx.st, c = L.game.storyCard(st); if (!c) return null;
  const chosen = st.plan.event && st.plan.event.id === c.id ? st.plan.event.choice : null, canPlan = st.flow.state === 'board-ready' && st.status === 'active';
  const next = L.clock.cycleNext(st), payDay = !st.cycle && next ? L.clock.dateText(next.due) : L.clock.dateText((st.month + 1) * L.CAL.monthDays);
  const dflt = c.choices.find((x) => x.id === c.default), place = story3d.view(ctx, c);      // a card that happens in a 3D room (views/story3d.js); null = the plain card
  // a BILL with nothing affordable on it (later chapters): nothing can be chosen, so the card says what will happen
  const owed = c.bill && c.unpaid ? c.choices.find((x) => x.id === c.unpaid) : null;
  const answer = (id) => () => { const r = ctx.send({ type: 'plan', choice: { event: id == null ? null : { id: c.id, choice: id } } }); if (r.ok) ctx.toast(id == null ? 'התשובה בוטלה.' : 'התשובה נרשמה. היא תיכנס לתוקף ביום המשכורת, ואז ייכתב כאן מה קרה.'); };
  return h('section', { class: 'ls-panel ls-story tone-' + c.tone, 'aria-labelledby': 'lsStoryH', id: 'lsStory' },
    h('p', { class: 'ls-kicker' }, TONE[c.tone] || 'משהו קרה', c.cast.length ? [' · עם ', c.cast.map((p) => p.name).join(', ')] : null),
    h('h2', { id: 'lsStoryH', tabindex: '-1' }, rich(c.title)),
    place ? story3d.slot(ctx, place) : null,
    h('p', { class: 'ls-story-text' }, rich(c.context)),
    h('ul', { class: 'ls-story-choices' }, c.choices.map((ch) => {
      const cost = nowCost(ch.now), on = chosen === ch.id;
      const why = !ch.enabled ? (WHY[ch.why] || 'לא אפשרי כרגע.') : !canPlan ? 'אפשר לענות כשהלוח מוכן — לא באמצע תור או סצנה.' : null;
      return h('li', null,
        h('button', { class: 'ls-choice' + (on ? ' on' : ''), 'aria-pressed': String(on), k: 'story-' + ch.id, 'data-choice': ch.id, disabledWhy: why, act: why ? null : answer(ch.id) },
          h('b', null, rich(ch.label)), cost.length ? h('span', { class: 'ls-cost' }, cost.map((x, i) => [i ? ' · ' : '', x])) : h('span', { class: 'ls-cost' }, 'בלי עלות מיידית'),
          ch.later ? h('span', { class: 'ls-later' }, 'בהמשך: ', rich(ch.later)) : null),
        why ? h('p', { class: 'ls-why' }, rich(String(why))) : null);
    })),
    owed ? h('div', { class: 'ls-bill-note', id: 'lsStoryBill', role: 'note' },
      h('b', null, 'למה אי אפשר לבחור: '), 'זה חשבון שהגיע מועדו, ובחשבון הבנק אין כרגע מספיק כסף לאף אחת מהאפשרויות. ',
      h('b', null, 'מה יקרה: '), c.waitLeft > 0 ? ['אם זה לא ישתנה עד יום המשכורת של עוד ', num(c.waitLeft), c.waitLeft === 1 ? ' חודש' : ' חודשים', ', '] : 'אם זה לא ישתנה עד יום המשכורת הקרוב, ',
      'החשבון יחויב בכל זאת לפי "', rich(owed.label), '": קודם ממה שיש בחשבון, אחר כך מהמינוס עד גבול המסגרת, ומה שלא יכוסה יירשם כ"חשבון שלא שולם" ויצבור ריבית פיגורים, כמו כל חשבון אחר. ',
      'אם ייכנס כסף לפני כן, האפשרויות ייפתחו ואפשר יהיה לבחור.') : null,
    chosen ? h('p', { class: 'ls-ok', id: 'lsStoryAnswered' }, '✔ התשובה שלך נרשמה ותיכנס לתוקף ביום המשכורת (', rich(payDay), '). אחריו ייכתב ב"מה קרה" מה היא שינתה. עד אז אפשר לשנות אותה. ',
      canPlan ? h('button', { class: 'ls-link', k: 'story-undo', act: answer(null) }, 'לבטל את התשובה') : null)
      : h('p', { class: 'note' }, 'התשובה נכנסת לתוקף ביום המשכורת (', rich(payDay), '). ', c.waitLeft > 0 ? ['אפשר לחכות עוד ', num(c.waitLeft), c.waitLeft === 1 ? ' חודש' : ' חודשים', '. '] : 'זה החודש האחרון לענות. ', owed ? ['בלי תשובה: החשבון יחויב לפי "', rich(owed.label), '".'] : dflt ? ['בלי תשובה: ', rich(dflt.label), '.'] : null),
  );
}
