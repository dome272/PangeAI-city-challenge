// The early warning system of the redesign: sensors, sirens, the warning centre, walkway lights and an alarm drill.
// Nothing here is a PangeAI output. Which devices exist, where they stand, the placement rules, the siren reach and the
// alarm timeline are read from the plan's data/siargao/warning_system_v1.json (packed into twin.json by
// analysis/twin/s07_pack.py); the sensor points also carry the PangeAI read_sites check the plan ran on them.
// Illustration, made only for the drawing: the shapes of the devices, the pins, the rings and the light pulses, the
// exact spot of a device on its host building, and the way along the drawn lanes that the walkway lights point.
import * as THREE from 'three';
import { G, Y } from './geo.js';
import { Builder, nearer, rgb } from './geom.js';
import { ALARM, setAlarmSources } from './alarmfx.js';

// name: on a card; many: in the legend, after the count
export const WKIND = {
  siren: { name: 'Siren with voice and light', many: 'sirens with voice and light', color: '#ef4444', shape: 'ring', size: 9 },
  seismic: { name: 'Seismic and GNSS station', many: 'seismic and GNSS stations', color: '#a855f7', shape: 'diamond', size: 13 },
  tide_gauge: { name: 'Tide gauge', many: 'tide gauges', color: '#3b82f6', shape: 'square', size: 12 },
  slope_station: { name: 'Slope station', many: 'slope stations', color: '#c2713a', shape: 'triangle', size: 12 },
  smoke_camera: { name: 'Ridge-top smoke camera', many: 'ridge-top smoke cameras', color: '#fb923c', shape: 'hex', size: 12 },
  weather_station: { name: 'Weather station', many: 'weather stations', color: '#2dd4bf', shape: 'dot', size: 10 },
  control_centre: { name: 'Warning centre', many: 'warning centre', color: '#ffffff', shape: 'star', size: 18 },
  backup_centre: { name: 'Warning centre, mirror copy', many: 'mirror copy of the centre', color: '#cbd5e1', shape: 'star', size: 15 },
  radio_mast: { name: 'Community radio and VHF mast', many: 'radio and VHF mast', color: '#fde68a', shape: 'mast', size: 14 },
};

const C = {
  steel: rgb('#7b8590'), conc: rgb('#bdb9ae'), concTop: rgb('#d3cfc4'), white: rgb('#f4f4f0'), dark: rgb('#27323a'),
  pv: rgb('#16284c'), pv2: rgb('#1f3764'), red: rgb('#d92b2b'), violet: rgb('#8b5cf6'), blue: rgb('#3b82f6'),
  brown: rgb('#a8642f'), orange: rgb('#f97316'), teal: rgb('#14b8a6'), mastRed: rgb('#d63a2f'), cream: rgb('#efe6cf'),
};
const local = (x, z, rot) => { const c = Math.cos(rot), s = Math.sin(rot); return (lx, lz) => [x + lx * c - lz * s, z + lx * s + lz * c]; };

