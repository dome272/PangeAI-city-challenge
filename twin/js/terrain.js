// Terrain, sea and sky.
// The terrain is the Copernicus DEM GLO-30 surface (30 m posts) drawn at full detail, textured with the 10 m base map.
// All data layers (hazards, land cover, zones) are drawn inside the terrain shader so they follow the ground exactly.
import * as THREE from 'three';
import { G, ll2s } from './geo.js';
import { b64bytes } from './loader.js';
import { ALARM, ALARM_PARS } from './alarmfx.js';

export const SUN = new THREE.Vector3(0.554, 0.819, -0.149).normalize();   // east-north-east, 55 degrees up (as in the image)
export const FOG = new THREE.Color(0.74, 0.86, 0.95);
export const FOG_DENSITY = 0.0000048;
export const DEEP = new THREE.Color('rgb(14,58,92)');

// Land-cover colours for the "land cover" layer (index = class code in cover_*.png)
export const COVER = [
  ['Water', '#1b5b84'], ['Tree cover', '#1e7a34'], ['Shrubland', '#b98a2c'], ['Grassland', '#e6e05a'], ['Cropland', '#e79be0'],
  ['Built-up', '#e3392c'], ['Bare', '#b9b4a8'], ['Wetland', '#3aa7a0'], ['Mangroves', '#12c98a'],
  ['Replanted forest', '#9be05a'], ['Replanted mangrove and beach forest', '#5ef0c0'], ['Village: homes, gardens, lanes', '#f2a65a'], ['Road', '#3b4252'],
];

