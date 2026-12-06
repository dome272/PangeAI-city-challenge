// Buildings standing today: 36,636 footprints from Overture Maps (the release PangeAI export_features serves).
// The data has no heights, so each is drawn as a one-storey box on its smallest enclosing rectangle; roof colours are
// a drawing choice. In the redesign they are taken down, except at Sayak Airport, in the four day-use places on the
// coast (nobody sleeps there) and outside the city boundary.
import * as THREE from 'three';
import { G, Y } from './geo.js';
import { Builder, rgb, buildingMaterial } from './geom.js';

const ROOFS = ['#8d9296', '#9c4b3a', '#727d84', '#b3b5b1', '#7c5c4b', '#4d7191', '#5f8f6b', '#aaa598', '#8d9296', '#9c4b3a', '#b3b5b1'].map((h) => new THREE.Color(h));
const CHUNK = 2000, DAY_USE_RADIUS = 150;

function unitGeometry() {
  const b = new Builder();
  b.box(0, -0.6, 0, 1, 1, 1, rgb('#d9d4c7'));
  b.tint = 1;
  b.hip(0, 1, 0, 1.08, 1.32, 1.08, [1, 1, 1], [0.9, 0.9, 0.9]);
  return b.build();
}

export function buildToday(app, standing) {
  const B = app.data.buildings, n = B.length / 6, zones = app.data.zones;
  const centres = app.data.twin.day_use_towers.map((t) => [t.x, t.z]);
  const inAirport = (x, z) => {
    const c = Math.floor((x + G.SX / 2) / G.SX * zones.width), r = Math.floor((z + G.SZ / 2) / G.SZ * zones.height);
    return c >= 0 && r >= 0 && c < zones.width && r < zones.height && zones.data[(r * zones.width + c) * 4 + 2] > 100;
  };
  const sets = [new Map(), new Map()];                 // 0: taken down in the redesign, 1: kept
  const counts = { removed: 0, airport: 0, dayUse: 0, outside: 0 };
  for (let i = 0; i < n; i++) {
    const x = B[i * 6], z = B[i * 6 + 1];
    let keep = 0;
    if (!B[i * 6 + 5]) { keep = 1; counts.outside++; }
    else if (inAirport(x, z)) { keep = 1; counts.airport++; }
    else if (centres.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < DAY_USE_RADIUS)) { keep = 1; counts.dayUse++; }
    else counts.removed++;
    if (keep && B[i * 6 + 5]) app.mark(x, z, Math.hypot(B[i * 6 + 2], B[i * 6 + 3]) / 2);
    const k = Math.floor(x / CHUNK) * 1000 + Math.floor(z / CHUNK);
    if (!sets[keep].has(k)) sets[keep].set(k, []);
    sets[keep].get(k).push(i);
  }
  const geo = unitGeometry(), dummy = new THREE.Object3D(), col = new THREE.Color();
  const mats = [buildingMaterial(standing), buildingMaterial({ value: 1 })];
  const groups = [new THREE.Group(), new THREE.Group()];
  sets.forEach((set, keep) => {
    for (const ids of set.values()) {
      const m = new THREE.InstancedMesh(geo, mats[keep], ids.length);
      ids.forEach((i, j) => {
        const x = B[i * 6], z = B[i * 6 + 1], w = B[i * 6 + 2], d = B[i * 6 + 3], area = w * d;
        dummy.position.set(x, Math.max(Y(x, z), 0.3), z);
        dummy.rotation.set(0, -B[i * 6 + 4], 0);
        dummy.scale.set(w, area > 200 ? 5 : area > 60 ? 3.6 : 3.1, d);
        dummy.updateMatrix();
        m.setMatrixAt(j, dummy.matrix);
        const h = Math.abs(Math.imul(i + 7, 2654435761) >>> 9);
        col.copy(ROOFS[h % ROOFS.length]).multiplyScalar(0.85 + 0.3 * ((h >> 6) % 16) / 15);
        m.setColorAt(j, col);
      });
      m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      m.matrixAutoUpdate = false;
      groups[keep].add(m);
    }
  });
  return { removed: groups[0], kept: groups[1], counts };
}