// the shape of a pin, as on the design's own map: diamond = seismic, square = tide gauge, triangle = slope station ...
export function pinPath(g, shape, r) {
  g.beginPath();
  if (shape === 'diamond') { g.moveTo(0, -r); g.lineTo(r * 0.9, 0); g.lineTo(0, r); g.lineTo(-r * 0.9, 0); }
  else if (shape === 'square') g.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
  else if (shape === 'triangle') { g.moveTo(0, -r); g.lineTo(r, r * 0.82); g.lineTo(-r, r * 0.82); }
  else if (shape === 'hex') for (let i = 0; i < 6; i++) g[i ? 'lineTo' : 'moveTo'](Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r);
  else if (shape === 'star') for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r * 1.06; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  else if (shape === 'mast') { g.moveTo(0, -r * 1.05); g.lineTo(r * 0.5, r); g.lineTo(-r * 0.5, r); }
  else g.arc(0, 0, r * 0.8, 0, 6.2832);
  g.closePath();
}
function pinCanvas(shape, color) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.translate(32, 32); g.lineJoin = 'round';
  pinPath(g, shape, 23); g.lineWidth = 9; g.strokeStyle = 'rgba(6,20,28,.92)'; g.stroke();
  g.fillStyle = shape === 'ring' ? '#ffffff' : color; g.fill();
  if (shape === 'ring') { g.beginPath(); g.arc(0, 0, 9.5, 0, 6.2832); g.fillStyle = color; g.fill(); }
  else { pinPath(g, shape, 23); g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke(); }
  return c;
}
function pinTexture(shape, color) {
  const t = new THREE.CanvasTexture(pinCanvas(shape, color));
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// the same symbol as a picture for the legend and the cards
const icons = {};
export const pinIcon = (kind) => icons[kind] || (icons[kind] = pinCanvas(WKIND[kind].shape, WKIND[kind].color).toDataURL());
function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.22, 'rgba(255,255,255,.85)'); grad.addColorStop(0.5, 'rgba(255,255,255,.22)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------------------------------------------- devices
const solar = (b, x, y, z, rot = 0.5) => { b.cyl(x, y - 0.6, z, 0.07, y + 1.9, C.steel, 4); b.box(x, y + 1.9, z, 1.6, y + 2.0, 1.05, C.pv, rot, C.pv2); };

function sirenUnit(b, x, y, z) {                      // mast with four horns and a light on top
  b.base = y;
  b.cyl(x, y - 0.4, z, 0.12, y + 3.0, C.steel, 5);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; b.box(x + Math.cos(a) * 0.5, y + 2.15, z + Math.sin(a) * 0.5, 0.7, y + 2.9, 0.7, C.red, a, C.white); }
  b.cyl(x, y + 3.0, z, 0.3, y + 3.5, C.white, 6);
  return y + 3.3;
}
const DEVICE = {
  seismic(b, x, z) {                                   // buried vault with a coloured lid, GNSS antenna on a pillar
    const y = Y(x, z);
    b.base = y;
    b.box(x, y - 1.5, z, 2.8, y + 0.8, 2.8, C.conc, 0, C.concTop);
    b.box(x, y + 0.8, z, 2.9, y + 1.0, 2.9, C.violet);
    b.cyl(x + 2.6, y - 0.8, z + 0.4, 0.1, y + 2.7, C.steel, 5);
    b.cyl(x + 2.6, y + 2.7, z + 0.4, 0.36, y + 2.95, C.white, 8);
    solar(b, x - 2.4, y, z + 1.2);
    return { y, h: 3.2, r: 4.5 };
  },
  tide_gauge(b, x, z) {                                // pile at the waterline, radar head on an arm, cabinet on top
    const y = Math.max(Y(x, z), 0);
    b.base = y;
    b.cyl(x, y - 4, z, 0.26, y + 4.4, C.conc, 6);
    b.box(x + 1.2, y + 3.95, z, 2.8, y + 4.15, 0.28, C.steel);
    b.box(x + 2.4, y + 3.55, z, 0.46, y + 3.95, 0.46, C.blue);
    b.box(x, y + 4.4, z, 1.0, y + 5.3, 0.8, C.white, 0, C.blue);
    b.box(x - 0.2, y + 5.3, z, 1.5, y + 5.4, 1.0, C.pv, 0.3, C.pv2);
    return { y, h: 5.6, r: 4.5 };
  },
  slope_station(b, x, z) {                             // short mast with a rain gauge, logger box and solar panel
    const y = Y(x, z);
    b.base = y;
    b.cyl(x, y - 1, z, 0.09, y + 3.6, C.steel, 5);
    b.cyl(x + 0.9, y - 0.5, z, 0.2, y + 1.5, C.white, 8);
    b.box(x, y + 1.2, z, 0.6, y + 2.0, 0.45, C.brown);
    b.box(x, y + 3.2, z, 1.5, y + 3.3, 1.0, C.pv, 0.6, C.pv2);
    for (const a of [0.3, 2.4, 4.5]) b.box(x + Math.cos(a) * 0.9, y - 0.6, z + Math.sin(a) * 0.9, 0.12, y + 0.5, 0.12, C.steel);
    return { y, h: 3.8, r: 4 };
  },
  smoke_camera(b, x, z) {                              // tall mast above the canopy with a camera head
    const y = Y(x, z);
    b.base = y;
    b.box(x, y - 1.5, z, 2.2, y + 0.4, 2.2, C.conc, 0, C.concTop);
    b.cyl(x, y + 0.4, z, 0.22, y + 17, C.steel, 6);
    b.cyl(x, y + 15.2, z, 1.0, y + 15.4, C.steel, 8, C.concTop);
    b.box(x, y + 17, z, 0.9, y + 17.8, 0.9, C.dark);
    b.box(x, y + 17.8, z, 1.0, y + 18.0, 1.0, C.orange);
    b.box(x + 0.9, y + 14.0, z, 1.6, y + 14.1, 1.1, C.pv, 0.4, C.pv2);
    return { y, h: 18.4, r: 5 };
  },
  weather_station(b, x, z) {                           // 10 m wind mast, instrument screen, rain gauge
    const y = Y(x, z);
    b.base = y;
    b.cyl(x, y - 0.8, z, 0.11, y + 10, C.steel, 5);
    b.box(x, y + 9.7, z, 2.0, y + 9.82, 0.12, C.steel, 0.5);
    for (const [lx, lz] of [[-0.87, -0.48], [0.87, 0.48]]) b.box(x + lx, y + 9.82, z + lz, 0.32, y + 10.2, 0.32, C.teal);
    b.box(x + 1.6, y + 1.2, z + 0.4, 0.8, y + 2.0, 0.8, C.white, 0, C.teal);
    b.cyl(x + 1.6, y - 0.3, z + 0.4, 0.07, y + 1.2, C.steel, 4);
    b.cyl(x - 1.3, y - 0.3, z + 0.8, 0.18, y + 1.3, C.white, 8);
    return { y, h: 10.4, r: 4 };
  },
  radio_mast(b, x, z, glow) {                          // 42 m mast in red and white bands, antennas, light on top
    const y = Y(x, z);
    b.base = y;
    b.box(x, y - 1.5, z, 3.0, y + 0.5, 3.0, C.conc, 0, C.concTop);
    for (let k = 0; k < 7; k++) b.cyl(x, y + 0.5 + k * 6, z, 0.42 - k * 0.03, y + 0.5 + (k + 1) * 6, k % 2 ? C.white : C.mastRed, 6);
    for (const [h, a] of [[30, 0.3], [34, 2.4], [38, 4.5]]) b.box(x + Math.cos(a) * 0.9, y + h, z + Math.sin(a) * 0.9, 0.16, y + h + 3.2, 0.16, C.white);
    b.box(x + 2.6, y + 0.5, z + 1.0, 2.6, y + 3.1, 2.2, C.cream, 0.2, C.concTop);
    glow.base = y;
    glow.box(x, y + 42.5, z, 0.7, y + 43.3, 0.7, [1.0, 0.25, 0.2]);
    return { y, h: 43.5, r: 6 };
  },
  // the two centres are rooms inside buildings the plan already has; a dish and a flag mark them
  centre(b, x, y, z, col) {
    b.base = y;
    b.cyl(x, y - 0.3, z, 0.1, y + 5.2, C.steel, 5);
    b.box(x + 0.75, y + 4.2, z, 1.4, y + 5.1, 0.06, col);
    b.cyl(x - 1.8, y - 0.3, z + 0.8, 0.12, y + 1.1, C.steel, 5);
    b.cyl(x - 1.8, y + 1.1, z + 0.8, 1.0, y + 1.35, C.white, 10, C.concTop);
    return y + 5.2;
  },
};

