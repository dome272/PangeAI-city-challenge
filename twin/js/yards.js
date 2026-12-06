// Building yards of the redesign (data/siargao/building_yards_v1.md): one bamboo-and-coconut workshop yard inside every
// village, and bamboo groves on old settlement land nearby. Grassland groves (stage 2) are an option, shown only when
// their map layer is on. Where yards and groves are, and every number on the card, are the plan's
// (analysis/building_yards_v1.py, checked with PangeAI read_sites); sheds, tanks, beds and clumps are drawn.
import * as THREE from 'three';
import { G, Y } from './geo.js';
import { Builder, rgb, nearer } from './geom.js';

const C = {
  pad: rgb('#b9a98a'), post: rgb('#5b5f66'), roof: rgb('#9aa3a8'), roof2: rgb('#c9ced6'), culm: rgb('#d9c27a'), culm2: rgb('#b9a24f'),
  tank: rgb('#c7ccd1'), water: rgb('#3f7fa6'), log: rgb('#7a5636'), board: rgb('#b0835a'), bed: rgb('#6b4f35'), leaf: rgb('#4f9a3a'),
  wall: rgb('#e4e0d6'), stalk: rgb('#9fb04a'), crown: [rgb('#5f9e3a'), rgb('#4f8f34'), rgb('#6fae44')],
  ground1: [rgb('#8fb85a'), rgb('#7fa84e')], ground2: [rgb('#d6d08a'), rgb('#c8c27a')],
};

