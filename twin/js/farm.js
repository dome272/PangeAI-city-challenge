// Farms of the redesign (data/siargao/farms_v1.md): the farm land next to each village and one raised farm mound per
// village, after the Bangladesh "killa", with an open barn under a solar roof, a water tank and raised seed beds on top.
// Positions, heights and top sizes are the plan's (analysis/farms_v1.py); the look of barn, beds and animals is drawn.
import * as THREE from 'three';
import { G, Y } from './geo.js';
import { Builder, rgb, nearer, buildingMaterial } from './geom.js';

const C = {
  crop: [rgb('#b7c25a'), rgb('#8fa83e')], pasture: [rgb('#a3d174'), rgb('#a3d174')], upland: [rgb('#c9c06a'), rgb('#c9c06a')],
  earth: rgb('#8a7a4e'), grassTop: rgb('#7fae4f'), side: rgb('#6f9a45'), ramp: rgb('#a08c5e'), straw: rgb('#d8c37a'),
  post: rgb('#5b5f66'), panel: rgb('#1f3a6b'), frame: rgb('#c9ced6'), tank: rgb('#e6e8ea'), bed: rgb('#6b4f35'),
  leaf: rgb('#3f8f3a'), goat: [rgb('#f2efe8'), rgb('#7a5a3c'), rgb('#3b3330')],
};
const SLOPE = 2;            // side slope of the mound, 1 up : 2 across (drawn)

