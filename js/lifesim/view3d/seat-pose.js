// מסלול חיים · view3d — the upper body of a SEATED person, made in code (the library has no clip of someone sitting upright
// with the hands at rest): both arms by two-bone IK to a resting place — the table top in front of the seat, or the thighs —
// and the chest and the head turned squarely to where the person looks. It runs as the animator's layer (anim.js setLayer),
// after the clips: the clips keep the pelvis, the legs and the breathing; this file owns the arms while seated.
//
// Everything is measured on the character itself (bone lengths and the rest pose of ITS file), so it holds for every member
// of the cast. There are no finger bones: a hand is one flat piece, laid palm down.
//
// Character space as in character.js: X = the character's left, Y = up, Z = the way it faces; the rest pose was recorded
// there (rig.rest[bone].wq / .wp).
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _m = new THREE.Matrix4(), _m0 = new THREE.Matrix4(), _x = V(), _y = V(), _z = V(), _q = Q(), _qc = Q(), _g = Q(), _p = V(), _t = V(), _e = V(), _d = V(), _n = V(), _pole = V(), _s = V(), _h = V(), _k = V(), _up = V(), _f = V(), _hd = V(), _hn = V(), _yAxis = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Rotation that carries the frame (d, n) of the rest pose onto (d1, n1): both pairs are made orthonormal here. → out */
function frame(out, d, n) { _x.copy(d).normalize(); _z.crossVectors(_x, n).normalize(); _y.crossVectors(_z, _x); return out.makeBasis(_x, _y, _z); }

/**
 * @param rig   createRig(model)
 * @param anim  createAnimator(rig, …) — the layer is installed on it
 * → { set(o), info() }   o = { table: { h, edge } | null, sip: bool }
 *     table.h    height of the table top above the floor (m)
 *     table.edge how far in front of the seat's own spot the near edge of the table is (m, along the way the person faces)
 *     table.in   how far past that edge the wrists rest (m; 0.08 when omitted — less on a small round table)
 */
