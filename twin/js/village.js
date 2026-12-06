// The nine villages of the redesign: 25,000 homes, lanes, hubs, shelters and refuge towers.
// Sites, residents, shelters and towers come from the plan files. The layout inside each village (lanes, where each
// home stands) and the shapes of the buildings are an illustration, built by analysis/twin/s04_villages.py.
import * as THREE from 'three';
import { G, Y } from './geo.js';
import { Builder, Ribbons, rgb, roundRect, ring, nearer, buildingMaterial } from './geom.js';
import { b64bytes } from './loader.js';
import { withAlarm } from './alarmfx.js';

const CHUNK = 420;
const C = {
  conc: rgb('#bdb9ae'), concTop: rgb('#d3cfc4'), pave: rgb('#cfc4a8'), pave2: rgb('#bfb294'), white: [1, 1, 1],
  roof: rgb('#ece8dc'), roofEdge: rgb('#cfcabd'), pv: rgb('#16284c'), pv2: rgb('#1f3764'), glass: rgb('#1c2a33'),
  deck: rgb('#9a7652'), dark: rgb('#4a3a2c'), wall: rgb('#e4e0d6'), wall2: rgb('#d2cdc0'), pile: rgb('#aaa69b'),
  red: rgb('#b91c1c'), navy: rgb('#0b2a5b'), amber: rgb('#f59e0b'), amber2: rgb('#d98206'), steel: rgb('#7b8590'),
  lime: rgb('#d8d0b8'), lime2: rgb('#c9c0a6'), green: rgb('#3d7a36'), teal: rgb('#2f8f7a'), terra: rgb('#c0603c'),
  terra2: rgb('#a94f30'), blue: rgb('#3f6fb0'), glow: [1.0, 0.82, 0.42], lane: rgb('#bdb5a2'), path: rgb('#d3c8a6'),
  plaza: rgb('#d2c6a6'), plaza2: rgb('#c4b794'), shed: rgb('#9aa3a8'), cont: rgb('#eef0ee'),
  sand: rgb('#e2cfa4'), sand2: rgb('#cdb688'),
};
const TINTS = ['#c9a57e', '#b98d62', '#dcc6a4', '#a8825b', '#e6dac2', '#c9a57e', '#b98d62', '#dcc6a4', '#8fb5a8', '#e7bd78', '#d9937c', '#a3bcd2']
  .map((h) => new THREE.Color(h));
const fadeTo = [0.62, 0.68, 0.6];
const faded = (c) => [c[0] * 0.5 + fadeTo[0] * 0.5, c[1] * 0.5 + fadeTo[1] * 0.5, c[2] * 0.5 + fadeTo[2] * 0.5];

