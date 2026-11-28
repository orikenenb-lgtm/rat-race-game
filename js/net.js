// Supabase RPC client for מירוץ העכברים. All calls go to public.rr_* functions (security definer, checked by player id+secret).
// Identity lives in localStorage ('rr-player' = {id, secret, nickname}). No Supabase auth session is used.
const SB = 'https://xvqaxphyfqdzkddmoosu.supabase.co';
const SBK = 'sb_publishable_w3ubvawN4BnqOul66NSaLg_KM6yTJhc';
const KEY = 'rr-player';
const FN_VERIFY = `${SB}/functions/v1/verify-result`;
const FN_ROOM = `${SB}/functions/v1/room`;     // live rooms (NOT deployed; only called when the `rooms` flag is on)
import { metaOf } from './worlds/meta.js';
import { looksOpen } from './worlds/open-economy.js';
/** worlds wave 0: a world whose meta says ranked:false (w5 … until the DB migration) is free play / private rooms only.
 *  ∞ הכלכלה הפתוחה: every season id (x<season>-<seed>) is local only — never sent, whatever else the payload says. */
export const unrankedWorld = (id) => !!id && (looksOpen(id) || (metaOf(id) || {}).ranked === false);   // looksOpen: canonical or not

const ERR = {
  unauthorized: 'החשבון שלך לא מזוהה בשרת.',
  group_not_found: 'לא מצאנו קבוצה עם הקוד הזה',
  group_full: 'הקבוצה מלאה (50 שחקנים)',
  not_member: 'אתה לא חבר בקבוצה הזו',
  too_many_groups: 'הגעת למקסימום של 20 קבוצות',
  bad_nickname: 'כינוי צריך להיות 2–20 תווים',
  bad_name: 'שם קבוצה צריך להיות 2–40 תווים',
  bad_title: 'שם אתגר צריך להיות 2–50 תווים',
  bad_world: 'המפה לא קיימת',
  bad_profession: 'דמות לא קיימת',
  bad_days: 'משך אתגר: 1–30 ימים',
  too_many_challenges: 'יש כבר 5 אתגרים פעילים בקבוצה',
  challenge_closed: 'האתגר הזה כבר נסגר',
  challenge_not_found: 'האתגר לא נמצא',
  already_finished: 'כבר סיימת את המשחק הזה',
  result_not_found: 'המשחק לא נמצא בשרת',
  already_sent_today: 'כבר שלחת לו זריקות היום',
  player_not_found: 'השחקן לא נמצא בקבוצה',
  rate_limited: 'יותר מדי עדכונים היום',
  no_actions: 'אין יומן מהלכים למשחק הזה',
  not_finished: 'המשחק עוד לא נשלח לשרת',
  engine_unavailable: 'השרת מתעדכן — ננסה שוב בעוד רגע',
  stale_checkpoint: 'יש שמירה חדשה יותר בשרת',
  diverged_checkpoint: 'המשחק הזה המשיך במכשיר אחר — טוענים את השמירה מהשרת',   // T6 §8.1 (server trigger: NOT applied, awaiting the owner)
  state_too_big: 'השמירה גדולה מדי',
  // live rooms (draft rooms.sql + Edge `room`, behind the `rooms` flag) — docs/full-upgrade/ONLINE.md §3–§4
  room_not_found: 'לא מצאנו חדר פתוח עם הקוד הזה. אולי הוא כבר התחיל, נסגר, או שהקוד שגוי.',
  room_full: 'החדר מלא',
  too_many_rooms: 'יש לך כבר 3 חדרים פתוחים. סיים או צא מאחד מהם קודם.',
  bad_settings: 'אחת ההגדרות לא תקינה',
  not_in_room: 'אתה לא נמצא בחדר הזה',
  not_host: 'רק מי שפתח את החדר יכול לעשות את זה',
  room_started: 'המשחק בחדר כבר התחיל',
  room_not_playing: 'המשחק בחדר כבר לא פעיל',
  bad_char: 'הדמות הזו לא קיימת במפה הזו',
  bad_seat: 'השחקן כבר לא בחדר',
  not_ready: 'עוד לא כולם מוכנים',
  not_enough_players: 'צריך עוד שחקנים כדי להתחיל',
  seat_finished: 'המשחק שלך בחדר כבר נגמר',
  not_your_roll: 'כבר הטלת בסבב הזה — מחכים ליריבים',
  stale: 'המצב התעדכן — רואים עכשיו את המצב האחרון',
  illegal_action: 'אי אפשר לעשות את זה עכשיו',
  action_id_reused: 'הפעולה כבר נשלחה',
  version_mismatch: 'יש גרסה חדשה של המשחק — רענן את הדף',
  version_changed: 'השרת עודכן באמצע המשחק בחדר',
  bad_reaction: 'תגובה לא מוכרת',
  bad_action: 'פעולה לא תקינה',
  too_big: 'הבקשה גדולה מדי',
  too_many_actions: 'יותר מדי פעולות במשחק הזה',
  server_error: 'משהו השתבש בשרת. נסה שוב.',
  offline: 'אין חיבור לשרת. בדוק את האינטרנט ונסה שוב.',
  // groups v2 + competitions (draft groups_v2.sql / competitions.sql)
  bad_description: 'תיאור: עד 200 תווים, בלי תווים מיוחדים',
  bad_role: 'תפקיד לא מוכר',
  member_not_found: 'החבר כבר לא בקבוצה',
  not_allowed: 'אין לך הרשאה לעשות את זה בקבוצה',
  bad_window: 'חלון זמן לא תקין: לפחות שעה ועד 30 יום',
  bad_rules: 'כללי התחרות לא תקינים',
  already_cancelled: 'התחרות כבר בוטלה',
  challenge_cancelled: 'התחרות הזו בוטלה',
  not_started: 'התחרות עוד לא התחילה',
  late_join: 'ההצטרפות לתחרות הזו כבר נסגרה',
  attempt_open: 'יש לך ניסיון פתוח — סיים אותו קודם',
  attempts_used: 'ניצלת את כל הניסיונות בתחרות הזו',
  bad_before: 'בקשה לא תקינה',
  // moderation + in-room chat (draft 20261126_admin_mod_chat.sql; docs/full-upgrade/ADMIN_CHAT.md)
  banned: 'החשבון שלך הושעה על ידי מנהל המשחק: בינתיים אי אפשר להיכנס לחדרים, לכתוב בצ\'אט או להצטרף לקבוצות. אפשר להמשיך לשחק לבד.',
  chat_empty: 'ההודעה ריקה',
  chat_too_long: 'עד 120 תווים בהודעה',
  chat_link: 'אי אפשר לשלוח קישורים בצ\'אט 🙂',
  chat_phone: 'אסור לשתף מספרי טלפון בצ\'אט — שומרים על עצמנו 🙂',
  chat_email: 'אסור לשתף כתובות מייל בצ\'אט — שומרים על עצמנו 🙂',
  chat_handle: 'בלי שמות משתמש ורשתות חברתיות בצ\'אט — משחקים כאן 🙂',
  chat_bad_word: 'בואו נשמור על שפה נעימה 🙂 ההודעה לא נשלחה',
  chat_closed: 'הצ\'אט של החדר הזה כבר נסגר',
  msg_not_found: 'ההודעה כבר לא קיימת',
  cannot_report_self: 'אי אפשר לדווח על הודעה שלך',
  not_admin: 'רק מנהל המשחק יכול לעשות את זה',
  cannot_ban_self: 'אי אפשר להשעות את עצמך',
  cannot_kick_self: 'אי אפשר להוציא את עצמך',
  not_banned: 'השחקן לא מושעה',
  bad_reason: 'סיבה: 2–200 תווים',
  room_not_open: 'החדר כבר לא פתוח',
  player_not_in_room: 'השחקן כבר לא בחדר',
  // account deletion (20261127_delete_account.sql; docs/full-upgrade/ACCOUNT_DELETION.md)
  confirm_mismatch: 'הכינוי שהקלדת לא תואם לכינוי של החשבון',
  admin_cannot_delete: 'את החשבון של מנהל המשחק אי אפשר למחוק מכאן. כתבו לנו במייל.',
  missing_rpc: 'האפשרות הזו עוד לא זמינה בשרת. נסו שוב מאוחר יותר.',
};

