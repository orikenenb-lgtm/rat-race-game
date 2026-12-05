// מסלול חיים — saves. Local only, unranked, its own keys and its own schema number (nothing here reads or writes the board
// game's rr2-save-* slots, rr2-progress or the server). The storage object is injected (localStorage in the browser, a Map-like
// stub in Node tests); nothing is touched at import time.
//   key  rr2-life:<slot>        the save        {app, schema, sum, state}
//   key  rr2-life:bak:<slot>    the previous good save (one generation), written before every overwrite
//   key  rr2-life:bad:<slot>    a copy of an unreadable save, kept for support — never deleted silently (written by load()
//                               when the main save cannot be read, and by save() before it writes over such a save)
// load() never resets: an unreadable save falls back to the backup and says so; when both are unreadable it returns
// {ok:false} and the caller shows the recovery screen (GDD §12).
import { hashStr } from './rng.js';
import { SCHEMA, migrate, problems } from './state.js';

export const APP = 'rr-lifesim';
export const PREFIX = 'rr2-life:';
const key = (slot) => PREFIX + slot, bakKey = (slot) => PREFIX + 'bak:' + slot, badKey = (slot) => PREFIX + 'bad:' + slot;

/** State → the text that is stored. */
export function serialize(st) {
  const body = JSON.stringify(st);
  return '{"app":"' + APP + '","schema":' + st.schema + ',"sum":' + hashStr(body) + ',"state":' + body + '}';
}
/** Stored text → {ok:true, state, migrated} | {ok:false, reason: 'empty'|'corrupt'|'not-ours'|'checksum'|'newer'|'migration'|'invalid', problems?} */
export function parse(text) {
  if (typeof text !== 'string' || !text) return { ok: false, reason: 'empty' };
  let w; try { w = JSON.parse(text); } catch (e) { return { ok: false, reason: 'corrupt' }; }
  if (!w || w.app !== APP || !w.state || typeof w.state !== 'object') return { ok: false, reason: 'not-ours' };
  if (hashStr(JSON.stringify(w.state)) !== w.sum) return { ok: false, reason: 'checksum' };
  if (w.state.schema > SCHEMA) return { ok: false, reason: 'newer', schema: w.state.schema };
  let mg, p;
  try { mg = migrate(w.state); if (mg.ok) p = problems(mg.state); }                                // a checksum-valid but malformed save (a null entry, a wrong type) must read as 'invalid', never throw
  catch (e) { return { ok: false, reason: 'invalid', problems: ['malformed: ' + (e && e.message)] }; }
  if (!mg.ok) return { ok: false, reason: 'migration', detail: mg.reason };
  if (p.length) return { ok: false, reason: 'invalid', problems: p };
  return { ok: true, state: mg.state, migrated: mg.steps > 0, from: mg.from };
}
const get = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } };
const set = (s, k, v) => { try { s.setItem(k, v); return true; } catch (e) { return false; } };

/** Write a save. The previous good save becomes the backup first. → {ok:true} | {ok:false, reason:'invalid'|'storage'} */
export function save(storage, slot, st) {
  const p = problems(st); if (p.length) return { ok: false, reason: 'invalid', problems: p };   // never store a broken state over a good one
  const text = serialize(st), old = get(storage, key(slot));
  if (old && old !== text) {                                                                    // best effort: a full disk must not block the save itself
    if (parse(old).ok) set(storage, bakKey(slot), old);
    else set(storage, badKey(slot), old);                                                       // unreadable (corrupt, foreign, invalid, newer): the evidence is kept, never silently replaced
  }
  if (!set(storage, key(slot), text)) return { ok: false, reason: 'storage' };
  return { ok: true, bytes: text.length };
}
/** Read a save. → {ok:true, state, source:'main'|'backup', recoveredFrom?} | {ok:false, reason, mainReason, backupReason} */
export function load(storage, slot) {
  const raw = get(storage, key(slot)); const a = parse(raw);
  if (a.ok) return { ok: true, state: a.state, source: 'main', migrated: a.migrated };
  if (a.reason === 'empty') { const b0 = parse(get(storage, bakKey(slot))); return b0.ok ? { ok: true, state: b0.state, source: 'backup', recoveredFrom: 'empty' } : { ok: false, reason: 'empty' }; }
  if (a.reason !== 'newer') set(storage, badKey(slot), raw);                                    // keep the evidence; a newer save is left exactly as it is
  const b = parse(get(storage, bakKey(slot)));
  if (b.ok && a.reason !== 'newer') return { ok: true, state: b.state, source: 'backup', recoveredFrom: a.reason, problems: a.problems };
  return { ok: false, reason: a.reason, mainReason: a.reason, backupReason: b.reason, problems: a.problems };
}
