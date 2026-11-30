// מסלול חיים · view3d — procedural animation of the hero (no motion capture, no baked clips, no morph targets).
//
// One method of locomotion only (brief v2 §7): the CODE moves the character (group position / yaw); there is no root motion.
// Feet are planted in WORLD space: a foot that is on the ground keeps its world position until its next step, the legs are
// solved by two-bone IK from the hips to those targets, so a stance foot cannot slide by construction. What still moves on
// the ground is measured (`footSlide()`), not assumed: the heel-lift / toe-up roll and any target the leg cannot reach.
//
// Every frame builds ONE pose from layers, then applies it once:
//   stance (relaxed arms-down, from the A-pose) + idle (breathing, weight shift, head micro-motion) × ambient
//   + gait (pelvis bob / sway / rotation, spine counter-rotation, arm swing) × gait amplitude
//   + sit amount (0 → 1, eased; feet stay planted, the pelvis travels back and down, the torso leans to keep balance)
//   + gestures (talk, listen, phone, document, success, disappointment), each with an eased weight → cross-fades, no pops.
// What this cannot do — said plainly in docs/life-sim/04-VISUAL-3D.md: blinking, mouth movement, expressions and eye direction
// (the export has no morph targets, no jaw bone and no eye bones), cloth, and the weight and timing of captured motion.
import * as THREE from 'three';

export const CLIPS = Object.freeze(['idle', 'walk', 'turn', 'sit', 'stand', 'talk', 'listen', 'phone', 'document', 'success', 'disappointment']);
const GESTURES = ['talk', 'listen', 'phone', 'document', 'success', 'disappointment'];
const GESTURE_TIME = { talk: 5.2, listen: 5.2, phone: 5.5, document: 5.5, success: 1.9, disappointment: 2.8 };   // seconds before going back to idle
const FADE_IN = 0.38, FADE_OUT = 0.5;
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const V_MAX = 1.15;            // m/s — an unhurried walk
const ACCEL = 1.5, DECEL = 1.7; // m/s² — start / stop easing
const STANCE_HALF = 0.1;       // m — half the distance between the feet when standing relaxed (the A-pose stands wider)
const TOE_OUT = 7 * DEG;
const SWING = 0.4;             // part of the cycle a foot is in the air
const REACH = 0.992;           // a leg is never straighter than this part of its length: near full extension a millimetre of
                               // ankle travel turns the knee by degrees (the IK singularity), which reads as a snap
const SEAT_H = 0.47;           // m — top of the stool
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const approach = (v, to, max) => (Math.abs(to - v) <= max ? to : v + Math.sign(to - v) * max);
/** Smooth, non-repeating-looking noise in [-1, 1] from three incommensurate sines (deterministic: no Math.random). */
const noise = (t, k) => (Math.sin(t * 1.0 + k * 12.9898) + Math.sin(t * 0.617 + k * 78.233) * 0.7 + Math.sin(t * 0.383 + k * 37.719) * 0.5) / 2.2;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Two-bone IK in world space. Bones point along their local +Y (the Blender convention of this rig).
 * The upper bone is aimed with the shortest arc from where it would be with its rest rotation under the current parent, then
 * twisted about its own axis so the rest bend direction of the joint lies in the bend plane (weighted, so a straight limb
 * does not flip). Writes the two local quaternions and the two world quaternions.
 */
const s_n = new THREE.Vector3(), s_pp = new THREE.Vector3(), s_mid = new THREE.Vector3(), s_end = new THREE.Vector3(), s_u = new THREE.Vector3(), s_dl = new THREE.Vector3(),
  s_t = new THREE.Vector3(), s_p0 = new THREE.Vector3(), s_p1 = new THREE.Vector3(), s_x = new THREE.Vector3(), s_q = new THREE.Quaternion();
function solveLimb(upper, lower, restUpperQ, restLowerQ, parentWQ, root, target, pole, l1, l2, outUpperW, outLowerW) {
  s_n.copy(target).sub(root); let d = s_n.length(); const max = (l1 + l2) * 0.9995, min = Math.abs(l1 - l2) + 0.02;
  d = clamp(d, min, max); s_n.normalize();
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  s_pp.copy(pole).addScaledVector(s_n, -pole.dot(s_n)); if (s_pp.lengthSq() < 1e-8) s_pp.set(0, 0, 1).addScaledVector(s_n, -s_n.z); s_pp.normalize();
  s_mid.copy(root).addScaledVector(s_n, l1 * cosA).addScaledVector(s_pp, l1 * sinA);
  s_end.copy(root).addScaledVector(s_n, d);
  s_u.copy(s_mid).sub(root).normalize(); s_dl.copy(s_end).sub(s_mid).normalize();
  // upper: shortest arc from its rest-under-parent direction
  outUpperW.copy(parentWQ).multiply(restUpperQ);
  outUpperW.premultiply(s_q.setFromUnitVectors(s_t.set(0, 1, 0).applyQuaternion(outUpperW).normalize(), s_u));
  // twist so the rest bend direction matches the bend plane
  s_p0.set(0, 1, 0).applyQuaternion(s_q.copy(outUpperW).multiply(restLowerQ)); s_p0.addScaledVector(s_u, -s_p0.dot(s_u));
  s_p1.copy(s_dl).addScaledVector(s_u, -s_dl.dot(s_u));
  const w = smooth((Math.min(s_p0.length(), s_p1.length()) - 0.04) / 0.12);
  if (w > 0) outUpperW.premultiply(s_q.setFromAxisAngle(s_u, Math.atan2(s_u.dot(s_x.crossVectors(s_p0, s_p1)), s_p0.dot(s_p1)) * w));
  // lower: shortest arc from its rest-under-upper direction
  outLowerW.copy(outUpperW).multiply(restLowerQ);
  outLowerW.premultiply(s_q.setFromUnitVectors(s_t.set(0, 1, 0).applyQuaternion(outLowerW).normalize(), s_dl));
  upper.quaternion.copy(s_q.copy(parentWQ).invert()).multiply(outUpperW);
  lower.quaternion.copy(s_q.copy(outUpperW).invert()).multiply(outLowerW);
}

