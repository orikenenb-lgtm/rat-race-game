// מסלול חיים — UI: the one place that holds the game state in the browser. It loads, resumes, sends actions to the engine
// and saves after every accepted action (CONTRACT-scene §1, §5). Nothing here decides an outcome.
//   keys: rr2-life:main (the save, through ../storage.js) · rr2-life:bak:main · rr2-life:bad:main · rr2-life:ui (view preferences)
import * as L from '../index.js';
import * as story from '../story.js';

export const SLOT = 'main';
const PREFS = L.storage.PREFIX + 'ui';
const HOOKS = { story: story.hook };

export function createStore(ls) {
  const S = { state: null, saveFailed: null, foreign: false, loadInfo: null };
  const mem = { getItem: (k) => { try { return ls.getItem(k); } catch (e) { return null; } }, setItem: (k, v) => ls.setItem(k, v) };

  /** → {kind:'game'|'empty'|'broken', ...}. Never resets anything. */
  S.boot = () => {
    let r;
    try { r = L.storage.load(mem, SLOT); } catch (e) { return { kind: 'broken', reason: 'storage', detail: String(e && e.message || e) }; }
    if (!r.ok) return r.reason === 'empty' ? { kind: 'empty' } : { kind: 'broken', reason: r.reason, backupReason: r.backupReason || null, problems: r.problems || null };
    let res;
    try { res = L.game.resume(r.state, { hooks: HOOKS }); } catch (e) { return { kind: 'broken', reason: 'resume', detail: String(e && e.message || e) }; }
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
    if (S.foreign) return { ok: false, reason: 'foreign', text: 'המשחק נפתח בלשונית אחרת. טען מחדש כדי להמשיך כאן.' };
    const r = L.game.dispatch(S.state, action, { hooks: HOOKS });
    if (r.ok) S.save();
    return r;
  };
  S.start = (seed, opts) => { S.state = L.generateOpening(seed, opts); S.foreign = false; return S.save(); };
  /** The raw text of the unreadable save (for the recovery screen's "keep a copy"). */
  S.rawSave = () => mem.getItem(L.storage.PREFIX + 'bad:' + SLOT) || mem.getItem(L.storage.PREFIX + SLOT) || '';
  /** Start over on purpose: the unreadable save stays under rr2-life:bad:main; the main key is replaced only by the new life. */
  S.hasBackup = () => L.storage.parse(mem.getItem(L.storage.PREFIX + 'bak:' + SLOT)).ok;
  S.prefs = () => { try { const o = JSON.parse(mem.getItem(PREFS) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  S.setPrefs = (patch) => { const p = { ...S.prefs(), ...patch }; try { ls.setItem(PREFS, JSON.stringify(p)); } catch (e) { /* a preference only */ } return p; };
  S.saveKey = L.storage.PREFIX + SLOT;
  return S;
}
export { L, story };
