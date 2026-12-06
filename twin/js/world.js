// Everything that stands on the terrain, and the switch between today and the redesign.
import * as THREE from 'three';
import { Y } from './geo.js';
import { Builder } from './geom.js';
import { buildForest } from './forest.js';
import { buildVillages, refugeTower } from './village.js';
import { buildRoads } from './roads.js';
import { buildToday } from './today.js';
import { buildWarning } from './warn.js';
import { buildFarms } from './farm.js';
import { buildMobility } from './mobility.js';
import { buildBoats } from './boats.js';
import { buildWaterLoop } from './waterloop.js';
import { buildYards } from './yards.js';
import { buildDarkSky } from './darksky.js';
import { initUI } from './ui.js';
import { initTour } from './tour.js';

// A coarse map of where buildings and roads stand, so trees are not planted on top of them.
function occupancy(app) {
  const CELL = 24, MARGIN = 20, cells = new Map();
  // r < 0 marks something that only matters for the big simplified trees far from the camera (a viaduct deck)
  app.mark = (x, z, r) => {
    const R = Math.abs(r) + MARGIN;
    for (let cz = Math.floor((z - R) / CELL); cz <= Math.floor((z + R) / CELL); cz++) for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++) {
      const k = cx * 100003 + cz;
      let a = cells.get(k);
      if (!a) cells.set(k, a = []);
      a.push(x, z, r);
    }
  };
  app.occupied = (x, z, r, far) => {
    const a = cells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
    if (!a) return false;
    const q = Math.min(r, MARGIN);
    for (let i = 0; i < a.length; i += 3) {
      let ir = a[i + 2];
      if (ir < 0) { if (!far) continue; ir = -ir; }
      const dx = a[i] - x, dz = a[i + 1] - z, rr = ir + q;
      if (dx * dx + dz * dz < rr * rr) return true;
    }
    return false;
  };
}

export async function initWorld(app) {
  occupancy(app);
  app.picks = []; app.labels = [];
  app.plan = new THREE.Group();
  app.scene.add(app.plan);
  const T = app.data.twin;

  // redesign: villages, plan roads, day-use refuge towers on the coast
  const villages = app.villages = buildVillages(app);
  app.plan.add(villages.group);
  app.picks.push(...villages.picks); app.labels.push(...villages.labels);

  // redesign: farm land and one raised farm mound per village (data/siargao/farms_v1.md)
  const farms = app.farms = await buildFarms(app, villages);
  app.plan.add(farms.group);
  app.picks.push(...farms.picks); app.labels.push(...farms.labels);
  // redesign: a bamboo and coconut building yard in every village, bamboo groves nearby (data/siargao/building_yards_v1.md)
  const yards = app.yards = await buildYards(app, villages);
  app.plan.add(yards.group);
  app.picks.push(...yards.picks); app.labels.push(...yards.labels);

  const roads = app.roads = buildRoads(app, villages.grow);
  app.plan.add(roads.plan);
  app.scene.add(roads.today, roads.always);

  // redesign: bike paths beside the plan roads, bike lanes in the villages, e-bike and charging stations
  const mobility = app.mobility = buildMobility(app, villages);
  app.plan.add(mobility.group);
  app.picks.push(...mobility.picks); app.labels.push(...mobility.labels);

  const b = new Builder(), glow = new Builder();
  for (const t of T.day_use_towers) {
    const box = refugeTower(b, glow, t);
    app.mark(t.x, t.z, 9.5);
    app.picks.push({ kind: 'daytower', id: t.id, x: t.x, z: t.z, data: t, ...box });
    app.labels.push({ kind: 'tower', id: t.id, text: t.id, x: t.x, y: box.y + box.h + 5, z: t.z });
  }
  for (const m of [new THREE.Mesh(b.build(), villages.material), new THREE.Mesh(glow.build(), villages.materialGlow)]) { m.matrixAutoUpdate = false; app.plan.add(m); }

  // redesign: the early warning system, on top of the shelters and towers above (shown when its layer is on)
  const warn = app.warn = buildWarning(app, villages);
  app.plan.add(warn.group);
  app.picks.push(...warn.picks); app.labels.push(...warn.labels);

  // redesign: electric bancas, the mainland e-ferry and the four solar docks (shown when its layer is on)
  const boats = app.boats = await buildBoats(app);
  app.plan.add(boats.group);
  app.picks.push(...boats.picks); app.labels.push(...boats.labels);
  // redesign: the rain-to-tap water loop (wetland parks always; cistern outlines and flow lines when its layer is on)
  const waterloop = app.waterloop = buildWaterLoop(app);
  app.plan.add(waterloop.group);
  app.picks.push(...waterloop.picks); app.labels.push(...waterloop.labels);

  // today: the buildings that stand now
  const standing = { value: 1 };
  const today = app.today = buildToday(app, standing);
  app.scene.add(today.removed, today.kept);

  // places for labels
  for (const d of T.day_use) app.labels.push({ kind: 'place', id: d.name, text: d.name, sub: 'day use only in the redesign', x: d.xz[0], y: Math.max(Y(d.xz[0], d.xz[1]), 0) + 60, z: d.xz[1] });
  const ring = T.airport.ring;
  let ax = 0, az = 0;
  for (let i = 0; i < ring.length - 2; i += 2) { ax += ring[i]; az += ring[i + 1]; }
  ax /= (ring.length / 2 - 1); az /= (ring.length / 2 - 1);
  app.airport = { x: ax, z: az };
  app.labels.push({ kind: 'place', id: 'airport', text: 'Sayak Airport', sub: 'kept', x: ax, y: Y(ax, az) + 50, z: az });

  app.forest = buildForest(app);
  app.scene.add(app.forest.group);

  // today <-> redesign: mix runs from 0 (today) to 1 (redesign)
  let mix = app.params.get('s') === 'plan' ? 1 : 0, target = mix;
  const ease = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
  function apply() {
    app.terrain.uniforms.uPlanMix.value = ease(0, 0.6, mix);
    standing.value = 1 - ease(0.02, 0.5, mix);
    today.removed.visible = mix < 0.5;
    roads.today.visible = mix < 0.45;
    villages.grow.value = ease(0.4, 1, mix);
    app.plan.visible = mix >= 0.4;
    app.forest.setScenario(mix > 0.45 ? 'plan' : 'today');
    app.mix = mix;
  }
  app.setScenario = (s, instant) => {
    app.state.scenario = s; target = s === 'plan' ? 1 : 0;
    if (instant) { mix = target; apply(); }
    if (app.onState) app.onState();
  };
  app.state.scenario = mix ? 'plan' : 'today';
  apply();

  // the dark-sky, turtle-safe coast (shown when its layer is on); its own data file, loaded before the receipts are listed
  app.dark = await buildDarkSky(app);
  if (app.dark) app.scene.add(app.dark.group);

  const ui = initUI(app);
  initTour(app, ui);

  app.hooks.push((dt) => {
    if (mix !== target) { mix += Math.sign(target - mix) * Math.min(Math.abs(target - mix), dt / 3.2); apply(); }
    villages.update(app.camera);
    app.forest.update(app.camera);
    warn.update(dt);
    boats.update(dt);
  });
}