// ---------------------------------------------------------------------------------------------------------- homes
// One home: 6.3 m wide, 10 m deep, on a raft slab, veranda towards the lane, low roof covered in solar panels.
// Local frame: +x faces the lane, z runs along the terrace.
function houseGeometry(storeys, near) {
  const b = new Builder();
  const W = 6.26, hw = W / 2, slab = 0.45, top = storeys === 2 ? 6.1 : 3.35, X0 = -5, X1 = 3.2;
  const ry = (x) => top + 0.1 + (x + 5.5) * 0.11;            // roof plane, rising towards the lane
  if (near) b.box(0, -2.6, 0, 10.7, slab, W + 0.06, C.conc, 0, C.concTop);                 // raft foundation
  b.tint = 1;
  b.box((X0 + X1) / 2, near ? slab : -2.6, 0, X1 - X0, top, W, C.white);
  for (const s of [-1, 1]) b.quad([X0, top, s * hw], [X0, ry(X0), s * hw], [X1, ry(X1), s * hw], [X1, top, s * hw], C.white);
  b.quad([X1, top, -hw], [X1, ry(X1), -hw], [X1, ry(X1), hw], [X1, top, hw], C.white);
  b.tint = 0;
  const xa = -5.5, xb = 5.5;
  b.quad([xa, ry(xa), -hw], [xa, ry(xa), hw], [xb, ry(xb), hw], [xb, ry(xb), -hw], C.roof);
  if (near) {
    const t = 0.2;
    b.quad([xb, ry(xb), -hw], [xb, ry(xb), hw], [xb, ry(xb) - t, hw], [xb, ry(xb) - t, -hw], C.roofEdge);
    b.quad([xa, ry(xa), -hw], [xa, ry(xa), hw], [xa, ry(xa) - t, hw], [xa, ry(xa) - t, -hw], C.roofEdge);
    for (const s of [-1, 1]) b.quad([xa, ry(xa), s * hw], [xb, ry(xb), s * hw], [xb, ry(xb) - t, s * hw], [xa, ry(xa) - t, s * hw], C.roofEdge);
    // six solar panels
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x0 = -4.9 + i * 3.1, x1 = x0 + 2.9, z0 = -2.7 + j * 2.75, z1 = z0 + 2.65, e = 0.07;
      b.quad([x0, ry(x0) + e, z0], [x0, ry(x0) + e, z1], [x1, ry(x1) + e, z1], [x1, ry(x1) + e, z0], (i + j) % 2 ? C.pv : C.pv2);
    }
    // windows and doors
    const floors = storeys === 2 ? [slab, slab + 2.85] : [slab];
    for (const f of floors) {
      const xf = X1 + 0.03, xr = X0 - 0.03;
      b.quad([xf, f + 0.1, -2.6], [xf, f + 2.3, -2.6], [xf, f + 2.3, -0.2], [xf, f + 0.1, -0.2], C.glass);
      b.quad([xf, f + 0.1, 0.2], [xf, f + 2.3, 0.2], [xf, f + 2.3, 2.6], [xf, f + 0.1, 2.6], C.glass);
      b.quad([xr, f + 1.0, -2.2], [xr, f + 2.2, -2.2], [xr, f + 2.2, 2.2], [xr, f + 1.0, 2.2], C.glass);
      for (const s of [-1, 1]) b.quad([-3.2, f + 1.0, s * (hw + 0.03)], [-3.2, f + 2.2, s * (hw + 0.03)], [0.8, f + 2.2, s * (hw + 0.03)], [0.8, f + 1.0, s * (hw + 0.03)], C.glass);
    }
    // veranda: balcony, railing and two posts
    if (storeys === 2) {
      b.box(4.1, slab + 2.65, 0, 1.8, slab + 2.85, W, C.deck);
      b.box(4.96, slab + 2.85, 0, 0.07, slab + 3.8, W, C.dark);
    }
    for (const s of [-1, 1]) b.box(4.9, slab, s * (hw - 0.1), 0.14, ry(4.9), 0.14, C.dark);
  } else {
    b.quad([-4.9, ry(-4.9) + 0.07, -2.7], [-4.9, ry(-4.9) + 0.07, 2.7], [4.3, ry(4.3) + 0.07, 2.7], [4.3, ry(4.3) + 0.07, -2.7], C.pv);
  }
  return b.build();
}

// ------------------------------------------------------------------------------------------------ civic buildings
const local = (x, z, rot) => { const c = Math.cos(rot), s = Math.sin(rot); return (lx, lz) => [x + lx * c - lz * s, z + lx * s + lz * c]; };

function spanY(points) {
  let lo = 1e9, hi = -1e9, sum = 0;
  for (const [x, z] of points) { const y = Y(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); sum += y; }
  return { lo, hi, mean: sum / points.length };
}

// Direction in which a len x wid footprint lies flattest on the terrain.
function flattest(x, z, len, wid) {
  let best = 0, bestV = 1e9;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 8, L = local(x, z, a);
    const { lo, hi } = spanY([[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5], [0, 0], [-.5, 0], [.5, 0], [0, .5], [0, -.5]].map(([u, v]) => L(u * len, v * wid)));
    if (hi - lo < bestV - 0.05) { bestV = hi - lo; best = a; }
  }
  return best;
}

// A solar roof laid just above a hip roof (same slope, set in by m on every side).
function hipWithSolar(b, x, y0, z, sx, y1, sz, rot, col, m = 1.1) {
  b.hip(x, y0, z, sx, y1, sz, col, col, rot);
  const slope = (y1 - y0) / (sz / 2);
  b.hip(x, y0 + m * slope + 0.14, z, sx - 2 * m, y1 + 0.14, sz - 2 * m, C.pv, C.pv2, rot);
}