const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vW;
varying vec3 vN;
void main() {
  vW = position;
  vN = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}`;

const NOISE = /* glsl */`
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.13 + 7.1) + 0.15 * vnoise(p * 4.31 + 3.7); }
`;

const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uToday, uPlan, uCoverT, uCoverP, uMaskA, uMaskB, uMaskC, uGeo, uZones;
uniform vec3 uPal[13];
uniform vec3 uSun, uFog, uCam, uDeep;
uniform vec2 uSize;
uniform vec4 uGrid;
uniform float uPlanMix, uCover, uTime, uFogD, uEx;
uniform float hQuake, hLiq, hSlide, hFire, hFlood, hHeat, uPop, uGeoMix, uBelt, uVill, uBound, uDim;
varying vec3 vW;
varying vec3 vN;
${NOISE}
${ALARM_PARS}
vec3 heatRamp(float t) {
  vec3 a = vec3(1.0, 0.82, 0.25), b = vec3(1.0, 0.38, 0.05), c = vec3(0.72, 0.02, 0.02);
  return t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 2.0 + 1.0);
}
void main() {
  #include <logdepthbuf_fragment>
  vec2 uv = (vW.xz + uSize * 0.5) / uSize;
  vec3 col = mix(texture2D(uToday, uv).rgb, texture2D(uPlan, uv).rgb, uPlanMix);
  // the map fades into plain deep water towards the edge of the scene
  vec2 he = uSize * 0.5 - abs(vW.xz);
  col = mix(uDeep, col, smoothstep(150.0, 1400.0, min(he.x, he.y)));
  float dist = distance(uCam, vW);
  float land = smoothstep(-0.05, 0.25, vW.y);

  // fine grain close to the camera, so 10 m pixels do not look flat from near the ground
  float near = 1.0 - smoothstep(120.0, 1600.0, dist);
  float grain = fbm(vW.xz * 0.21) * 0.6 + fbm(vW.xz * 0.045) * 0.4;
  col *= mix(1.0, 0.80 + 0.42 * grain, near * land);

  // PangeAI 100 m grid layers
  vec2 g = uGrid.xy + uv * uGrid.zw;
  float inGrid = step(0.0, g.x) * step(g.x, 1.0) * step(0.0, g.y) * step(g.y, 1.0);
  vec4 A = texture2D(uMaskA, g) * inGrid;
  vec4 B = texture2D(uMaskB, g) * inGrid;
  vec4 C = texture2D(uMaskC, g) * inGrid;
  float city = smoothstep(0.35, 0.65, B.a);

  // land outside the city boundary is shown paler
  float lum = dot(col, vec3(0.3, 0.55, 0.15));
  col = mix(col, mix(vec3(lum), col, 0.45) * 0.92 + 0.03, land * (1.0 - city) * 0.4);

  // relief shading (the image already carries real sun shading, so this stays gentle)
  vec3 n = normalize(vN);
  float shade = clamp(1.0 + 1.25 * (dot(n, uSun) - uSun.y), 0.5, 1.4);
  col *= mix(1.0, shade, land);

  // land-cover layer
  float code = floor(mix(texture2D(uCoverT, uv).r, texture2D(uCoverP, uv).r, step(0.5, uPlanMix)) * 255.0 + 0.5);
  vec3 pal = uPal[int(clamp(code, 0.0, 12.0))];
  col = mix(col, pal * (0.75 + 0.25 * shade), uCover * 0.88 * step(0.5, code));

  // zones at 20 m: village sites, coast belt
  vec4 Z = texture2D(uZones, uv);
  float vill = smoothstep(0.02, 0.07, Z.r);
  float villEdge = vill * (1.0 - smoothstep(0.07, 0.11, Z.r)) ;
  col = mix(col, vec3(0.76, 0.25, 0.05), uVill * (0.10 * vill));
  float belt = smoothstep(0.3, 0.7, Z.g);
  float beltEdge = 4.0 * Z.g * (1.0 - Z.g);
  col = mix(col, vec3(0.10, 0.80, 0.55), uBelt * land * (0.34 * belt + 0.5 * beltEdge));

  col *= 1.0 - uDim * 0.45;        // darken the map a little while hazard layers are on, so they read clearly

  // residents: today from PangeAI's population layer, in the redesign spread evenly over the village sites (100 m cells)
  float p = mix(C.r, C.a, uPlanMix);
  col = mix(col, mix(vec3(1.0, 0.85, 0.2), vec3(1.0, 0.1, 0.5), smoothstep(0.35, 0.95, p)), uPop * smoothstep(0.06, 0.4, p) * 0.9);

  // geology context (outside source, used for shelter siting only)
  float gc = texture2D(uGeo, g).r * 255.0;
  vec3 geo = gc < 30.0 ? vec3(0.93, 0.80, 0.45) : gc < 90.0 ? vec3(0.55, 0.75, 0.95) : gc < 150.0 ? vec3(0.78, 0.55, 0.35) : vec3(0.45, 0.70, 0.45);
  col = mix(col, geo, uGeoMix * 0.6 * inGrid * step(gc, 250.0) * land);

  // ---- worst-case hazard layers ----
  // heat: days above 35 C, 2041-2060
  float hz = smoothstep(0.3, 0.7, B.b);
  float shimmer = 0.92 + 0.08 * sin(vW.x * 0.01 + uTime * 1.3) * sin(vW.z * 0.013 - uTime * 0.9);
  col = mix(col, heatRamp(clamp(B.g, 0.0, 1.0)) * shimmer, hHeat * hz * 0.5 * land);
  // earthquake shaking: the whole island, with a slow pulse
  float ring = 0.5 + 0.5 * sin(length(vW.xz - vec2(9000.0, 2000.0)) * 0.0022 - uTime * 2.2);
  col = mix(col, vec3(1.0, 0.12, 0.5), hQuake * city * land * (0.16 + 0.22 * ring * ring));
  // liquefaction: high and very high susceptibility
  float lq = smoothstep(0.25, 0.6, A.a);
  float wob = 0.5 + 0.5 * sin(vW.x * 0.06 + sin(vW.z * 0.05 + uTime) * 2.0) * sin(vW.z * 0.06 + uTime * 0.7);
  vec3 lqc = mix(vec3(0.60, 0.42, 1.0), vec3(0.38, 0.10, 0.80), smoothstep(0.3, 0.7, B.r));
  col = mix(col, lqc * (0.85 + 0.15 * wob), hLiq * lq * 0.55 * land);
  // landslide: moderate susceptibility and above, drawn with stripes that run down the map
  float sl = smoothstep(0.03, 0.35, A.r);
  float stripes = 0.5 + 0.5 * sin((vW.x + vW.z) * 0.035 + vW.y * 0.25 - uTime * 1.6);
  col = mix(col, vec3(0.95, 0.42, 0.04) * (0.78 + 0.22 * stripes), hSlide * sl * 0.62 * land);
  // wildfire: wildland-urban interface and recent burns, flickering
  float fi = smoothstep(0.03, 0.35, A.g);
  float flick = 0.75 + 0.25 * vnoise(vW.xz * 0.02 + vec2(uTime * 0.9, -uTime * 0.6));
  col = mix(col, vec3(1.0, 0.13, 0.02) * flick, hFire * fi * 0.66 * land);
  // coastal flood: storm tide plus sea-level rise
  float fl = smoothstep(0.03, 0.35, A.b);
  float wave = 0.85 + 0.15 * sin(vW.x * 0.03 + uTime * 1.4) * sin(vW.z * 0.04 - uTime);
  col = mix(col, vec3(0.05, 0.50, 1.0) * wave, hFlood * fl * 0.72);

  // city boundary line and village outlines
  float bl = 1.0 - smoothstep(0.0, 0.16, abs(B.a - 0.5));
  col = mix(col, vec3(1.0), uBound * bl * 0.85 * inGrid);
  col = mix(col, vec3(1.0, 0.55, 0.2), uVill * villEdge * 0.9);

  // alarm drill of the warning system: rings from sirens, seismic stations and tide gauges (land only)
  col = mix(col, alarmRings(col, vW.xz), land);

  float fog = 1.0 - exp(-uFogD * dist);
  col = mix(col, uFog, fog);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function dataTex(data, w, h, format = THREE.RGBAFormat, filter = THREE.LinearFilter) {
  const t = new THREE.DataTexture(data, w, h, format, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = filter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

// Residents after the move, on the same 100 m grid: each village's residents spread evenly over its site, as the plan
// counts them (own arithmetic, not a PangeAI layer). A cell gets the share of the site that falls inside it, sampled 5 x 5.
function planResidents(grid, villages) {
  const n = grid.w * grid.h, out = new Float32Array(n), N = 5;
  for (const v of villages) {
    const r = v.ring, m = r.length / 2, part = new Float32Array(n);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, sum = 0;
    for (let k = 0; k < m; k++) { x0 = Math.min(x0, r[2 * k]); x1 = Math.max(x1, r[2 * k]); z0 = Math.min(z0, r[2 * k + 1]); z1 = Math.max(z1, r[2 * k + 1]); }
    const inside = (x, z) => { let c = false; for (let a = 0, b = m - 1; a < m; b = a++) { const xa = r[2 * a], za = r[2 * a + 1], xb = r[2 * b], zb = r[2 * b + 1]; if ((za > z) !== (zb > z) && x < (xb - xa) * (z - za) / (zb - za) + xa) c = !c; } return c; };
    const [cx0, cz0] = ll2s(grid.west, grid.north), [cx1, cz1] = ll2s(grid.west + grid.res_deg, grid.north - grid.res_deg), dx = cx1 - cx0, dz = cz1 - cz0;
    const j0 = Math.max(0, Math.floor((x0 - cx0) / dx)), j1 = Math.min(grid.w - 1, Math.floor((x1 - cx0) / dx)), i0 = Math.max(0, Math.floor((z0 - cz0) / dz)), i1 = Math.min(grid.h - 1, Math.floor((z1 - cz0) / dz));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      let c = 0;
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (inside(cx0 + (j + (b + 0.5) / N) * dx, cz0 + (i + (a + 0.5) / N) * dz)) c++;
      if (c) { part[i * grid.w + j] = c; sum += c; }
    }
    if (sum) for (let k = 0; k < n; k++) if (part[k]) out[k] += +v.residents * part[k] / sum;
  }
  return out;
}

export function buildGridTextures(grid, villages = []) {
  const L = {};
  for (const [k, v] of Object.entries(grid.layers)) L[k] = b64bytes(v);
  const n = grid.w * grid.h;
  const pop = new Uint16Array(L.pop_x10.buffer, L.pop_x10.byteOffset, n);
  const built = new Uint16Array(L.built_m2.buffer, L.built_m2.byteOffset, n);
  const A = new Uint8Array(n * 4), B = new Uint8Array(n * 4), C = new Uint8Array(n * 4), geo = new Uint8Array(n);
  const lp = Math.log1p(600), popPlan = planResidents(grid, villages);
  for (let i = 0; i < n; i++) {
    A[i * 4] = L.landslide[i]; A[i * 4 + 1] = L.wildfire[i]; A[i * 4 + 2] = L.flood_coast[i]; A[i * 4 + 3] = L.liq_zone[i];
    B[i * 4] = L.liq_vhigh[i]; B[i * 4 + 1] = Math.min(255, L.hot_days[i] * 255 / 60); B[i * 4 + 2] = L.heat_zone[i]; B[i * 4 + 3] = L.valid[i] * 255;
    C[i * 4] = Math.min(255, Math.log1p(pop[i] / 10) / lp * 255); C[i * 4 + 1] = Math.min(255, built[i] / 20); C[i * 4 + 2] = L.village[i] ? 255 : 0; C[i * 4 + 3] = Math.min(255, Math.log1p(popPlan[i]) / lp * 255);
    geo[i] = L.geology[i] === 255 ? 255 : L.geology[i] * 60;
  }
  return {
    layers: L, pop, built, popPlan,
    A: dataTex(A, grid.w, grid.h), B: dataTex(B, grid.w, grid.h), C: dataTex(C, grid.w, grid.h),
    geo: dataTex(geo, grid.w, grid.h, THREE.RedFormat, THREE.NearestFilter),
  };
}

export function buildTerrain(data, gridTex) {
  const { twin } = data;
  const grid = twin.grid;
  const [cw, ch] = data.coverSize;
  const coverT = dataTex(data.coverToday, cw, ch, THREE.RedFormat, THREE.NearestFilter);
  const coverP = dataTex(data.coverPlan, cw, ch, THREE.RedFormat, THREE.NearestFilter);
  const zones = new THREE.DataTexture(data.zones.data, data.zones.width, data.zones.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  zones.magFilter = zones.minFilter = THREE.LinearFilter; zones.needsUpdate = true;

  // scene uv -> grid uv
  const gw = grid.w * grid.res_deg, gh = grid.h * grid.res_deg;
  const uGrid = new THREE.Vector4((G.W - grid.west) / gw, (grid.north - G.N) / gh, (G.E - G.W) / gw, (G.N - G.S) / gh);

  const uniforms = {
    uToday: { value: data.texToday }, uPlan: { value: data.texPlan }, uCoverT: { value: coverT }, uCoverP: { value: coverP },
    uMaskA: { value: gridTex.A }, uMaskB: { value: gridTex.B }, uMaskC: { value: gridTex.C }, uGeo: { value: gridTex.geo }, uZones: { value: zones },
    uPal: { value: COVER.map(([, c]) => new THREE.Color(c)) },
    uSun: { value: SUN }, uFog: { value: FOG }, uCam: { value: new THREE.Vector3() }, uDeep: { value: DEEP },
    uSize: { value: new THREE.Vector2(G.SX, G.SZ) }, uGrid: { value: uGrid },
    uPlanMix: { value: 0 }, uCover: { value: 0 }, uTime: { value: 0 }, uFogD: { value: FOG_DENSITY }, uEx: { value: G.EX },
    hQuake: { value: 0 }, hLiq: { value: 0 }, hSlide: { value: 0 }, hFire: { value: 0 }, hFlood: { value: 0 }, hHeat: { value: 0 },
    uPop: { value: 0 }, uGeoMix: { value: 0 }, uBelt: { value: 0 }, uVill: { value: 0 }, uBound: { value: 0 }, uDim: { value: 0 },
    ...ALARM,
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });

  const group = new THREE.Group();
  const CH = 64, W = G.DEM_W, H = G.DEM_H, h = G.h, ex = G.EX;
  // one shared index buffer for a full chunk; the diagonal of each cell matches heightAt()
  const idx = [];
  for (let i = 0; i < CH; i++) for (let j = 0; j < CH; j++) {
    const a = i * (CH + 1) + j, b = a + 1, c = a + CH + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const fullIndex = new THREE.BufferAttribute(new Uint16Array(idx), 1);
  let tris = 0;
  for (let i0 = 0; i0 < H - 1; i0 += CH) for (let j0 = 0; j0 < W - 1; j0 += CH) {
    const ni = Math.min(CH, H - 1 - i0), nj = Math.min(CH, W - 1 - j0);
    let top = -1e9;
    for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) top = Math.max(top, h[(i0 + i) * W + j0 + j]);
    if (top < -8.9) continue;                         // open deep water: the big sea-floor plane covers it
    const pos = new Float32Array((ni + 1) * (nj + 1) * 3), nor = new Float32Array((ni + 1) * (nj + 1) * 3);
    let k = 0;
    for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++, k += 3) {
      const I = i0 + i, J = j0 + j, c = I * W + J;
      pos[k] = -G.SX / 2 + J * G.dx; pos[k + 1] = h[c] * ex; pos[k + 2] = -G.SZ / 2 + I * G.dz;
      const hl = h[c - (J > 0 ? 1 : 0)], hr = h[c + (J < W - 1 ? 1 : 0)], hu = h[c - (I > 0 ? W : 0)], hd = h[c + (I < H - 1 ? W : 0)];
      const nx = (hl - hr) * ex / (2 * G.dx), nz = (hu - hd) * ex / (2 * G.dz), inv = 1 / Math.hypot(nx, 1, nz);
      nor[k] = nx * inv; nor[k + 1] = inv; nor[k + 2] = nz * inv;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (ni === CH && nj === CH) geo.setIndex(fullIndex);
    else {
      const ix = [];
      for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const a = i * (nj + 1) + j, b = a + 1, c = a + nj + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
      geo.setIndex(ix);
    }
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, material);
    m.matrixAutoUpdate = false;
    group.add(m);
    tris += ni * nj * 2;
  }
  // sea floor beyond the detailed area, and everywhere outside the scene: same material, so colours join seamlessly
  const far = new THREE.Mesh(new THREE.PlaneGeometry(700000, 700000, 40, 40).rotateX(-Math.PI / 2), material);
  far.position.y = -9.05 * ex;
  far.frustumCulled = false;
  group.add(far);
  return { group, material, uniforms, tris };
}

// ---------------------------------------------------------------- sea surface
const WATER_FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSun, uFog, uCam;
uniform sampler2D uWaterMask;
uniform vec2 uSize;
uniform float uTime, uFogD, uFlood;
varying vec3 vW;
${NOISE}
float wavesH(vec2 p, float t) {
  return vnoise(p * 0.035 + vec2(t * 0.35, t * 0.22)) * 0.6 + vnoise(p * 0.11 - vec2(t * 0.5, -t * 0.31)) * 0.3 + vnoise(p * 0.4 + vec2(-t * 0.8, t * 0.6)) * 0.1;
}
void main() {
  #include <logdepthbuf_fragment>
  float dist = distance(uCam, vW);
  vec3 V = normalize(uCam - vW);
  float amp = 1.0 / (1.0 + dist / 2500.0);
  float e = 1.5;
  float h0 = wavesH(vW.xz, uTime), hx = wavesH(vW.xz + vec2(e, 0.0), uTime), hz = wavesH(vW.xz + vec2(0.0, e), uTime);
  vec3 n = normalize(vec3((h0 - hx) * 1.6 * amp, 1.0, (h0 - hz) * 1.6 * amp));
  float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);
  vec3 sky = mix(vec3(0.62, 0.80, 0.94), vec3(0.20, 0.45, 0.80), clamp(reflect(-V, n).y, 0.0, 1.0));
  float spec = pow(max(dot(reflect(-uSun, n), V), 0.0), 180.0) * 0.9 * amp + pow(max(dot(reflect(-uSun, n), V), 0.0), 24.0) * 0.12;
  vec3 tint = mix(vec3(0.02, 0.25, 0.36), vec3(0.03, 0.22, 0.42), uFlood);
  vec3 col = mix(tint, sky, fres * 0.85) + spec;
  float alpha = mix(mix(0.26, 0.5, uFlood), 0.93, fres);
  // the sea surface is drawn only where the 10 m land cover says water (and everywhere while the flood layer is on)
  vec2 uv = (vW.xz + uSize * 0.5) / uSize;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  float wm = mix(1.0, smoothstep(0.35, 0.65, texture2D(uWaterMask, uv).r), inside);
  alpha *= max(wm, uFlood);
  float fog = 1.0 - exp(-uFogD * dist);
  col = mix(col, uFog, fog);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

export function buildWater(data) {
  const n = data.coverToday.length, wm = new Uint8Array(n);
  for (let i = 0; i < n; i++) wm[i] = data.coverToday[i] === 0 ? 255 : 0;
  const mask = dataTex(wm, data.coverSize[0], data.coverSize[1], THREE.RedFormat, THREE.LinearFilter);
  const uniforms = { uWaterMask: { value: mask }, uSize: { value: new THREE.Vector2(G.SX, G.SZ) }, uSun: { value: SUN }, uFog: { value: FOG }, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uFogD: { value: FOG_DENSITY }, uFlood: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: WATER_FRAG, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(700000, 700000, 40, 40).rotateX(-Math.PI / 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, uniforms };
}

// ---------------------------------------------------------------- sky
export function buildSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN }, uFog: { value: FOG } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uSun, uFog; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float t = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uFog, vec3(0.20, 0.46, 0.84), pow(t, 0.55));
        col = mix(col, uFog, step(d.y, 0.0));
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.93, 0.78) * (pow(s, 900.0) * 3.0 + pow(s, 24.0) * 0.16);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthTest: false, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return mesh;
}
