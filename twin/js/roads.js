// Roads. Today: every road in Overture Maps, drawn on the ground. Redesign: the plan's network only (existing main
// roads hardened in place, the cross-island road, local upgrades and three new links). Every stretch of a plan road
// that crosses the PangeAI landslide zone (100 m cell with any landslide share) is lifted onto a canopy viaduct.
// The stretches are computed in analysis/twin/s03_roads.py; pier spacing, deck height and ramps are illustration.
import * as THREE from 'three';
import { G, Y } from './geo.js';
import { Builder, Ribbons, rgb, nearer, buildingMaterial } from './geom.js';
import { withAlarm } from './alarmfx.js';

const WIDTH = { primary: 7.5, secondary: 7, tertiary: 6, residential: 4.4, unclassified: 4.4, service: 3.4, track: 2.6, path: 1.6, footway: 1.6, steps: 1.6, unknown: 3.4 };
const PLAN_W = { primary: 7.5, secondary: 7, cross_island: 6.5, local_upgrade: 6.5, new_link: 6.5 };
const C = {
  paved: rgb('#62666d'), minor: rgb('#86837a'), track: rgb('#b6a47f'), asphalt: rgb('#444a55'), shoulder: rgb('#c8c2b0'),
  parapet: rgb('#ebe7db'), girder: rgb('#7d8f9e'), under: rgb('#56636e'), pier: rgb('#93a6b5'), line: rgb('#e9e4d2'),
};
const RAMP = 90, DECK = 9, CLEAR = 6.3;
const roadY = (x, z) => Math.max(Y(x, z), 0.9 * G.EX);            // bridges and causeways stay above the water
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

// terrain averaged over about 60 m, so a deck does not follow every bump of the surface model
function calm(x, z) {
  let s = Y(x, z);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; s += Y(x + Math.cos(a) * 30, z + Math.sin(a) * 30); }
  return s / 9;
}

