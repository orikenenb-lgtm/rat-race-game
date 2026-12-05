// מסלול חיים · view3d — a tap on a marker lands on the marker the finger was aimed at. Shared by the two stages (stage.js,
// stage-room.js): both lay their markers out again on every drawn frame, so a marker could change its spot between the
// moment a finger was aimed and the moment it came down, and the tap went to the floor or to a neighbour.
//
// The rule, in three parts:
//   1. a tap is resolved at POINTERDOWN, against the marker under the pointer at that moment — and a marker that left that
//      spot less than GRACE_MS ago still counts as being there (the finger was already on its way);
//   2. while a pointer is down on the stage (and a moment after), markers hold still: the stage asks `held()` before it moves
//      or hides one;
//   3. the action fires once, at pointerup, if the pointer did not travel (a drag is not a tap). The click that the browser
//      sends afterwards — to whatever is under the finger by then — is swallowed (`claimed()`); a click that comes without a
//      pointer (keyboard, assistive technology) is never swallowed.
//   [life-int2] What is claimed is THAT pointer's release and the click after it, not a stretch of time: the stage asks
//      `claimed(e)` with its own pointerup, which is claimed only when it is the very event the guard answered; and the next
//      pointer released without a marker (a tap on the floor) ends the claim, so its click is not swallowed either. Before,
//      any pointerup within 450 ms of a marker's tap counted as that marker's: a real tap on the floor right after a tap on a
//      marker beside the player (which acts at once) did nothing.
//   [life-tap] The exit (the point of kind 'exit') sits out EXIT_QUIET_MS after any change of the markers and is dropped if they changed between down and up; a pointer's stray click (no marker aimed at) is swallowed; keyboard clicks (detail 0) never.
// This file imports nothing and knows no stage: it is given the markers and a function to call.
export const GRACE_MS = 150;
const HIT = 23,   // a marker is a 44 px disc: a pointer further than this from its middle is on the floor beside it
   HOLD_AFTER_MS = 90, CLAIM_MS = 450, DRAG_PX = 10, CLICK_MS = 1500;
export const EXIT_QUIET_MS = 400;

/**
 * @param host   the stage's host element (pointer events are read here, in the capture phase)
 * @param o      { points(): Iterable<{ id, el, x, y, shown }> (x, y = the marker's centre in CSS px of the host),
 *                 use(id): void, now?: () => number }
 * → { held(), moved(pt, x, y), changed(), claimed(e?, onMarker?), setGrace(ms), stats(), dispose() }
 */