// A plain building: raft, walls with window bands, hip or flat roof with solar. Returns its top height.
function hall(b, x, z, rot, len, wid, h, wall, roofCol, o = {}) {
  const L = local(x, z, rot);
  const g = spanY([L(-len / 2, -wid / 2), L(len / 2, -wid / 2), L(-len / 2, wid / 2), L(len / 2, wid / 2), [x, z]]);
  const y0 = Math.min(g.hi, g.mean + 2.5), f = y0 + 0.45, top = f + h;
  b.base = y0;
  b.box(x, g.lo - 2.5, z, len + 1.6, f, wid + 1.6, C.conc, rot, C.concTop);
  if (o.open) {                                           // open-sided market hall: posts only
    const n = Math.max(2, Math.round(len / 6));
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const [px, pz] = L(-len / 2 + i * len / n, s * wid / 2); b.cyl(px, f, pz, 0.22, top, C.dark, 5); }
    for (let i = 0; i < 4; i++) { const [px, pz] = L(-len / 2 + (i + 0.5) * len / 4, 0); b.box(px, f, pz, len / 4 - 2.4, f + 0.9, wid * 0.36, C.deck, rot); }
  } else {
    b.box(x, f, z, len, top, wid, wall, rot);
    const st = o.storey || 3.4, floors = Math.max(1, Math.round(h / st));
    for (let k = 0; k < floors; k++) {
      const a = f + k * st + 1.0, e = Math.min(a + 1.35, top - 0.3);
      b.box(x, a, z, len * 0.88, e, wid + 0.14, C.glass, rot);
      b.box(x, a, z, len + 0.14, e, wid * 0.62, C.glass, rot);
    }
    if (o.stripe) b.box(x, f + 0.2, z, len + 0.2, f + 0.9, wid + 0.2, o.stripe, rot);
  }
  if (o.flat) {
    b.box(x, top, z, len + 0.8, top + 0.4, wid + 0.8, C.roofEdge, rot, roofCol);
    b.box(x, top + 0.55, z, len * 0.82, top + 0.7, wid * 0.72, C.pv2, rot, C.pv);
    return top + 0.7;
  }
  const ridge = top + Math.min(wid * 0.2, 4);
  hipWithSolar(b, x, top, z, len + 1.8, ridge, wid + 1.8, rot, roofCol);
  return ridge;
}

