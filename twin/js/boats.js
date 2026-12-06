// Electric bancas and solar docks: the redesign's boats and the four docks that charge them.
// Nothing here is a PangeAI output except the check of the dock sites. Every number is read from twin/data/bancas.json,
// which analysis/twin/s08_bancas.py packs from the plan's data/siargao/electric_bancas_v1.json (sized by
// analysis/size_bancas.py). Illustration, made only for the drawing: the shape of the boats, the pier length and its
// exact spot, the pontoon, how many moored boats are drawn, the lanes and speed of the moving boats, the ferry route.
import * as THREE from 'three';
import { G, Yland } from './geo.js';
import { Builder, rgb } from './geom.js';

const C = {
  wood: rgb('#9a7b55'), deck: rgb('#b89a6e'), pile: rgb('#5d6a72'), steel: rgb('#8a949c'), white: rgb('#f3f1ea'), blue: rgb('#2f7fc1'),
  pv: rgb('#16284c'), pv2: rgb('#24407a'), hull: rgb('#f6f4ee'), hullBlue: rgb('#1f6fb2'), out: rgb('#d9cfb8'), dark: rgb('#2a333a'),
  pontoon: rgb('#c9c4b8'), glass: rgb('#5f8fae'), yellow: rgb('#f2c230'),
};
const BASE = new URL('../data/', import.meta.url).href;

// a banca pointing along +x: white hull with a blue stripe, a small solar roof, two bamboo outriggers, the electric outboard
function bancaGeometry() {
  const b = new Builder();
  b.box(-0.6, -0.35, 0, 7.2, 0.55, 1.3, C.hullBlue, 0, C.hull);
  b.box(3.6, -0.2, 0, 1.6, 0.6, 0.8, C.hullBlue, 0, C.hull);
  b.box(4.6, 0.0, 0, 0.6, 0.65, 0.35, C.hull);
  for (const px of [-2.4, 0.4]) for (const pz of [-0.5, 0.5]) b.cyl(px, 0.5, pz, 0.05, 1.6, C.steel, 4);
  b.box(-1.0, 1.6, 0, 3.4, 1.7, 1.5, C.pv, 0, C.pv2);
  for (const sz of [-2.7, 2.7]) b.box(-0.4, -0.05, sz, 8.4, 0.2, 0.22, C.out);
  for (const px of [-2.8, 1.8]) b.box(px, 0.45, 0, 0.18, 0.6, 5.6, C.out);
  b.box(-4.5, 0.2, 0, 0.45, 1.1, 0.4, C.dark);
  return b.build();
}

// an electric ferry pointing along +x: catamaran hulls, a passenger cabin and a solar roof
function ferryGeometry() {
  const b = new Builder();
  for (const z of [-3.2, 3.2]) b.box(0, -0.6, z, 24, 1.1, 1.9, C.hullBlue, 0, C.hull);
  b.box(0, 1.1, 0, 21, 1.5, 8.4, C.hull);
  b.box(-0.5, 1.5, 0, 14, 3.9, 7.4, C.glass, 0, C.white);
  b.box(-0.5, 3.9, 0, 16.5, 4.15, 8.4, C.pv, 0, C.pv2);
  b.box(7.2, 1.5, 0, 2.6, 4.6, 3.4, C.white);
  return b.build();
}