export function createAnimator(rig, opts = {}) {
  const { bone, rest, group } = rig;
  const sides = ['l', 'r'], sgn = { l: 1, r: -1 };
  // ---- rest geometry in character space
  const G = { hipY: rest.thigh_l.wp.y, ankleH: rest.foot_l.wp.y, pelvis: rest.pelvis.wp.clone() };
  const footGeo = {};
  for (const s of sides) {
    const d = rest['ball_' + s].wp.clone().sub(rest['foot_' + s].wp);
    footGeo[s] = { yaw: Math.atan2(d.x, d.z), ball: Math.hypot(d.x, d.z), heel: 0.055, straight: new THREE.Quaternion().setFromAxisAngle(Y, -Math.atan2(d.x, d.z)) };
  }
  const shoulder = { l: rest.upperarm_l.wp.clone(), r: rest.upperarm_r.wp.clone() };
  const rootWQi = rest.Root.wq.clone().invert();
  const LEG = rig.thigh.l + rig.calf.l;
  const seatHipY = SEAT_H + 0.085;
  const SIT = { y: seatHipY - G.hipY, z: -0.34 };

  // ---- props (made here so the animator owns their motion; the viewer owns their disposal through `props`)
  const props = new THREE.Group(); props.name = 'hero-props';
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.146, 0.009), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial({ color: i === 5 ? 0x2b3a55 : 0x15171c, roughness: i === 5 ? 0.25 : 0.55, emissive: i === 5 ? 0x18243c : 0x000000 })));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.9, side: THREE.DoubleSide }));
  const stool = new THREE.Group();
  const stoolMat = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.75 }), legMat = new THREE.MeshStandardMaterial({ color: 0x3c3f45, roughness: 0.6 });
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.045, 28), stoolMat); seat.position.y = SEAT_H - 0.0225; stool.add(seat);
  const legGeo = new THREE.CylinderGeometry(0.014, 0.014, SEAT_H - 0.04, 8);
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(legGeo, legMat); const a = i * TAU / 4 + TAU / 8; m.position.set(Math.cos(a) * 0.15, (SEAT_H - 0.04) / 2, Math.sin(a) * 0.15); stool.add(m); }
  for (const m of [phone, sheet, seat, ...stool.children]) { m.castShadow = true; m.receiveShadow = false; }
  phone.visible = sheet.visible = stool.visible = false; props.add(phone, sheet, stool);

  // ---- state
  const loco = { pos: new THREE.Vector3(), yaw: 0, v: 0, yawRate: 0, phase: 0, active: false, amp: 0, last: 'r', script: [], wait: 0 };
  const feet = {};
  for (const s of sides) feet[s] = { side: sgn[s], P: new THREE.Vector3(sgn[s] * STANCE_HALF, 0, 0), yaw: 0, swing: false, s: 0, dur: 0.4, from: new THREE.Vector3(), fromYaw: 0, pitch: 0, pitch0: 0, land: 0, lift: 0,
    slide: 0, prev: null, steps: [] };
  const st = { t: 0, clip: 'idle', gesture: null, gEnd: 0, gHold: false, gt: Object.fromEntries(GESTURES.map((g) => [g, 0])), w: Object.fromEntries(GESTURES.map((g) => [g, 0])), sit: 0, sitTarget: 0, sitHold: false, sitT: 0, ambient: 1, measure: false, walked: 0, queue: null, drop: 0, maxStepDeg: 0, maxStepBone: null, maxPelvisStepMm: 0, maxJumpDeg: 0, maxJumpBone: null, maxPelvisJumpMm: 0 };
  st.blocked = 0; let bounds = null;
  const listeners = new Set();
  const emit = () => { for (const f of listeners) f(st.clip); };
  const setClip = (c) => { if (st.clip !== c) { st.clip = c; emit(); } };

  const neutral = (s, pos, yaw, out) => out.set(sgn[s] * STANCE_HALF, 0, 0).applyAxisAngle(Y, yaw).add(pos);
  const settled = () => !feet.l.swing && !feet.r.swing && !need('l') && !need('r');
  function need(s) {
    const f = feet[s]; if (f.swing) return false;
    const n = neutral(s, loco.pos, loco.yaw, _a); return Math.hypot(n.x - f.P.x, n.z - f.P.z) > 0.055 || Math.abs(wrap(loco.yaw - f.yaw)) > 14 * DEG;
  }

  // ---- public control
  function play(name, o = {}) {
    if (!CLIPS.includes(name)) return false;
    if (name === 'idle') { st.gesture = null; st.gHold = false; st.sitTarget = 0; st.sitHold = false; loco.script = [{ type: 'walk', to: [0, 0], final: 0 }]; setClip(st.sit > 0.01 || loco.pos.length() > 0.05 || Math.abs(wrap(loco.yaw)) > 0.02 ? 'idle-return' : 'idle'); return true; }
    if (GESTURES.includes(name)) {
      // a gesture that is still on screen is extended, not restarted (restarting its time would pop)
      if (st.w[name] < 0.02) st.gt[name] = 0;
      st.gesture = name; st.gEnd = st.gt[name] + GESTURE_TIME[name]; st.gHold = !!o.hold; setClip(name); return true;
    }
    st.gesture = null;
    if (name === 'walk' || name === 'turn') {
      st.sitTarget = 0; st.sitHold = false;
      const d = o.distance || 1.5;
      loco.script = name === 'walk'
        ? [{ type: 'turn', yaw: 90 * DEG }, { type: 'walk', to: [d, 0] }, { type: 'wait', t: 0.35 }, { type: 'turn', yaw: -90 * DEG }, { type: 'walk', to: [-d * 0.4, 0] }, { type: 'wait', t: 0.2 }, { type: 'walk', to: [0, 0], final: 0 }]
        : [{ type: 'turn', yaw: 140 * DEG }, { type: 'wait', t: 0.5 }, { type: 'turn', yaw: 0 }];
      setClip(name); return true;
    }
    if (name === 'sit') { loco.script = [{ type: 'walk', to: [0, 0], final: 0 }]; st.sitTarget = 1; st.sitHold = !!o.hold; st.sitT = 0; setClip('sit'); return true; }
    if (name === 'stand') { if (st.sit < 0.5 && st.sitTarget === 0) { st.sitTarget = 1; st.sitT = 0; st.sitHold = false; st.queue = 'stand'; } else { st.sitTarget = 0; st.sitHold = false; } setClip('stand'); return true; }
    return false;
  }

  // ---- locomotion: steering script → speed and yaw rate → world-planted steps
  function steer(dt) {
    const sc = loco.script; let vT = 0, rT = 0;
    if (st.sit > 0.001) { /* seated, sitting down or getting up: no travel */ } else if (sc.length) {
      const c = sc[0];
      if (c.type === 'wait') { c.t -= dt; if (c.t <= 0) sc.shift(); } else if (c.type === 'turn') {
        const err = wrap(c.yaw - loco.yaw); rT = Math.sign(err) * Math.min(2.3, Math.sqrt(2 * 7 * Math.abs(err)));
        if (Math.abs(err) < 0.6 * DEG && Math.abs(loco.yawRate) < 0.15) { loco.yaw = c.yaw; loco.yawRate = 0; rT = 0; if (settled()) sc.shift(); }
      } else if (c.type === 'walk' && c.pass) {
        // a corner of a path: steer at it without slowing to a stop, and move on to the next point when close
        const dx = c.to[0] - loco.pos.x, dz = c.to[1] - loco.pos.z, dist = Math.hypot(dx, dz);
        if (dist < 0.22) sc.shift(); else {
          const err = wrap(Math.atan2(dx, dz) - loco.yaw);
          if (Math.abs(err) > 40 * DEG && loco.v < 0.3) { rT = Math.sign(err) * Math.min(2.6, Math.sqrt(2 * 7 * Math.abs(err))); vT = 0; }
          else { rT = clamp(err * 4.5, -2.2, 2.2); vT = V_MAX * clamp(1 - Math.abs(err) / (55 * DEG), 0.25, 1); }
        }
      } else if (c.type === 'walk') {
        const dx = c.to[0] - loco.pos.x, dz = c.to[1] - loco.pos.z, dist = Math.hypot(dx, dz);
        if (dist < 0.02 || c.done) {
          c.done = true; vT = 0;
          if (loco.v < 0.02) { if (c.final != null) { const err = wrap(c.final - loco.yaw); rT = Math.sign(err) * Math.min(2.3, Math.sqrt(2 * 7 * Math.abs(err))); if (Math.abs(err) < 0.6 * DEG) { loco.yaw = c.final; rT = 0; loco.yawRate = 0; if (settled()) sc.shift(); } } else if (settled()) sc.shift(); }
        } else {
          const want = Math.atan2(dx, dz), err = wrap(want - loco.yaw);
          if (Math.abs(err) > 28 * DEG && loco.v < 0.25) { rT = Math.sign(err) * Math.min(2.3, Math.sqrt(2 * 7 * Math.abs(err))); vT = 0; } else {
            rT = clamp(err * 4, -1.6, 1.6); vT = Math.min(V_MAX, Math.sqrt(2 * DECEL * 0.8 * dist) + 0.05) * clamp(1 - Math.abs(err) / (50 * DEG), 0.2, 1);
            if (dx * Math.sin(loco.yaw) + dz * Math.cos(loco.yaw) < 0 && dist < 0.15) c.done = true;
          }
        }
      }
    }
    loco.v = approach(loco.v, vT, (vT > loco.v ? ACCEL : DECEL) * dt);
    loco.yawRate = approach(loco.yawRate, rT, 9 * dt);
    loco.yaw += loco.yawRate * dt; const hx = Math.sin(loco.yaw), hz = Math.cos(loco.yaw);
    let nx = loco.pos.x + hx * loco.v * dt, nz = loco.pos.z + hz * loco.v * dt;
    if (bounds && loco.v > 0 && !bounds(nx, nz)) {
      // a scene's collision: never step into what is not floor. Slide along the obstacle when one axis is free, else stop.
      if (bounds(nx, loco.pos.z)) nz = loco.pos.z; else if (bounds(loco.pos.x, nz)) nx = loco.pos.x; else { nx = loco.pos.x; nz = loco.pos.z; loco.v = 0; }
      st.blocked += dt;
    }
    st.walked += Math.hypot(nx - loco.pos.x, nz - loco.pos.z); loco.pos.x = nx; loco.pos.z = nz;
    loco.amp = approach(loco.amp, clamp(loco.v / 0.85, 0, 1), 3.5 * dt);
  }

  function gait(dt) {
    const moving = loco.v > 0.05, turning = Math.abs(loco.yawRate) > 0.2;
    const nl = need('l'), nr = need('r'), anySwing = feet.l.swing || feet.r.swing;
    const act = moving || nl || nr || anySwing;
    if (act && !loco.active) loco.phase = loco.last === 'l' ? 0.5 : 0;   // start with the foot that did not step last
    loco.active = act;
    const T = moving ? lerp(1.22, 1.0, clamp(loco.v / V_MAX, 0, 1)) : 0.82;
    if (act) loco.phase = (loco.phase + dt / T) % 1;
    for (const s of sides) {
      const f = feet[s], o = feet[s === 'l' ? 'r' : 'l']; const local = ((loco.phase - (s === 'l' ? 0 : 0.5)) % 1 + 1) % 1;
      if (!f.swing && !o.swing && local < 0.14 && (moving || (s === 'l' ? nl : nr) || (turning && Math.abs(wrap(loco.yaw - f.yaw)) > 6 * DEG))) {
        f.swing = true; f.s = 0; f.dur = Math.max(0.2, (SWING - local) * T); f.from.copy(f.P); f.fromYaw = f.yaw; f.pitch0 = f.pitch; loco.last = s;
        if (st.measure) { f.steps.push(f.slide); f.slide = 0; f.prev = null; }
      }
      if (f.swing) {
        f.s = Math.min(1, f.s + dt / f.dur); const rem = (1 - f.s) * f.dur;
        const py = loco.yaw + loco.yawRate * rem, hx = Math.sin(loco.yaw), hz = Math.cos(loco.yaw);
        const pp = _b.set(loco.pos.x + hx * loco.v * rem, 0, loco.pos.z + hz * loco.v * rem);
        const lead = loco.v * T * (1 - SWING) * 0.33;
        const tgt = neutral(s, pp, py, _c); tgt.x += Math.sin(py) * lead; tgt.z += Math.cos(py) * lead;
        const e = smooth(f.s), len = Math.hypot(tgt.x - f.from.x, tgt.z - f.from.z);
        f.P.set(lerp(f.from.x, tgt.x, e), 0, lerp(f.from.z, tgt.z, e));
        f.lift = (0.024 + 0.06 * clamp(len / 0.6, 0, 1)) * Math.pow(Math.sin(Math.PI * f.s), 2);   // sin²: leaves and meets the floor with no vertical speed
        f.yaw = f.fromYaw + wrap(py - f.fromYaw) * e;
        f.land = -0.2 * clamp(len / 0.6, 0, 1);
        f.pitch = lerp(f.pitch0, f.land, smooth(f.s * 1.15));
        if (f.s >= 1) { f.swing = false; f.lift = 0; f.yaw = py; }
      } else if (f.pitch < 0) f.pitch = Math.min(0, f.pitch + dt * 2.2);
    }
  }

  /** Ankle position (world) of a foot for a pitch: θ > 0 lifts the heel about the ball, θ < 0 lifts the toes about the heel. */
  function ankleOf(s, f, pitch, out) {
    const g = footGeo[s]; const piv = pitch >= 0 ? g.ball : -g.heel; const c = Math.cos(pitch), si = Math.sin(pitch);
    // (0, ankleH, -piv) rotated about X by pitch, then moved back to the pivot
    const y = G.ankleH * c - (-piv) * si, z = G.ankleH * si + (-piv) * c + piv;
    return out.set(0, y + f.lift, z).applyAxisAngle(Y, f.yaw + f.side * TOE_OUT).add(f.P);
  }

  // ---- gestures: hand targets are offsets from the shoulder in the torso's frame; x > 0 is away from the body
  const ARM0 = { off: [0.075, -0.452, 0.045], pole: [0.45, 0.1, -1], curl: 0.42, wrist: [0, 0, 0] };
  const pose = { arm: { l: null, r: null }, e: {}, pel: new THREE.Vector3(), phone: 0, sheet: 0 };
  const EUL = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r'];
  for (const n of EUL) pose.e[n] = [0, 0, 0];
  for (const s of sides) pose.arm[s] = { off: [0, 0, 0], pole: [0, 0, 0], curl: 0, wrist: [0, 0, 0] };
  const add = (n, x, y, z, w = 1) => { const e = pose.e[n]; e[0] += x * w; e[1] += y * w; e[2] += z * w; };
  function arm(s, a, w) {
    const p = pose.arm[s]; if (w <= 0) return;
    for (let i = 0; i < 3; i++) { p.off[i] = lerp(p.off[i], a.off[i], w); p.pole[i] = lerp(p.pole[i], (a.pole || ARM0.pole)[i], w); p.wrist[i] = lerp(p.wrist[i], (a.wrist || ARM0.wrist)[i], w); }
    p.curl = lerp(p.curl, a.curl == null ? ARM0.curl : a.curl, w);
  }
  const GEST = {
    talk(t, w) {
      const b = Math.sin(t * 5.1) * 0.6 + Math.sin(t * 3.3 + 1) * 0.4, b2 = Math.sin(t * 2.1 + 0.7), open = 0.5 + 0.5 * Math.sin(t * 1.3);
      arm('r', { off: [0.02 + 0.05 * open + 0.015 * b2, -0.17 + 0.03 * b, 0.3 + 0.025 * b2], pole: [0.35, -0.85, -0.4], curl: 0.2 + 0.1 * b2, wrist: [-0.25 - 0.15 * b, 0, 0.5 * open] }, w);
      arm('l', { off: [0.05, -0.39 + 0.012 * b2, 0.15 + 0.02 * b], pole: [0.45, -0.3, -0.85], curl: 0.35 }, w * 0.9);
      add('head', 2.2 * b * DEG, 3 * b2 * DEG, 1.2 * Math.sin(t * 0.9) * DEG, w); add('neck_01', 1 * b * DEG, 2 * b2 * DEG, 0, w);
      add('spine_03', 1.5 * DEG, 2 * b2 * DEG, 0, w); add('spine_01', 1.2 * DEG, 0, 0, w);
    },
    listen(t, w) {
      const nod = Math.pow(Math.max(0, Math.sin(t * 2.4 - 1.2)), 6), nod2 = Math.pow(Math.max(0, Math.sin(t * 2.4 - 1.75)), 6) * 0.6;
      arm('l', { off: [-0.085, -0.405, 0.2], pole: [0.9, -0.1, -0.5], curl: 0.5 }, w); arm('r', { off: [-0.075, -0.42, 0.215], pole: [0.9, -0.1, -0.5], curl: 0.55 }, w);
      add('head', (2 + 6 * (nod + nod2)) * DEG, -5 * DEG, 5.5 * DEG, w); add('neck_01', (1 + 2 * nod) * DEG, -3 * DEG, 2 * DEG, w);
      add('spine_02', 1.5 * DEG, 0, -1 * DEG, w); add('pelvis', 0, 0, 1.6 * DEG, w); add('spine_01', 0, 0, -1.6 * DEG, w); pose.pel.x -= 0.022 * w;
    },
    phone(t, w) {
      const tap = Math.pow(Math.max(0, Math.sin(t * 3.7)), 4);
      arm('r', { off: [-0.085, -0.2, 0.275], pole: [0.4, -0.85, -0.25], curl: 0.62, wrist: [0.15, 0, 0.35] }, w); arm('l', { off: [0.07, -0.445, 0.06], curl: 0.45 }, w * 0.5);
      add('head', (17 + 1.2 * Math.sin(t * 0.7)) * DEG, -4 * DEG, 0, w); add('neck_01', 9 * DEG, -2 * DEG, 0, w); add('spine_03', 3.5 * DEG, 0, 0, w); add('clavicle_r', 0, 0, 0, w);
      pose.phone = Math.max(pose.phone, w); pose.thumb = tap * w;
    },
    document(t, w) {
      const sc = Math.sin(t * 0.8);
      arm('l', { off: [-0.05, -0.215, 0.275], pole: [0.4, -0.85, -0.25], curl: 0.55, wrist: [0.1, 0, -0.2] }, w); arm('r', { off: [-0.05, -0.215, 0.275], pole: [0.4, -0.85, -0.25], curl: 0.55, wrist: [0.1, 0, 0.2] }, w);
      add('head', (15 + 2.5 * sc) * DEG, 3.5 * sc * DEG, 0, w); add('neck_01', 8 * DEG, 1.5 * sc * DEG, 0, w); add('spine_03', 3 * DEG, 0, 0, w);
      pose.sheet = Math.max(pose.sheet, w);
    },
    success(t, w) {
      const up = smooth(t / 0.32) * (1 - smooth((t - 1.15) / 0.55)), pump = Math.exp(-Math.pow((t - 0.62) / 0.13, 2));
      arm('r', { off: [0.03, -0.1 - 0.085 * pump, 0.25 - 0.03 * pump], pole: [0.35, -0.85, -0.4], curl: 1, wrist: [-0.2, 0, 0] }, w * up);
      add('head', (-4 + 7 * pump) * DEG, 0, 0, w * up); add('spine_03', -2.5 * DEG, 0, 0, w * up); add('spine_02', -1.5 * DEG, 0, 0, w * up); pose.pel.y += 0.006 * w * up - 0.012 * pump * w;
    },
    disappointment(t, w) {
      const k = smooth(t / 0.6) * (1 - smooth((t - 2.0) / 0.7)), shake = Math.sin(t * 5.2) * Math.exp(-Math.pow((t - 1.1) / 0.45, 2));
      add('head', 17 * DEG, 4.5 * shake * DEG, 0, w * k); add('neck_01', 9 * DEG, 2 * shake * DEG, 0, w * k); add('spine_03', 6 * DEG, 0, 0, w * k); add('spine_02', 5 * DEG, 0, 0, w * k);
      add('clavicle_l', 0, 0, -4.5 * DEG, w * k); add('clavicle_r', 0, 0, 4.5 * DEG, w * k);
      arm('l', { off: [0.05, -0.462, 0.07], curl: 0.3 }, w * k); arm('r', { off: [0.05, -0.462, 0.07], curl: 0.3 }, w * k); pose.pel.y -= 0.012 * w * k;
    },
  };

  const wq = { pelvis: new THREE.Quaternion(), clav: { l: new THREE.Quaternion(), r: new THREE.Quaternion() }, chest: new THREE.Quaternion(), up: new THREE.Quaternion(), low: new THREE.Quaternion(), foot: new THREE.Quaternion() };
  const hip = { l: new THREE.Vector3(), r: new THREE.Vector3() }, sh = { l: new THREE.Vector3(), r: new THREE.Vector3() }, ank = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  const hand = { l: new THREE.Vector3(), r: new THREE.Vector3() }, torso = new THREE.Quaternion();

  function update(dt) {
    dt = clamp(dt, 0, 0.1); st.t += dt; const t = st.t;
    // -- clip bookkeeping
    for (const g of GESTURES) if (st.gesture === g || st.w[g] > 0) st.gt[g] += dt;
    if (st.gesture && !st.gHold && st.gt[st.gesture] > st.gEnd) st.gesture = null;
    for (const g of GESTURES) st.w[g] = approach(st.w[g], st.gesture === g ? 1 : 0, dt / (st.gesture === g ? FADE_IN : FADE_OUT));
    const canSit = loco.script.length === 0 && loco.v < 0.01 && settled();
    if (st.sitTarget === 1) { if (canSit || st.sit > 0) st.sit = Math.min(1, st.sit + dt / 1.35); if (st.sit >= 1 && !st.sitHold) { st.sitT += dt; if (st.sitT > (st.queue === 'stand' ? 0.6 : 2.4)) { st.sitTarget = 0; st.queue = null; } } } else st.sit = Math.max(0, st.sit - dt / 1.25);
    steer(dt); gait(dt);
    if (st.clip !== 'idle') {
      const busy = st.gesture || GESTURES.some((g) => st.w[g] > 0.001) || loco.script.length || st.sit > 0.001 || st.sitTarget || !settled() || loco.v > 0.01;
      if (st.sitHold && st.sit >= 1 && !st.gesture && st.clip !== 'sit') setClip('sit');
      else if (!busy) setClip('idle');
    }
    group.position.set(loco.pos.x, 0, loco.pos.z); group.rotation.set(0, loco.yaw, 0);

    // -- build the pose
    for (const n of EUL) { const e = pose.e[n]; e[0] = e[1] = e[2] = 0; }
    pose.pel.set(0, 0, 0); pose.phone = 0; pose.sheet = 0; pose.thumb = 0;
    const A = loco.amp, amb = st.ambient * (1 - 0.75 * A), ph = loco.phase * TAU;
    for (const s of sides) { const p = pose.arm[s]; p.off[0] = ARM0.off[0]; p.off[1] = ARM0.off[1]; p.off[2] = ARM0.off[2]; p.pole[0] = ARM0.pole[0]; p.pole[1] = ARM0.pole[1]; p.pole[2] = ARM0.pole[2]; p.curl = ARM0.curl; p.wrist[0] = p.wrist[1] = p.wrist[2] = 0; }
    // stance: the shoulders come down a little with the arms (the A-pose holds them up), so the upper arm turns less in the sleeve
    add('clavicle_l', 0, 0, -5 * DEG); add('clavicle_r', 0, 0, 5 * DEG);
    // idle: breathing, weight shift, head micro-motion
    const br = Math.sin(t * TAU / 3.9), shift = noise(t * 0.62, 1), se = smooth(st.sit);
    add('spine_02', -0.55 * br * DEG, 0, 0, amb); add('spine_03', -0.8 * br * DEG, 0, 0, amb); add('neck_01', 0.5 * br * DEG, 0, 0, amb);
    add('clavicle_l', 0, 0, 0.9 * br * DEG, amb); add('clavicle_r', 0, 0, -0.9 * br * DEG, amb);
    pose.pel.x += 0.016 * shift * amb * (1 - se); add('pelvis', 0, 1.2 * noise(t * 0.4, 5) * DEG, -1.5 * shift * DEG, amb * (1 - se)); add('spine_01', 0, 0, 1.6 * shift * DEG, amb * (1 - se));
    add('head', 1.3 * noise(t * 0.9, 2) * DEG, 2.6 * noise(t * 0.55, 3) * DEG, 0.9 * noise(t * 0.7, 4) * DEG, amb); add('neck_01', 0, 1.2 * noise(t * 0.55, 3) * DEG, 0, amb);
    for (const s of sides) { const p = pose.arm[s]; p.off[1] += 0.004 * br * amb; p.off[2] += 0.006 * noise(t * 0.8, s === 'l' ? 7 : 8) * amb; }
    // gait: pelvis, spine counter-rotation, arm swing (left arm forward when the right foot lands, at phase 0.9)
    const cL = Math.cos(ph - 0.4 * TAU), yawP = -5.5 * DEG * cL;
    add('pelvis', 0, yawP, -2.4 * DEG * Math.sin(ph), A); pose.pel.x += -0.02 * Math.sin(ph) * A; pose.pel.y += (-0.028 + 0.016 * Math.cos(2 * (ph - 0.2 * TAU))) * A;
    add('spine_01', 2.2 * DEG, 3.2 * DEG * cL, 1.2 * DEG * Math.sin(ph), A); add('spine_02', 0.6 * DEG, 3.2 * DEG * cL, 0.8 * DEG * Math.sin(ph), A); add('spine_03', 0, 3.4 * DEG * cL, 0, A);
    add('neck_01', -1 * DEG, -2 * DEG * cL, 0, A); add('head', -1.2 * DEG, -2.3 * DEG * cL, 0, A);
    for (const s of sides) { const sw = Math.cos(ph - (s === 'l' ? 0.9 : 0.4) * TAU), p = pose.arm[s]; p.off[2] += (0.025 + 0.165 * sw) * A; p.off[1] += (0.012 + 0.028 * sw * sw + 0.02 * Math.max(0, sw)) * A; p.off[0] += -0.02 * Math.max(0, sw) * A; }
    // sit: pelvis back and down, the torso leans forward on the way and settles slightly back; hands rest on the thighs
    if (st.sit > 0) {
      const s = st.sit, zb = smooth(s * 1.3), yd = smooth((s - 0.08) / 0.92), lean = Math.sin(Math.PI * smooth(s)) * 24 * DEG;
      pose.pel.z += SIT.z * zb; pose.pel.y += SIT.y * yd;
      add('pelvis', lean * 0.55 - 7 * DEG * se, 0, 0); add('spine_01', lean * 0.3 + 3 * DEG * se, 0, 0); add('spine_02', lean * 0.15 + 2 * DEG * se, 0, 0); add('neck_01', -lean * 0.35, 0, 0); add('head', -lean * 0.3, 0, 0);
      for (const side of sides) arm(side, { off: [-0.005, -0.385, 0.235], pole: [0.8, 0.1, -0.7], curl: 0.3, wrist: [-0.35, 0, 0] }, se);
    }
    for (const g of GESTURES) if (st.w[g] > 0) GEST[g](st.gt[g], smooth(st.w[g]));

    // -- apply: pelvis + spine + head (FK), one matrix update, then the limbs (IK in world space)
    bone.pelvis.position.copy(rest.pelvis.p).add(_a.copy(pose.pel).applyQuaternion(rootWQi));
    for (const n of EUL) { const e = pose.e[n]; rig.setDelta(n, _q3.setFromEuler(_eu.set(e[0], e[1], e[2], 'YXZ'))); }
    group.updateMatrixWorld(true);
    bone.pelvis.getWorldQuaternion(wq.pelvis); bone.spine_03.getWorldQuaternion(wq.chest); torso.copy(wq.chest).multiply(rest.spine_03.wqi);
    for (const s of sides) { bone['thigh_' + s].getWorldPosition(hip[s]); bone['upperarm_' + s].getWorldPosition(sh[s]); bone['clavicle_' + s].getWorldQuaternion(wq.clav[s]); }
    // reach: lift the heel first (only for a foot behind the hip), then lower the pelvis
    let drop = 0; const MAXR = LEG * REACH;
    for (const s of sides) {
      const f = feet[s]; let p = f.pitch;
      if (!f.swing) {
        p = Math.min(f.pitch, 0); ankleOf(s, f, p, ank[s]);
        if (ank[s].distanceTo(hip[s]) > MAXR) {
          const back = (f.P.x - hip[s].x) * Math.sin(loco.yaw) + (f.P.z - hip[s].z) * Math.cos(loco.yaw) < 0;
          if (back) { let lo = 0, hi = 1.0; for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (ankleOf(s, f, m, _b).distanceTo(hip[s]) > MAXR) lo = m; else hi = m; } p = hi; }
        }
        f.pitch = p;
      }
      ankleOf(s, f, p, ank[s]);
      const dx = Math.hypot(ank[s].x - hip[s].x, ank[s].z - hip[s].z), dy = hip[s].y - ank[s].y;
      if (dx < MAXR) drop = Math.max(drop, dy - Math.sqrt(MAXR * MAXR - dx * dx));
    }
    // the pelvis follows the needed drop at a bounded speed (a drop that appears for two frames at a touchdown would be a jerk)
    drop = clamp(drop, 0, 0.3); drop = st.drop = approach(st.drop, drop, (drop > st.drop ? 0.2 : 0.1) * Math.max(dt, 1e-4)); if (st.measure) st.maxDrop = Math.max(st.maxDrop || 0, drop);
    if (drop > 0) { bone.pelvis.position.add(_a.set(0, -drop, 0).applyQuaternion(rootWQi)); for (const s of sides) { hip[s].y -= drop; sh[s].y -= drop; } }
    // legs
    for (const s of sides) {
      const f = feet[s], fy = f.yaw + f.side * TOE_OUT;
      _e.set(f.side * 0.1, 0, 1).applyAxisAngle(Y, loco.yaw + wrap(fy - loco.yaw) * 0.5);
      solveLimb(bone['thigh_' + s], bone['calf_' + s], rest['thigh_' + s].q, rest['calf_' + s].q, wq.pelvis, hip[s], ank[s], _e, rig.thigh[s], rig.calf[s], wq.up, wq.low);
      // foot: flat on its own yaw, pitched by the roll; toes bend back to stay on the floor while the heel is up
      wq.foot.setFromAxisAngle(Y, fy).multiply(_q.setFromAxisAngle(X, f.pitch)).multiply(footGeo[s].straight).multiply(rest['foot_' + s].wq);
      bone['foot_' + s].quaternion.copy(_q.copy(wq.low).invert()).multiply(wq.foot);
      rig.setDelta('ball_' + s, _q.setFromAxisAngle(X, f.pitch > 0 && !f.swing ? -f.pitch * 0.9 : f.swing ? -Math.max(0, f.pitch) * 0.5 : 0));
    }
    // arms
    for (const s of sides) {
      const p = pose.arm[s], k = sgn[s];
      const off = _a.set(p.off[0] * k, p.off[1], p.off[2]); const max = (rig.upper[s] + rig.fore[s]) * 0.985; if (off.length() > max) off.setLength(max);
      hand[s].copy(off).applyQuaternion(torso).add(sh[s]);
      _e.set(p.pole[0] * k, p.pole[1], p.pole[2]).applyQuaternion(torso);
      solveLimb(bone['upperarm_' + s], bone['lowerarm_' + s], rest['upperarm_' + s].q, rest['lowerarm_' + s].q, wq.clav[s], sh[s], hand[s], _e, rig.upper[s], rig.fore[s], wq.up, wq.low);
      bone['hand_' + s].quaternion.copy(rest['hand_' + s].q).multiply(_q.setFromEuler(_eu.set(p.wrist[0], p.wrist[1] * k, p.wrist[2] * k, 'XYZ')));
      rig.curl(s, p.curl);
    }
    // props
    phone.visible = pose.phone > 0.02; sheet.visible = pose.sheet > 0.02; stool.visible = st.sit > 0.001 || st.sitTarget === 1;
    if (phone.visible) { phone.scale.setScalar(smooth(pose.phone * 1.6)); phone.position.copy(_a.set(0.03, 0.075, 0.045).applyQuaternion(torso)).add(hand.r); phone.quaternion.copy(torso).multiply(_q.setFromEuler(_eu.set(58 * DEG, 0.25, 0, 'YXZ'))); }
    if (sheet.visible) { sheet.scale.setScalar(smooth(pose.sheet * 1.6)); sheet.position.copy(hand.l).add(hand.r).multiplyScalar(0.5).add(_a.set(0, 0.085, 0.04).applyQuaternion(torso)); sheet.quaternion.copy(torso).multiply(_q.setFromEuler(_eu.set(-52 * DEG, 0, 0, 'YXZ'))); }
    if (stool.visible) { stool.position.set(0, 0, SIT.z - 0.03).applyAxisAngle(Y, loco.yaw).add(loco.pos); stool.rotation.y = loco.yaw; }
    if (st.measure && dt > 0) { measure(); trackPops(); }
  }

  // ---- measured continuity: the largest rotation any main bone makes in one update (a pop shows up as a spike)
  const TRACK = ['pelvis', 'spine_01', 'spine_03', 'head', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r', 'foot_l', 'foot_r'];
  const prevQ = Object.fromEntries(TRACK.map((n) => [n, null])), prevStep = Object.fromEntries(TRACK.map((n) => [n, 0])); let prevPel = null, prevPelStep = 0;
  function trackPops() {
    for (const n of TRACK) { const q = bone[n].quaternion; if (prevQ[n]) { const a = 2 * Math.acos(Math.min(1, Math.abs(q.dot(prevQ[n])))) / DEG; if (a > st.maxStepDeg) { st.maxStepDeg = a; st.maxStepBone = n; } const j = Math.abs(a - prevStep[n]); if (j > st.maxJumpDeg) { st.maxJumpDeg = j; st.maxJumpBone = n; } prevStep[n] = a; prevQ[n].copy(q); } else prevQ[n] = q.clone(); }
    const p = bone.pelvis.position; if (prevPel) { const d = p.distanceTo(prevPel) * 1000; st.maxPelvisStepMm = Math.max(st.maxPelvisStepMm, d); st.maxPelvisJumpMm = Math.max(st.maxPelvisJumpMm, Math.abs(d - prevPelStep)); prevPelStep = d; prevPel.copy(p); } else prevPel = p.clone();
  }

  // ---- measured foot sliding: horizontal travel of the contact point of a stance foot, from the real bone matrices
  function measure() {
    group.updateMatrixWorld(true);
    for (const s of sides) {
      const f = feet[s]; if (f.swing) { f.prev = null; continue; }
      const p = (f.pitch >= 0 ? bone['ball_' + s] : bone['foot_' + s]).getWorldPosition(_a); const key = f.pitch >= 0 ? 'b' : 'a';
      if (f.prev && f.prevKey === key) f.slide += Math.hypot(p.x - f.prev.x, p.z - f.prev.z);
      f.prev = (f.prev || new THREE.Vector3()).copy(p); f.prevKey = key;
    }
  }
  // ---- scene use (js/lifesim/view3d/stage.js): the scene decides where the character is and where it may walk
  /** Put the character somewhere at once, feet under it, facing `yaw` (0 = +Z). Drops whatever it was walking to. */
  function place(x, z, yaw = 0) {
    loco.pos.set(x, 0, z); loco.yaw = yaw; loco.v = 0; loco.yawRate = 0; loco.script = []; loco.amp = 0; st.sitTarget = 0; st.sit = 0; st.blocked = 0;
    for (const s of sides) { const f = feet[s]; neutral(s, loco.pos, yaw, f.P); f.yaw = yaw; f.swing = false; f.lift = 0; f.pitch = 0; f.prev = null; }
    update(0);
  }
  /** Walk through `points` ([[x, z], …]) and stop on the last one, then turn to `finalYaw` (when given). */
  function walkPath(points, finalYaw = null) {
    if (!points || !points.length) return false; st.sitTarget = 0; st.sitHold = false; st.blocked = 0;
    loco.script = points.map((p, i) => (i < points.length - 1 ? { type: 'walk', to: [p[0], p[1]], pass: true } : { type: 'walk', to: [p[0], p[1]], final: finalYaw }));
    setClip('walk'); return true;
  }
  /** Stop walking where it stands (the feet settle by themselves). */
  function halt() { loco.script = []; st.blocked = 0; }
  /** Turn on the spot to `yaw`. */
  function face(yaw) { if (!loco.script.length) { loco.script = [{ type: 'turn', yaw }]; if (st.clip === 'idle') setClip('turn'); } }
  /** End the running gesture without sending the character anywhere (play('idle') walks back to the origin of the QA scene). */
  function rest() { st.gesture = null; st.gHold = false; }

  function footSlide(reset) {
    const all = [...feet.l.steps, ...feet.r.steps];
    const out = { steps: all.length, walkedM: +st.walked.toFixed(3), meanMm: all.length ? +(all.reduce((a, b) => a + b, 0) / all.length * 1000).toFixed(2) : 0, maxMm: all.length ? +(Math.max(...all) * 1000).toFixed(2) : 0, totalMm: +(all.reduce((a, b) => a + b, 0) * 1000).toFixed(1), maxDropMm: +(st.maxDrop * 1000 || 0).toFixed(1) };
    if (reset) { feet.l.steps = []; feet.r.steps = []; feet.l.slide = feet.r.slide = 0; st.walked = 0; }
    return out;
  }

  update(0);
  return {
    props, update, play, footSlide, place, walkPath, halt, face, rest,
    /** fn(x, z) → may the character stand there? (null = no limit). Checked on every step of the locomotion. */
    setBounds(fn) { bounds = typeof fn === 'function' ? fn : null; },
    /** Is it still on its way (a path, a turn, or feet that have not settled)? · seconds it has been held back by the bounds */
    get travelling() { return loco.script.length > 0 || loco.v > 0.01; },
    get blocked() { return st.blocked; },
    get yaw() { return loco.yaw; },
    /** Since the last reset, while measuring: the largest rotation of a main bone in one update (degrees — fast motion is fine) and
     *  the largest CHANGE of that step from one update to the next ("jump": a pop is a step unlike its neighbours); same for the pelvis (mm). */
    continuity(reset) { const o = { maxStepDeg: +st.maxStepDeg.toFixed(2), bone: st.maxStepBone, maxJumpDeg: +st.maxJumpDeg.toFixed(2), jumpBone: st.maxJumpBone, maxPelvisStepMm: +st.maxPelvisStepMm.toFixed(2), maxPelvisJumpMm: +st.maxPelvisJumpMm.toFixed(2) }; if (reset) { st.maxStepDeg = 0; st.maxStepBone = null; st.maxPelvisStepMm = 0; st.maxJumpDeg = 0; st.maxJumpBone = null; st.maxPelvisJumpMm = 0; } return o; },
    /** A compact signature of the pose (for "did anything move?" checks) and whether every number in it is finite. */
    signature() { let ok = true; const out = []; for (const n of TRACK) { const q = bone[n].quaternion; for (const v of [q.x, q.y, q.z, q.w]) { if (!Number.isFinite(v)) ok = false; out.push(Math.round(v * 1e5)); } } const p = bone.pelvis.position; for (const v of [p.x, p.y, p.z]) { if (!Number.isFinite(v)) ok = false; out.push(Math.round(v * 1e5)); } return { finite: ok, sig: out.join(',') }; },
    get clip() { return st.clip; },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setAmbient(a) { st.ambient = clamp(a, 0, 1); },
    setMeasure(on) { st.measure = !!on; },
    /** Is anything moving that needs a new frame? (for render-on-demand under reduced motion) */
    get moving() { return st.clip !== 'idle' || st.ambient > 0 || loco.v > 0 || feet.l.swing || feet.r.swing; },
    info() { return { clip: st.clip, gesture: st.gesture, sit: +st.sit.toFixed(3), v: +loco.v.toFixed(3), yaw: +loco.yaw.toFixed(4), x: +loco.pos.x.toFixed(4), z: +loco.pos.z.toFixed(4), phase: +loco.phase.toFixed(3), drop: +st.drop.toFixed(4), reach: [+(ank.l.distanceTo(hip.l) / LEG).toFixed(4), +(ank.r.distanceTo(hip.r) / LEG).toFixed(4)], weights: { ...st.w }, feet: { l: { swing: feet.l.swing, pitch: +feet.l.pitch.toFixed(3) }, r: { swing: feet.r.swing, pitch: +feet.r.pitch.toFixed(3) } } }; },
    feetWorld() { return { l: feet.l.P, r: feet.r.P, liftL: feet.l.lift, liftR: feet.r.lift }; },
    position: loco.pos,
    disposeProps() { props.traverse((o) => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose()); }); },
  };
}