export function createTapGuard(host, o) {
  const now = o.now || (() => performance.now());
  const S = { downs: new Map(), upAt: -1e9, claimAt: -1e9, claimUp: null, grace: GRACE_MS, changeAt: -1e9, downAt: -1e9, fired: 0, dropped: 0, stray: 0, late: 0, last: null, unclaimed: 0 };
  const find = (id) => { for (const pt of o.points()) if (pt.id === id) return pt; return null; }, isExit = (id) => { const pt = find(id); return !!pt && pt.kind === 'exit'; };
  /** [life-tap] a dropped exit tap answers with a short, quiet pulse of the marker (none under reduced motion) */
  const pulse = (id) => { const pt = find(id), el = pt && pt.el; if (el && el.animate && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) el.animate([{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }], { duration: 360, easing: 'ease-in-out' }); };
  const at = (e) => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  /** The marker a pointer at (x, y) is aimed at: first one that stood there a moment ago, then one that stands there now. */
  function aimed(x, y) {
    const t = now(); let best = null, bd = HIT, late = false;
    for (const pt of o.points()) {
      const m = pt._tg;
      if (m && t - m.at <= S.grace) { const d = Math.hypot(m.x - x, m.y - y); if (d < bd) { bd = d; best = pt; late = true; } }
    }
    if (best) return { pt: best, late };
    for (const pt of o.points()) { if (!pt.shown) continue; const d = Math.hypot(pt.x - x, pt.y - y); if (d < bd) { bd = d; best = pt; } }
    return best ? { pt: best, late: false } : null;
  }
  function onDown(e) {
    if (e.button != null && e.button !== 0) return;
    const p = at(e), t = e.target, ui = t && t.closest && (t.closest('.s3-more') || t.closest('.s3-menu')), btn = t && t.closest && t.closest('.s3-pt');
    let hit = ui ? null : aimed(p.x, p.y);
    if (!hit && !ui && btn) { for (const pt of o.points()) if (pt.el === btn) hit = { pt, late: false }; }   // [life-tap] the label beside the disc is the marker's too
    S.downAt = now();
    S.downs.set(e.pointerId, { x: e.clientX, y: e.clientY, id: hit ? hit.pt.id : null, late: !!(hit && hit.late), at: S.downAt });
  }
  function onUp(e) {
    const d = S.downs.get(e.pointerId); S.downs.delete(e.pointerId); if (!S.downs.size) S.upAt = now();
    if (!d) return;
    if (d.id == null || Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRAG_PX) { if (S.claimUp) { S.claimAt = -1e9; S.claimUp = null; S.unclaimed++; } return; }   // [life-int2] a pointer of its own: the claim of the marker's tap before it is over
    if (isExit(d.id) && (d.at - S.changeAt < EXIT_QUIET_MS || S.changeAt > d.at)) { pulse(d.id); S.dropped++; S.last = { id: d.id, dropped: true }; S.claimAt = now(); S.claimUp = e; return; }   // [life-tap]
    S.claimAt = now(); S.claimUp = e; S.fired++; if (d.late) S.late++; S.last = { id: d.id, late: d.late };
    o.use(d.id);
  }
  function onCancel(e) { S.downs.delete(e.pointerId); if (!S.downs.size) S.upAt = now(); }
  host.addEventListener('pointerdown', onDown, true); host.addEventListener('pointerup', onUp, true); host.addEventListener('pointercancel', onCancel, true);
  // a pointer that is released outside the stage must not leave the markers held for ever
  const onWinUp = (e) => { if (S.downs.has(e.pointerId) && !host.contains(e.target)) onCancel(e); };
  if (typeof window !== 'undefined') { window.addEventListener('pointerup', onWinUp, true); window.addEventListener('pointercancel', onWinUp, true); }
  return {
    /** Is a pointer down on the stage (or was one released a moment ago)? Then no marker moves, appears or goes. */
    held() { return S.downs.size > 0 || now() - S.upAt < HOLD_AFTER_MS; },
    /** The stage tells: this marker is about to stand at (x, y) (or to be hidden: x = null). Remembers where it stood. */
    moved(pt, x, y) {   // [life-tap] only a marker that comes, goes or jumps to another slot (> 24 px at once) is a change of the set; following the camera frame by frame is not
      const far = x == null || Math.hypot(pt.x - x, pt.y - y) > 1.5;
      if (pt.shown && far) { pt._tg = { x: pt.x, y: pt.y, at: now() }; if (x == null || Math.hypot(pt.x - x, pt.y - y) > 24) S.changeAt = now(); }
      if (x == null) pt._sn = 0; else if (!pt._sn) { pt._sn = 1; S.changeAt = now(); }
    },
    changed() { S.changeAt = now(); },
    /** Was this click (or the stage's pointerup) already answered by a tap that the guard fired? A click without a pointer never
     *  is; a pointerup only when it is the very release the guard answered ([life-int2]). */
    claimed(e, onMarker) {
      if (e && e.type === 'click' && e.detail === 0) return false;
      if (onMarker && e && e.type === 'click' && S.claimUp == null && now() - S.downAt < CLICK_MS) { S.stray++; return true; }   // [life-tap] a pointer's click that no marker was aimed at
      if (e && typeof e.type === 'string' && e.type.startsWith('pointer')) return e === S.claimUp;
      return S.claimUp != null && now() - S.claimAt < CLAIM_MS;
    },
    setGrace(ms) { S.grace = ms >= 0 ? ms : GRACE_MS; },
    stats() { return { fired: S.fired, late: S.late, down: S.downs.size, last: S.last, grace: S.grace, unclaimed: S.unclaimed, dropped: S.dropped, stray: S.stray, changeAt: S.changeAt }; },
    dispose() { host.removeEventListener('pointerdown', onDown, true); host.removeEventListener('pointerup', onUp, true); host.removeEventListener('pointercancel', onCancel, true); if (typeof window !== 'undefined') { window.removeEventListener('pointerup', onWinUp, true); window.removeEventListener('pointercancel', onWinUp, true); } },
  };
}
