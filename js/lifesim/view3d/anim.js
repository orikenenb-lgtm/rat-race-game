// מסלול חיים · view3d — a character's motion: its own library clips (assets/lifesim/cast/<id>-anims.glb), cross-faded, plus
// a thin procedural layer for what no clip covers. Nothing here knows which character it moves.
//
// One method of locomotion only (brief v2 §7): the CODE moves the character (group position / yaw). No shipped clip carries
// root motion — the walk is in place; the asset tool measured the speed its feet imply (the manifest's walk.speedMps, passed
// in as `walkClipSpeed`). The walk clip is played at timeScale = speed / that, so a foot on the ground moves back as fast as
// the body moves forward. What still slides is measured (`footSlide()`), not assumed.
//
// Layers, blended by weight every frame (the weights always sum to 1, so the pose never falls back to the bind pose):
//   base      idle ↔ walk (by speed; turning on the spot borrows a little of the walk so the feet step instead of pivoting)
//   seated    sit_down → sit_idle → stand_up
//   gesture   talk · listen · phone · document (the `inspect` clip — heroes only) · success (`agree` in the file: the short
//             fist pump of a hero, a beat of the agree gesture of an NPC) · disappointment (`confused`: a shrug / a head
//             scratch). Seated, a gesture drives the spine, arms and head only. A gesture the character has no clip for
//             is accepted and changes nothing.
// Procedural, on top of the clips (rotations added in the character's own space):
//   turn      in place — code turns the body, the walk clip supplies the steps (the library turn clips bake ~110° of yaw
//             into the hips and are not shipped)
//   listen    a slow nod; look — a small turn of neck and head towards a point (setLook); setAmbient(0) stops all idle motion
// What this cannot do: blink, open the mouth, change expression, move the eyes or the fingers (24 bones: no jaw, eye or
// finger bones; no morph targets).
import * as THREE from 'three';

