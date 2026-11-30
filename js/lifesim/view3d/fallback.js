// מסלול חיים · view3d — the light alternative: a 2D card of the same character, shown when there is no WebGL, when the
// context is lost, when the model did not arrive, or when the player picks "תצוגה קלה". No three.js, no canvas.
// The picture (assets/lifesim/cast/hero-card.webp) is a still of the 3D model itself, so both modes show one character.
export const CARD_IMAGE = 'assets/lifesim/cast/hero-card.webp';
export const REASON_TEXT = Object.freeze({
  '2d': 'בחרת בתצוגה הקלה: תמונה במקום תלת־ממד. היא חוסכת סוללה ועובדת בכל מכשיר.',
  'no-webgl': 'הדפדפן או המכשיר הזה לא מפעילים תלת־ממד (WebGL 2), ולכן מוצגת תמונה. שום דבר במשחק לא נחסם.',
  'context-lost': 'התצוגה התלת־ממדית נעצרה (המכשיר פינה זיכרון גרפי). בינתיים מוצגת תמונה, והתלת־ממד יחזור לבד כשיתאפשר.',
  'load-failed': 'קובץ הדמות לא הגיע (אולי אין חיבור). בינתיים מוצגת תמונה.',
  'load-timeout': 'טעינת הדמות נמשכה יותר מדי זמן. בינתיים מוצגת תמונה.',
});
export const CARD_FACTS = Object.freeze(['גיל 18, בתחילת הדרך', 'חולצת פולו כתומה, מכנסיים כחולים כהים, נעליים בהירות', 'שיער חום קצר']);

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

/** Fill `host` with the card. `onRetry` (optional) adds the "try 3D again" button. */
export function renderFallback(host, { reason, base = '', onRetry, detail } = {}) {
  host.textContent = '';
  const card = el('figure', 'v3-card'); card.dataset.reason = reason || '';
  const img = el('img', 'v3-card-img'); img.alt = 'הדמות הראשית: דמות צעירה בחולצת פולו כתומה ובמכנסיים כחולים, עומדת רגועה'; img.decoding = 'async'; img.width = 360; img.height = 540; img.src = base + CARD_IMAGE;
  img.addEventListener('error', () => { img.hidden = true; card.classList.add('v3-card-noimg'); }, { once: true });
  const cap = el('figcaption', 'v3-card-text');
  cap.append(el('h3', 'v3-card-title', 'הדמות שלך'), el('p', 'v3-card-why', detail || REASON_TEXT[reason] || REASON_TEXT['no-webgl']));
  cap.lastChild.setAttribute('role', 'status');
  const ul = el('ul', 'v3-card-facts'); for (const f of CARD_FACTS) ul.append(el('li', '', f)); cap.append(ul);
  if (onRetry) { const b = el('button', 'v3-retry', 'לנסות שוב תלת־ממד'); b.type = 'button'; b.dataset.k = 'v3-retry'; b.addEventListener('click', () => onRetry()); cap.append(b); }
  card.append(img, cap); host.append(card);
  return card;
}
