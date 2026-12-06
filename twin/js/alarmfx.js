// Rings on the ground for the alarm drill of the warning system: sound from every siren, pulses at the seismic stations
// and at the tide gauges. One set of uniforms is shared by the terrain shader and by the materials of trees, homes,
// lanes and roads, so a ring sweeps over everything it passes.
// An illustration: siren rings travel at the speed of sound in air (about 343 m/s) and fade out at the 1 km reach that the
// plan assumes (data/siargao/warning_system_v1.md). The other two pulses only mark which stations are reporting.
// Every spot shows the rings of its nearest siren, so the rings of two neighbouring sirens meet halfway between them.
// The distances are kept in one small texture (one lookup per pixel, whatever the number of sirens).
import * as THREE from 'three';

const CELL = 40;        // metres: grain of the distance texture
const FAR = 30000;      // metres: stands for "no source near"
const REACH = 1300;     // metres: how far around a source its distance is written (more than the longest ring reach)

const half = (v) => THREE.DataUtils.toHalfFloat(v);
const blank = new THREE.DataTexture(new Uint16Array(4).fill(half(FAR)), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
blank.needsUpdate = true;

export const ALARM = {
  uAlarmD: { value: blank },                               // metres to the nearest siren (r), seismic station (g), tide gauge (b)
  uAlarmBox: { value: new THREE.Vector4(0, 0, 1, 1) },     // west edge x, north edge z, 1 / width, 1 / depth of the scene
  uAlarm: { value: new THREE.Vector3() },                  // strength of: siren rings, seismic pulses, tide-gauge pulses
  uAlarmT: { value: new THREE.Vector3() },                 // seconds since each of them began
  uRingCol: { value: new THREE.Color(1, 0.1, 0.08) },
  uAlarmWide: { value: 0 },                                // 0 seen from close by: thin rings; 1 seen from high up: broad pulses that still show
};

// Writes the distance texture. sx, sz: size of the scene in metres (it is centred on the origin); each list holds [x, z].
export function setAlarmSources(sx, sz, sirens, seismic, tide) {
  const w = Math.ceil(sx / CELL), h = Math.ceil(sz / CELL), d = new Float32Array(w * h * 4).fill(FAR);
  const stamp = (list, ch) => {
    for (const [x, z] of list) {
      const i0 = Math.max(0, Math.floor((x - REACH + sx / 2) / sx * w)), i1 = Math.min(w - 1, Math.ceil((x + REACH + sx / 2) / sx * w));
      const j0 = Math.max(0, Math.floor((z - REACH + sz / 2) / sz * h)), j1 = Math.min(h - 1, Math.ceil((z + REACH + sz / 2) / sz * h));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dist = Math.hypot((i + 0.5) / w * sx - sx / 2 - x, (j + 0.5) / h * sz - sz / 2 - z), k = (j * w + i) * 4 + ch;
        if (dist < d[k]) d[k] = dist;
      }
    }
  };
  stamp(sirens, 0); stamp(seismic, 1); stamp(tide, 2);
  const px = new Uint16Array(d.length);
  for (let i = 0; i < d.length; i++) px[i] = half(d[i]);
  const tex = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  if (ALARM.uAlarmD.value !== blank) ALARM.uAlarmD.value.dispose();
  ALARM.uAlarmD.value = tex;
  ALARM.uAlarmBox.value.set(-sx / 2, -sz / 2, 1 / sx, 1 / sz);
}

export const ALARM_PARS = /* glsl */`
uniform sampler2D uAlarmD;
uniform vec4 uAlarmBox;
uniform vec3 uAlarm, uAlarmT, uRingCol;
uniform float uAlarmWide;
float alarmFront(float d, float t, float speed, float period, float reach) {
  float age = t - d / speed;
  if (d > reach || age < 0.0) return 0.0;
  float f = fract(age / period);                 // a soft leading edge, then a tail that fades behind the front
  return min(1.0, smoothstep(0.0, 0.07, f) * exp(-f * mix(11.0, 2.6, uAlarmWide)) * (1.0 - smoothstep(0.55 * reach, reach, d)) * 1.6);
}
vec3 alarmRings(vec3 col, vec2 p) {
  if (uAlarm.x + uAlarm.y + uAlarm.z <= 0.0) return col;
  vec3 d = texture2D(uAlarmD, (p - uAlarmBox.xy) * uAlarmBox.zw).rgb;
  if (uAlarm.x > 0.0) col = mix(col, uRingCol, alarmFront(d.r, uAlarmT.x, 343.0, 1.6, 1000.0) * uAlarm.x * mix(0.6, 0.92, uAlarmWide));
  if (uAlarm.y > 0.0) col = mix(col, vec3(0.62, 0.30, 1.0), alarmFront(d.g, uAlarmT.y, 300.0, 1.2, 620.0) * uAlarm.y * 0.85);
  if (uAlarm.z > 0.0) col = mix(col, vec3(0.16, 0.50, 1.0), alarmFront(d.b, uAlarmT.z, 240.0, 1.4, 520.0) * uAlarm.z * 0.85);
  return col;
}`;

// Adds the rings to one of three's own materials (Lambert or Basic). Each material gets its own program key, because
// the hook's source text is the same for all of them while the hooks chained before it are not.
let serial = 0;
export function withAlarm(material) {
  const prev = material.onBeforeCompile, key = `alarm-${++serial}`;
  material.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, ALARM);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAlarmXZ;')
      .replace('#include <project_vertex>', 'vec4 alarmW = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n alarmW = instanceMatrix * alarmW;\n#endif\n vAlarmXZ = (modelMatrix * alarmW).xz;\n#include <project_vertex>');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vAlarmXZ;\n${ALARM_PARS}`)
      .replace('#include <opaque_fragment>', 'outgoingLight = alarmRings(outgoingLight, vAlarmXZ);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => key;
  return material;
}