export async function buildBoats(app) {
  const res = await fetch(BASE + 'bancas.json');
  if (!res.ok) throw new Error(`bancas.json: ${res.status}`);
  const D = await res.json(), T = app.data.twin;
  for (const row of D.call_log) if (!T.call_log.some((c) => c.call_id === row.call_id)) T.call_log.push(row);   // receipts drawer

  const group = new THREE.Group(), picks = [], labels = [];
  group.visible = false;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const b = new Builder(), EX = G.EX;
  const moored = [];                       // [x, z, rot, kind]
  const lanes = [];

  for (const d of D.docks) {
    const [sx, sz] = d.shore, [hx, hz] = d.head, rot = d.rot, c = Math.cos(rot), s = Math.sin(rot);
    const at = (lx, lz) => [sx + lx * c - lz * s, sz + lx * s + lz * c];
    const deckY = 2.2 * EX, L = d.pier_m + 30;
    // pier on piles, from 30 m inland of the shore to the pier head
    const [pcx, pcz] = at(d.pier_m / 2 - 15, 0);
    b.box(pcx, deckY - 0.5, pcz, L, deckY, 4, C.wood, rot, C.deck);
    for (let t = -12; t <= d.pier_m; t += 12) for (const o of [-1.7, 1.7]) { const [x, z] = at(t, o); b.cyl(x, -3, z, 0.25, deckY - 0.5, C.pile, 5); }
    // floating pontoon across the pier head, where the boats tie up and charge
    const [qx, qz] = at(d.pier_m + 5, 0);
    b.box(qx, 0.1, qz, 12, 1.0 * EX, 54, C.pontoon, rot);
    // solar canopy over the pier and the water beside it: area from the plan, shape for the drawing
    const area = d.canopy_m2, cl = Math.min(d.pier_m + 20, Math.sqrt(area * 3)), cw = area / cl, cy = 7.5 * EX, off = cw / 2 - 2;
    for (let t = 0; t <= cl + 0.1; t += Math.max(10, cl / 8)) for (const o of [-cw / 2, cw / 2]) { const [x, z] = at(d.pier_m - cl + t, off + o); b.cyl(x, -3, z, 0.22, cy, C.steel, 5); }
    const [kx, kz] = at(d.pier_m - cl / 2, off);
    b.box(kx, cy, kz, cl, cy + 0.35, cw, C.steel, rot, C.pv);
    for (let t = 6; t < cl - 3; t += 12) { const [x, z] = at(d.pier_m - cl + t, off); b.box(x, cy + 0.36, z, 0.3, cy + 0.4, cw - 1, C.pv2, rot); }
    // battery room on piles behind the shore, floor above the design wave height
    const [rx, rz] = at(-45, 18), g = Yland(rx, rz), floor = Math.max(D.design.battery_floor_m, g / EX + 2.5) * EX;
    for (const [ox, oz] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) { const [x, z] = at(-45 + ox, 18 + oz); b.cyl(x, g - 1, z, 0.45, floor, C.pile, 6); }
    b.box(rx, floor, rz, 13, floor + 3.4 * EX, 9, C.white, rot, C.pv);
    b.box(rx, floor + 0.6 * EX, rz, 13.2, floor + 1.0 * EX, 9.2, C.yellow, rot);
    // moored boats along the pontoon and the pier (how many are drawn is illustration)
    const drawn = Math.min(d.bancas, 20);
    for (let i = 0; i < drawn; i++) {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), onPontoon = k < 4;
      const [x, z] = onPontoon ? at(d.pier_m + 11 + (k % 2) * 0, side * (8 + k * 6)) : at(d.pier_m - 14 - (k - 4) * 7, side * 6.5);
      moored.push([x, z, onPontoon ? rot : rot + Math.PI / 2 * side, 'banca']);
    }
    for (let i = 0; i < Math.min(d.ferries, 3); i++) { const [x, z] = at(d.pier_m - 25 - i * 30, -9); moored.push([x, z, rot, 'ferry']); }
    lanes.push({ a: [hx, hz], b: d.lane_end, n: 2 });
    picks.push({ kind: 'dock', id: d.id, x: kx, z: kz, y: 0, h: cy + 6, r: Math.max(30, cl / 2), data: d });
    labels.push({ kind: 'boat', id: d.id, text: `${d.name} solar dock`, sub: `${d.bancas} e-bancas${d.ferries ? `, ${d.ferries} e-ferries` : ''}`, x: kx, y: cy + 30, z: kz });
  }
  const docks = new THREE.Mesh(b.build(), mat);
  docks.matrixAutoUpdate = false;
  group.add(docks);

  // the on-screen ferry route and where it leaves the scene, towards Surigao City
  const R = D.route, pts = [];
  for (let i = 0; i < R.length - 1; i++) { const [ax, az] = R[i], [bx, bz] = R[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 40); for (let k = 0; k < n; k++) pts.push(new THREE.Vector3(ax + (bx - ax) * k / n, 0.8, az + (bz - az) * k / n)); }
  pts.push(new THREE.Vector3(R[R.length - 1][0], 0.8, R[R.length - 1][1]));
  const routeLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x7dd3fc, dashSize: 60, gapSize: 40, transparent: true, opacity: 0.9 }));
  routeLine.computeLineDistances();
  group.add(routeLine);
  const [ex, ez] = R[R.length - 1];
  picks.push({ kind: 'ferry', id: 'e-ferry', x: ex, z: ez, y: 0, h: 20, r: 60, data: D.ferry });
  labels.push({ kind: 'boat', id: 'e-ferry', text: `E-ferry to ${D.route_to}`, sub: `${D.inputs.route_km} km, about ${D.ferry.crossing_h} h`, x: ex, y: 60, z: ez - 200 });

  // boats: moored ones are fixed, a few bancas shuttle along short lanes and one ferry sails the route
  const bg = bancaGeometry(), fg = ferryGeometry(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const place = (mesh, i, x, z, r, bob = 0) => { q.setFromAxisAngle(up, -r); v.set(x, bob, z); m4.compose(v, q, one); mesh.setMatrixAt(i, m4); };
  const mb = moored.filter((m) => m[3] === 'banca'), mf = moored.filter((m) => m[3] === 'ferry');
  const bancas = new THREE.InstancedMesh(bg, mat, mb.length);
  mb.forEach((m, i) => place(bancas, i, m[0], m[1], m[2]));
  const ferriesMoored = new THREE.InstancedMesh(fg, mat, Math.max(mf.length, 1));
  mf.forEach((m, i) => place(ferriesMoored, i, m[0], m[1], m[2]));
  ferriesMoored.count = mf.length;
  const moving = lanes.reduce((n, l) => n + l.n, 0), runners = new THREE.InstancedMesh(bg, mat, moving);
  const ferry = new THREE.Mesh(fg, mat);
  for (const m of [bancas, ferriesMoored, runners]) { m.frustumCulled = false; group.add(m); }
  group.add(ferry);

  // a point and heading at distance s along a polyline that is run out and back (ping-pong)
  const seg = (P) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return L; };
  const RL = seg(R), RT = RL[RL.length - 1];
  function walk(P, L, s) {
    const tot = L[L.length - 1], back = Math.floor(s / tot) % 2 === 1, u = s % tot, w = back ? tot - u : u;
    let i = 1; while (i < L.length - 1 && L[i] < w) i++;
    const f = (w - L[i - 1]) / (L[i] - L[i - 1] || 1), [ax, az] = P[i - 1], [bx, bz] = P[i];
    return [ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(bz - az, bx - ax) + (back ? Math.PI : 0)];
  }
  const st = { on: false, t: 0 };
  function update(dt) {
    if (!st.on) return;
    st.t += dt;
    let k = 0;
    for (const l of lanes) {
      const P = [l.a, l.b], L = seg(P);
      for (let j = 0; j < l.n; j++) { const [x, z, r] = walk(P, L, st.t * 7 + j * L[1] * 0.9 + 37 * k); place(runners, k++, x, z, r, Math.sin(st.t * 1.7 + k) * 0.12); }
    }
    runners.instanceMatrix.needsUpdate = true;
    const [x, z, r] = walk(R, RL, (st.t * 22) % (2 * RT));
    q.setFromAxisAngle(up, -r); ferry.position.set(x, Math.sin(st.t * 1.1) * 0.15, z); ferry.quaternion.copy(q);
  }
  function setOn(on) { st.on = on; group.visible = on; }

  // ---------------------------------------------------------------------------------------------- legend and cards
  const DOC = D.doc, METHOD = D.method;
  const srcLink = (H, k) => H.outside(D.sources[k].label, D.sources[k].url);
  function legend(H) {
    const t = D.totals;
    return `<div class="lg"><b>Electric bancas and solar docks</b><p>${D.docks.length} solar docks charge ${D.banca.count} e-bancas and ${D.ferry.count} e-ferries: ${H.num(t.charge_kwh_day)} kWh a day from ${H.num(t.solar_kwp)} kWp of solar ${H.own(METHOD, 'own estimate')}. Dock sites checked with PangeAI ${H.chips(D.receipts.dock_sites)}. Boats, piers and routes are drawn ${H.DRAW}</p>
      <div class="btns"><button class="btn" data-act="boatcard">How it works</button></div></div>`;
  }
  function card(p, H) {
    const F = D.ferry, B = D.banca, I = D.inputs, t = D.totals, OWN = H.own(DOC, 'own design'), EST = H.own(METHOD, 'own estimate'), SITE = H.chips(D.receipts.dock_sites);
    if (p.kind === 'ferry') return {
      kicker: 'Electric bancas and solar docks', title: 'Mainland e-ferry', sub: `Dapa port to ${D.route_to}, ${I.route_km} km`,
      rows: [
        { k: 'Fleet', v: `${F.count} e-ferries, one for each of today's ${I.departures_per_day} daily departures; each sails one round trip a day`, src: `${OWN} ${srcLink(H, 'departures')}` },
        { k: 'Seats', v: `${F.seats} each, ${H.num(F.seats_per_day_each_way)} a day in each direction`, src: srcLink(H, 'dalaray') },
        { k: 'Based on', v: `M/B Dalaray: ${I.dalaray.battery_kwh} kWh battery, ${I.dalaray.motors_kw} kW of motors, ${I.dalaray.cruise_kn} knots, over ${I.dalaray.range_km} km`, src: srcLink(H, 'dalaray') },
        { k: 'Crossing', v: `About ${F.crossing_h} h at ${F.speed_kmh} km/h. Today: ${I.today_crossing_h[0]} to ${I.today_crossing_h[1]} h`, src: `${EST} ${srcLink(H, 'route')}` },
        { k: 'Energy', v: `At most ${F.kwh_per_km_upper} kWh per km, ${H.num(F.crossing_kwh)} kWh per crossing`, src: EST },
        { k: 'Battery', v: `${H.num(F.battery_kwh)} kWh: a round trip plus ${Math.round((D.design.reserve - 1) * 100)}% reserve, ${F.battery_vs_dalaray} times Dalaray's`, src: EST },
        { k: 'Charging', v: `${H.num(F.fleet_kwh_day)} kWh a day, all at the Dapa dock, so nothing is built in ${D.route_to}`, src: EST },
      ],
      notes: [`!An electric ferry of the size built in the Philippines today is about twice as slow as today's crossing and needs a much bigger battery, which adds weight. The energy per km is an upper bound and the sizing is a planning estimate. The plan keeps one fast fuel craft for medical and emergency runs.`,
        `The drawn route only shows the way out of the scene ${H.DRAW}. ${D.not_pangeai}`],
    };
    if (p.kind === 'dock') {
      const d = p.data, yn = (b) => (b ? '<span class="warn">inside</span>' : '<span class="ok">outside</span>');
      return {
        kicker: 'Electric bancas and solar docks', title: `${d.id} ${d.name} solar dock`, sub: `${d.role.charAt(0).toUpperCase()}${d.role.slice(1)}.`,
        lead: '<div class="btns"><button class="btn" data-act="boatcard">All docks and boats</button></div>',
        rows: [
          { k: 'Boats', v: `${d.bancas} e-banca berths${d.ferries ? ` and ${d.ferries} e-ferries` : ''}`, src: OWN },
          { k: 'Charging', v: `${H.num(d.charge_kwh_day)} kWh a day`, src: EST },
          { k: 'Solar canopy', v: `${H.num(d.solar_kwp)} kWp on about ${H.num(d.canopy_m2)} m² over the pier and pontoon`, src: EST },
          { k: 'Sun here', v: `${d.pvout} kWh per kWp per day`, src: SITE },
          { k: 'Battery room', v: `${H.num(d.battery_kwh)} kWh, one day of charging, so boats charge at night. On piles, floor above ${D.design.battery_floor_m} m (the Mw 8.5 wave in the tsunami note)`, src: H.own('data/siargao/tsunami_v1.md', 'tsunami note') },
          { head: 'PangeAI check of the site', src: SITE },
          { k: 'Elevation', v: `${d.elev_m} m, ${d.cover}` },
          { k: 'Coastal flood', v: yn(d.coastal_flood) },
          { k: 'Wildfire', v: yn(d.wildfire) },
          { k: 'Liquefaction', v: d.liquefaction === 'no data' ? '<span class="muted">no data</span>' : '<span class="warn">in zone</span>' },
          { k: 'Protected area', v: '<span class="warn">inside</span>' },
        ],
        notes: ['!Inside a protected area, so the dock reuses the town\'s existing pier line: floating pontoon on piles, no dredging, no sea wall, no mangrove cut. Nobody sleeps here; on a warning people go to the day-use refuge tower or inland, and on a typhoon warning the bancas are lifted out onto racks.',
          `The dock point is the master plan's approximate town point; the exact pier spot is still to be confirmed. Pier, pontoon, canopy shape and the boats are drawn ${H.DRAW}`],
      };
    }
    return {
      kicker: 'Redesign', title: 'Electric bancas and solar docks', sub: `${D.ferry.count} e-ferries and ${B.count} e-bancas, charged by ${D.docks.length} solar docks.`,
      rows: [
        { k: 'Charging', v: `${H.num(t.charge_kwh_day)} kWh a day, about ${t.share_of_village_demand_pct}% of the villages' ${t.village_demand_mwh_day} MWh`, src: EST },
        { k: 'Solar and battery', v: `${H.num(t.solar_kwp)} kWp on ${H.num(t.canopy_m2)} m² of dock canopy, ${H.num(t.battery_kwh)} kWh of batteries, separate from the village grids`, src: EST },
        { k: 'Village e-banca', v: `${B.motor_kw} kW outboard, like a ${B.petrol_hp_equivalent} hp petrol one; ${B.kwh_per_km} kWh per km, ${B.day_kwh} kWh for a ${D.design.fishing_km_per_day} km day, ${B.battery_kwh} kWh battery`, src: `${EST} ${srcLink(H, 'torqeedo')}` },
        { k: 'Fishing day', v: `Fishers usually spend ${I.fishing_hours_at_sea} hours at sea; most of it is fishing, not motoring`, src: srcLink(H, 'hours') },
        { k: 'Mainland e-ferry', v: `${F.count} boats, ${F.seats} seats, ${F.crossing_h} h crossing, ${H.num(F.battery_kwh)} kWh battery. <a href="#" data-pick="e-ferry">Details</a>`, src: EST },
        { head: 'The docks', src: SITE },
        ...D.docks.map((d) => ({ k: `<a href="#" data-pick="${d.id}">${d.id} ${d.name}</a>`, v: `${d.bancas} e-bancas${d.ferries ? `, ${d.ferries} e-ferries` : ''}; ${H.num(d.solar_kwp)} kWp, ${H.num(d.battery_kwh)} kWh` })),
      ],
      notes: [`!${B.count} berths is a design number, not a count of today's boats: Siargao's registered boat numbers were not found online and should be set with the fisherfolk associations. Fuel saved is not quantified, because no sourced figure for a Siargao banca's daily petrol use was found.`,
        `${D.not_pangeai} Method: ${H.own(DOC, 'electric_bancas_v1.md')}. ${D.drawing}`],
    };
  }

  return { group, picks, labels, update, setOn, legend, card, get on() { return st.on; } };
}