// ------------------------------------------------------------------------------------------------ small binary heap
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length;
    k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v, key = k[0], val = v[0], lk = k.pop(), lv = v.pop(), n = k.length;
    if (n) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; }
      k[i] = lk; v[i] = lv;
    }
    return [key, val];
  }
}

export function buildWarning(app, villages) {
  const W = app.data.twin.warning, VIL = app.data.villages.villages;
  const group = new THREE.Group();
  group.name = 'warning'; group.visible = false;
  const b = new Builder(), glow = new Builder();
  const picks = [], labels = [], byHost = {}, pinPos = {}, sirenLights = [], seis = [], tide = [], sirenXZ = [];
  const pickOf = (id) => app.picks.find((p) => p.id === id && p.kind !== 'hub');
  const hubOf = (id) => app.picks.find((p) => p.kind === 'hub' && p.id === id);
  const pin = (kind, x, y, z) => (pinPos[kind] || (pinPos[kind] = [])).push(x, y, z);
  // a free spot near (x, z): the drawn homes are an illustration, so a sensor inside one moves a few metres aside
  const free = (x, z) => {
    if (!app.occupied(x, z, 3)) return [x, z];
    for (let r = 8; r <= 64; r += 8) for (let k = 0; k < 10; k++) { const a = k * 0.628 + r; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!app.occupied(px, pz, 3)) return [px, pz]; }
    return [x, z];
  };

  for (const p of W.points) {
    if (p.kind === 'siren') {
      const h = pickOf(p.host);
      if (!h) { console.warn('warning system: no host for', p.id); continue; }
      let x = h.x, z = h.z, y;
      if (h.kind === 'shelter' && h.data.underground) { [x, z] = local(h.x, h.z, h.rot)(-15, 0); y = h.y + 14.5; }   // on the outcrop above the portal
      else if (h.kind === 'shelter') y = h.y + h.h - 0.25;                                                              // on the shade roof of the refuge deck
      else y = h.top;                                                                                                   // on top of the tower roof
      const top = sirenUnit(b, x, y, z);
      sirenLights.push(x, top, z);
      sirenXZ.push(new THREE.Vector2(x, z));
      pin('siren', x, top + 1.2, z);
      byHost[p.host] = p;
      picks.push({ kind: 'sirenpin', id: p.id, host: p.host, x, z, y, pinY: top + 1.2, h: 0, r: 0, data: p });
      continue;
    }
    let x, z, box, top;
    if (p.kind === 'control_centre' || p.kind === 'backup_centre') {
      const hub = hubOf((p.host || '').replace('hub ', '')), host = pickOf(p.host);
      if (hub && hub.grid) { [x, z] = hub.grid; top = DEVICE.centre(b, x, hub.grid[2], z, C.red); box = { y: hub.grid[2] - 7, h: 12, r: 9 }; }
      else if (host) { [x, z] = local(host.x, host.z, host.rot ?? 0)(1.2, 0); top = DEVICE.centre(b, x, host.y + 8.4, z, C.steel); box = { y: host.y, h: 14, r: 0.1 }; }
      else continue;
    } else if (p.host) {                                  // weather stations stand at a hub or beside a day-use tower
      const hub = hubOf(p.host.replace('hub ', '')), host = pickOf(p.host);
      if (hub) [x, z] = local(hub.x, hub.z, hub.rot)(-Math.min(hub.r - 7, hub.half + 15), hub.r > 80 ? -30 : -18);     // on the square, clear of the shelter
      else if (host && host.data && host.data.underground) [x, z] = local(host.x, host.z, host.rot)(15, -11);        // on the forecourt
      else if (host) [x, z] = free(host.x + host.r + 5, host.z + 4);
      else continue;
      box = DEVICE[p.kind](b, x, z, glow);
    } else {
      [x, z] = p.kind === 'tide_gauge' ? [p.x, p.z] : free(p.x, p.z);
      box = DEVICE[p.kind](b, x, z, glow);
    }
    app.mark(x, z, 6);
    const pinY = (top ?? box.y + box.h) + 1.2;
    pin(p.kind, x, pinY, z);
    if (p.kind === 'seismic') seis.push(new THREE.Vector2(x, z));
    if (p.kind === 'tide_gauge') tide.push(new THREE.Vector2(x, z));
    const aside = p.host || !Number.isFinite(p.x) ? 0 : Math.hypot(x - p.x, z - p.z);       // metres between the drawn device and its planned point
    picks.push({ kind: 'sensor', id: p.id, x, z, y: box.y, h: box.h, r: box.r, pinY, aside, data: p });
    labels.push({ kind: 'warn', cls: `w-${p.kind}`, id: p.id, text: p.kind === 'control_centre' ? 'Warning centre' : p.kind === 'backup_centre' ? 'Mirror centre' : p.kind === 'radio_mast' ? 'Radio mast' : p.id, x, y: pinY, z });
  }
  for (const m of [new THREE.Mesh(b.build(), villages.material), new THREE.Mesh(glow.build(), villages.materialGlow)]) { m.matrixAutoUpdate = false; group.add(m); }

  // pins: one small symbol per device, the same size on screen from any height
  for (const [kind, arr] of Object.entries(pinPos)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: pinTexture(WKIND[kind].shape, WKIND[kind].color), size: WKIND[kind].size, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    pts.renderOrder = kind === 'siren' ? 14 : 15; pts.frustumCulled = false;
    group.add(pts);
  }
  // the light on every siren
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(sirenLights, 3));
  const halo = new THREE.Points(haloGeo, new THREE.PointsMaterial({ map: haloTexture(), size: 20, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: 0xffc070 }));
  halo.renderOrder = 13; halo.frustumCulled = false;
  group.add(halo);

  // ring sources for the alarm drill: one distance texture, so that every spot shows the rings of its nearest source
  const xz = (list) => list.map((v) => [v.x, v.y]);
  setAlarmSources(G.SX, G.SZ, xz(sirenXZ), xz(seis), xz(tide));

  // ------------------------------------------------------------------------------------------- walkway lights
  // A strip of lights along every drawn lane. Each point knows how far it is, along the lanes, from the nearest
  // tsunami refuge of its village (a tower or the deck of a raised shelter), so a pulse can run towards it.
  const walkU = { uWalkT: { value: 0 }, uWalkAlarm: { value: 0 }, uWalkCol: { value: new THREE.Color(1, 0.07, 0.05) } };
  let walk = null, walkStats = null;
  function buildWalkways() {
    // LINK: lane points this close belong to lanes that touch or are a step apart (lanes are 4.5 m wide), so a walker
    // can change from one to the other there. CELL is the grain of the search grid and must not be smaller than LINK.
    const STEP = 5, HW = 0.85, LIFT = 0.62, LINK = 6, CELL = 6;
    const pos = [], dist = [], index = [];
    let reached = 0, lost = 0;                            // lane points with and without a refuge to run to
    const perVillage = {};
    for (const v of VIL) {
      const before = [reached, lost];
      const refuges = [...v.towers, ...v.shelters.filter((s) => !s.underground)];
      const X = [], Z = [], lane = [], lanes = [];
      v.lanes.forEach(([x0, z0, x1, z1], li) => {
        const L = Math.hypot(x1 - x0, z1 - z0);
        if (L < 0.5) return;
        const n = Math.max(1, Math.round(L / STEP)), first = X.length;
        for (let k = 0; k <= n; k++) { X.push(x0 + (x1 - x0) * k / n); Z.push(z0 + (z1 - z0) * k / n); lane.push(li); }
        lanes.push([first, n, L / n, (x1 - x0) / L, (z1 - z0) / L]);
      });
      const N = X.length, D = new Float64Array(N).fill(Infinity);
      const cells = new Map(), key = (cx, cz) => cx * 100003 + cz;
      for (let i = 0; i < N; i++) { const k = key(Math.floor(X[i] / CELL), Math.floor(Z[i] / CELL)); let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(i); }
      const heap = new Heap();
      for (const r of refuges) {
        let bi = -1, bd = 1e9;
        for (let i = 0; i < N; i++) { const d = Math.hypot(X[i] - r.x, Z[i] - r.z); if (d < bd) { bd = d; bi = i; } }
        if (bi >= 0 && bd < D[bi]) { D[bi] = bd; heap.push(bd, bi); }
      }
      const relax = (j, d) => { if (d < D[j]) { D[j] = d; heap.push(d, j); } };
      while (heap.size) {
        const [d, i] = heap.pop();
        if (d > D[i]) continue;
        if (i > 0 && lane[i - 1] === lane[i]) relax(i - 1, d + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]));
        if (i + 1 < N && lane[i + 1] === lane[i]) relax(i + 1, d + Math.hypot(X[i] - X[i + 1], Z[i] - Z[i + 1]));
        const cx = Math.floor(X[i] / CELL), cz = Math.floor(Z[i] / CELL);
        for (let ax = -1; ax <= 1; ax++) for (let az = -1; az <= 1; az++) {
          const a = cells.get(key(cx + ax, cz + az));
          if (a) for (const j of a) if (lane[j] !== lane[i]) { const w = Math.hypot(X[i] - X[j], Z[i] - Z[j]); if (w <= LINK) relax(j, d + w); }
        }
      }
      const strip = (xs, zs, ds, dx, dz) => {
        const nx = -dz * HW, nz = dx * HW, base = pos.length / 3;
        for (let k = 0; k < xs.length; k++) { const y = Y(xs[k], zs[k]) + LIFT; pos.push(xs[k] + nx, y, zs[k] + nz, xs[k] - nx, y, zs[k] - nz); dist.push(ds[k], ds[k]); }
        for (let k = 0; k + 1 < xs.length; k++) { const a = base + k * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      };
      for (const [first, n, , dx, dz] of lanes) {
        const xs = [], zs = [], ds = [];
        for (let k = 0; k <= n; k++) { const i = first + k; xs.push(X[i]); zs.push(Z[i]); if (Number.isFinite(D[i])) { ds.push(D[i]); reached++; } else { ds.push(-1 - k * STEP); lost++; } }
        strip(xs, zs, ds, dx, dz);
      }
      // the footpath from the lane up to each tower or raised shelter
      for (const [px, pz, qx, qz] of v.paths) {
        const r = refuges.find((q) => Math.hypot(q.x - px, q.z - pz) < 1.5), L = Math.hypot(px - qx, pz - qz);
        if (!r || L < 1) continue;
        const n = Math.max(1, Math.round(L / STEP)), xs = [], zs = [], ds = [];
        for (let k = 0; k <= n; k++) { xs.push(qx + (px - qx) * k / n); zs.push(qz + (pz - qz) * k / n); ds.push(L * (1 - k / n)); }
        strip(xs, zs, ds, (px - qx) / L, (pz - qz) / L);
      }
      perVillage[v.id] = { with_refuge: reached - before[0], without: lost - before[1] };
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('dist', new THREE.Float32BufferAttribute(dist, 1));
    g.setIndex(index);
    g.computeBoundingSphere();
    const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, walkU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float dist;\nvarying float vDist;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vDist = dist;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWalkT, uWalkAlarm;\nuniform vec3 uWalkCol;\nvarying float vDist;')
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `float wHas = step(0.0, vDist);       // a negative distance: no refuge to run to
          float wF = fract(abs(vDist) / 8.0), wLamp = smoothstep(0.0, 0.12, wF) * (1.0 - smoothstep(0.5, 0.62, wF));
          float wPulse = exp(-fract((vDist + uWalkT * 21.0) / 58.0) * 4.2) * wHas;
          vec4 diffuseColor = vec4(mix(vec3(1.0, 0.9, 0.62), mix(uWalkCol, vec3(1.0, 0.8, 0.6), wPulse * 0.55), uWalkAlarm * wHas), mix(0.5 * wLamp, (0.25 + 0.75 * wPulse) * (0.55 + 0.45 * wLamp), uWalkAlarm * wHas));`);
    };
    m.customProgramCacheKey = () => 'walkway-lights';
    walk = new THREE.Mesh(g, nearer(m, 0.997));
    walk.matrixAutoUpdate = false; walk.renderOrder = 4;
    group.add(walk);
    walkStats = { points: reached + lost, with_refuge: reached, without: lost, villages: perVillage };
  }

  // ------------------------------------------------------------------------------------------------ alarm drill
  // The timeline is the plan's (own estimate): [seconds after the rupture, what happens]. The drill plays it
  // faster than real time; WALL gives the second of the drill at which each line is reached.
  const TL = W.timeline, WALL = TL.map((_, i) => [0, 2.4, 4.6, 7.0, 11.5, 16, 24][i] ?? i * 3.8);
  const find = (re, fallback) => { const i = TL.findIndex(([, text]) => re.test(text)); return i < 0 ? fallback : i; };
  const iP = find(/P wave/i, 1), iQ = find(/quake tone/i, 2), iW = find(/tsunami wail/i, 3), iG = find(/tide gauge/i, 5);
  const drill = { playing: false, wall: 0, clock: 0, step: -1, hold: 6, timeline: TL };
  const st = { on: false, mode: 'idle', ring: 0, seis: -1, tide: -1, t: 0 };       // seconds since rings, seismic and tide pulses began (-1 = off)
  function drillState(w) {
    drill.wall = w;
    let i = 0;
    while (i + 1 < TL.length && w >= WALL[i + 1]) i++;
    drill.step = i;
    drill.clock = i + 1 < TL.length ? TL[i][0] + (TL[i + 1][0] - TL[i][0]) * (w - WALL[i]) / (WALL[i + 1] - WALL[i]) : TL[i][0];
    st.seis = w >= WALL[iP] ? w - WALL[iP] : -1;
    st.tide = w >= WALL[iG] ? w - WALL[iG] : -1;
    if (w >= WALL[iW]) { if (st.mode !== 'wail') st.mode = 'wail'; st.ring = w - WALL[iW]; }
    else if (w >= WALL[iQ]) { if (st.mode !== 'quake') st.mode = 'quake'; st.ring = w - WALL[iQ]; }
    else { st.mode = 'idle'; st.ring = 0; }
  }
  drill.start = () => { drill.playing = true; drillState(0); if (app.onDrill) app.onDrill(); };
  drill.stop = () => { if (!drill.playing && st.mode === 'idle') return; drill.playing = false; drill.step = -1; st.mode = 'idle'; st.seis = st.tide = -1; st.ring = 0; apply(0); if (app.onDrill) app.onDrill(); };
  drill.seek = (w) => { drill.playing = false; drillState(w); apply(0); if (app.onDrill) app.onDrill(); };       // one still frame of the drill
  // used by the fly-through: the alarm as it is `since` seconds after the tsunami wail began
  const alarm = (on, since = 0) => { if (on) { st.mode = 'wail'; st.ring = since; st.seis = since + 3; st.tide = since; } else { st.mode = 'idle'; st.seis = st.tide = -1; st.ring = 0; } apply(0); };

  const WHITE = new THREE.Color(1, 1, 1), RED = new THREE.Color(1, 0.1, 0.08), IDLE = new THREE.Color(1, 0.72, 0.38);
  function apply(dt) {
    st.t += dt;
    const live = st.on, wail = live && st.mode === 'wail', quake = live && st.mode === 'quake';
    ALARM.uAlarm.value.set(wail ? 1 : quake ? 0.75 : 0, live && st.seis >= 0 ? 1 : 0, live && st.tide >= 0 ? 1 : 0);
    ALARM.uAlarmT.value.set(st.ring, Math.max(st.seis, 0), Math.max(st.tide, 0));
    ALARM.uRingCol.value.copy(quake ? WHITE : RED);
    const high = Math.min(1, Math.max(0, (app.camera.position.y - 1200) / 10000));
    ALARM.uAlarmWide.value = high * high * (3 - 2 * high);
    walkU.uWalkAlarm.value = wail ? 1 : 0;
    walkU.uWalkT.value = st.t;
    // lights: steady and dim when idle; three rapid white flashes for the quake tone; red flashing for the tsunami
    const beep = (st.ring % 1.1) < 0.66 && ((st.ring % 1.1) % 0.22) < 0.12;
    const k = wail ? 0.25 + 0.75 * (Math.sin(st.ring * 12.566) > -0.2 ? 1 : 0) : quake ? (beep ? 1 : 0.12) : 0.42;
    halo.material.color.copy(wail ? RED : quake ? WHITE : IDLE).multiplyScalar(k);
    halo.material.size = wail || quake ? 38 : 20;
  }
  function update(dt) {
    if (!st.on) return;
    if (drill.playing) {
      const before = drill.step;
      drillState(drill.wall + dt);
      if (drill.step !== before && app.onDrill) app.onDrill();
      if (drill.wall > WALL[WALL.length - 1] + drill.hold) { drill.stop(); return; }
    } else if (st.mode !== 'idle') { st.ring += dt; if (st.seis >= 0) st.seis += dt; if (st.tide >= 0) st.tide += dt; }
    apply(dt);
  }
  function setOn(on) {
    if (on === st.on) return;
    st.on = on; group.visible = on;
    if (on && !walk) buildWalkways();
    if (!on) { drill.playing = false; drill.step = -1; st.mode = 'idle'; st.seis = st.tide = -1; if (app.onDrill) app.onDrill(); }
    apply(0);
  }
  return { group, picks, labels, byHost, setOn, update, drill, alarm, get on() { return st.on; }, get mode() { return st.mode; }, get walkStats() { return walkStats; }, counts: W.counts };
}