export const CLIPS = Object.freeze(['idle', 'walk', 'turn', 'sit', 'stand', 'talk', 'listen', 'phone', 'document', 'success', 'disappointment']);
/** The clip names a tracks file (assets/lifesim/cast/<id>-anims.glb) may hold. `idle` and `inspect` are optional (an NPC has no inspect). */
export const FILE_CLIPS = Object.freeze(['idle', 'inspect', 'walk', 'sit_idle', 'sit_down', 'stand_up', 'talk', 'listen', 'phone', 'agree', 'confused']);
const GESTURES = ['talk', 'listen', 'phone', 'document', 'success', 'disappointment', 'wave'];   // [life-env] 'wave': a greeting — only a character whose tracks file carries the optional clip `wave` shows it; it is not in CLIPS / FILE_CLIPS
const GESTURE_CLIP = { talk: 'talk', listen: 'listen', phone: 'phone', success: 'agree', disappointment: 'confused', document: 'inspect', wave: 'wave' };
/** [first second, last second] of the library clip that is used, and whether the gesture loops while it is held. */
const GESTURE_USE = { talk: [0, 5.1], listen: [0, 9.3], phone: [0, 10], success: [0, 4.0], disappointment: [0, 3.6], document: [0, 5.5], wave: [0, 4.0] };
const FADE_IN = 0.35, FADE_OUT = 0.45;
const DEG = Math.PI / 180, TAU = Math.PI * 2;
export const WALK_CLIP_SPEED = 0.66;   // only the default when no manifest value is passed   // m/s the feet of the walk clip imply at timeScale 1 (hero.json → animations.clips.walk.speedMps)
const V_MAX = 1.25;                     // m/s — the casual-walk clip at about 1.9×: a brisk walk (faster than that the clip reads as a scurry)
const ACCEL = 1.6, DECEL = 1.9;
const SIT_DOWN_RATE = 1.5, STAND_UP_RATE = 1.7, IDLE_RATE = 0.5, QUICK_SIT_S = 1.55, QUICK_STAND_S = 1.5;   // [life-env3] QUICK_*: how long an `upright` seat takes to sit down on / get up from
const UPPER = /^(Spine|Spine01|Spine02|neck|Head|LeftShoulder|LeftArm|LeftForeArm|LeftHand|RightShoulder|RightArm|RightForeArm|RightHand)\./;
const TRACK = ['Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const approach = (v, to, max) => (Math.abs(to - v) <= max ? to : v + Math.sign(to - v) * max);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _g = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), ID = new THREE.Quaternion(), _up = new THREE.Quaternion();

/**
 * @param rig    createRig(model)
 * @param opts   { clips: Map<string, THREE.AnimationClip> } — the tracks of hero-anims.glb (shared by every character)
 */
export function createAnimator(rig, opts = {}) {
  const { bone, group } = rig, clips = opts.clips || new Map();
  const mixer = new THREE.AnimationMixer(rig.model), act = {};
  const make = (key, clip, loop) => { const a = mixer.clipAction(clip); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.enabled = true; a.setEffectiveWeight(0); a.play(); act[key] = a; return a; };
  for (const n of [...FILE_CLIPS, 'wave']) { const c = clips.get(n); if (c) make(n, c, !['sit_down', 'stand_up', 'agree', 'confused', 'inspect', 'wave'].includes(n)); }   // [life-env] + the optional 'wave'
  // a file without its own calm idle stands on the upright `listen` clip, played slowly
  const ownIdle = !!act.idle; if (!ownIdle && clips.get('listen')) { const c = clips.get('listen').clone(); c.name = 'idle'; make('idle', c, true); }
  const use = { ...GESTURE_USE }; for (const [g, k] of [['success', 'agree'], ['disappointment', 'confused'], ['document', 'inspect'], ['wave', 'wave']]) if (act[k]) use[g] = [0, act[k].getClip().duration - 0.04];
  // seated gestures: the same clips, upper body only
  for (const g of Object.keys(GESTURE_CLIP)) { const c = clips.get(GESTURE_CLIP[g]); if (c) make(g + ':upper', new THREE.AnimationClip(c.name + ':upper', c.duration, c.tracks.filter((t) => UPPER.test(t.name))), true); }
  const missing = FILE_CLIPS.filter((n) => !act[n]);

  // ---- props (the animator owns their motion; the viewer owns their disposal through `props`)
  const props = new THREE.Group(); props.name = 'hero-props';
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.146, 0.009), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.5 }));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.22), new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.9, side: THREE.DoubleSide }));
  const stool = new THREE.Group(), SEAT_H = 0.47;
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.045, 24), new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.75 })); seat.position.y = SEAT_H - 0.0225; stool.add(seat);
  const legGeo = new THREE.CylinderGeometry(0.014, 0.014, SEAT_H - 0.04, 8), legMat = new THREE.MeshStandardMaterial({ color: 0x3c3f45, roughness: 0.6 });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(legGeo, legMat), a = i * TAU / 4 + TAU / 8; m.position.set(Math.cos(a) * 0.15, (SEAT_H - 0.04) / 2, Math.sin(a) * 0.15); stool.add(m); }
  for (const m of [phone, sheet, ...stool.children]) m.castShadow = true;
  phone.visible = sheet.visible = stool.visible = false; props.add(phone, sheet, stool);

  // ---- state
  const loco = { pos: new THREE.Vector3(), yaw: 0, v: 0, yawRate: 0, script: [], amp: 0 };
  const st = { t: 0, clip: 'idle', gesture: null, gHold: false, gT: 0, w: Object.fromEntries(GESTURES.map((g) => [g, 0])), sit: 0, sitPhase: 'none', aw: {}, snap: true, sw: { down: 0, idle: 0, up: 0 }, sitHold: false, sitT: 0, ambient: 1, measure: false, walked: 0, blocked: 0,
    look: 0, lookTarget: 0, maxStepDeg: 0, maxStepBone: null, maxJumpDeg: 0, maxJumpBone: null, maxPelvisStepMm: 0, maxPelvisJumpMm: 0 };
  let layer = null, bounds = null, clipSpeed = opts.walkClipSpeed || WALK_CLIP_SPEED; const armsIn = (opts.arms || 0) * DEG; const listeners = new Set();
  const emit = () => { for (const f of listeners) f(st.clip); };
  const setClip = (c) => { if (st.clip !== c) { st.clip = c; emit(); } };
  const mkFoot = (s) => ({ b: bone[s + 'Foot'], toe: bone[s + 'ToeBase'] || bone[s + 'Foot'], prev: null, slide: 0, down: false, steps: [], w: new THREE.Vector3(), tw: new THREE.Vector3() });
  const feet = { l: mkFoot('Left'), r: mkFoot('Right') }, toe0 = rig.rest.LeftToeBase ? rig.rest.LeftToeBase.wp.y : 0.02;
  const ankle0 = rig.rest.LeftFoot ? rig.rest.LeftFoot.wp.y : 0.08;
  const prevQ = Object.fromEntries(TRACK.filter((n) => bone[n]).map((n) => [n, { q: new THREE.Quaternion(), step: 0, has: false }])); const prevHip = { p: new THREE.Vector3(), step: 0, has: false };

  // ---- public control
  function play(name, o = {}) {
    if (!CLIPS.includes(name) && name !== 'wave') return false;   // [life-env] 'wave' is accepted (and changes nothing for a character without the clip)
    if (name === 'idle') { st.gesture = null; st.gHold = false; if (st.sitPhase !== 'none') standUp(); st.sitHold = false; loco.script = [{ type: 'walk', to: [0, 0], final: 0 }]; setClip(st.sit > 0.01 || loco.pos.length() > 0.05 || Math.abs(wrap(loco.yaw)) > 0.02 ? 'idle-return' : 'idle'); return true; }
    if (GESTURES.includes(name)) {
      if (st.gesture !== name) { st.gT = 0; const c = GESTURE_CLIP[name]; if (c && st.w[name] < 0.02) for (const k of [c, name + ':upper']) if (act[k]) act[k].time = name === 'listen' && !ownIdle ? 4.5 : use[name][0]; }
      st.gesture = name; st.gHold = !!o.hold; setClip(name); return true;
    }
    st.gesture = null;
    if (name === 'walk' || name === 'turn') {
      if (st.sitPhase !== 'none') standUp(); const d = o.distance || 1.5;
      loco.script = name === 'walk'
        ? [{ type: 'turn', yaw: 90 * DEG }, { type: 'walk', to: [d, 0] }, { type: 'wait', t: 0.35 }, { type: 'turn', yaw: -90 * DEG }, { type: 'walk', to: [-d * 0.4, 0] }, { type: 'wait', t: 0.2 }, { type: 'walk', to: [0, 0], final: 0 }]
        : [{ type: 'turn', yaw: 140 * DEG }, { type: 'wait', t: 0.5 }, { type: 'turn', yaw: 0 }];
      setClip(name); return true;
    }
    if (name === 'sit') { loco.script = [{ type: 'walk', to: [loco.pos.x, loco.pos.z] }]; st.noSeat = o.seat === false; st.upright = !!o.upright; st.sitWant = true; st.sitHold = !!o.hold; st.sitT = 0; setClip('sit'); return true; }
    if (name === 'stand') { if (st.sitPhase === 'none') { st.sitWant = true; st.sitHold = false; st.sitT = 0; st.standAfter = true; } else standUp(); setClip('stand'); return true; }
    return false;
  }
  function sitDown() { st.sitPhase = 'down'; st.sw.down = 1; st.sw.idle = st.sw.up = 0; st.sitWant = false; if (act.sit_down) { act.sit_down.reset(); act.sit_down.timeScale = st.upright ? Math.max(SIT_DOWN_RATE, act.sit_down.getClip().duration / QUICK_SIT_S) : SIT_DOWN_RATE; act.sit_down.play(); } }   // [life-env3] an `upright` seat is taken in QUICK_SIT_S
  function standUp() { if (st.sitPhase === 'up' || st.sitPhase === 'none') return; const was = st.sitPhase; st.sitPhase = 'up'; st.sitWant = false; st.standAfter = false; if (act.stand_up) { const d = act.sit_down, part = was === 'down' && d ? clamp(1 - d.time / d.getClip().duration, 0, 0.95) : 0; act.stand_up.reset(); act.stand_up.time = part * act.stand_up.getClip().duration; act.stand_up.timeScale = st.upright ? Math.max(STAND_UP_RATE, act.stand_up.getClip().duration / QUICK_STAND_S) : STAND_UP_RATE; act.stand_up.play(); } }   // [life-env3] … and left in QUICK_STAND_S

  // ---- locomotion: steering script → speed and yaw rate (the same rules as before; the feet now come from the clip)
  const turnRate = (err) => Math.sign(err) * Math.min(2.4, Math.sqrt(2 * 7 * Math.abs(err)));
  function steer(dt) {
    const sc = loco.script; let vT = 0, rT = 0;
    if (st.sitPhase !== 'none') { /* seated, sitting down or getting up: no travel */ } else if (sc.length) {
      const c = sc[0];
      if (c.type === 'wait') { c.t -= dt; if (c.t <= 0) sc.shift(); } else if (c.type === 'turn') {
        const err = wrap(c.yaw - loco.yaw); rT = turnRate(err);
        if (Math.abs(err) < 0.6 * DEG && Math.abs(loco.yawRate) < 0.2) { loco.yaw = c.yaw; loco.yawRate = 0; rT = 0; sc.shift(); }
      } else if (c.type === 'walk' && c.pass) {
        const dx = c.to[0] - loco.pos.x, dz = c.to[1] - loco.pos.z, dist = Math.hypot(dx, dz);
        if (dist < 0.22) sc.shift(); else {
          const err = wrap(Math.atan2(dx, dz) - loco.yaw);
          if (Math.abs(err) > 40 * DEG && loco.v < 0.3) { rT = turnRate(err); vT = 0; } else { rT = clamp(err * 4.5, -2.2, 2.2); vT = V_MAX * clamp(1 - Math.abs(err) / (55 * DEG), 0.25, 1); }
        }
      } else if (c.type === 'walk') {
        const dx = c.to[0] - loco.pos.x, dz = c.to[1] - loco.pos.z, dist = Math.hypot(dx, dz);
        if (dist < 0.02 || c.done) {
          c.done = true; vT = 0;
          if (loco.v < 0.02) { if (c.final != null) { const err = wrap(c.final - loco.yaw); rT = turnRate(err); if (Math.abs(err) < 0.6 * DEG) { loco.yaw = c.final; rT = 0; loco.yawRate = 0; sc.shift(); } } else sc.shift(); }
        } else {
          const err = wrap(Math.atan2(dx, dz) - loco.yaw);
          if (Math.abs(err) > 28 * DEG && loco.v < 0.25) { rT = turnRate(err); vT = 0; } else {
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
    } else st.blocked = Math.max(0, st.blocked - dt);
    st.walked += Math.hypot(nx - loco.pos.x, nz - loco.pos.z); loco.pos.x = nx; loco.pos.z = nz;
    // how much of the walk is in the pose: by speed, and a little while turning on the spot (so the feet step, not pivot)
    // two cascaded followers: the blend starts and ends without a kink (a linear ramp makes the hips hitch at both ends)
    const k = 1 - Math.exp(-dt * 9); loco.ampA = (loco.ampA || 0) + (Math.max(clamp(loco.v / 0.5, 0, 1), clamp(Math.abs(loco.yawRate) / 1.2, 0, 1) * 0.55) - (loco.ampA || 0)) * k;
    loco.amp += (loco.ampA - loco.amp) * k; if (loco.amp < 0.002 && loco.ampA < 0.002) loco.amp = loco.ampA = 0;
  }

  /** Rotate a bone by `d` (a rotation in the character's own space: X = its left, Y = up, Z = the way it faces), weight w. */
  // The mixer writes a bone only when its blended value CHANGED since the last frame. A rotation added on top must therefore
  // be taken off again before the next mixer step, or it would pile up frame after frame on a bone that holds still.
  const touched = new Map();
  const untouch = () => { for (const [b, q] of touched) b.quaternion.copy(q); touched.clear(); };
  /** [life-env] Take the tilt of `seen` (how far its up axis is from where the rest pose has it) out by turning `at`, a bone below it. */
  function level(seen, at, w) {
    if (!seen || !at || !rig.rest[seen.name] || w <= 0.001) return;
    group.getWorldQuaternion(_g); seen.getWorldQuaternion(_up).premultiply(_g.invert()).multiply(_q2.copy(rig.rest[seen.name].wq).invert());
    _b.set(0, 1, 0).applyQuaternion(_up); _up.setFromUnitVectors(_b, _a.set(0, 1, 0)); addDelta(at, _up, w);
  }
  function addDelta(b, d, w) {
    if (!b || w <= 0.001) return;
    if (!touched.has(b)) touched.set(b, b.quaternion.clone());
    _q3.copy(ID).slerp(d, w);                                                                  // first: `d` may be one of the scratch quaternions used below
    group.getWorldQuaternion(_g); b.getWorldQuaternion(_q); b.parent.getWorldQuaternion(_q2); _q3.premultiply(_g).multiply(_g.invert());                       // the delta in world space
    b.quaternion.copy(_q2.invert()).multiply(_q3).multiply(_q); b.updateWorldMatrix(false, true);
  }

  function update(dt) {
    dt = clamp(dt, 0, 0.1); st.t += dt;
    // -- gestures and sitting: bookkeeping
    if (st.gesture) { st.gT += dt; const u = use[st.gesture]; if (!st.gHold && st.gT > u[1] - u[0] - FADE_OUT) st.gesture = null; }
    for (const g of GESTURES) st.w[g] = approach(st.w[g], st.gesture === g ? 1 : 0, dt / (st.gesture === g ? FADE_IN : FADE_OUT));
    steer(dt);
    const still = loco.script.length === 0 && loco.v < 0.01;
    if (st.sitWant && still && st.sitPhase === 'none') sitDown();
    if (st.sitPhase === 'down') { st.sit = Math.min(1, st.sit + dt / 0.35); if (!act.sit_down || act.sit_down.time >= act.sit_down.getClip().duration - 0.05) { st.sitPhase = 'idle'; st.sitT = 0; } }
    else if (st.sitPhase === 'idle') { st.sitT += dt; if (!st.sitHold && st.sitT > (st.standAfter ? 0.5 : 2.4)) standUp(); }
    else if (st.sitPhase === 'up') { const a = act.stand_up, left = a ? a.getClip().duration - a.time : 0; if (!a || left <= 0.45 * (a.timeScale || STAND_UP_RATE)) st.sit = Math.max(0, st.sit - dt / 0.4); if (st.sit <= 0) st.sitPhase = 'none'; }
    if (st.clip !== 'idle') {
      const busy = st.gesture || GESTURES.some((g) => st.w[g] > 0.001) || loco.script.length || st.sitPhase !== 'none' || st.sitWant || loco.v > 0.01 || Math.abs(loco.yawRate) > 0.02;
      if (st.sitHold && st.sitPhase === 'idle' && !st.gesture && st.clip !== 'sit') setClip('sit'); else if (!busy) setClip('idle');
    }
    group.position.set(loco.pos.x, 0, loco.pos.z); group.rotation.set(0, loco.yaw, 0);

    // -- weights: seated (down / idle / up) + gesture + base (idle / walk) = 1
    const seated = st.sitPhase !== 'none', sitW = seated ? smooth(st.sit) : 0, W = {};   // every weight is eased in and out: a linear fade starts and stops with a kink
    for (const k of Object.keys(act)) W[k] = 0;
    let gSum = 0; for (const g of Object.keys(GESTURE_CLIP)) if (act[GESTURE_CLIP[g]]) gSum += st.w[g];   // a gesture this character has no clip for changes nothing
    const gK = gSum > 1 ? 1 / gSum : 1;
    if (seated) {
      // the lower body sits; a gesture replaces the upper body of the sitting clip (its upper-only copy has no leg tracks, so
      // the sitting clip keeps weight 1 and the gesture is added with its own weight — the mixer normalises per bone)
      // sit_down → sit_idle → stand_up: three weights that follow the phase, so ANY switch (also getting up half-way down) is a cross-fade
      const upK = st.upright ? 40 : 3;
      const sw = st.sw; let tot = 0; for (const k of ['down', 'idle', 'up']) { sw[k] = approach(sw[k], st.sitPhase === k ? 1 : 0, dt / 0.4); tot += smooth(sw[k]); }
      W.sit_down = sitW * smooth(sw.down) / tot; W.sit_idle = sitW * smooth(sw.idle) / tot; W.stand_up = sitW * smooth(sw.up) / tot;
      const calm = st.upright && act['listen:upper'] ? 0.45 : 1;   // [life-env3] on an `upright` seat a gesture is 45 % itself and 55 % the still `listen` body: the head and the chest do not swing
      for (const g of Object.keys(GESTURE_CLIP)) if (act[g + ':upper']) { const x = smooth(st.w[g]) * gK * sitW * upK; W[g + ':upper'] = (W[g + ':upper'] || 0) + x * (g === 'listen' ? 1 : calm); if (g !== 'listen' && calm < 1) W['listen:upper'] = (W['listen:upper'] || 0) + x * (1 - calm); }     // ×3: dominate the sitting clip's upper body ([life-env] ×40 when the seat is `upright`)
      // [life-env] play('sit', { upright: true }): while no gesture plays, the upper body is the upright `listen` clip instead of the library's slouch (chin on the hand)
      if (st.upright && act['listen:upper']) W['listen:upper'] += sitW * upK * (1 - Math.min(1, gSum)) * (1 - smooth(sw.up));
      W.idle = (1 - sitW);
    } else {
      let used = 0; for (const g of Object.keys(GESTURE_CLIP)) { if (!act[GESTURE_CLIP[g]]) continue; W[GESTURE_CLIP[g]] = smooth(st.w[g]) * gK; used += W[GESTURE_CLIP[g]]; }
      const base = 1 - Math.min(1, used); W.walk = base * loco.amp; W.idle = base * (1 - loco.amp);
    }
    // a last short follower on every weight: whatever switches above (a gesture's full-body clip ↔ its upper-body copy when
    // sitting starts, an interrupted clip) reaches the pose over a few frames instead of in one
    const kf = st.snap ? 1 : 1 - Math.exp(-dt * 16); st.snap = false;
    for (const k of Object.keys(act)) { const a = st.aw[k] = (st.aw[k] || 0) + ((W[k] || 0) - (st.aw[k] || 0)) * kf; act[k].setEffectiveWeight(a < 0.0005 ? 0 : a); }
    if (act.walk) act.walk.timeScale = clamp(Math.max(loco.v, Math.abs(loco.yawRate) * 0.35) / clipSpeed, 0.5, 2.2);
    if (act.idle) act.idle.timeScale = st.ambient * (ownIdle ? 1 : IDLE_RATE);
    for (const k of ['sit_idle', 'talk', 'listen', 'phone', 'talk:upper', 'listen:upper', 'phone:upper', 'success:upper', 'disappointment:upper', 'document:upper']) if (act[k]) act[k].timeScale = k === 'sit_idle' ? st.ambient : 1;
    // one-shot gestures run once through their window and hold its last pose while they fade
    for (const g of ['success', 'disappointment', 'document', 'wave']) { const a = act[GESTURE_CLIP[g]], u2 = use[g]; if (a) { if (st.w[g] > 0 && a.time >= u2[1]) { a.time = u2[1]; a.timeScale = 0; } else a.timeScale = st.w[g] > 0 ? 1 : 0; } }
    untouch(); mixer.update(dt);

    // -- the procedural layer
    const wDoc = smooth(st.w.document);
    // standing idle: bring the upper arms in from the library's half A-pose (per character; nothing while walking, sitting or gesturing)
    const armW = armsIn * (st.aw.idle || 0) * (ownIdle ? 1 : 0); if (armW > 0.01) { _q.setFromAxisAngle(_a.set(0, 0, 1), -armW); addDelta(bone.LeftArm, _q, 1); _q.setFromAxisAngle(_a.set(0, 0, 1), armW); addDelta(bone.RightArm, _q, 1); }
    if (st.w.listen > 0.001) { _q.setFromAxisAngle(_a.set(1, 0, 0), (0.05 + 0.045 * Math.sin(st.t * 2.1)) * st.ambient); addDelta(bone.Head, _q, st.w.listen); }   // listening: a slow nod
    // [life-env] an `upright` seat: the standing clips lean against their own pelvis and the sitting clip has another one, so the
    // chest and the head are levelled — most of the tilt from the rest pose is taken out at the spine and at the neck (a turn stays)
    if (st.upright && seated) { const uw = sitW * (1 - smooth(st.sw.up)); if (uw > 0.01) { level(bone.Spine02, bone.Spine, 0.8 * uw); level(bone.Head, bone.neck, 0.65 * uw); } }
    st.look = approach(st.look, st.lookTarget, 1.6 * dt);
    if (Math.abs(st.look) > 0.002) { _q.setFromAxisAngle(_a.set(0, 1, 0), st.look * 0.45); addDelta(bone.neck, _q, 1); addDelta(bone.Head, _q, 1); }
    // [life-env3] a scene's own procedural layer (seat-pose.js: the arms and the facing of a seated person), after everything above
    if (layer) layer({ dt, t: st.t, seat: seated && st.upright ? sitW * (1 - smooth(st.sw.up)) * smooth(st.sw.idle + st.sw.down * 0.6) : 0, w: st.w, look: st.look, ambient: st.ambient, addDelta });
    group.updateMatrixWorld(true);

    // -- props
    const hand = bone.RightHand, lh = bone.LeftHand;
    phone.visible = st.w.phone > 0.35; if (phone.visible && hand) { hand.getWorldPosition(phone.position); hand.getWorldQuaternion(phone.quaternion); phone.translateY(0.07); phone.translateZ(0.03); }
    sheet.visible = wDoc > 0.4; if (sheet.visible && hand) { hand.getWorldPosition(sheet.position); hand.getWorldQuaternion(sheet.quaternion); sheet.translateY(0.1); sheet.translateZ(0.035); }   // in the hand that lifts it (no finger bones: it rests against the palm)
    stool.visible = seated && st.sit > 0.02 && !st.noSeat;   // no stool when the scene has its own seat (a bench) if (stool.visible) { if (st.sitPhase !== 'up' && bone.Hips) { bone.Hips.getWorldPosition(_a); if (st.sitPhase === 'idle' || !stool.userData.set) { stool.position.set(_a.x - Math.sin(loco.yaw) * 0.05, 0, _a.z - Math.cos(loco.yaw) * 0.05); stool.userData.set = st.sitPhase === 'idle'; } } const k = smooth(st.sit); stool.scale.set(k, k, k); } else stool.userData.set = false;

    // -- measurements: stance-foot travel on the floor, and pose continuity
    const lf = feet.l, rf = feet.r; if (lf.b && rf.b) {
      lf.b.getWorldPosition(lf.w); rf.b.getWorldPosition(rf.w);
      for (const f of [lf, rf]) {
        // the ball of the foot is what stays put from foot-flat to toe-off (the ankle legitimately rolls forward over it)
        f.toe.getWorldPosition(f.tw); const on = f.tw.y < toe0 + 0.012;
        // counted only while walking straight at a steady speed: starting, stopping and turning on the spot are not "a step"
        const steady = loco.v > 0.8 * V_MAX && Math.abs(loco.yawRate) < 0.12; if (!steady) f.dirty = true;
        if (st.measure && on && f.down && f.prev && steady) f.slide += Math.hypot(f.tw.x - f.prev.x, f.tw.z - f.prev.z);
        if (st.measure && !on && f.down && steady && !f.dirty) f.steps.push(f.slide);
        if (!on) { f.slide = 0; f.dirty = !steady; }
        f.down = on; f.prev = (f.prev || new THREE.Vector3()).copy(f.tw);
      }
    }
    if (st.measure && dt > 0) {
      for (const n of Object.keys(prevQ)) { const p = prevQ[n], q = bone[n].quaternion; if (p.has) { const step = 2 * Math.acos(Math.min(1, Math.abs(p.q.dot(q)))) / DEG, jump = Math.abs(step - p.step); if (step > st.maxStepDeg) { st.maxStepDeg = step; st.maxStepBone = n; } if (jump > st.maxJumpDeg) { st.maxJumpDeg = jump; st.maxJumpBone = n; } p.step = step; } p.q.copy(q); p.has = true; }
      const hp = bone.Hips.getWorldPosition(_a); hp.x -= loco.pos.x; hp.z -= loco.pos.z; if (prevHip.has) { const step = hp.distanceTo(prevHip.p) * 1000, jump = Math.abs(step - prevHip.step); st.maxPelvisStepMm = Math.max(st.maxPelvisStepMm, step); st.maxPelvisJumpMm = Math.max(st.maxPelvisJumpMm, jump); prevHip.step = step; } prevHip.p.copy(hp); prevHip.has = true;
    } else if (!st.measure) { for (const p of Object.values(prevQ)) p.has = false; prevHip.has = false; }
  }

  // ---- scene use (stage.js): the scene decides where the character is and where it may walk
  /** Put the character somewhere at once, facing `yaw` (0 = +Z). Drops whatever it was walking to. */
  function place(x, z, yaw = 0) { loco.pos.set(x, 0, z); loco.yaw = yaw; loco.v = 0; loco.yawRate = 0; loco.script = []; loco.amp = loco.ampA = 0; st.blocked = 0; st.sitPhase = 'none'; st.sit = 0; st.sw.down = st.sw.idle = st.sw.up = 0; st.snap = true; st.sitWant = false; feet.l.prev = feet.r.prev = null; update(0); }
  /** Walk through `points` ([[x, z], …]) and stop on the last one, then turn to `finalYaw` (when given). */
  function walkPath(points, finalYaw = null) {
    if (!points || !points.length) return false; if (st.sitPhase !== 'none') standUp(); st.blocked = 0;
    loco.script = points.map((p, i) => (i < points.length - 1 ? { type: 'walk', to: [p[0], p[1]], pass: true } : { type: 'walk', to: [p[0], p[1]], final: finalYaw }));
    if (!st.gesture) setClip('walk'); return true;
  }
  function halt() { loco.script = []; st.blocked = 0; }
  function face(yaw) { if (!loco.script.length) { loco.script = [{ type: 'turn', yaw }]; if (st.clip === 'idle') setClip('turn'); } }
  /** End the running gesture without sending the character anywhere (play('idle') walks back to the origin of the QA scene). */
  function rest() { st.gesture = null; st.gHold = false; }
  function footSlide(reset) {
    const all = [...feet.l.steps, ...feet.r.steps];
    const out = { steps: all.length, walkedM: +st.walked.toFixed(3), meanMm: all.length ? +(all.reduce((a, b) => a + b, 0) / all.length * 1000).toFixed(2) : 0, maxMm: all.length ? +(Math.max(...all) * 1000).toFixed(2) : 0, totalMm: +(all.reduce((a, b) => a + b, 0) * 1000).toFixed(1) };
    if (reset) { feet.l.steps = []; feet.r.steps = []; feet.l.slide = feet.r.slide = 0; st.walked = 0; }
    return out;
  }

  update(0);
  return {
    props, update, play, footSlide, place, walkPath, halt, face, rest, missing,
    /** fn(x, z) → may the character stand there? (null = no limit). Checked on every step of the locomotion. */
    /** Measurement only: try another value for the speed the walk clip implies (tests calibrate WALK_CLIP_SPEED with it). */
    setWalkClipSpeed(v) { clipSpeed = v > 0 ? v : WALK_CLIP_SPEED; },
    /** [life-env3] fn(ctx) runs every update after the clips and the procedural layer: ctx = { dt, t, seat (0…1: how seated, on an upright seat), w (gesture weights), look, ambient, addDelta(bone, quaternionInCharacterSpace, weight) } */
    setLayer(fn) { layer = typeof fn === 'function' ? fn : null; },
    setBounds(fn) { bounds = typeof fn === 'function' ? fn : null; },
    /** Turn neck and head by up to ±0.7 rad towards something (0 = straight ahead). Eased. */
    setLook(yaw) { st.lookTarget = clamp(yaw || 0, -0.7, 0.7); },
    get travelling() { return loco.script.length > 0 || loco.v > 0.01; },
    get turning() { return Math.abs(loco.yawRate) > 0.15; },
    get blocked() { return st.blocked; },
    get yaw() { return loco.yaw; },
    /** Since the last reset, while measuring: the largest rotation of a main bone in one update (degrees — fast motion is fine) and
     *  the largest CHANGE of that step from one update to the next ("jump": a pop is a step unlike its neighbours); same for the hips (mm). */
    continuity(reset) { const o = { maxStepDeg: +st.maxStepDeg.toFixed(2), bone: st.maxStepBone, maxJumpDeg: +st.maxJumpDeg.toFixed(2), jumpBone: st.maxJumpBone, maxPelvisStepMm: +st.maxPelvisStepMm.toFixed(2), maxPelvisJumpMm: +st.maxPelvisJumpMm.toFixed(2) }; if (reset) { st.maxStepDeg = 0; st.maxStepBone = null; st.maxPelvisStepMm = 0; st.maxJumpDeg = 0; st.maxJumpBone = null; st.maxPelvisJumpMm = 0; } return o; },
    /** A compact signature of the pose (for "did anything move?" checks) and whether every number in it is finite. */
    signature() { let ok = true; const out = []; for (const n of TRACK) { if (!bone[n]) continue; const q = bone[n].quaternion; for (const v of [q.x, q.y, q.z, q.w]) { if (!Number.isFinite(v)) ok = false; out.push(Math.round(v * 1e5)); } } const p = bone.Hips.position; for (const v of [p.x, p.y, p.z]) { if (!Number.isFinite(v)) ok = false; out.push(Math.round(v * 1e3)); } return { finite: ok, sig: out.join(',') }; },
    get clip() { return st.clip; },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setAmbient(a) { st.ambient = clamp(a, 0, 1); },
    setMeasure(on) { st.measure = !!on; },
    /** Is anything moving that needs a new frame? (for render-on-demand under reduced motion) */
    get moving() { return st.clip !== 'idle' || st.ambient > 0 || loco.v > 0 || Math.abs(st.look - st.lookTarget) > 0.002; },
    info() { const w = {}; for (const k of Object.keys(act)) { const x = act[k].getEffectiveWeight(); if (x > 0.001) w[k] = +x.toFixed(3); } return { clip: st.clip, gesture: st.gesture, sit: +st.sit.toFixed(3), sitPhase: st.sitPhase, v: +loco.v.toFixed(3), yaw: +loco.yaw.toFixed(4), x: +loco.pos.x.toFixed(4), z: +loco.pos.z.toFixed(4), amp: +loco.amp.toFixed(3), weights: { ...st.w }, actions: w, walkScale: act.walk ? +act.walk.timeScale.toFixed(3) : 0 }; },
    feetWorld() { return { l: feet.l.w, r: feet.r.w, liftL: Math.max(0, feet.l.w.y - ankle0), liftR: Math.max(0, feet.r.w.y - ankle0) }; },
    position: loco.pos,
    disposeProps() { mixer.stopAllAction(); mixer.uncacheRoot(rig.model); props.traverse((o) => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose()); }); },
  };
}