// Raised shelter: a rounded concrete hall on tall piles, open underneath, two switchback ramps, refuge deck on the roof.
// The footprint (w x d) and the three storeys come from the layout: usable floor in shelters_v3.md / 3 storeys.
function raisedShelter(b, s, rot) {
  const len = s.d, wid = s.w, rad = Math.min(wid * 0.3, 9), L = local(s.x, s.z, rot);
  const out = roundRect(s.x, s.z, len, wid, rot, rad, 5);
  const pad = roundRect(s.x, s.z, len + 8, wid + 27, rot, rad + 6, 5);
  const g = spanY([...pad, [s.x, s.z]]);
  const y0 = Math.min(g.hi, g.mean + 3.5), clear = 6.2, f = y0 + clear, st = 4.2, top = f + 3 * st;
  b.base = y0;
  b.prism(pad, g.lo - 3, y0 + 0.35, C.conc, C.plaza);
  const nx = Math.max(2, Math.round((len - 9) / 9)), nz = Math.max(1, Math.round((wid - 7) / 9));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const [px, pz] = L(-(len - 9) / 2 + i * (len - 9) / nx, -(wid - 7) / 2 + j * (wid - 7) / nz);
    b.cyl(px, y0 + 0.35, pz, 0.62, f - 0.8, C.pile, 6);
  }
  b.poly(out, f - 0.9, C.wall2);
  b.prism(out, f - 0.9, f + 0.2, C.red, C.red, false);
  const glassOut = roundRect(s.x, s.z, len - 0.3, wid - 0.3, rot, rad, 5);
  for (let k = 0; k < 3; k++) {
    const a = f + k * st;
    b.prism(out, a + (k ? 0 : 0.2), a + 1.35, C.wall, C.wall, false);
    b.prism(glassOut, a + 1.35, a + 3.0, C.glass, C.glass, false);
    b.prism(out, a + 3.0, a + st, C.wall, C.wall, false);
  }
  b.poly(out, top, C.concTop);
  b.prism(out, top, top + 1.25, C.red, C.red, false);
  // shade roof with solar over the middle of the refuge deck
  const cl = len * 0.55, cw = wid * 0.6;
  b.box(s.x, top + 3.5, s.z, cl, top + 3.75, cw, C.roofEdge, rot, C.pv);
  for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0.5]) { const [px, pz] = L(u * (cl - 1.5), v * (cw - 1.5)); b.cyl(px, top, pz, 0.2, top + 3.5, C.steel, 5); }
  // ramps: two legs on each long side
  const lr = Math.max(18, len * 0.62), mid = y0 + 0.35 + (clear - 0.35) / 2;
  for (const sd of [-1, 1]) {
    const v1 = sd * (wid / 2 + 8.7), v2 = sd * (wid / 2 + 3.3);
    let [cx, cz] = L(0, v1); b.ramp(cx, cz, lr, 4.8, y0 + 0.35, mid, 0.4, C.concTop, rot);
    [cx, cz] = L(lr / 2 + 2.6, (v1 + v2) / 2); b.box(cx, mid - 0.4, cz, 5.2, mid, 10.2, C.concTop, rot);
    [cx, cz] = L(0, v2); b.ramp(cx, cz, lr, 4.8, f, mid, 0.4, C.concTop, rot);
    [cx, cz] = L(-lr / 2 - 2.6, sd * (wid / 2 + 2.6)); b.box(cx, f - 0.4, cz, 5.2, f, 6.4, C.concTop, rot);
    for (const u of [-0.25, 0.25, 0.5]) {
      let [px, pz] = L(u * lr, v1); b.cyl(px, y0, pz, 0.3, y0 + 0.35 + (mid - y0 - 0.35) * (u + 0.5) - 0.4, C.pile, 5);
      [px, pz] = L(-u * lr, v2); b.cyl(px, y0, pz, 0.3, mid + (f - mid) * (u + 0.5) - 0.4, C.pile, 5);
    }
    let [px, pz] = L(lr / 2 + 2.6, (v1 + v2) / 2); b.cyl(px, y0, pz, 0.4, mid - 0.4, C.pile, 5);
    [px, pz] = L(-lr / 2 - 2.6, sd * (wid / 2 + 3.2)); b.cyl(px, y0, pz, 0.4, f - 0.4, C.pile, 5);
  }
  return { y: y0, h: top + 4 - y0, r: Math.max(len, wid + 24) / 2 };
}

