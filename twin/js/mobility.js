// Getting around in the redesign: a two-way bike path beside every plan road (lifted with the road onto the canopy
// viaducts), bike lanes inside each village from the hub to every shelter and tower and out to the road, and mobility
// stations with free e-bikes and chargers for e-bikes, e-scooters and cars.
// Where the paths run and where the stations stand comes from twin/data/mobility.json, built by
// analysis/twin/s08_mobility.py from the plan road network and the drawn village lanes; the plan text is
// data/siargao/mobility_v1.md. Illustration, made only for the drawing: the side of the road the path is on, its width,
// the shape of the stations and how many bikes and chargers are drawn at each.
import * as THREE from 'three';
import { G, Y } from './geo.js';
import { Builder, Ribbons, rgb, nearer, buildingMaterial } from './geom.js';
import { withAlarm } from './alarmfx.js';

const PATH_W = 2.6, VERGE = 1.4, LANE_OFF = 1.55, LANE_W = 1.15;
const C = {
  path: rgb('#3f8f6b'), edge: rgb('#e9e4d2'), lane: rgb('#4f9e78'), parapet: rgb('#ebe7db'), under: rgb('#56636e'),
  slab: rgb('#c9c3b3'), post: rgb('#8a949c'), pv: rgb('#16284c'), pv2: rgb('#1f3764'), frame: rgb('#d7dde2'),
  bike: rgb('#14a37f'), tyre: rgb('#20262b'), charger: rgb('#f2f4f5'), screen: rgb('#22c55e'), bay: rgb('#e9e4d2'), car: rgb('#3d6ea8'), hi: rgb('#34d399'), hi2: rgb('#a7f3d0'),
};
const roadY = (x, z) => Math.max(Y(x, z), 0.9 * G.EX);

// a polyline moved sideways by `off` metres (left of the direction of travel when off > 0)
function offset(xz, off) {
  const n = xz.length / 2, out = new Array(xz.length);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1);
    const dx = xz[c * 2] - xz[a * 2], dz = xz[c * 2 + 1] - xz[a * 2 + 1], l = Math.hypot(dx, dz) || 1;
    out[i * 2] = xz[i * 2] - dz / l * off; out[i * 2 + 1] = xz[i * 2 + 1] + dx / l * off;
  }
  return out;
}

// One mobility station: a slab, a solar canopy over an e-bike dock, charging posts; full stations add two car bays.
function station(b, glow, s, rot) {
  const L = (lx, lz) => { const c = Math.cos(rot), q = Math.sin(rot); return [s.x + lx * c - lz * q, s.z + lx * q + lz * c]; };
  const full = s.offers.includes('car chargers'), len = full ? 26 : 14, dep = 9;
  let lo = Infinity, y0 = -Infinity;          // the slab is levelled at the highest corner and reaches down to the lowest
  for (const [lx, lz] of [[-len / 2, -dep / 2], [len / 2, -dep / 2], [len / 2, dep / 2], [-len / 2, dep / 2], [0, 0]]) { const h = roadY(...L(lx, lz)); lo = Math.min(lo, h); y0 = Math.max(y0, h); }
  b.base = glow.base = lo;
  const [cx, cz] = L(0, 0);
  b.box(cx, lo - 1.5, cz, len, y0 + 0.3, dep, C.slab, rot);
  // e-bike dock under a solar canopy
  const dl = 12, dx0 = full ? -len / 2 + 7 : 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [px, pz] = L(dx0 + sx * (dl / 2 - 0.4), sz * 3); b.box(px, y0 + 0.3, pz, 0.22, y0 + 3.0, 0.22, C.post, rot); }
  const [kx, kz] = L(dx0, 0);
  b.box(kx, y0 + 3.0, kz, dl + 0.6, y0 + 3.18, 7.2, C.frame, rot);
  for (let i = 0; i < 6; i++) { const [px, pz] = L(dx0 - dl / 2 + 1.05 + i * 2, 0); b.box(px, y0 + 3.18, pz, 1.9, y0 + 3.24, 6.9, i % 2 ? C.pv : C.pv2, rot); }
  const nb = 8;
  for (let i = 0; i < nb; i++) {
    const lx = dx0 - dl / 2 + 1.0 + i * (dl - 2) / (nb - 1);
    const [px, pz] = L(lx, -1.2); b.box(px, y0 + 0.3, pz, 0.12, y0 + 1.15, 0.12, C.post, rot);     // dock post
    const [bx, bz] = L(lx, 0.1);
    b.box(bx, y0 + 0.3, bz, 0.08, y0 + 0.95, 1.75, C.tyre, rot);                                    // wheels, side on
    b.box(bx, y0 + 0.75, bz, 0.12, y0 + 1.05, 1.15, C.bike, rot);                                    // frame
    const [hx, hz] = L(lx, -0.65); b.box(hx, y0 + 1.05, hz, 0.55, y0 + 1.15, 0.08, C.tyre, rot);      // handlebar
  }
  // chargers: a row of posts for e-scooters, and two car chargers beside two bays
  const cl = full ? len / 2 - 8 : 0, cz0 = full ? -3.4 : 3.6;
  for (let i = 0; i < 4; i++) {
    const [px, pz] = L((full ? cl - 2.4 : -4.5) + i * 1.6, cz0);
    b.box(px, y0 + 0.3, pz, 0.35, y0 + 1.25, 0.25, C.charger, rot);
    const [gx, gz] = L((full ? cl - 2.4 : -4.5) + i * 1.6, cz0 + 0.14); glow.box(gx, y0 + 0.95, gz, 0.22, y0 + 1.12, 0.03, C.screen, rot);
  }
  if (full) {
    for (const sx of [-1, 1]) {
      const bx = cl + sx * 1.6;
      for (const e of [-1.25, 1.25]) { const [px, pz] = L(bx + e, 1.0); b.box(px, y0 + 0.3, pz, 0.12, y0 + 0.33, 5.0, C.bay, rot); }
      const [px, pz] = L(bx, 4.0); b.box(px, y0 + 0.3, pz, 0.5, y0 + 1.7, 0.35, C.charger, rot);
      const [gx, gz] = L(bx, 3.8); glow.box(gx, y0 + 1.2, gz, 0.3, y0 + 1.45, 0.03, C.screen, rot);
      if (sx < 0) { const [qx, qz] = L(bx, 0.6); b.box(qx, y0 + 0.5, qz, 1.8, y0 + 1.95, 4.3, C.car, rot); }   // one car charging
    }
  }
  return { y: y0, h: 4, r: len / 2 };
}

