// מסלול חיים — UI: the one place that holds the game state in the browser. It loads, resumes, sends actions to the engine
// and saves after every accepted action (CONTRACT-scene §1, §5). Nothing here decides an outcome.
//   keys: rr2-life:main (the save, through ../storage.js) · rr2-life:bak:main · rr2-life:bad:main
//         rr2-life:ui (view preferences) · rr2-life:log:main (the UI's own journal of "what happened" — texts the engine
//         already returned, kept so that they survive a reload; never read by the engine and never an input to it)
// The story runs inside game.dispatch / game.resume by default (CONTRACT-scene §8.1): nothing is passed here.
// `story` is imported only for three read-only helpers that index.js does not re-export (peopleView, turnText, eventById).
import * as L from '../index.js';
import * as story from '../story.js';

export const SLOT = 'main';
const PREFS = L.storage.PREFIX + 'ui', LOG = L.storage.PREFIX + 'log:' + SLOT, LOG_KEEP = 60;

export function createStore(ls) {
  const S = { state: null, saveFailed: null, foreign: false, loadInfo: null };
  const mem = { getItem: (k) => { try { return ls.getItem(k); } catch (e) { return null; } }, setItem: (k, v) => ls.setItem(k, v) };

  /** → {kind:'game'|'empty'|'broken', ...}. Never resets anything. */
  S.boot = () => {
    let r;
    try { r = L.storage.load(mem, SLOT); } catch (e) { return { kind: 'broken', reason: 'storage', detail: String(e && e.message || e) }; }
    if (!r.ok) return r.reason === 'empty' ? { kind: 'empty' } : { kind: 'broken', reason: r.reason, backupReason: r.backupReason || null, problems: r.problems || null };
    let res = { steps: [] };
    try { if (r.state.status === 'active') res = L.game.resume(r.state); } catch (e) { return { kind: 'broken', reason: 'resume', detail: String(e && e.message || e) }; }
    S.state = r.state; S.loadInfo = { source: r.source, recoveredFrom: r.recoveredFrom || null, resumed: res };
    if (res.steps.length || r.source !== 'main') S.save();
    return { kind: 'game', ...S.loadInfo };
  };
  S.save = () => {
    if (S.foreign) return { ok: false, reason: 'foreign' };
    let r; try { r = L.storage.save(mem, SLOT, S.state); } catch (e) { r = { ok: false, reason: 'storage' }; }
    S.saveFailed = r.ok ? null : r.reason;
    return r;
  };
  /** One action through the engine; saved when accepted. The caller re-reads S.state afterwards. */
  S.send = (action) => {
    if (!S.state) return { ok: false, reason: 'no-game' };
    if (S.foreign) return { ok: false, reason: 'foreign', text: 'המשחק נפתח בלשונית אחרת. צריך לטעון מחדש כדי להמשיך כאן.' };
    const r = L.game.dispatch(S.state, action);
    if (r.ok) S.save();
    return r;
  };
  S.start = (seed, opts) => { S.state = L.generateOpening(seed, opts); S.foreign = false; S.clearJournal(); return S.save(); };
  /** "להמשיך לפי הכללים החדשים": the engine's own upgradeRules(), then a save. → {ok, from, revived} | {ok:false, reason} */
  S.upgrade = () => {
    if (!S.state || S.foreign) return { ok: false, reason: 'no-game' };
    const r = L.upgradeRules(S.state);
    if (r.ok) S.save();
    return r;
  };
  /** The raw text of the unreadable save (for the recovery screen's "keep a copy"). */
  S.rawSave = () => mem.getItem(L.storage.PREFIX + 'bad:' + SLOT) || mem.getItem(L.storage.PREFIX + SLOT) || '';
  S.hasBackup = () => L.storage.parse(mem.getItem(L.storage.PREFIX + 'bak:' + SLOT)).ok;
  S.prefs = () => { try { const o = JSON.parse(mem.getItem(PREFS) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  S.setPrefs = (patch) => { const p = { ...S.prefs(), ...patch }; try { ls.setItem(PREFS, JSON.stringify(p)); } catch (e) { /* a preference only */ } return p; };

  /* The journal: {v, seed, last, items[]} — only for the life whose seed it carries. */
  const blank = () => ({ v: 1, seed: S.state ? S.state.seed : 0, last: null, items: [] });
  S.journal = () => {
    try { const o = JSON.parse(mem.getItem(LOG) || 'null'); if (o && o.v === 1 && S.state && o.seed === S.state.seed && Array.isArray(o.items)) return o; } catch (e) { /* unreadable → empty */ }
    return blank();
  };
  const put = (j) => { if (S.foreign) return; try { ls.setItem(LOG, JSON.stringify(j)); } catch (e) { /* the journal is a convenience; the save is what matters */ } };
  S.addJournal = (items) => { if (!items.length) return; const j = S.journal(); j.items.push(...items); if (j.items.length > LOG_KEEP) j.items.splice(0, j.items.length - LOG_KEEP); put(j); };
  S.setLast = (last) => { const j = S.journal(); j.last = last; put(j); };
  S.clearJournal = () => { try { ls.removeItem(LOG); } catch (e) { /* nothing to clear */ } };
  S.saveKey = L.storage.PREFIX + SLOT;
  return S;
}
export { L, story };
