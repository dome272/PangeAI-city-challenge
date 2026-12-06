// The rain-to-tap water loop of the redesign: a cistern under every village hub and a constructed wetland park below
// every village. Sizes, sites and the PangeAI check come from the plan's data/siargao/water_loop_v1.* (packed into
// data/water.json by analysis/twin/s11_water.py). Illustration, made only for the drawing: the pattern of reed beds and
// open water inside each wetland, the bank path, the pump house, and the flow lines between hub and wetland.
import * as THREE from 'three';
import { Y, pointInRing } from './geo.js';
import { Builder, Ribbons, nearer, rgb } from './geom.js';

const C = {
  reed: rgb('#6f9a3e'), reed2: rgb('#5d8a34'), open: rgb('#3f8f9a'), bank: rgb('#d3c8a6'), conc: rgb('#bdb9ae'),
  concTop: rgb('#d3cfc4'), blue: rgb('#3f6fb0'), roof: rgb('#2f6f8f'), wall: rgb('#e9e4d6'),
};

// distance from (x, z) to the edge of a flat ring [x0, z0, x1, z1, ...]
function edgeDist(x, z, r) {
  let best = 1e9;
  for (let i = 0; i < r.length - 2; i += 2) {
    const ax = r[i], az = r[i + 1], bx = r[i + 2], bz = r[i + 3], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

export function buildWaterLoop(app) {
  const WL = app.data.water, VIL = app.data.villages.villages;
  const group = new THREE.Group(), layer = new THREE.Group();
  group.name = 'water loop'; layer.name = 'water loop layer'; layer.visible = false;
  group.add(layer);
  const picks = [], labels = [];
  const CELL = 6, BANK = 5, STRIPE = 16;

  // wetlands: a grid of small cells laid on the ground; a bank path round the edge, then reed beds and open-water
  // channels in bands across the basin (a serpentine flow path)
  const R = new Ribbons();
  const wet = new Builder();
  for (const w of WL.wetlands) {
    let sx = 0, sz = 0, n = 0, lo = 1e9;
    for (const ring of w.rings) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < ring.length; i += 2) { x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]); z0 = Math.min(z0, ring[i + 1]); z1 = Math.max(z1, ring[i + 1]); }
      const along = (x1 - x0) >= (z1 - z0);                       // stripes run across the long side
      for (let z = z0; z < z1; z += CELL) for (let x = x0; x < x1; x += CELL) {
        const cx = x + CELL / 2, cz = z + CELL / 2;
        if (!pointInRing(cx, cz, ring)) continue;
        const d = edgeDist(cx, cz, ring), band = Math.floor(((along ? cx - x0 : cz - z0)) / STRIPE);
        const col = d < BANK ? C.bank : band % 3 === 1 ? C.open : band % 2 ? C.reed2 : C.reed;
        const lift = col === C.open ? 0.25 : 0.45;
        const p = (px, pz) => [px, Y(px, pz) + lift, pz];
        wet.quad(p(x, z), p(x, z + CELL), p(x + CELL, z + CELL), p(x + CELL, z), col);
        sx += cx; sz += cz; n++; lo = Math.min(lo, Y(cx, cz));
        if ((Math.round(x / CELL) + Math.round(z / CELL)) % 2 === 0) app.mark(cx, cz, CELL * 0.8);   // no trees on the basin
      }
      R.add(ring, 3.5, Y, 1.2, rgb('#5ad1e6'), 4);                 // outline, shown with the layer
    }
    const x = sx / n, z = sz / n, v = VIL.find((q) => q.id === w.village);
    const r = Math.sqrt(w.area_m2 / Math.PI);
    picks.push({ kind: 'wetland', id: w.id, village: w.village, x, z, y: Y(x, z), h: 4, r: Math.min(r, 140), data: w });
    labels.push({ kind: 'water', id: w.id, text: `Wetland park ${w.village.slice(1)}`, sub: `${Math.round(w.area_m2 / 100) / 100} ha, cleans ${v ? v.name : w.village}'s used water`, x, y: Y(x, z) + 18, z });
    // flow line: used water runs from the village hub down to its wetland
    const hub = v.hub;
    const pts = [];
    const L = Math.hypot(x - hub.x, z - hub.z), k = Math.max(2, Math.round(L / 40));
    for (let i = 0; i <= k; i++) { const t = i / k; pts.push(hub.x + (x - hub.x) * t, hub.z + (z - hub.z) * t); }
    R.add(pts, 4, Y, 2.0, rgb('#9ad37a'), 8);
  }
  const wetMesh = new THREE.Mesh(wet.build(), nearer(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.9992));
  wetMesh.matrixAutoUpdate = false; wetMesh.renderOrder = 2;
  group.add(wetMesh);
  const lines = new THREE.Mesh(R.build(), nearer(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }), 0.997));
  lines.matrixAutoUpdate = false; lines.renderOrder = 5;
  layer.add(lines);

  // cisterns: under the hub square, so only a pump house and two inspection hatches show; the layer draws the tank's
  // outline on the square at its planned footprint (70% of the square)
  const b = new Builder(), tank = new Ribbons();
  for (const c of WL.cisterns) {
    const v = VIL.find((q) => q.id === c.village), s = WL.villages[c.village];
    const rr = v.hub.r * Math.sqrt(WL.assumptions.cistern_footprint_share_of_hub);
    // pump house on the rim of the tank, at the first free spot round the square
    let px = v.hub.x + rr, pz = v.hub.z;
    for (let k = 0; k < 24 && app.occupied(px, pz, 6); k++) { const a = k * Math.PI / 12; px = v.hub.x + Math.cos(a) * rr; pz = v.hub.z + Math.sin(a) * rr; }
    const py = Y(px, pz);
    app.mark(px, pz, 6);
    b.base = py;
    b.box(px, py - 1, pz, 7, py + 3.2, 5, C.wall, 0, C.roof);
    b.box(px, py + 3.2, pz, 7.6, py + 3.6, 5.6, C.roof);
    for (const a of [0.8, 2.3]) { const hx = v.hub.x + Math.cos(a) * rr * 0.6, hz = v.hub.z + Math.sin(a) * rr * 0.6; b.cyl(hx, Y(hx, hz) - 0.5, hz, 1.4, Y(hx, hz) + 0.55, C.conc, 10, C.blue); }
    const ring = []; for (let i = 0; i <= 72; i++) { const a = i * Math.PI / 36; ring.push(v.hub.x + Math.cos(a) * rr, v.hub.z + Math.sin(a) * rr); }
    tank.add(ring, 3, Y, 0.9, rgb('#5ab0ff'), 4);
    picks.push({ kind: 'cistern', id: c.id, village: c.village, x: px, z: pz, y: py, h: 4, r: 6, data: c });
    labels.push({ kind: 'water', id: c.id, text: `Cistern ${c.village.slice(1)}`, sub: `${Math.round(c.volume_m3).toLocaleString('en-US')} m³ under the square, ${s.cistern_depth_m} m deep`, x: v.hub.x, y: Y(v.hub.x, v.hub.z) + 26, z: v.hub.z });
  }
  const houses = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  houses.matrixAutoUpdate = false;
  group.add(houses);
  const tankMesh = new THREE.Mesh(tank.build(), nearer(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), 0.996));
  tankMesh.matrixAutoUpdate = false; tankMesh.renderOrder = 6;
  layer.add(tankMesh);

  const st = { on: false };
  function setOn(on) { st.on = on; layer.visible = on; }
  return { group, picks, labels, setOn, get on() { return st.on; } };
}