export function createSeatPose(rig, anim) {
  const { bone, rest, group } = rig, S = { latch: [null, null], table: null, sip: false, sipT: 0, sipW: 0, mode: ['lap', 'lap'], reach: [0, 0], k: 0 };
  const scale = rig.height / 1.72;
  const arms = ['Left', 'Right'].map((side, i) => {
    const names = [side + 'Arm', side + 'ForeArm', side + 'Hand'], b = names.map((n) => bone[n]), leg = [bone[side + 'UpLeg'], bone[side + 'Leg']];
    if (b.some((x) => !x) || leg.some((x) => !x) || names.some((n) => !rest[n])) return null;
    const d1 = V().subVectors(rest[names[1]].wp, rest[names[0]].wp), d2 = V().subVectors(rest[names[2]].wp, rest[names[1]].wp), L1 = d1.length(), L2 = d2.length();
    // the "underside" of each bone in the rest pose: straight down, made square to the bone (a T- or A-pose: the palm side)
    const under = (d) => { const n = V().set(0, -1, 0).addScaledVector(d, d.y / d.lengthSq()); if (n.lengthSq() < 1e-4) n.set(0, 0, 1); return n.normalize(); };
    const inv = [d1, d2, d2].map((d, j) => frame(new THREE.Matrix4(), d, under(d)).transpose().clone());   // rest frame, inverted (orthonormal: the transpose)
    return { side, sign: i ? -1 : 1, b, leg, L1, L2, inv, wq: names.map((n) => rest[n].wq), w: 0 };
  });
  if (arms.some((a) => !a)) return { set() {}, info: () => null, ok: false };
  const local = (b, out) => group.worldToLocal(b.getWorldPosition(out));
  /** Turn bone `b` so that its rest frame points along `d` with its underside to `n` (character space), by weight w. */
  function aim(ctx, a, j, d, n, w) {
    frame(_m, d, n).multiply(a.inv[j]); _q.setFromRotationMatrix(_m).multiply(a.wq[j]);                    // the wanted orientation, character space
    group.getWorldQuaternion(_g); a.b[j].getWorldQuaternion(_qc).premultiply(_g.invert());                 // the present one
    _q.multiply(_qc.invert()); ctx.addDelta(a.b[j], _q, w);
  }
  function layer(ctx) {
    const W = ctx.seat; S.k = W; if (W <= 0.002) { S.sipT = 0; S.sipW = 0; S.latch[0] = S.latch[1] = null; return; }
    group.updateMatrixWorld(true);
    // -- face where the person looks: the chest takes most of its turn out, the head the rest (the clips lean and twist against a pelvis that is not the sitting one)
    for (const [seen, at, k, want] of [[bone.Spine02, bone.Spine, 0.85, ctx.look * 0.2], [bone.Head, bone.neck, 1, ctx.look * 0.9]]) {
      if (!seen || !at || !rest[seen.name]) continue;
      group.getWorldQuaternion(_g); seen.getWorldQuaternion(_qc).premultiply(_g.invert()).multiply(_q.copy(rest[seen.name].wq).invert());
      _f.set(0, 0, 1).applyQuaternion(_qc); const yaw = Math.atan2(_f.x, _f.z); _q.setFromAxisAngle(_yAxis, want - yaw); ctx.addDelta(at, _q, k * W);
    }
    // -- a sip now and then (a customer with a cup): the right hand goes up to the mouth and back
    if (S.sip && ctx.ambient > 0) { S.sipT += ctx.dt; const u = S.sipT % 11; S.sipW = u < 6 ? 0 : smooth((u - 6) / 0.9) * (1 - smooth((u - 8.6) / 0.9)); } else S.sipW = 0;
    const talk = smooth(ctx.w.talk || 0) * ctx.ambient;
    for (const a of arms) {
      const i = a.sign > 0 ? 0 : 1, out = a.sign;                                                          // +X is the character's left
      local(a.b[0], _s); local(a.leg[0], _h); local(a.leg[1], _k);
      // the resting place of the wrist, the way the hand points and where its palm faces
      let onTable = false;
      if (S.table) {
        _t.set(out * 0.15 * scale, S.table.h + 0.035 * scale, S.table.edge + S.table.in * scale);
        const far = Math.hypot(_t.z - _s.z, _t.y - _s.y, _t.x - _s.x), reach = (a.L1 + a.L2) * 0.97;
        if (far > reach) { const dy = _t.y - _s.y, flat = Math.sqrt(Math.max(0.0001, reach * reach - dy * dy)), fx = _t.x - _s.x, fz = _t.z - _s.z, l = Math.hypot(fx, fz) || 1; _t.x = _s.x + fx / l * flat; _t.z = _s.z + fz / l * flat; }
        // the wrist really reaches past the edge: else the hands stay on the thighs. Decided while sitting down and kept for the seat (a sway of the body must not move a hand from the table to the lap)
        if (S.latch[i] == null || W < 0.995) S.latch[i] = _t.z >= S.table.edge + 0.015 && Math.abs(_t.y - _s.y) < reach; onTable = S.latch[i];
      }
      if (onTable) { _hd.set(-out * 0.42, 0, 1).normalize(); _hn.set(0, -1, 0); _pole.set(out * 0.75, -1, -0.35); }
      else {
        _d.subVectors(_k, _h).normalize(); _up.set(0, 1, 0).addScaledVector(_d, -_d.y).normalize();        // along the thigh, and square up from it
        _t.copy(_h).addScaledVector(_d, _h.distanceTo(_k) * 0.5).addScaledVector(_up, 0.1 * scale); _t.x += out * 0.012 * scale;
        _hd.copy(_d).multiplyScalar(0.95); _hd.x -= out * 0.3; _hd.normalize(); _hn.copy(_up).negate(); _pole.set(out * 0.8, -0.25, -1);
      }
      S.mode[i] = onTable ? 'table' : 'lap';
      // talking: the right hand lifts a little off its rest and moves with the speech; a sip takes it to the mouth
      if (a.sign < 0) {
        if (talk > 0.01) { const beat = 0.5 + 0.5 * Math.sin(ctx.t * 2.6), sway = Math.sin(ctx.t * 1.7 + 0.8); _t.y += talk * (0.07 + 0.06 * beat) * scale; _t.z += talk * 0.05 * scale; _t.x += talk * sway * 0.03 * scale; _hn.set(-out * 0.5 * talk, -1, 0.25 * talk).normalize(); }
        if (S.sipW > 0.001 && bone.Head) { local(bone.Head, _p); _p.y -= 0.03 * scale; _p.z += 0.13 * scale; _p.x += out * 0.02; _t.lerp(_p, S.sipW); _hd.lerp(_e.set(-out * 0.5, 0.75, 0.3), S.sipW).normalize(); _hn.lerp(_e.set(-out * 0.6, -0.3, -0.7), S.sipW).normalize(); _pole.lerp(_e.set(out * 0.9, -0.8, 0), S.sipW); }
      }
      // two bones: where the elbow is
      _d.subVectors(_t, _s); let dist = _d.length(); const max = (a.L1 + a.L2) * 0.985, min = Math.abs(a.L1 - a.L2) + 0.02; dist = clamp(dist, min, max); _d.normalize(); _t.copy(_s).addScaledVector(_d, dist);
      const along = (a.L1 * a.L1 - a.L2 * a.L2 + dist * dist) / (2 * dist), off = Math.sqrt(Math.max(0, a.L1 * a.L1 - along * along));
      _pole.addScaledVector(_d, -_pole.dot(_d)); if (_pole.lengthSq() < 1e-5) _pole.set(0, -1, 0).addScaledVector(_d, _d.y); _pole.normalize();
      _e.copy(_s).addScaledVector(_d, along).addScaledVector(_pole, off);
      _n.crossVectors(_pole, _d).multiplyScalar(a.sign).normalize();                                        // the underside of the arm: square to the plane it bends in
      S.reach[i] = +dist.toFixed(3);
      aim(ctx, a, 0, _p.subVectors(_e, _s), _n, W);
      _p.subVectors(_t, _e); _x.copy(_n).lerp(_hn, 0.5); aim(ctx, a, 1, _p, _f.copy(_x), W);
      aim(ctx, a, 2, _hd, _hn, W);
    }
  }
  anim.setLayer(layer);
  return {
    ok: true,
    /** Where the hands rest on the next seat: on a table (o.table = { h, edge }) or on the thighs (null). o.sip: the right hand lifts a cup now and then. */
    set(o = {}) { S.table = o.table && o.table.h > 0 ? { h: o.table.h, edge: o.table.edge, in: o.table.in == null ? 0.08 : o.table.in } : null; S.sip = !!o.sip; },
    /** Test hook: how seated (0…1), where each hand rests, wrists and elbows in character space, sip weight. */
    info() {
      const pts = arms.map((a) => ({ wrist: local(a.b[2], V()).toArray().map((v) => +v.toFixed(3)), elbow: local(a.b[1], V()).toArray().map((v) => +v.toFixed(3)), shoulder: local(a.b[0], V()).toArray().map((v) => +v.toFixed(3)) }));
      const head = bone.Head && rest.Head ? (() => { group.getWorldQuaternion(_g); bone.Head.getWorldQuaternion(_qc).premultiply(_g.invert()).multiply(_q.copy(rest.Head.wq).invert()); _f.set(0, 0, 1).applyQuaternion(_qc); return +Math.atan2(_f.x, _f.z).toFixed(3); })() : 0;
      return { k: +S.k.toFixed(3), mode: [...S.mode], table: S.table, arms: pts, sip: +S.sipW.toFixed(3), headYaw: head, knees: arms.map((a) => local(a.leg[1], V()).toArray().map((v) => +v.toFixed(3))), feet: ['Left', 'Right'].map((s) => (bone[s + 'Foot'] ? local(bone[s + 'Foot'], V()).toArray().map((v) => +v.toFixed(3)) : null)), toes: ['Left', 'Right'].map((s) => (bone[s + 'ToeBase'] ? local(bone[s + 'ToeBase'], V()).toArray().map((v) => +v.toFixed(3)) : null)) };
    },
  };
}