// Underground shelter: a portal wall with two arched entrances set into a limestone outcrop, with a forecourt.
// The plan gives the position only; the chambers are inside the rock and are not drawn.
function undergroundShelter(b, glow, s, candidate) {
  const e = 16, gx = Y(s.x + e, s.z) - Y(s.x - e, s.z), gz = Y(s.x, s.z + e) - Y(s.x, s.z - e);
  const rot = Math.hypot(gx, gz) > 0.3 ? Math.atan2(-gz, -gx) : (s.x * 0.37 + s.z * 0.11) % 6.283;
  const L = local(s.x, s.z, rot), k = candidate ? faded : (c) => c;
  const y0 = Math.min(Y(s.x, s.z), Y(...L(8, 0)) + 2);
  b.base = y0;
  const court = ring(...L(11, 0), 15, 18);
  b.prism(court, spanY(court).lo - 3, y0 + 0.3, k(C.conc), k(C.plaza));
  const m1 = [[1, -25], [1, 25], [-9, 28], [-25, 21], [-34, 7], [-33, -10], [-24, -23], [-9, -28]].map(([u, v]) => L(u, v));
  const m2 = [[-3, -17], [-3, 17], [-11, 20], [-23, 15], [-29, 4], [-28, -8], [-21, -17], [-11, -20]].map(([u, v]) => L(u, v));
  b.prism(m1, spanY(m1).lo - 4, y0 + 9.5, k(C.lime), k(C.green));
  b.prism(m2, y0 + 9.5, y0 + 14.5, k(C.lime2), k(C.green));
  let [wx, wz] = L(1.2, 0); b.box(wx, y0 - 2, wz, 1.4, y0 + 8.4, 33, k(C.wall2), rot);
  [wx, wz] = L(3.6, 0); b.box(wx, y0 + 7.0, wz, 4.6, y0 + 7.45, 33, k(C.navy), rot);
  for (const sd of [-1, 1]) {
    const zc = sd * 7.6;
    [wx, wz] = L(2.0, zc); b.box(wx, y0 + 0.3, wz, 0.5, y0 + 6.6, 8.2, k(C.navy), rot);
    [wx, wz] = L(2.9, zc); b.box(wx, y0 - 1, wz, 1.6, y0 + 0.75, 7.0, k(C.concTop), rot);
    // lit archway
    const pts = [[zc - 2.9, 0.75], [zc + 2.9, 0.75]];
    for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 8; pts.push([zc + Math.cos(a) * 2.9, 3.2 + Math.sin(a) * 2.9]); }
    const P = (lz, y) => { const [x, z] = L(2.3, lz); return [x, y0 + y, z]; };
    const t = candidate ? b : glow, col = candidate ? faded(C.glow) : C.glow;
    t.base = y0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; t.tri(P(zc, 2.6), P(p[0], p[1]), P(q[0], q[1]), col); }
  }
  return { y: y0, h: 16, r: 30, rot };
}

// Refuge tower: open frame, spiral ramp, roofed refuge decks.
// From the plan: the position, the deck height above ground (refuge_towers_v1.md) and the deck area, 1 m2 per evacuee
// (refuge_tower_sizes_v1.json). The drawing shows that area as round decks of at most 650 m2 each, stacked 3.6 m apart
// from the plan's deck height upwards (t.decks, t.deck_r from analysis/twin/s04_villages.py): the plan says the bigger
// towers need two or three stacked decks. Day-use towers have no size in the plan and keep one small deck.
export function refugeTower(b, glow, t, col = C.amber, col2 = C.amber2) {
  const R = t.deck_r || 7.7, n = t.decks || 1, gap = 3.6, seg = R > 11 ? 18 : 12;
  const y0 = Y(t.x, t.z), h = t.deck_above_ground_m, top = h + (n - 1) * gap;
  const pad = ring(t.x, t.z, R + 1.3, seg);
  b.base = y0;
  b.prism(pad, spanY(pad).lo - 3, y0 + 0.3, C.conc, C.plaza);
  const nc = Math.max(6, Math.round(R * 0.8)), rc = R - 0.6;
  for (let i = 0; i < nc; i++) { const a = i * 6.2832 / nc + 0.3; b.cyl(t.x + Math.cos(a) * rc, y0, t.z + Math.sin(a) * rc, 0.3 + R * 0.014, y0 + top + 3.3, col, 6); }
  const core = 1.2 + R * 0.07;
  b.cyl(t.x, y0, t.z, core, y0 + top + 3.3, C.wall, 8);
  // spiral ramp inside the columns, about 4.5 m wide, 3 m up per turn, to the top deck
  const turns = top / 3.0, segs = Math.ceil(turns * 18), r1 = R - 1.3, r0 = Math.max(core, r1 - 4.5);
  const P = (a, r, y) => [t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r];
  for (let i = 0; i < segs; i++) {
    const a0 = i / segs * turns * 6.2832, a1 = (i + 1) / segs * turns * 6.2832, ya = y0 + 0.3 + (top - 0.3) * i / segs, yb = y0 + 0.3 + (top - 0.3) * (i + 1) / segs;
    b.quad(P(a0, r0, ya), P(a0, r1, ya), P(a1, r1, yb), P(a1, r0, yb), C.concTop);
    b.quad(P(a0, r1, ya), P(a0, r1, ya + 0.95), P(a1, r1, yb + 0.95), P(a1, r1, yb), C.steel);
    if (r0 > core + 0.5) b.quad(P(a0, r0, ya), P(a0, r0, ya + 0.95), P(a1, r0, yb + 0.95), P(a1, r0, yb), C.steel);
  }
  const deck = ring(t.x, t.z, R, seg);
  for (let k = 0; k < n; k++) {
    const yd = y0 + h + k * gap;
    b.poly(deck, yd - 0.45, C.wall2);
    b.prism(deck, yd - 0.45, yd, C.wall2, C.concTop);
    b.prism(deck, yd, yd + 1.1, col, col, false);
  }
  const eave = ring(t.x, t.z, R + 0.9, seg), inner = ring(t.x, t.z, R * 0.57, seg), ye = y0 + top + 3.3, yi = ye + 0.3 + R * 0.06, ya = yi + 0.3 + R * 0.06;
  b.prism(eave, ye - 0.22, ye, col2, col2, false);
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    b.quad([eave[i][0], ye, eave[i][1]], [eave[j][0], ye, eave[j][1]], [inner[j][0], yi, inner[j][1]], [inner[i][0], yi, inner[i][1]], col);
    b.tri([t.x, ya, t.z], [inner[i][0], yi, inner[i][1]], [inner[j][0], yi, inner[j][1]], i % 2 ? C.pv : C.pv2);
  }
  glow.base = y0;
  glow.box(t.x, ya - 0.1, t.z, 0.9, ya + 0.9, 0.9, [1.0, 0.75, 0.3]);
  return { y: y0, h: top + 6, r: R + 1.3, top: ya + 0.9 };
}