export async function buildYards(app, villages) {
  const res = await fetch(new URL('../data/yards.json', import.meta.url));
  const D = await res.json();
  const group = new THREE.Group(), option = new THREE.Group();
  group.name = 'yards'; option.name = 'groves stage 2 (option)';
  group.add(option);
  const picks = [], labels = [], EX = G.EX;

  // the call-log rows this layer shows, so its chips find their row under Receipts
  const have = new Set(app.data.twin.call_log.map((c) => c.call_id));
  for (const row of D.call_log) if (!have.has(row.call_id)) app.data.twin.call_log.push(row);

  // ---- bamboo groves: a tinted 20 m square on the ground and one drawn clump per square
  const ground = { 1: [[], []], 2: [[], []] }, clumps = { 1: new Builder(), 2: new Builder() }, h = D.cell_m / 2;
  for (let i = 0; i < D.cells.length; i += 3) {
    const x = D.cells[i], z = D.cells[i + 1], s = D.cells[i + 2], [fp, fc] = ground[s], col = (s === 1 ? C.ground1 : C.ground2)[(i / 3) & 1];
    const a = [x - h, Y(x - h, z - h) + 0.6, z - h], b = [x + h, Y(x + h, z - h) + 0.6, z - h], c = [x + h, Y(x + h, z + h) + 0.6, z + h], d = [x - h, Y(x - h, z + h) + 0.6, z + h];
    fp.push(...a, ...c, ...b, ...a, ...d, ...c);
    for (let n = 0; n < 6; n++) fc.push(...col);
    // a clump: a few culms and a feathery crown; jittered so the rows do not look planted on a grid
    const j = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453, r1 = j - Math.floor(j), r2 = (j * 7.13) - Math.floor(j * 7.13);
    const cx = x + (r1 - 0.5) * 8, cz = z + (r2 - 0.5) * 8, gy = Y(cx, cz), H = (11 + 5 * r1) * EX, B = clumps[s];
    B.base = gy - 0.5;
    for (let k = 0; k < 4; k++) { const a2 = k * 1.7 + r2 * 6; B.box(cx + Math.cos(a2) * 0.9, gy - 0.5, cz + Math.sin(a2) * 0.9, 0.22, gy + H * (0.82 + 0.06 * k), 0.22, C.stalk); }
    B.cyl(cx, gy + H * 0.45, cz, 2.6 + 1.2 * r2, gy + H, C.crown[(i / 3) % 3], 6, C.crown[((i / 3) + 1) % 3]);
    if (s === 1) app.mark(cx, cz, 3.5);                   // keep the replanted forest off the groves
  }
  for (const s of [1, 2]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(ground[s][0], 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(ground[s][1], 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, nearer(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: s === 1 ? 0.55 : 0.7, polygonOffset: true, polygonOffsetFactor: -2 }), 0.9994));
    m.matrixAutoUpdate = false; m.renderOrder = 2;
    const cm = new THREE.Mesh(clumps[s].build(), villages.material);
    cm.matrixAutoUpdate = false;
    (s === 1 ? group : option).add(m, cm);
  }

  // ---- the workshop yards
  const b = new Builder();
  for (const y of D.yards) {
    const c = Math.cos(y.rot), s = Math.sin(y.rot), L = (lx, lz) => [y.x + lx * c - lz * s, y.z + lx * s + lz * c];
    const hw = y.w / 2, hd = y.d / 2;
    // a levelled pad: cut and fill to the highest ground under the yard, so nothing sinks into the slope
    let yb = Infinity, ytop = -Infinity;
    for (let i = 0; i <= 6; i++) for (let k = 0; k <= 4; k++) { const g = Y(...L(-hw + i * y.w / 6, -hd + k * y.d / 4)); yb = Math.min(yb, g); ytop = Math.max(ytop, g); }
    const y0 = ytop + 0.3;
    b.base = yb - 0.5;
    // levelled yard pad
    const pad = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => L(lx, lz));
    b.prism(pad, yb - 1.5, y0, C.pad, C.pad);
    const box = (lx, lz, sx, h0, h1, sz, col, top) => { const [px, pz] = L(lx, lz); b.box(px, y0 + h0 * EX, pz, sx, y0 + h1 * EX, sz, col, y.rot, top || col); };
    const roof = (lx, lz, sx, sz, h0, h1, col) => { const [px, pz] = L(lx, lz); b.ramp(px, pz, sx, sz, y0 + h0 * EX, y0 + h1 * EX, 0.15, col, y.rot + Math.PI / 2); };
    // drying shed: open sides, long roof, racks of culms underneath
    for (const fx of [-18, -6, 6, 18]) for (const fz of [-21, -13]) box(fx, fz, 0.3, 0, 4.6, 0.3, C.post);
    roof(0, -17, 9.5, 40, 4.4, 5.4, C.roof);
    for (let r = 0; r < 6; r++) box(0, -20 + r * 1.3, 36, 0.4, 0.4 + r * 0.05 + 0.25, 0.9, r % 2 ? C.culm : C.culm2);
    for (let r = 0; r < 6; r++) box(0, -20 + r * 1.3, 36, 1.4, 1.65, 0.9, r % 2 ? C.culm2 : C.culm);
    // borate soaking tanks
    for (let k = 0; k < 3; k++) box(14, -5.4 + k * 3.4, 14, 0, 1.1, 2.4, C.tank, C.water);
    // saw shed with coconut logs and boards
    for (const fx of [-30, -18]) for (const fz of [2, 12]) box(fx, fz, 0.3, 0, 4.2, 0.3, C.post);
    roof(-24, 7, 11, 13, 4.0, 4.8, C.roof2);
    for (let k = 0; k < 5; k++) { const [px, pz] = L(-24, 16 + k * 0.7 - 1.4); b.cyl(px, y0 + (k % 2) * 0.6, pz, 0.35, y0 + (k % 2) * 0.6 + 0.6, C.log, 6); }
    for (let k = 0; k < 5; k++) box(-24, 4 + k * 1.1, 8, 0.1, 0.9, 0.8, C.board);
    // nursery beds of bamboo offsets
    for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) box(10 + q * 12, 8 + r * 4, 9, 0, 0.5, 1.4, C.bed, C.leaf);
    // store and training room
    box(-28, -6, 10, 0, 3.4, 7, C.wall);
    roof(-28, -6, 8, 11, 3.4, 4.2, C.roof2);
    app.mark(y.x, y.z, Math.hypot(hw, hd));
    picks.push({ kind: 'yard', id: y.id, x: y.x, z: y.z, y: yb, h: 8, r: Math.hypot(hw, hd) * 0.7, data: y });
    labels.push({ kind: 'yard', id: y.id, text: `Building yard ${y.village}`, sub: 'bamboo and coconut', x: y.x, y: y0 + 14, z: y.z });
  }
  const mesh = new THREE.Mesh(b.build(), villages.material);
  mesh.matrixAutoUpdate = false;
  group.add(mesh);
  option.visible = false;

  // the info card for one yard; the helpers come from ui.js so the chips look the same everywhere
  const DOC = 'data/siargao/building_yards_v1.md', S = D.sources, CO = D.coconut_per_yard;
  function show(p, { card, chips, own, outside, DRAW, num }) {
    const v = p.data, OWN = own(DOC, 'own estimate'), RULE = own(DOC, 'own rule');
    const BUNDI = outside('Bundi et al. 2024', 'https://doi.org/10.3390/su16020498');
    const ACIAR = outside('ACIAR PR129', 'https://www.aciar.gov.au/sites/default/files/legacy/node/10532/pr129_pdf_58021.pdf');
    const FAO = outside('FAO W7731E', 'https://www.fao.org/4/w7731e/w7731e03.htm');
    const ODETTE = outside('Rappler 2021', 'https://rappler.com/?p=1539206');
    card({
      kicker: `Building yard · ${v.village}`, title: `Bamboo and coconut yard ${v.village}`,
      sub: 'Nursery, borate soaking tanks, drying sheds and a saw shed, inside the village',
      rows: [
        { k: 'Yard', v: `${num(v.w)} m × ${num(v.d)} m, ${num(v.hub_m)} m from the village hub`, src: RULE },
        { k: 'Zones at the yard', v: '<span class="ok">outside</span> landslide, wildfire, coastal and river flood', src: chips(v.check) },
        { k: 'Ground', v: `about ${num(v.ground_m)} m above sea`, src: chips(v.check) },
        { head: 'Bamboo groves on old settlement land', src: `${OWN} ${chips('57c7b1a4a9f46a7e')} ${chips(D.checks.groves)}` },
        { k: 'Grove land', v: `${num(v.stage1_ha, 1)} ha, ${num(v.stage1_wildfire_ha, 1)} ha of it in the wildfire zone` },
        { k: 'Clumps to plant', v: num(v.stage1_clumps), src: ACIAR },
        { k: 'Culms a year', v: `${num(v.stage1_culms_yr_low)} to ${num(v.stage1_culms_yr_high)}, from year ${S.aciar_first_harvest_yr}`, src: `${BUNDI} ${ACIAR}` },
        { k: 'Homes a year from it', v: `about ${num(v.stage1_homes_yr)} of the village's ${num(v.homes)}`, src: `${BUNDI} ${OWN}` },
        { head: 'Option, not in the plan: groves on grassland', src: chips(D.checks.groves) },
        { k: 'More grove land', v: `${num(v.stage2_ha, 1)} ha, homes a year +${num(v.stage2_homes_yr)}` },
        { head: 'Coconut wood, salvage only', src: FAO },
        { k: 'Saw kit capacity', v: `${num(CO.palms_yr)} palms, ${num(CO.lumber_m3_yr)} m³ of lumber a year`, src: `${FAO} ${OWN}` },
      ],
      notes: [
        `!Local bamboo cannot build the first rebuild: the whole island's groves grow enough for about ${num(D.total.stage1_homes_yr)} homes a year (${num(D.total.stage1_homes_yr + D.total.stage2_homes_yr)} with the grassland option) against ${num(D.total.homes)} homes. That bamboo is bought in; the yards treat, cut and repair it.`,
        `Only typhoon-felled and senile palms (60 years and older) are sawn. Odette felled 5.7 million coconut trees in Caraga in 2021. ${ODETTE}`,
        `How many palms Siargao can spare is not known. One home is taken to need as much bamboo as one CBF building in Bundi et al. (our assumption).`,
        `Sheds, tanks, beds, logs and the clumps in the groves are drawn ${DRAW}.`,
      ],
    });
  }

  return { group, picks, labels, show, D, setOption: (on) => { option.visible = on; } };
}