let me = null;
try { me = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { me = null; }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (e) {} };
const auth = () => { if (!me) throw new Error('צריך לבחור כינוי קודם'); return { p_id: me.id, p_secret: me.secret }; };

/* ---------------- recovery codes (T01 v2) + identity backups (T06) */
let progressSrc = null;
const parseJson = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
function progressBlob() { try { const b = progressSrc && progressSrc.blob ? progressSrc.blob() : null; return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch (e) { return null; } }
function progressRaw() { try { const r = progressSrc && progressSrc.raw ? progressSrc.raw() : null; return typeof r === 'string' ? r : null; } catch (e) { return null; } }
const encodeCode = (arr) => btoa(unescape(encodeURIComponent(JSON.stringify(arr))));
/** code → {id, secret, nickname, progress|null}; any other shape throws (the same message as the site before v2) */
function decodeCode(code) {
  let arr; try { arr = JSON.parse(decodeURIComponent(escape(atob(String(code).replace(/\s+/g, ''))))); } catch (e) { throw new Error('קוד שחזור לא תקין'); }
  if (!Array.isArray(arr) || typeof arr[0] !== 'string' || typeof arr[1] !== 'string' || !arr[0] || !arr[1]) throw new Error('קוד שחזור לא תקין');
  const pz = arr[3] && typeof arr[3] === 'object' && !Array.isArray(arr[3]) ? arr[3] : null;
  return { id: arr[0], secret: arr[1], nickname: typeof arr[2] === 'string' ? arr[2] : '', progress: pz };
}
// Its own key, not 'rr2-bak:…': the saves.js of the site before this one evicts and caps rr2-bak: items, and its account.js deletes
// rr2-bak:rr-player — a rollback must never lose another account's only copy. Old sites ignore this key entirely.
// Policy (coordinator 2026-11-28): bounded and visible — ≤ 5 entries, an entry expires after 90 days (pruned when this module loads,
// never during a restore), listed for the player (identityBackups / forgetBackup), cleared on request by the account-deletion dialog.
const IDBAK = 'rr2-id-bak', IDBAK_MAX = 5, IDBAK_TTL = 90 * 864e5;
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
function readIdBak() { const r = parseJson(lsGet(IDBAK)); return r && Array.isArray(r.items) ? { v: 1, items: r.items.filter((x) => x && typeof x.raw === 'string') } : { v: 1, items: [] }; }
/** write rr2-id-bak: through js/saves.js's quota path when progress.js registered it (progressSrc.write), else plain setItem. → bool */
function writeIdBak(items) {
  const val = JSON.stringify({ v: 1, items });
  try { if (progressSrc && typeof progressSrc.write === 'function') { const r = progressSrc.write(IDBAK, val); if (r && r.ok) return true; if (r && r.ok === false) return false; } } catch (e) { /* fall back */ }
  try { localStorage.setItem(IDBAK, val); return true; } catch (e) { return false; }
}
function setIdBak(items) { if (items.length) return writeIdBak(items); try { localStorage.removeItem(IDBAK); } catch (e) { /* ignore */ } return true; }
/** copy the identity on this device (and its rr2-progress) into rr2-id-bak — newest first, one item per player id, ≤ 5.
 *  Throws when it cannot be stored: an identity is never replaced without its copy. On a full storage only the NEW item's progress copy
 *  is left out (older entries are never thinned). */
function backupIdentity(cur) {
  const rec = readIdBak();
  const item = { at: Date.now(), reason: 'restore', raw: JSON.stringify(cur) }; const pr = progressRaw(); if (pr) item.progress = pr;
  const rest = rec.items.filter((x) => (parseJson(x.raw) || {}).id !== cur.id);
  if (writeIdBak([item, ...rest].slice(0, IDBAK_MAX))) return;
  const { progress: _p, ...bare } = item; void _p;
  if (!writeIdBak([bare, ...rest].slice(0, IDBAK_MAX))) throw new Error('אין מקום במכשיר לשמור את החשבון הנוכחי לפני השחזור. פנה מקום ונסה שוב.');
}
/** remove every identity-backup entry of one player id */
function dropIdBak(id) {
  if (!id) return;
  const rec = readIdBak(); const items = rec.items.filter((x) => (parseJson(x.raw) || {}).id !== id);
  if (items.length !== rec.items.length) setIdBak(items);
}
/** the newest stored rr2-progress copy of a player id (or null) */
function idBakProgress(id) { const it = readIdBak().items.find((x) => (parseJson(x.raw) || {}).id === id && typeof x.progress === 'string'); return it ? it.progress : null; }
(function pruneIdBak() {   // (c) 90-day expiry, at module load only
  try { const rec = readIdBak(); const cut = Date.now() - IDBAK_TTL; const items = rec.items.filter((x) => +x.at > cut); if (items.length !== rec.items.length) setIdBak(items); } catch (e) { /* ignore */ }
})();
/** check the candidate with the server (the live identity is untouched until then), then make it the identity (backing up a different
 *  one first). The candidate's own backup entries are NOT dropped here: progress.adoptRestore drops them once it used their progress
 *  (net.dropIdentityBackup); until then the newest copy rides along as localProgress. A failed write of rr-player throws (no silent "restored"). */
async function adopt(cand, transfer, localProgress) {
  const prev = me;
  let p;
  try { p = await rpc('rr_profile', { p_id: cand.id, p_secret: cand.secret }); }
  catch (e) { throw new Error('קוד שחזור לא תקין'); }
  const differentId = !!(prev && prev.id && prev.id !== cand.id);
  if (differentId) backupIdentity(prev);   // throws → nothing changed
  const next = { ...cand }; if (p && typeof p.nickname === 'string' && p.nickname) next.nickname = p.nickname;
  try { localStorage.setItem(KEY, JSON.stringify(next)); if ((parseJson(localStorage.getItem(KEY)) || {}).id !== next.id) throw new Error('verify'); }
  catch (e) { throw new Error('לא הצלחנו לשמור את החשבון במכשיר (אין מקום?). החשבון הקודם נשאר. פנה מקום ונסה שוב.'); }
  me = next;
  const lp = localProgress || idBakProgress(cand.id);
  return { ...(p || {}), transfer: transfer || null, differentId, previous: differentId ? { id: prev.id, nickname: prev.nickname || '' } : null, ...(lp ? { localProgress: lp } : {}) };
}

async function rpc(fn, args = {}) {
  let r;
  try {
    r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SBK, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  } catch (e) { const er = new Error('אין חיבור לשרת. בדוק את האינטרנט ונסה שוב.'); er.code = 'offline'; throw er; }
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const e = new Error(ERR[j?.message] || 'משהו השתבש בשרת. נסה שוב.'); e.code = j?.message;
    if (j?.code === 'PGRST202') { e.code = 'missing_rpc'; e.status = r.status; }   // the function is not on this server (yet)
    throw e;
  }
  return j;
}

