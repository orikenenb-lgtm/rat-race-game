// מסלול חיים · view3d — the hero grows older (rules ≥ 6, pacing). Loaded only when the player is past 45 (stage.js / stage-room.js import it on demand),
// so the first download of a young life does not carry it. `grey` = content/aging.js greyOf(age).
/**
 * No new asset: the hero is ONE baked mesh with ONE texture, so there is no hair material to tint. The material is told to grey the DARK pixels of the
 * top of the head (the hair) by `grey` (0–0.65). The face and the clothes are not dark-and-high at the same time, so they stay as they were.
 */
export function ageLook(root, grey) {
  if (!grey) return 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.material || o.userData.aged) return;
    const g = o.geometry; if (g && !g.boundingBox) g.computeBoundingBox(); const bb = g && g.boundingBox; if (!bb) return;
    const lo = bb.min.y + (bb.max.y - bb.min.y) * 0.9, hi = bb.max.y; o.userData.aged = grey;
    o.material.onBeforeCompile = (sh) => {
      sh.uniforms.uGrey = { value: grey }; sh.uniforms.uHeadLo = { value: lo }; sh.uniforms.uHeadHi = { value: hi };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAgeY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAgeY = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAgeY; uniform float uGrey; uniform float uHeadLo; uniform float uHeadHi;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); float h = smoothstep(0.34, 0.12, l) * smoothstep(uHeadLo, uHeadLo + (uHeadHi - uHeadLo) * 0.25, vAgeY); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.66, 0.68), h * uGrey); }');
    };
    o.material.customProgramCacheKey = () => 'aged' + grey; o.material.needsUpdate = true;
  });
  return grey;
}