// The hub of a village: paved square with clinic, market hall and battery building (the island hub in V01 adds a
// hospital, grid control and a depot). Where the hub has no raised shelter, a school stands in the middle.
function hubBuildings(b, v, hubShelter, rot, batteryMwh, sandSilos) {
  const { x, z } = v.hub, L = local(x, z, rot), island = v.id === 'V01';
  let hw = hubShelter ? hubShelter.w / 2 + 13.5 : 0;
  if (!hubShelter) { hall(b, x, z, rot, 38, 12, 6.8, C.wall, C.terra); hw = 9; }
  const put = (u, vv, len, wid, h, wall, roof, o) => { const [px, pz] = L(u, vv); return hall(b, px, pz, rot, len, wid, h, wall, roof, o); };
  let grid = null;
  if (island) {
    put(-16, hw + 13, 46, 20, 10.2, C.white, C.concTop, { flat: true, stripe: C.teal });          // hospital
    const [hx, hz] = L(-16, hw + 13); b.cyl(hx + 0, Y(hx, hz) + 11.3, hz, 5.5, Y(hx, hz) + 11.5, C.teal, 14, C.teal);
    put(30, hw + 10, 28, 14, 5.2, C.wall, C.terra, { open: true });                                // market hall
    put(-24, -(hw + 10), 36, 14, 5.4, C.cont, C.concTop, { flat: true, stripe: C.blue });          // battery building
    const gt = put(8, -(hw + 9), 14, 12, 6.8, C.wall, C.roof, { stripe: C.blue });                 // grid control (the warning centre sits here)
    grid = [...L(8, -(hw + 9)), gt];
    put(34, -(hw + 11), 30, 16, 6.0, C.shed, C.roofEdge, {});                                      // depot
  } else {
    put(-15, hw + 7.5, 20, 11, 6.8, C.white, C.teal, { stripe: C.teal });                           // clinic
    put(13, hw + 8, 22, 12, 5.0, C.wall, C.terra, { open: true });                                 // market hall
    put(-10, -(hw + 7), 22, 10, 5.0, C.cont, C.concTop, { flat: true, stripe: C.blue });            // battery building
  }
  // battery containers beside the battery building (count grows with the village's battery size; indicative)
  const n = Math.max(3, Math.min(14, Math.round(Math.sqrt(batteryMwh || 9) * 0.9)));
  const u0 = island ? -40 : 4, vv = island ? -(hw + 24) : -(hw + 7);
  for (let i = 0; i < n; i++) {
    const [px, pz] = L(u0 + i * 3.3, vv), y = Y(px, pz);
    b.base = y;
    b.box(px, y - 1.5, pz, 2.5, y + 3.0, 6.1, C.cont, rot, C.concTop);
    b.box(px, y + 0.5, pz, 2.56, y + 1.1, 6.16, C.blue, rot);
  }
  // sand heat stores (data/siargao/sand_battery_v1.md): insulated silos at the real size of the Pornainen sand battery,
  // 15 m wide and 13 m high; the count is the plan's. V01 sets its row behind the hospital, the others beside the battery building.
  const silos = [];
  if (island) for (let i = 0; i < sandSilos; i++) silos.push([(i - (sandSilos - 1) / 2) * 16, hw + 32]);
  else for (let i = 0; i < sandSilos; i++) silos.push(i === 0 ? [-31, -(hw + 7)] : [u0 + n * 3.3 + 10 + (i - 1) * 16, -(hw + 7)]);
  for (const [u, w] of silos) {
    const [px, pz] = L(u, w), y = Y(px, pz);
    b.base = y;
    b.cyl(px, y - 1.0, pz, 7.9, y + 0.6, C.conc, 18, C.concTop);                    // foundation ring
    b.cyl(px, y + 0.6, pz, 7.5, y + 12.0, C.sand, 18, C.sand2);                     // insulated wall
    b.cyl(px, y + 4.2, pz, 7.56, y + 4.8, C.terra, 18);                             // two bands, so the silos read as one family
    b.cyl(px, y + 8.6, pz, 7.56, y + 9.2, C.terra, 18);
    b.cyl(px, y + 12.0, pz, 5.2, y + 13.0, C.sand2, 18, C.steel);                   // shallow roof
    b.cyl(px + 2.2, y + 13.0, pz, 0.45, y + 15.0, C.steel, 6);                      // heater and air duct
  }
  return { grid };
}