export async function buildFarms(app, villages) {
  const res = await fetch(new URL('../data/farms.json', import.meta.url));
  const F = await res.json();
  const group = new THREE.Group();
  group.name = 'farms';
  const picks = [], labels = [], EX = G.EX;

  // the call-log rows this layer shows, so its chips find their row under Receipts
  const have = new Set(app.data.twin.call_log.map((c) => c.call_id));
  for (const row of F.call_log) if (!have.has(row.call_id)) app.data.twin.call_log.push(row);

  // farm land: 20 m squares draped on the ground, rows of crops striped across them
  const fp = [], fc = [], h = F.cell_m / 2, cells = F.cells;
  for (let i = 0; i < cells.length; i += 3) {
    const x = cells[i], z = cells[i + 1], k = cells[i + 2], pal = k === 0 ? C.crop : k === 1 ? C.pasture : C.upland;
    const strips = k === 0 ? 4 : 1, w = F.cell_m / strips;
    for (let s = 0; s < strips; s++) {
      const x0 = x - h + s * w, x1 = x0 + w, col = pal[s & 1];
      const a = [x0, Y(x0, z - h) + 0.5, z - h], b = [x1, Y(x1, z - h) + 0.5, z - h], c = [x1, Y(x1, z + h) + 0.5, z + h], d = [x0, Y(x0, z + h) + 0.5, z + h];
      fp.push(...a, ...c, ...b, ...a, ...d, ...c);
      for (let n = 0; n < 6; n++) fc.push(...col);
    }
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
  fg.computeVertexNormals();
  const fields = new THREE.Mesh(fg, nearer(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82, polygonOffset: true, polygonOffsetFactor: -2 }), 0.9994));
  fields.matrixAutoUpdate = false; fields.renderOrder = 2;
  group.add(fields);

  // the mounds
  const b = new Builder();
  for (const m of F.mounds) {
    const s = m.top_m, hh = m.height_m * EX, half = s / 2, foot = half + SLOPE * m.height_m;
    let yb = Infinity;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) yb = Math.min(yb, Y(m.x + dx * foot, m.z + dz * foot));
    yb -= 1;
    const yt = Y(m.x, m.z) + hh, P = (lx, y, lz) => [m.x + lx, y, m.z + lz];
    b.base = yb;
    // earth body: a square frustum
    const T = [P(-half, yt, -half), P(half, yt, -half), P(half, yt, half), P(-half, yt, half)];
    const Bt = [P(-foot, yb, -foot), P(foot, yb, -foot), P(foot, yb, foot), P(-foot, yb, foot)];
    b.quad(T[0], T[3], T[2], T[1], C.grassTop);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(Bt[i], T[i], T[j], Bt[j], i % 2 ? C.side : C.earth); }
    // a long gentle ramp for animals and carts on the south side
    const rl = Math.max(30, m.height_m * 6);
    b.ramp(m.x, m.z + half + rl / 2, rl, 8, yt, yb + 0.5, 1.2, C.ramp, Math.PI / 2);
    b.base = yt;
    // open barn under a solar roof on the west half
    const bw = s * 0.42, bd = s * 0.7, bx = m.x - s / 4, bz = m.z, H0 = 4.5 * EX, H1 = 6.2 * EX;
    b.box(bx, yt, bz, bw, yt + 0.15, bd, C.straw);
    for (const fx of [-0.5, 0, 0.5]) for (const fz of [-0.5, 0.5]) b.box(bx + fx * (bw - 1), yt, bz + fz * (bd - 1), 0.4, yt + H0, 0.4, C.post);
    const rows = Math.max(2, Math.floor(bd / 2.4));
    for (let r = 0; r < rows; r++) {
      const rz = bz - bd / 2 + (r + 0.5) * bd / rows;
      b.ramp(bx, rz, bw + 1, bd / rows - 0.35, yt + H0, yt + H1, 0.12, C.panel);
    }
    b.ramp(bx, bz, bw + 1.4, bd + 0.6, yt + H0 - 0.15, yt + H1 - 0.15, 0.1, C.frame);
    // water tank
    b.cyl(m.x - 2.5, yt, m.z - bd / 2 + 3, Math.min(2.2, s / 20), yt + 3.2 * EX, C.tank, 10);
    // raised seed and seedling beds on the east half
    const ex0 = m.x + 3, ex1 = m.x + half - 3, nb = Math.max(2, Math.floor((ex1 - ex0) / 2.6));
    for (let i = 0; i < nb; i++) b.box(ex0 + (i + 0.5) * (ex1 - ex0) / nb, yt, m.z, 1.3, yt + 0.6 * EX, s * 0.7, C.bed, 0, C.leaf);
    // a few goats by the barn
    for (let i = 0; i < 9; i++) {
      const gx = bx + bw / 2 + 2 + ((i * 37) % 7), gz = bz - bd / 3 + ((i * 53) % Math.max(4, Math.floor(bd * 0.6)));
      b.box(gx, yt, gz, 1.1, yt + 0.75, 0.45, C.goat[i % 3], (i * 0.7) % Math.PI);
    }
    app.mark(m.x, m.z, foot);
    const pick = { kind: 'farm', id: m.id, x: m.x, z: m.z, y: yb, h: yt - yb + 7, r: half + 6, top: yt, data: m };
    picks.push(pick);
    labels.push({ kind: 'farm', id: m.id, text: `Farm mound ${m.village}`, sub: `animal refuge, top ${m.top_elev_m} m above sea`, x: m.x, y: yt + 14, z: m.z });
  }
  const mounds = new THREE.Mesh(b.build(), villages.material);
  mounds.matrixAutoUpdate = false;
  group.add(mounds);

  // the info card for one mound; the helpers come from ui.js so the chips look the same everywhere
  const DOC = 'data/siargao/farms_v1.md';
  function show(p, { card, chips, own, outside, DRAW, num }) {
    const m = p.data, OWN = own(DOC, 'own estimate'), RULE = own(DOC, 'own rule');
    const KILLA = outside('Banglapedia: Killa', 'https://en.banglapedia.org/index.php/Killa');
    const DA = outside('DA SAAD Surigao del Norte', 'https://saad.da.gov.ph/phase-2/surigao-del-norte/');
    const ROOTS = outside('CGIAR 2021', 'https://www.cgiar.org/news-events/news/roots-and-tubers-can-help-households-to-weather-storms');
    const SHADE = outside('Faria et al. 2023', 'https://doi.org/10.3390/ani13030329');
    const notes = [
      `Low fields grow what already grows on the island, weighted to what survives a typhoon: sweet potato, cassava, taro, banana, vegetables, cacao. Chickens for eggs and goats graze the pasture. ${DA} ${ROOTS}`,
      `The barn's solar roof shades the animals; shade lowers heat stress in livestock. Its power is not counted in the plan's energy figures. ${SHADE}`,
      `Barn, beds, tank, ramp and animals are drawn ${DRAW}. Herd sizes and harvests are not worked out.`,
    ];
    if (!m.reaches_refuge_line) notes.unshift(`!The top stays ${num(20 - m.top_elev_m)} m under the plan's 20 m tsunami refuge line: the ground here is only ${num(m.ground_m)} m high, and 15 m is the tallest killa height we found a source for.`);
    if (!m.fits_patch) notes.unshift('!This village has almost no open safe land nearby, so a full-size mound does not fit. Not solved in this version.');
    card({
      kicker: `Farm · ${m.village}`, title: `Raised farm mound ${m.village}`,
      sub: 'Animal refuge with a solar roof and raised seed beds, after the Bangladesh killa',
      rows: [
        { k: 'Ground here', v: `${num(m.ground_m)} m above sea`, src: chips(m.ground_source) },
        { k: 'Mound height', v: `${num(m.height_m)} m`, src: `${RULE} ${KILLA}` },
        { k: 'Top', v: `${num(m.top_elev_m)} m above sea, ${num(m.top_m)} m × ${num(m.top_m)} m`, src: RULE },
        { k: 'Zones at the mound', v: '<span class="ok">outside</span> landslide, wildfire, coastal and river flood', src: chips(F.checks.mounds) },
        { k: 'To the island edge', v: `about ${num(m.coast_km, 1)} km`, src: OWN },
        { head: 'Farm land this village uses', src: `${OWN} ${chips('57c7b1a4a9f46a7e')} ${chips(F.checks.land)}` },
        { k: 'All', v: `${num(m.farm_ha, 1)} ha, open land today, no forest cleared` },
        { k: 'Cropland', v: `${num(m.crop_ha, 1)} ha` },
        { k: 'Grassland (pasture)', v: `${num(m.grass_ha, 1)} ha` },
        { k: 'Upland, 20 m or higher', v: `${num(m.upland_ha, 1)} ha` },
      ],
      notes,
    });
  }

  return { group, picks, labels, show, F };
}