export function buildRoads(app, grow) {
  const data = app.data.roads;
  const today = new THREE.Group(), plan = new THREE.Group(), always = new THREE.Group();
  const matGround = withAlarm(nearer(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const mat = withAlarm(buildingMaterial(grow));

  // ---- today, and roads outside the city (unchanged by the plan)
  const T = new Ribbons(), O = new Ribbons();
  for (const r of data.roads) {
    if (r.cls === 'new') continue;
    const w = WIDTH[r.cls] || 3.4, col = w >= 6 ? C.paved : w >= 3 ? C.minor : C.track;
    (r.city ? T : O).add(r.xz, w, roadY, w >= 6 ? 0.42 : 0.34, col, 6);
  }
  const add = (grp, R, m) => { const mesh = new THREE.Mesh(R.build(), m); mesh.matrixAutoUpdate = false; grp.add(mesh); return mesh; };
  add(today, T, matGround); add(always, O, matGround);

  // ---- redesign: plan network
  const roads = data.roads.filter((r) => r.role);
  // vertices: every 10 m sample of every plan road; road ends that share a point are joined
  const first = [];
  let nv = 0;
  for (const r of roads) { first.push(nv); nv += r.xz.length / 2; }
  const nodes = new Map();
  roads.forEach((r, ri) => {
    const n = r.xz.length / 2;
    for (const i of [0, n - 1]) {
      const k = Math.round(r.xz[i * 2]) + ',' + Math.round(r.xz[i * 2 + 1]);
      if (!nodes.has(k)) nodes.set(k, []);
      nodes.get(k).push(first[ri] + i);
    }
  });
  const twin = new Map();
  for (const list of nodes.values()) for (const v of list) twin.set(v, list);
  const isVia = new Uint8Array(nv);
  roads.forEach((r, ri) => { const n = r.xz.length / 2; for (let i = 0; i < n; i++) isVia[first[ri] + i] = r.via && r.via[i] === '1' ? 1 : 0; });
  const roadOf = new Int32Array(nv);
  roads.forEach((r, ri) => { const n = r.xz.length / 2; for (let i = 0; i < n; i++) roadOf[first[ri] + i] = ri; });

  // distance along the network from a set of sources, up to RAMP
  function spread(sources) {
    const d = new Float32Array(nv).fill(1e9);
    let q = [];
    for (const v of sources) { d[v] = 0; q.push(v); }
    while (q.length) {
      const next = [];
      for (const v of q) {
        const ri = roadOf[v], i = v - first[ri], n = roads[ri].xz.length / 2;
        const nb = [];
        if (i > 0) nb.push([v - 1, 10]);
        if (i < n - 1) nb.push([v + 1, 10]);
        if (twin.has(v)) for (const u of twin.get(v)) if (u !== v) nb.push([u, 0]);
        for (const [u, w] of nb) if (d[v] + w < d[u] && d[v] + w <= RAMP + 10) { d[u] = d[v] + w; next.push(u); }
      }
      q = next;
    }
    return d;
  }
  const viaSources = [], deadEnds = [];
  for (let v = 0; v < nv; v++) if (isVia[v]) viaSources.push(v);
  for (const list of nodes.values()) if (list.length === 1 && isVia[list[0]]) deadEnds.push(list[0]);
  const dVia = spread(viaSources), dEnd = spread(deadEnds);

  const P = new Ribbons(), b = new Builder();
  const samples = [];                                  // for picking: x, z, road index, lifted (0/1)
  let pierCount = 0;
  roads.forEach((r, ri) => {
    const n = r.xz.length / 2, w = PLAN_W[r.role] || 6.5, hw = w / 2;
    const f = new Float32Array(n), gy = new Float32Array(n), dk = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const v = first[ri] + i, x = r.xz[i * 2], z = r.xz[i * 2 + 1];
      f[i] = smooth(1 - dVia[v] / RAMP) * smooth(dEnd[v] / RAMP);
      gy[i] = roadY(x, z);
      dk[i] = gy[i] + 0.45 + f[i] * (Math.max(calm(x, z) + DECK, gy[i] + CLEAR) - gy[i] - 0.45);
      samples.push(x, z, ri, f[i] > 0.5 ? 1 : 0);
    }
    for (let pass = 0; pass < 2; pass++) {
      const c = dk.slice();
      for (let i = 1; i < n - 1; i++) if (f[i] > 0) dk[i] = Math.max(0.25 * c[i - 1] + 0.5 * c[i] + 0.25 * c[i + 1], gy[i] + 0.45 + f[i] * (CLEAR - 0.45));
    }
    r.lift = f; r.ground = gy; r.deck = dk;            // kept for the fly-through, which looks for a good stretch to show
    // on the ground where nothing lifts the road
    let run = [];
    const flush = () => { if (run.length >= 4) { P.add(run, w + 1.6, roadY, 0.36, C.shoulder, 5); P.add(run, w, roadY, 0.46, C.asphalt, 5); } run = []; };
    for (let i = 0; i < n; i++) {
      const x = r.xz[i * 2], z = r.xz[i * 2 + 1];
      if (f[i] <= 0.02) { run.push(x, z); app.mark(x, z, 3.5); } else { if (run.length) { run.push(x, z); flush(); } if (i + 1 < n && f[i + 1] <= 0.02) run.push(x, z); app.mark(x, z, -4); }
    }
    flush();
    // lifted stretches: deck, parapets, girders, piers
    const dirAt = (i) => {
      const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1);
      const dx = r.xz[c * 2] - r.xz[a * 2], dz = r.xz[c * 2 + 1] - r.xz[a * 2 + 1], l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l];
    };
    const edge = (i, off, y) => { const [dx, dz] = dirAt(i); return [r.xz[i * 2] - dz * off, y, r.xz[i * 2 + 1] + dx * off]; };
    for (let i = 0; i < n - 1; i++) {
      if (f[i] <= 0.02 && f[i + 1] <= 0.02) continue;
      const a = dk[i], c = dk[i + 1];
      b.base = Math.min(gy[i], gy[i + 1]);
      b.quad(edge(i, -hw, a), edge(i, hw, a), edge(i + 1, hw, c), edge(i + 1, -hw, c), C.asphalt);
      for (const s of [-1, 1]) {
        b.quad(edge(i, s * hw, a), edge(i, s * hw, a + 0.95), edge(i + 1, s * hw, c + 0.95), edge(i + 1, s * hw, c), C.parapet);
        b.quad(edge(i, s * (hw - 0.5), a - 1.25), edge(i, s * hw, a), edge(i + 1, s * hw, c), edge(i + 1, s * (hw - 0.5), c - 1.25), C.girder);
        b.quad(edge(i, s * 0.12, a + 0.02), edge(i, s * 0.3, a + 0.02), edge(i + 1, s * 0.3, c + 0.02), edge(i + 1, s * 0.12, c + 0.02), C.line);
      }
      b.quad(edge(i, -(hw - 0.5), a - 1.25), edge(i, hw - 0.5, a - 1.25), edge(i + 1, hw - 0.5, c - 1.25), edge(i + 1, -(hw - 0.5), c - 1.25), C.under);
    }
    for (let i = 1; i < n - 1; i++) {
      const v = first[ri] + i;
      if (v % 3 !== 0 || dk[i] - gy[i] < 2.6) continue;
      const [dx, dz] = dirAt(i), x = r.xz[i * 2], z = r.xz[i * 2 + 1], rot = Math.atan2(dz, dx), off = hw - 1.5;
      b.base = gy[i];
      for (const s of [-1, 1]) { const px = x - dz * s * off, pz = z + dx * s * off; b.cyl(px, Math.min(Y(px, pz), gy[i]) - 2, pz, 0.36, dk[i] - 1.9, C.pier, 6); }
      b.box(x, dk[i] - 1.95, z, 1.0, dk[i] - 1.25, off * 2 + 1.3, C.pier, rot);
      pierCount++;
    }
  });
  add(plan, P, matGround);
  const lifted = new THREE.Mesh(b.build(), mat);
  lifted.matrixAutoUpdate = false;
  plan.add(lifted);

  // nearest plan road to a point on the ground (for clicks)
  const CELL = 60, index = new Map();
  for (let i = 0; i < samples.length; i += 4) {
    const k = Math.floor(samples[i] / CELL) * 100003 + Math.floor(samples[i + 1] / CELL);
    if (!index.has(k)) index.set(k, []);
    index.get(k).push(i);
  }
  function nearest(x, z, maxDist = 22) {
    let best = null, bd = maxDist * maxDist;
    for (let cz = Math.floor((z - maxDist) / CELL); cz <= Math.floor((z + maxDist) / CELL); cz++) for (let cx = Math.floor((x - maxDist) / CELL); cx <= Math.floor((x + maxDist) / CELL); cx++) {
      const a = index.get(cx * 100003 + cz);
      if (!a) continue;
      for (const i of a) { const d = (samples[i] - x) ** 2 + (samples[i + 1] - z) ** 2; if (d < bd) { bd = d; best = { road: roads[samples[i + 2]], lifted: !!samples[i + 3] }; } }
    }
    return best;
  }
  return { today, plan, always, nearest, pierCount, roads };
}