export function buildMobility(app, villages) {
  const M = app.data.mobility, group = new THREE.Group(), overlay = new THREE.Group();
  const matGround = withAlarm(nearer(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const mat = withAlarm(buildingMaterial(villages.grow));
  const R = new Ribbons(), b = new Builder(), glow = new Builder(), O = new Ribbons(), F = new Ribbons();

  // ---- bike path beside every plan road; where the road is lifted, the path rides on its own deck beside it
  for (const r of app.roads.roads) {
    const hw = { primary: 7.5, secondary: 7 }[r.role] / 2 || 3.25;
    const off = hw + VERGE + PATH_W / 2, line = offset(r.xz, off), n = line.length / 2;
    const f = r.lift, dk = r.deck;
    let run = [];
    const flush = () => { if (run.length >= 4) { R.add(run, PATH_W + 0.5, roadY, 0.36, C.edge, 5); R.add(run, PATH_W, roadY, 0.44, C.path, 5); } run = []; };
    for (let i = 0; i < n; i++) {
      const x = line[i * 2], z = line[i * 2 + 1];
      if (f[i] <= 0.02) { run.push(x, z); app.mark(x, z, 2); } else { if (run.length) { run.push(x, z); flush(); } if (i + 1 < n && f[i + 1] <= 0.02) run.push(x, z); }
    }
    flush();
    const edge = (i, d, y) => {
      const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1), dx = r.xz[c * 2] - r.xz[a * 2], dz = r.xz[c * 2 + 1] - r.xz[a * 2 + 1], l = Math.hypot(dx, dz) || 1;
      return [r.xz[i * 2] - dz / l * d, y, r.xz[i * 2 + 1] + dx / l * d];
    };
    for (let i = 0; i < n - 1; i++) {
      if (f[i] <= 0.02 && f[i + 1] <= 0.02) continue;
      const a = dk[i] - 0.15, c = dk[i + 1] - 0.15, in0 = hw, out = hw + VERGE + PATH_W;
      b.base = Math.min(r.ground[i], r.ground[i + 1]);
      b.quad(edge(i, in0, a - 0.02), edge(i, out, a), edge(i + 1, out, c), edge(i + 1, in0, c - 0.02), C.path);
      b.quad(edge(i, out, a), edge(i, out, a + 1.15), edge(i + 1, out, c + 1.15), edge(i + 1, out, c), C.parapet);
      b.quad(edge(i, in0, a - 0.9), edge(i, out, a - 0.5), edge(i + 1, out, c - 0.5), edge(i + 1, in0, c - 0.9), C.under);
    }
    O.add(r.xz, 16, roadY, 12, C.hi, 30); F.add(r.xz, 75, roadY, 40, C.hi, 60);
  }

  // ---- bike lanes in the villages: a green band along one side of the drawn lanes, and the short links to the road
  for (const v of M.villages) {
    for (const l of v.spine) { R.add(offset(l, LANE_OFF), LANE_W, Y, 0.45, C.lane, 4); O.add(l, 7, Y, 6, C.hi2, 12); F.add(l, 30, Y, 30, C.hi2, 30); }
    for (const l of v.links) { R.add(l, PATH_W + 0.5, Y, 0.36, C.edge, 4); R.add(l, PATH_W, Y, 0.44, C.path, 4); O.add(l, 7, Y, 6, C.hi2, 12); for (let k = 0; k <= 1; k += 0.02) app.mark(l[0] + (l[2] - l[0]) * k, l[1] + (l[3] - l[1]) * k, 2); }
  }

  // ---- stations
  const picks = [], labels = [];
  for (const s of M.stations) {
    const v = s.village && M.villages.find((q) => q.id === s.village);
    let rot = 0;
    if (s.kind === 'hub' && v) rot = Math.atan2(s.z - v.hub[1], s.x - v.hub[0]) + Math.PI / 2;      // long side faces the hub square
    else { const hit = app.roads.nearest(s.x, s.z, 40); if (hit) { const xz = hit.road.xz; let bi = 0, bd = 1e18; for (let i = 0; i < xz.length / 2; i++) { const d = (xz[i * 2] - s.x) ** 2 + (xz[i * 2 + 1] - s.z) ** 2; if (d < bd) { bd = d; bi = i; } } const i2 = Math.min(xz.length / 2 - 1, bi + 1), i1 = Math.max(0, i2 - 1); rot = Math.atan2(xz[i2 * 2 + 1] - xz[i1 * 2 + 1], xz[i2 * 2] - xz[i1 * 2]); } }
    // stations on a road stand beside it, clear of the bike path
    let x = s.x, z = s.z;
    if (s.kind !== 'hub') { x -= Math.sin(rot) * 17; z += Math.cos(rot) * 17; }
    else if (v) {                     // the first free spot round the edge of the hub square, starting on the side that faces the road
      const a0 = Math.atan2(s.z - v.hub[1], s.x - v.hub[0]);
      search: for (let rr = v.hub_r + 14; rr < v.hub_r + 80; rr += 6) for (let k = 0; k < 24; k++) {
        const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, qx = v.hub[0] + Math.cos(a) * rr, qz = v.hub[1] + Math.sin(a) * rr;
        if (!app.occupied(qx, qz, 14)) { x = qx; z = qz; rot = a + Math.PI / 2; break search; }
      }
    }
    const st = { ...s, x, z };
    const box = station(b, glow, st, rot);
    app.mark(x, z, box.r + 2);
    picks.push({ kind: 'station', id: s.id, x, z, y: box.y, h: box.h, r: Math.max(box.r, 8), data: s });
    labels.push({ kind: 'move', id: s.id, text: s.kind === 'hub' ? 'e-bikes and charging' : s.kind === 'gate' ? 'e-bikes' : 'e-bikes and charging', sub: s.why.split(' (')[0], x, y: box.y + 9, z });
  }

  for (const [geo, m] of [[R.build(), matGround], [b.build(), mat], [glow.build(), villages.materialGlow]]) { const mesh = new THREE.Mesh(geo, m); mesh.matrixAutoUpdate = false; group.add(mesh); }
  // seen from far away the paths are too thin to see, so the map layer draws them wide and bright
  // (a narrow one near the ground and a wide one for the whole-island view)
  const ovMat = nearer(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), 0.997);
  const near = new THREE.Mesh(O.build(), ovMat), far = new THREE.Mesh(F.build(), ovMat);
  for (const m of [near, far]) { m.matrixAutoUpdate = false; m.renderOrder = 4; overlay.add(m); }
  overlay.visible = false;
  group.add(overlay);
  const api = { group, picks, labels, on: false, setOn(on) { overlay.visible = api.on = on; } };
  app.hooks.push(() => { if (overlay.visible) { const h = app.camera.position.y - Math.max(Y(app.camera.position.x, app.camera.position.z), 0); far.visible = h > 3500; near.visible = !far.visible; } });
  return api;
}
