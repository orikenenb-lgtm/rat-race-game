// מסלול חיים · view3d — the EXTRAS of a place: people who are only there (a customer at a café table, a rival standing in the
// meeting room, a passer-by on a street). They are not downloaded: an extra is a second body made from a model the place has
// already loaded (the other person's, or the player's) — own skeleton and materials, the same geometry and texture — with its
// clothes recoloured in the shader and its hair toned, a little taller or shorter. So an extra costs no bytes; what it costs is
// triangles and two draw calls, and it is recognisably built on the same person: a real second cast file does not fit the low
// and medium download limits (2.5 MB / 4 MB) of these places.
//
// An extra is data (an environment's EXTRAS):
//   { id, of: 'npc' | 'hero', in?: [dressing ids], scale?: 0.9…1.1, look: { hue?: degrees, cloth?: [r, g, b], hair?: [r, g, b] },
//     seat?: { at: [x, z], face, table?: { h, edge, in? }, sip?: bool }      — sits there (seat-pose.js rests the hands)
//     stand?: { pos: [x, z], yaw, look?: [x, z] }                            — stands there; an obstacle of the walking area
//     walk?: { path: [[x, z], [x, z]], pause: seconds } }                     — walks to and fro on a lane the player cannot enter
// This file holds the recolouring; the stage (stage-room.js) owns the bodies.
import * as THREE from 'three';

/**
 * Recolour a cloned character: below the neck everything that is not skin is turned in hue and multiplied by `cloth`; on the
 * top and the back of the head (hair — never the face) the colour is multiplied by `hair`. Skin is recognised by its colour
 * (red > green > blue, moderately saturated, not dark). The neck and the head are found from the skeleton's bind matrices.
 */
export function recolour(root, rig, look = {}) {
  const hue = (look.hue || 0) * Math.PI / 180, cloth = look.cloth || [1, 1, 1], hair = look.hair || [1, 1, 1], key = [look.hue || 0, ...cloth, ...hair].map((v) => (+v).toFixed(2)).join(',');
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.skeleton) return; const m = o.material, sk = o.skeleton;
    // where the neck, the head and the top and the front of the head are in the mesh's OWN space (the space of its vertex positions):
    // from the bind matrices, so it does not matter how the armature is scaled or turned
    const at = (name) => { const i = sk.bones.findIndex((b) => b.name === name); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()).applyMatrix4(o.bindMatrixInverse); };
    const hips = at('Hips'), neck = at('neck'), head = at('Head'), end = at('head_end'), front = at('headfront'); if (!hips || !neck || !head || !end) return;
    const up = end.clone().sub(hips).normalize(), unit = end.clone().sub(head).dot(up) || 1, fw = (front || head).clone().sub(head); fw.addScaledVector(up, -fw.dot(up)); if (fw.lengthSq() < 1e-8) fw.set(0, 0, 1); fw.normalize();
    const uUp = new THREE.Vector4(up.x / unit, up.y / unit, up.z / unit, -neck.dot(up) / unit), uFw = new THREE.Vector4(fw.x / unit, fw.y / unit, fw.z / unit, -head.dot(fw) / unit);   // heights above the neck and depths before the head joint, in head heights
    const hairline = head.clone().sub(neck).dot(up) / unit + 0.5;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uUp = { value: uUp }; sh.uniforms.uFw = { value: uFw }; sh.uniforms.uLv = { value: new THREE.Vector3(hairline, -0.06, hue) };
      sh.uniforms.uCloth = { value: new THREE.Vector3(...cloth) }; sh.uniforms.uHair = { value: new THREE.Vector3(...hair) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uUp; uniform vec4 uFw; varying vec2 vRestYZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvRestYZ = vec2( dot( uUp.xyz, position ) + uUp.w, dot( uFw.xyz, position ) + uFw.w );');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLv; uniform vec3 uCloth; uniform vec3 uHair; varying vec2 vRestYZ;').replace('#include <map_fragment>', `#include <map_fragment>
	{
		vec3 c = diffuseColor.rgb; float mx = max( c.r, max( c.g, c.b ) ), mn = min( c.r, min( c.g, c.b ) ), st = mx > 0.0 ? ( mx - mn ) / mx : 0.0;
		float skin = step( c.g, c.r ) * step( c.b, c.g ) * smoothstep( 0.10, 0.18, st ) * ( 1.0 - smoothstep( 0.66, 0.78, st ) ) * smoothstep( 0.07, 0.14, mx );
		vec3 k = vec3( 0.57735 ); float ca = cos( uLv.z ), sa = sin( uLv.z ); vec3 rot = c * ca + cross( k, c ) * sa + k * dot( k, c ) * ( 1.0 - ca );
		float body = 1.0 - smoothstep( -0.08, 0.08, vRestYZ.x );
		float hairy = max( smoothstep( uLv.x - 0.05, uLv.x + 0.08, vRestYZ.x ), 1.0 - smoothstep( uLv.y - 0.1, uLv.y + 0.05, vRestYZ.y ) ) * ( 1.0 - body );
		float warmDark = step( c.g, c.r ) * step( c.b, c.g ) * ( 1.0 - smoothstep( 0.16, 0.28, mx ) );   // hair that falls below the neck, a beard on the chest: toned like hair, never turned in hue
		diffuseColor.rgb = mix( c, mix( mix( max( rot, 0.0 ) * uCloth, c * uHair, warmDark ), c, skin ), body );
		diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * uHair, hairy * ( 1.0 - skin * 0.85 ) );
	}`);
    };
    m.customProgramCacheKey = () => 'extra' + key; m.needsUpdate = true;
  });
}