export const net = {
  /** current player or null: {id, secret, nickname} */
  me: () => me,
  hasMe: () => !!me,
  /** ref = player id of the friend whose link brought you (?ref=<id>) — they get +5⚡ */
  async register(nickname, ref = null) { me = await rpc('rr_register2', { p_nickname: nickname, p_ref: ref || null }); store(); return me; },
  /** id to put in invite links as ?ref= */
  refId: () => me ? me.id : null,
  /** send 3⚡ to a friend in a shared group (once a day per friend) */
  sendEnergy: (groupId, nickname) => rpc('rr_send_energy', { ...auth(), p_group: groupId, p_nickname: nickname }),
  /** claim waiting gifts + referral bonuses → {total, from:[{nickname, kind:'gift'|'referral', amount}]} */
  claimEnergy: () => rpc('rr_claim_energy', auth()),
  /** owner tools (server checks the admin row; nothing here is trusted by the server) → {admin:bool} */
  adminStatus: () => rpc('rr_admin_status', auth()),
  /** one-time owner code → {admin:true} or throws bad_code */
  adminClaim: (code) => rpc('rr_admin_claim', { ...auth(), p_code: code }),
  /** [{id, nickname, stars, joined}] newest first (max 60), filtered by nickname */
  adminPlayers: (q) => rpc('rr_admin_players', { ...auth(), p_q: q || '' }),
  /** give n⚡ (1–99) to a player — delivered through the gifts inbox (rr_claim_energy) */
  adminGive: (to, n) => rpc('rr_admin_give', { ...auth(), p_to: to, p_amount: n }),
  /** free-play milestones for friends' feeds, e.g. logEvent('escaped', {world:'w1', age:34, months:29}) */
  logEvent: (kind, data) => rpc('rr_log_event', { ...auth(), p_kind: kind, p_data: data || {} }),
  /** {feed:[{nickname, kind, data, at, me}], gifted_today:[nickname]} */
  groupFeed: (groupId) => rpc('rr_group_feed', { ...auth(), p_group: groupId }),
  async rename(nickname) { const r = await rpc('rr_rename', { ...auth(), p_nickname: nickname }); me.nickname = r.nickname; store(); return me; },
  /** {id,nickname,stars:{w1..w4},total_stars,achievements[],pawn,daily_streak,best_streak,last_daily} */
  profile: () => rpc('rr_profile', auth()),
  /** Deletes the account and its data on the server (confirm = the current nickname; the server checks it again). On success the
   *  identity is forgotten here too ('rr-player'); other local keys are js/account.js clearLocal's job.
   *  → {deleted:true, groups_transferred, groups_deleted}; throws code confirm_mismatch / admin_cannot_delete / unauthorized / offline. */
  async deleteAccount(confirm) {
    const r = await rpc('rr_delete_account', { ...auth(), p_confirm: String(confirm ?? '') });
    dropIdBak(me && me.id);   // T06: the deleted account's own copies go too (other accounts' copies stay: js/account.js KEPT_KEYS)
    net.forget();
    return r;
  },
  /** forget the identity on this device only (after a deletion, or when the server no longer knows it) */
  forget() { me = null; try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } },
  /** the nickname may have been changed on another device (rr_rename there): take the server's. → current nickname */
  async refreshNickname() {
    const p = await rpc('rr_profile', auth());
    if (me && p && typeof p.nickname === 'string' && p.nickname && p.nickname !== me.nickname) { me.nickname = p.nickname; store(); }
    return me ? me.nickname : null;
  },
  /** merges on the server (max stars per world, union of achievements); returns profile */
  /** meta = {games, wins, best:{w1:months…}} — server keeps max games/wins and min best months */
  syncProgress: ({ stars, achievements, pawn, meta }) => rpc('rr_sync_progress2', { ...auth(), p_stars: stars || {}, p_achievements: achievements || [], p_pawn: pawn || null, p_meta: meta || null }),

  createGroup: (name) => rpc('rr_create_group', { ...auth(), p_name: name }),
  joinGroup: (code) => rpc('rr_join_group', { ...auth(), p_code: code }),
  leaveGroup: (groupId) => rpc('rr_leave_group', { ...auth(), p_group: groupId }),
  /** [{id,code,name,is_owner,members,active}] */
  myGroups: () => rpc('rr_my_groups', auth()),
  /** {id,code,name,is_owner,members:[{nickname,owner,me,stars,pawn}],challenges:[{id,title,profession(char id),world,starts_at,ends_at,active,my_status,board}]} */
  group: (groupId) => rpc('rr_group', { ...auth(), p_group: groupId }),
  createChallenge: ({ groupId, title, world, charId, days }) => rpc('rr_create_challenge2', { ...auth(), p_group: groupId, p_title: title, p_world: world, p_char: charId, p_days: days }),

  /** {key,world,char_index,profession,ends_at,my_status,board} */
  weekly: () => rpc('rr_weekly', auth()),
  /** {key,world,char_index,max_months,ends_at,my_status,streak,board} */
  daily: () => rpc('rr_daily', auth()),
  /** mode: 'daily'|'weekly'|'challenge'. Returns {result_id,status,seed,world,char (challenge only),char_index (daily/weekly),max_months,title,group_id,streak,
   *  checkpoint_turn, checkpoint} — checkpoint is the last state saved on the server (resume source of truth; null/0 = never played). */
  begin: (mode, challengeId = null) => rpc('rr_begin', { ...auth(), p_mode: mode, p_challenge: challengeId }),
  /** Save a ranked game's state on the server. Call after every landing and every decision. turn must not decrease (server rejects rewinds). */
  checkpoint: (resultId, turn, state) => rpc('rr_checkpoint', { ...auth(), p_result: resultId, p_turn: Math.max(0, Math.floor(turn)), p_state: state }),
  /** stats may include {progress:0..1, stars, ...}; progress is used to rank unfinished/lost games */
  finish: ({ resultId, status, months, passive, expenses, netWorth, stats, worldId }) => (unrankedWorld(worldId || (stats && stats.world)) || looksOpen(stats && stats.world)
    ? Promise.reject(Object.assign(new Error('המפה הזו עוד לא בטבלאות'), { code: 'unranked_world' }))   // worlds wave 0: meta ranked:false never reaches rr_finish
    : rpc('rr_finish', {
    ...auth(), p_result: resultId, p_status: status, p_months: Math.max(1, Math.min(200, Math.round(months))),
    p_passive: Math.round(passive), p_expenses: Math.max(0, Math.round(expenses)), p_net_worth: Math.round(netWorth), p_stats: stats || {},
  })),

  /** Server-side replay of a finished ranked game (Edge Function verify-result). actions = engine st.actions. Call AFTER finish().
   *  → {ok, verified, stored, already?, error?, result:{status, months, passive, expenses, netWorth, stars, progress}}
   *  worldId (optional): an unranked world or an ∞ season id is refused here, never sent (like finish). */
  async verify(resultId, actions, worldId = null) {
    if (worldId && unrankedWorld(worldId)) { const e = new Error('המפה הזו עוד לא בטבלאות'); e.code = 'unranked_world'; throw e; }
    const { p_id, p_secret } = auth();
    let r;
    try {
      r = await fetch(FN_VERIFY, { method: 'POST', headers: { apikey: SBK, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p_id, secret: p_secret, result_id: resultId, actions }) });
    } catch (e) { const er = new Error('אין חיבור לשרת. בדוק את האינטרנט ונסה שוב.'); er.code = 'offline'; throw er; }
    const j = await r.json().catch(() => null);
    if (!r.ok) { const e = new Error(ERR[j?.error] || 'משהו השתבש בשרת. נסה שוב.'); e.code = j?.error || 'http_' + r.status; e.status = r.status; throw e; }
    return j;
  },
  /** Recovery code to move the player to another device (contains the secret — show it only on the profile screen).
   *  T01 v2 = [id, secret, nickname, progress] — progress = js/progress.js transferBlob() (every map's ★ / best / practice clear / kept, ∞),
   *  so maps past w4 and practice clears travel too (the server keeps w1–w4 only until T02). The site before v2 reads arr[0..2] only:
   *  a v2 code still restores the account there. */
  recoveryCode: ({ short = false } = {}) => { if (!me) return null; const pz = short ? null : progressBlob(); return encodeCode(pz ? [me.id, me.secret, me.nickname, pz] : [me.id, me.secret, me.nickname]); },
  /** the short v1 code (no map progress) — the A4 label: */
  SHORT_CODE_LABEL: 'קוד קצר לכתיבה ביד (בלי התקדמות מפות 5+)',
  /** T06: read a code without using it → {v: 1|2, id, nickname, progress|null, differentId, same}; throws 'קוד שחזור לא תקין'. */
  parseRecoveryCode(code) { const c = decodeCode(code); return { v: c.progress ? 2 : 1, id: c.id, nickname: c.nickname, progress: c.progress, differentId: !!(me && me.id !== c.id), same: !!(me && me.id === c.id) }; },
  /** Restore an identity from a code. T06: when this device holds ANOTHER identity it is copied first (with its local progress) into
   *  rr2-id-bak — never lost, see identityBackups / restoreBackup — and nothing is pushed here (the caller decides what to merge:
   *  js/progress.js adoptRestore). → the server profile + {transfer (the code's progress or null), differentId, previous:{id, nickname}|null} */
  async restore(code) {
    const c = decodeCode(code);
    return adopt({ id: c.id, secret: c.secret, nickname: c.nickname }, c.progress, null);
  },
  /** T06: identities this device held before a restore, newest first → [{at, id, nickname, hasProgress}] (no secrets). */
  identityBackups: () => readIdBak().items.map((x) => { const m = parseJson(x.raw) || {}; return { at: x.at, id: m.id || null, nickname: m.nickname || '', hasProgress: typeof x.progress === 'string', current: !!(me && m.id === me.id) }; }),
  /** (b) remove one backed-up identity (index from identityBackups) → bool */
  forgetBackup(index) { const rec = readIdBak(); if (!(index >= 0 && index < rec.items.length)) return false; rec.items.splice(index, 1); return setIdBak(rec.items); },
  /** remove them all (the account-deletion dialog's "also the other players saved here") */
  forgetAllBackups() { return setIdBak([]); },
  /** progress.adoptRestore: the restored account's own entries go once their progress copy was used */
  dropIdentityBackup(id) { dropIdBak(id); },
  /** T06: switch back to a backed-up identity (index from identityBackups) → like restore(), plus localProgress (the stored rr2-progress
   *  copy of that identity, for progress.adoptRestore). The identity on the device now is backed up first, the same way. */
  async restoreBackup(index = 0) {
    const it = readIdBak().items[index]; const m = it && parseJson(it.raw);
    if (!m || !m.id || !m.secret) throw new Error('אין חשבון קודם במכשיר');
    return adopt({ id: m.id, secret: m.secret, nickname: m.nickname }, null, typeof it.progress === 'string' ? it.progress : null);
  },
  /** T06 / T03: is this error worth trying again later (network, server busy)? Anything else is final (the caller drops the item). */
  retryable: (e) => !!e && (['offline', 'engine_unavailable', 'rate_limited', 'server_error'].includes(e.code) || !e.code || +e.status >= 500 || /^http_5/.test(String(e.code || ''))),
  /** js/progress.js registers {blob, raw}: the progress that goes into a code / an identity backup (net.js never imports progress.js). */
  setProgressSource(src) { progressSrc = src && typeof src === 'object' ? src : null; },   // {blob, raw, write(key, value) → {ok}}
  /* ---------------- groups v2 (draft 20261124_groups_v2.sql; ONLINE.md §7). Members are addressed by the opaque per-membership
   * `handle` from rr_group — never by nickname or player id. Every permission is decided by the server. */
  groupUpdate: (groupId, name, description) => rpc('rr_group_update', { ...auth(), p_group: groupId, p_name: name, p_description: description ?? null }),
  groupSetRole: (groupId, handle, role) => rpc('rr_group_set_role', { ...auth(), p_group: groupId, p_member: handle, p_role: role }),
  groupTransfer: (groupId, handle) => rpc('rr_group_transfer', { ...auth(), p_group: groupId, p_member: handle }),
  groupRemove: (groupId, handle) => rpc('rr_group_remove', { ...auth(), p_group: groupId, p_member: handle }),
  groupRotateCode: (groupId) => rpc('rr_group_rotate_code', { ...auth(), p_group: groupId }),
  groupSettings: (groupId, inviteOpen, memberChallenges) => rpc('rr_group_settings', { ...auth(), p_group: groupId, p_invite_open: inviteOpen ?? null, p_member_challenges: memberChallenges ?? null }),
  groupHistory: (groupId, before = null) => rpc('rr_group_history', { ...auth(), p_group: groupId, p_before: before }),
  /* ---------------- competitions (draft 20261124_competitions.sql; ONLINE.md §8) */
  createCompetition: ({ groupId, title, world, charId, startsAt, endsAt, rules }) => rpc('rr_create_competition', { ...auth(), p_group: groupId, p_title: title, p_world: world, p_char: charId, p_starts_at: startsAt ?? null, p_ends_at: endsAt, p_rules: rules || null }),
  competition: (challengeId) => rpc('rr_competition', { ...auth(), p_challenge: challengeId }),
  cancelCompetition: (challengeId) => rpc('rr_cancel_competition', { ...auth(), p_challenge: challengeId }),
  beginAttempt: (challengeId) => rpc('rr_begin_attempt', { ...auth(), p_challenge: challengeId }),
  /* ---------------- live rooms (draft 20261124_rooms.sql + Edge Function `room`; ONLINE.md §3–§5). Behind the `rooms` flag. */
  roomCreate: (settings, groupId = null) => rpc('rr_room_create', { ...auth(), p_settings: settings || {}, p_group: groupId || null }),
  roomJoin: (code) => rpc('rr_room_join', { ...auth(), p_code: String(code || '').trim().toUpperCase() }),
  roomReady: (roomId, ready, charId = null) => rpc('rr_room_ready', { ...auth(), p_room: roomId, p_ready: !!ready, p_char: charId || null }),
  roomLeave: (roomId) => rpc('rr_room_leave', { ...auth(), p_room: roomId }),
  roomKick: (roomId, seat) => rpc('rr_room_kick', { ...auth(), p_room: roomId, p_seat: seat }),
  roomCancel: (roomId) => rpc('rr_room_cancel', { ...auth(), p_room: roomId }),
  /** {unchanged, version, state_version, now} when nothing changed since `since`, else {room, seats, me, events} */
  roomState: (roomId, since = null) => rpc('rr_room_state', { ...auth(), p_room: roomId, p_since: since }),
  roomHeartbeat: (roomId, conn) => rpc('rr_room_heartbeat', { ...auth(), p_room: roomId, p_conn: conn || null }),
  roomReact: (roomId, kind) => rpc('rr_room_react', { ...auth(), p_room: roomId, p_kind: kind }),
  myRooms: () => rpc('rr_my_rooms', auth()),
  /* ---------------- moderation + in-room chat (draft 20261126_admin_mod_chat.sql; ADMIN_CHAT.md). Every rule is the server's. */
  /** {banned, until (ms | null), permanent} — my own ban (the reason is for the admin only) */
  banStatus: () => rpc('rr_ban_status', auth()),
  /** → {id, at}; refusals throw (code chat_link / chat_phone / chat_email / chat_handle / chat_bad_word / chat_too_long / rate_limited / banned …) */
  roomChatSend: (roomId, text) => rpc('rr_room_chat_send', { ...auth(), p_room: roomId, p_text: String(text ?? '') }),
  /** {msgs:[{id, seat, nickname, text, at, me}], hidden:[ids], last} — visible messages with id > since (the last 40) */
  roomChatList: (roomId, since = null) => rpc('rr_room_chat_list', { ...auth(), p_room: roomId, p_since: since }),
  roomChatReport: (msgId) => rpc('rr_room_chat_report', { ...auth(), p_msg: msgId }),
  /** owner: days = null → permanent */
  adminBan: (target, reason, days = null) => rpc('rr_admin_ban', { ...auth(), p_target: target, p_reason: reason, p_days: days }),
  adminUnban: (target) => rpc('rr_admin_unban', { ...auth(), p_target: target }),
  adminBans: () => rpc('rr_admin_bans', auth()),
  adminPlayer: (target) => rpc('rr_admin_player', { ...auth(), p_target: target }),
  adminRooms: () => rpc('rr_admin_rooms', auth()),
  adminRoomChat: (roomId) => rpc('rr_admin_room_chat', { ...auth(), p_room: roomId }),
  adminKickRoom: (roomId, target) => rpc('rr_admin_kick_room', { ...auth(), p_room: roomId, p_target: target }),
  adminCloseRoom: (roomId) => rpc('rr_admin_close_room', { ...auth(), p_room: roomId }),
  adminRemoveFromGroup: (groupId, target) => rpc('rr_admin_remove_from_group', { ...auth(), p_group: groupId, p_target: target }),
  adminDeleteChat: (msgId) => rpc('rr_admin_delete_chat', { ...auth(), p_msg: msgId }),
  adminReports: () => rpc('rr_admin_reports', auth()),
  adminModLog: (before = null) => rpc('rr_admin_mod_log', { ...auth(), p_before: before }),
  /** Edge Function `room` {op: start | act | tick}. → body on 200; else throws Error{code, status, body} (409 stale carries the
   *  current {state_version, view}). A network failure throws code 'offline' — an `act` may then be resent with the SAME action_id. */
  async roomFn(op, roomId, extra = {}) {
    const { p_id, p_secret } = auth();
    let r;
    try {
      r = await fetch(FN_ROOM, { method: 'POST', headers: { apikey: SBK, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...extra, op, id: p_id, secret: p_secret, room: roomId }) });
    } catch (e) { const er = new Error(ERR.offline); er.code = 'offline'; throw er; }
    const j = await r.json().catch(() => null);
    if (!r.ok) { const e = new Error(ERR[j?.error] || ERR.server_error); e.code = j?.error || 'http_' + r.status; e.status = r.status; e.body = j || {}; throw e; }
    return j;
  },
  /** board row helper: title by total stars */
  title(totalStars = 0) { return totalStars >= 12 ? 'אגדה' : totalStars >= 10 ? 'מיליונר' : totalStars >= 7 ? 'טייקון' : totalStars >= 4 ? 'משקיע' : totalStars >= 2 ? 'חוסך' : 'עכבר'; },
};