// ------------------------------------------------------------------------------------------------------ assembly
export function buildVillages(app) {
  const V = app.data.villages, props = app.data.twin.village_props;
  const grow = { value: 1 };
  const group = new THREE.Group();
  group.name = 'villages';
  const mat = withAlarm(buildingMaterial(grow)), matGlow = buildingMaterial(grow, {}, true);
  const matGround = withAlarm(nearer(new THREE.MeshLambertMaterial({ vertexColors: true })));
  const picks = [], labels = [];
  const chunks = new Map();

  V.villages.forEach((v, vi) => {
    // homes, sorted into chunks
    const h = new Float32Array(b64bytes(v.houses).buffer);
    for (let i = 0; i < h.length; i += 4) {
      const x = h[i], z = h[i + 1], key = Math.floor((x + G.SX / 2) / CHUNK) + 1000 * Math.floor((z + G.SZ / 2) / CHUNK);
      let c = chunks.get(key);
      if (!c) chunks.set(key, c = [[], []]);
      c[h[i + 3] ? 1 : 0].push(x, z, h[i + 2], vi * 7919 + (i >> 4));
      app.mark(x, z, 5.8);
    }

    const b = new Builder(), glow = new Builder(), R = new Ribbons();
    // lanes and footpaths
    for (const l of v.lanes) R.add(l, V.lane_w, Y, 0.32, C.lane);
    for (const p of v.paths) R.add(p, 2.6, Y, 0.36, C.path);

    // hub
    const hubShelter = v.shelters.find((s) => s.at_hub);
    const hubRot = hubShelter ? flattest(v.hub.x, v.hub.z, hubShelter.d, hubShelter.w) : flattest(v.hub.x, v.hub.z, 60, 40);
    R.disc(v.hub.x, v.hub.z, v.hub.r * 0.98, Y, 0.3, C.plaza, C.plaza2);
    const spots = hubBuildings(b, v, hubShelter, hubRot, parseFloat(props[v.id].microgrid.battery_mwh), parseInt(props[v.id].sand.silos, 10));
    app.mark(v.hub.x, v.hub.z, v.hub.r);
    const hy = Y(v.hub.x, v.hub.z);
    picks.push({ kind: 'hub', id: v.id, x: v.hub.x, z: v.hub.z, y: hy, h: 14, r: v.hub.r * 0.9, village: v.id, rot: hubRot, half: hubShelter ? hubShelter.d / 2 : 19, grid: spots.grid });
    labels.push({ kind: 'village', id: v.id, text: v.name, sub: `${v.residents.toLocaleString('en-US')} residents`, x: v.hub.x, y: hy + 46, z: v.hub.z });

    // shelters
    for (const s of v.shelters) {
      let box;
      if (s.underground) box = undergroundShelter(b, glow, s, s.kind.includes('candidate'));
      else box = raisedShelter(b, s, s.at_hub ? hubRot : flattest(s.x, s.z, s.d, s.w));
      app.mark(s.x, s.z, s.underground ? 34 : s.clear_r);
      picks.push({ kind: 'shelter', id: s.id, x: s.x, z: s.z, village: v.id, data: s, ...box });
      labels.push({ kind: s.underground ? 'under' : 'raised', id: s.id, text: s.id, x: s.x, y: box.y + box.h + 6, z: s.z });
    }
    // refuge towers
    for (const t of v.towers) {
      const box = refugeTower(b, glow, t);
      app.mark(t.x, t.z, box.r + 0.5);
      picks.push({ kind: 'tower', id: t.id, x: t.x, z: t.z, village: v.id, data: t, ...box });
      labels.push({ kind: 'tower', id: t.id, text: t.id, x: t.x, y: box.y + box.h + 5, z: t.z });
    }

    const mesh = new THREE.Mesh(b.build(), mat), meshGlow = new THREE.Mesh(glow.build(), matGlow), ground = new THREE.Mesh(R.build(), matGround);
    for (const m of [mesh, meshGlow, ground]) { m.matrixAutoUpdate = false; group.add(m); }
  });

  // homes: per chunk one detailed and one simple instanced mesh for each of the two house types
  const geo = { near: [houseGeometry(2, true), houseGeometry(1, true)], far: [houseGeometry(2, false), houseGeometry(1, false)] };
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const list = [];
  for (const [, types] of chunks) {
    const entry = { near: [], far: [], x: 0, y: 0, z: 0, n: 0 };
    types.forEach((a, type) => {
      const n = a.length / 4;
      if (!n) return;
      const far = new THREE.InstancedMesh(geo.far[type], mat, n);
      for (let i = 0; i < n; i++) {
        const x = a[i * 4], z = a[i * 4 + 1], y = Y(x, z), id = a[i * 4 + 3];
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, -a[i * 4 + 2], 0);
        dummy.updateMatrix();
        far.setMatrixAt(i, dummy.matrix);
        const j = Math.abs(Math.imul(id | 0, 2654435761) >>> 8);
        col.copy(TINTS[j % TINTS.length]).multiplyScalar(0.9 + 0.2 * ((j >> 5) % 16) / 15);
        far.setColorAt(i, col);
        entry.x += x; entry.y += y; entry.z += z; entry.n++;
      }
      far.instanceMatrix.needsUpdate = true; far.instanceColor.needsUpdate = true;
      far.computeBoundingSphere();
      const near = new THREE.InstancedMesh(geo.near[type], mat, n);
      near.instanceMatrix = far.instanceMatrix; near.instanceColor = far.instanceColor;
      near.boundingSphere = far.boundingSphere.clone();
      near.visible = false;
      for (const m of [far, near]) { m.matrixAutoUpdate = false; group.add(m); }
      entry.far.push(far); entry.near.push(near);
    });
    entry.x /= entry.n; entry.y /= entry.n; entry.z /= entry.n;
    list.push(entry);
  }

  const R_NEAR = (app.params.get('q') === 'low' ? 420 : 760) + CHUNK * 0.5;
  function update(camera) {
    if (!group.visible) return;
    const p = camera.position;
    for (const c of list) {
      const near = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < R_NEAR;
      for (const m of c.near) m.visible = near;
      for (const m of c.far) m.visible = !near;
    }
  }
  return { group, grow, update, picks, labels, material: mat, materialGlow: matGlow, C };
}
