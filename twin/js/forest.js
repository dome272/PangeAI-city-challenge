// Trees. Every tree is placed from the 10 m land-cover raster (ESA WorldCover 2021 for today; the same raster with the
// plan's rules applied for the redesign): forest and mangrove where the data says so, saplings on replanted land.
// Only the surroundings of the camera get 3D trees; further away the image and the surface model carry the canopy.
import * as THREE from 'three';
import { G, Y, heightAt } from './geo.js';
import { withAlarm } from './alarmfx.js';

const TILE = 480;
const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };

function shade(g, lo, hi) {      // darker underneath, lighter on top
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  let y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
  for (let i = 0; i < p.count; i++) { const s = lo + (hi - lo) * (p.getY(i) - y0) / (y1 - y0); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = s; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function blob(squash) {
  const g = new THREE.IcosahedronGeometry(1, 0);
  g.scale(1, squash, 1);
  return shade(g, 0.62, 1.12);
}

function dome() {      // a cheap rounded cap for trees further away: 15 triangles, no underside
  const pos = [], top = [0, 0.62, 0], n = 5;
  const ring = (r, y, o) => Array.from({ length: n }, (_, i) => [Math.cos((i + o) * 2 * Math.PI / n) * r, y, Math.sin((i + o) * 2 * Math.PI / n) * r]);
  const a = ring(0.72, 0.34, 0), b = ring(1.0, -0.25, 0.5);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    pos.push(...top, ...a[j], ...a[i]);
    pos.push(...a[i], ...a[j], ...b[i]);
    pos.push(...a[j], ...b[j], ...b[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return shade(g, 0.7, 1.1);
}

function palm() {     // a slim trunk and six drooping fronds
  const pos = [], col = [];
  const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(...k); };
  const trunk = [0.45, 0.36, 0.25], leaf = [0.55, 1.0, 0.45], leaf2 = [0.4, 0.8, 0.35];
  const r = 0.035, h = 1;
  for (let i = 0; i < 4; i++) {
    const a0 = i * Math.PI / 2, a1 = (i + 1) * Math.PI / 2;
    const p0 = [Math.cos(a0) * r, 0, Math.sin(a0) * r], p1 = [Math.cos(a1) * r, 0, Math.sin(a1) * r];
    const q0 = [p0[0] * 0.6, h, p0[2] * 0.6], q1 = [p1[0] * 0.6, h, p1[2] * 0.6];
    tri(p0, q0, p1, trunk); tri(p1, q0, q1, trunk);
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + 0.2, c = Math.cos(a), s = Math.sin(a), w = 0.11;
    const mid = [c * 0.26, h + 0.06, s * 0.26], tip = [c * 0.5, h - 0.14, s * 0.5];
    tri([0, h, 0], [mid[0] - s * w, mid[1], mid[2] + c * w], [mid[0] + s * w, mid[1], mid[2] - c * w], leaf);
    tri([mid[0] - s * w, mid[1], mid[2] + c * w], tip, [mid[0] + s * w, mid[1], mid[2] - c * w], leaf2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// class code -> [chance per 10 m pixel near, chance far, radius min, radius max, squash, colour, sink]
const KIND = {
  1: { pn: 0.72, pf: 0.075, r0: 5.0, r1: 8.2, c: [0.055, 0.25, 0.05], sink: 0.28 },     // tree cover
  8: { pn: 0.9, pf: 0.12, r0: 4.4, r1: 6.6, c: [0.04, 0.23, 0.115], sink: 0.3 },          // mangroves
  2: { pn: 0.3, pf: 0.0, r0: 2.0, r1: 3.2, c: [0.17, 0.30, 0.07], sink: -0.6 },           // shrubland
  9: { pn: 0.55, pf: 0.1, r0: 1.6, r1: 2.6, c: [0.22, 0.52, 0.08], sink: -0.8 },          // replanted forest (young)
  10: { pn: 0.55, pf: 0.1, r0: 1.5, r1: 2.4, c: [0.10, 0.50, 0.26], sink: -0.8 },         // replanted mangrove and beach forest (young)
  11: { pn: 0.045, pf: 0.0, r0: 2.2, r1: 3.4, c: [0.10, 0.36, 0.07], sink: -0.8 },        // gardens between homes
};

export function buildForest(app) {
  const group = new THREE.Group();
  const quality = app.params.get('q') === 'low' ? 0.6 : 1;
  const R_NEAR = 1200 * quality, R_FAR = 4600 * quality;
  const geoNear = blob(0.82), geoFar = dome(), geoPalm = palm();
  const geoTrunk = new THREE.CylinderGeometry(0.7, 1, 1, 5, 1, true).translate(0, 0.5, 0);
  const matTrunk = new THREE.MeshLambertMaterial({ color: 0x6f553b, flatShading: true });
  const zones = app.data.zones;
  const inVillage = (x, z) => {
    const c = Math.floor((x + G.SX / 2) / G.SX * zones.width), r = Math.floor((z + G.SZ / 2) / G.SZ * zones.height);
    return c >= 0 && r >= 0 && c < zones.width && r < zones.height && zones.data[(r * zones.width + c) * 4] > 12;
  };
  const mat = withAlarm(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const matPalm = withAlarm(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
  const nx = Math.ceil(G.SX / TILE), nz = Math.ceil(G.SZ / TILE);
  const cache = new Map();
  const covers = { today: app.data.coverToday, plan: app.data.coverPlan };
  let scenario = 'today';
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const tw = TILE / G.px, th = TILE / G.pz;

  function make(tx, tz, lod, scen) {
    const cover = covers[scen];
    const c0 = Math.floor(tx * tw), c1 = Math.min(G.LC_W, Math.floor((tx + 1) * tw));
    const r0 = Math.floor(tz * th), r1 = Math.min(G.LC_H, Math.floor((tz + 1) * th));
    const items = [], palms = [], trunks = [];
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
      const idx = r * G.LC_W + c, k = KIND[cover[idx]];
      if (!k) continue;
      const p = lod === 0 ? k.pn : k.pf;
      const h1 = hash(idx * 3 + 1);
      if (h1 >= p) continue;
      const x = -G.SX / 2 + (c + hash(idx * 3 + 2)) * G.px, z = -G.SZ / 2 + (r + hash(idx * 3 + 3)) * G.pz;
      let rad = k.r0 + (k.r1 - k.r0) * hash(idx * 7 + 5);
      const cls = cover[idx];
      if (lod === 1) rad *= (cls === 1 || cls === 8) ? 2.5 : 1.8;
      if (scen === 'plan' && app.occupied && app.occupied(x, z, rad * 0.75 + 1, lod === 1)) continue;
      const hgt = heightAt(x, z);
      if (hgt < 0.15 && cls !== 8) continue;
      // coconut palms: on young coastal planting, and a few along low open shores
      if ((cls === 10 && h1 < p * 0.3) || (cls === 1 && hgt < 3.5 && h1 < p * 0.12)) { if (lod === 0) palms.push(x, z, 9 + 7 * hash(idx * 7 + 6), hash(idx + 9) * 6.28); continue; }
      if (scen === 'plan' && lod === 0 && inVillage(x, z)) {
        // inside a village the kept trees are drawn standing, with trunks, so the homes sit under the canopy
        const cr = cls === 11 ? rad : rad * 0.78, gy = Math.max(hgt, 0.2) * G.EX, th = cr * (cls === 11 ? 1.1 : 1.35);
        trunks.push(x, gy, z, th + cr * 0.2, cr * 0.07 + 0.1);
        items.push(x, gy + th + cr * 0.25, z, cr, cls, hash(idx * 7 + 4));
        continue;
      }
      items.push(x, Math.max(hgt, 0.2) * G.EX - rad * k.sink, z, rad, cls, hash(idx * 7 + 4));
    }
    const meshes = [];
    const n = items.length / 6;
    if (n) {
      const m = new THREE.InstancedMesh(lod === 0 ? geoNear : geoFar, mat, n);
      for (let i = 0; i < n; i++) {
        const o = i * 6, k = KIND[items[o + 4]], v = items[o + 5], rad = items[o + 3];
        dummy.position.set(items[o], items[o + 1], items[o + 2]);
        dummy.rotation.set(0, v * 6.28, 0);
        dummy.scale.set(rad, rad * (0.85 + 0.5 * v), rad);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        const s = 0.82 + 0.4 * v;
        color.setRGB(k.c[0] * s, k.c[1] * (0.9 + 0.25 * hash(i * 13 + tx)), k.c[2] * s);
        m.setColorAt(i, color);
      }
      m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      m.matrixAutoUpdate = false;
      meshes.push(m);
    }
    const np = palms.length / 4;
    if (np) {
      const m = new THREE.InstancedMesh(geoPalm, matPalm, np);
      for (let i = 0; i < np; i++) {
        const o = i * 4, s = palms[o + 2];
        dummy.position.set(palms[o], Y(palms[o], palms[o + 1]) - 0.3, palms[o + 1]);
        dummy.rotation.set(0.12 * Math.sin(palms[o + 3] * 3), palms[o + 3], 0.1 * Math.cos(palms[o + 3] * 5));
        dummy.scale.set(s * 1.1, s, s * 1.1);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        color.setRGB(0.42, 0.55, 0.32);
        m.setColorAt(i, color);
      }
      m.computeBoundingSphere();
      m.matrixAutoUpdate = false;
      meshes.push(m);
    }
    const nt = trunks.length / 5;
    if (nt) {
      const m = new THREE.InstancedMesh(geoTrunk, matTrunk, nt);
      for (let i = 0; i < nt; i++) {
        const o = i * 5;
        dummy.position.set(trunks[o], trunks[o + 1] - 0.5, trunks[o + 2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(trunks[o + 4], trunks[o + 3] + 0.5, trunks[o + 4]);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
      m.computeBoundingSphere();
      m.matrixAutoUpdate = false;
      meshes.push(m);
    }
    for (const m of meshes) group.add(m);
    return meshes;
  }

  const last = new THREE.Vector3(1e9, 0, 0);
  let lastScen = '', pending = [];
  function update(camera, force) {
    const cam = camera.position;
    if (!force && pending.length === 0 && last.distanceToSquared(cam) < 60 * 60 && lastScen === scenario) return;
    if (pending.length === 0 || last.distanceToSquared(cam) > 60 * 60 || lastScen !== scenario) {
      last.copy(cam); lastScen = scenario;
      const want = new Map();
      const cx = Math.floor((cam.x + G.SX / 2) / TILE), cz = Math.floor((cam.z + G.SZ / 2) / TILE), span = Math.ceil(R_FAR / TILE) + 1;
      for (let tz = Math.max(0, cz - span); tz <= Math.min(nz - 1, cz + span); tz++) for (let tx = Math.max(0, cx - span); tx <= Math.min(nx - 1, cx + span); tx++) {
        const x = -G.SX / 2 + (tx + 0.5) * TILE, z = -G.SZ / 2 + (tz + 0.5) * TILE;
        const d = Math.hypot(x - cam.x, z - cam.z, cam.y - Math.max(0, Y(x, z)));
        if (d > R_FAR) continue;
        want.set(`${tx},${tz},${d < R_NEAR ? 0 : 1},${scenario}`, [tx, tz, d < R_NEAR ? 0 : 1, d]);
      }
      for (const [key, meshes] of cache) { const on = want.has(key); for (const m of meshes) m.visible = on; }
      pending = [...want].filter(([key]) => !cache.has(key)).sort((a, b) => a[1][3] - b[1][3]);
      if (cache.size > 900) {                         // forget tiles that are far behind
        for (const [key, meshes] of cache) if (!want.has(key)) { for (const m of meshes) { group.remove(m); m.dispose(); } cache.delete(key); if (cache.size < 500) break; }
      }
    }
    const t0 = performance.now();
    while (pending.length && (force || performance.now() - t0 < 7)) {
      const [key, [tx, tz, lod]] = pending.shift();
      cache.set(key, make(tx, tz, lod, scenario));
    }
  }
  return { group, update, setScenario: (s) => { scenario = s; }, get pending() { return pending.length; } };
}
