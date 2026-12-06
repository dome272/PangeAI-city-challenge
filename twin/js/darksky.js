// Dark-sky, turtle-safe coast: open sand beaches treated as nesting zones, and the planned lights a beach can see.
// Read from twin/data/darksky.json (packed by analysis/twin/s12_dark_sky.py from data/siargao/dark_sky_coast_v1.md and
// the files of analysis/turtle_coast.py). Nothing here is a PangeAI output except the one beach check it names.
// Illustration, made only for the drawing: ribbon widths, the glow of the amber lights and its size.
import * as THREE from 'three';
import { Y } from './geo.js';
import { Ribbons, nearer, rgb } from './geom.js';

const SAND = rgb('#f0abfc'), AMBER = rgb('#f59e0b');
const Ys = (x, z) => Math.max(Y(x, z), 0);

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,190,90,1)'); r.addColorStop(0.35, 'rgba(255,160,40,.45)'); r.addColorStop(1, 'rgba(255,140,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export async function buildDarkSky(app) {
  let D;
  try { D = await (await fetch('data/darksky.json')).json(); } catch (e) { console.warn('darksky.json not loaded', e); return null; }
  // its receipts join the twin's receipts drawer
  const have = new Set(app.data.twin.call_log.map((c) => c.call_id));
  for (const c of D.call_log) if (!have.has(c.call_id)) app.data.twin.call_log.push(c);

  const group = new THREE.Group(), planOnly = new THREE.Group();
  group.visible = false; planOnly.visible = false;
  const mat = () => nearer(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.92, fog: false }), 0.996);

  // two widths: thin near the ground, wide from high up so the coast still reads (the width is illustration)
  const near = new THREE.Group(), far = new THREE.Group();
  function ribbons(lines, width, lift, col, parent) {
    const R = new Ribbons();
    for (const l of lines) R.add(l, width, Ys, lift, col, 6);
    const m = new THREE.Mesh(R.build(), mat());
    m.matrixAutoUpdate = false; m.renderOrder = 5; parent.add(m);
  }
  const rings = D.beaches.flatMap((b) => b.rings);
  ribbons(rings, 14, 2.5, SAND, near); ribbons(rings, 90, 4, SAND, far);
  const nearPlan = new THREE.Group(), farPlan = new THREE.Group();
  ribbons(D.in_sight.roads, 10, 3, AMBER, nearPlan); ribbons(D.in_sight.roads, 60, 5, AMBER, farPlan);
  group.add(near, far); planOnly.add(nearPlan, farPlan);
  app.hooks.push(() => {
    if (!group.visible) return;
    const hi = app.camera.position.y > 5000;
    near.visible = nearPlan.visible = !hi; far.visible = farPlan.visible = hi;
  });

  const vp = D.in_sight.village_points, pos = new Float32Array(vp.length / 2 * 3);
  for (let i = 0; i < vp.length; i += 2) { const k = i / 2 * 3; pos[k] = vp[i]; pos[k + 1] = Ys(vp[i], vp[i + 1]) + 12; pos[k + 2] = vp[i + 1]; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const glow = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTexture(), size: 220, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.renderOrder = 6;
  planOnly.add(glow);
  group.add(planOnly);

  // nearest beach to a ground point, for clicks (rings are checked vertex by vertex: they are short and dense)
  function nearest(x, z, r) {
    let best = null, bd = r * r;
    for (const b of D.beaches) for (const ring of b.rings) for (let i = 0; i < ring.length; i += 2) {
      const d = (ring[i] - x) ** 2 + (ring[i + 1] - z) ** 2;
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  // the legend and the cards, written with the twin's own chips (h: pg, own, outside, open, DRAW, num, chips)
  const S = D.summary, P = D.pangeai, src = (k, h) => h.outside(D.sources[k][0], D.sources[k][1]);
  const scenes = (h) => `${h.open('Sentinel-2, 10 Aug 2019')} ${D.scenes.map((id) => h.pg('find_scenes', id)).join(' ')}`;
  function legend(h, plan) {
    return `<div class="lg"><b>Dark-sky, turtle-safe coast</b> ${h.own(D.note, 'own design')}
      <div class="swatches"><span><i style="background:#f0abfc"></i>open sand beach: nesting zone</span>${plan ? '<span><i style="background:#f59e0b"></i>a beach can see it: amber only</span>' : ''}</div>
      <p>${S.beach_stretches} beaches, ${h.num(S.beach_length_km, 1)} km, found in the satellite image ${h.own(D.method, 'own estimate')} ${scenes(h)}. Not recorded nest sites: the plan protects every open sand beach the same way.
      ${plan ? `Amber: ${h.num(S.village_points_seen_pct, 1)}% of village points and ${h.num(S.spine_roads_seen_from_a_beach_km, 1)} of ${h.num(S.spine_roads_km, 1)} km of the island spine have a clear line to a beach.` : 'Switch to <em>Redesign</em> to see which planned lights a beach can see.'}
      Glow size ${h.DRAW}</p>
      <div class="btns"><button class="btn" data-act="darkcard">How it works</button></div></div>`;
  }
  function card(h, b) {
    const pct = (v) => `${h.num(v * 100)}%`;
    const rows = b ? [
      { k: 'Length', v: `${h.num(b.length_m)} m of open sand, ${h.num(b.area_ha, 2)} ha`, src: h.own(D.method, 'own estimate') + scenes(h) },
      { k: 'Nearest village', v: `${b.nearest_village}, ${h.num(b.nearest_village_km, 1)} km`, src: h.own(D.method, 'own estimate') },
    ] : [
      { k: 'Open sand beaches', v: `${S.beach_stretches} stretches, ${h.num(S.beach_length_km, 1)} km, ${h.num(S.beach_area_ha, 1)} ha`, src: h.own(D.method, 'own estimate') + scenes(h) },
      { k: 'Beach height', v: `mean ${h.num(P.elevation_m.mean, 1)} m, 90% below ${h.num(P.elevation_m.p90)} m`, src: h.pg(P.tool, P.receipt) },
      { k: 'In the 2100 coastal flood zone', v: `${pct(P.zone_share.flood_coast)} of the beach footprint`, src: h.pg(P.tool, P.receipt) },
      { k: 'Protected area', v: P.distance_to_protected_areas_km === 0 ? 'inside one' : `${P.distance_to_protected_areas_km} km away`, src: h.pg(P.tool, P.receipt) },
      { head: 'Planned lights a beach can see', src: h.own(D.method, 'own estimate') },
      ...D.villages.map((v) => ({ k: v.village, v: v.share_seen_pct > 0 ? `${h.num(v.share_seen_pct, 1)}% of points, nearest beach in sight ${h.num(v.nearest_seen_km, 1)} km` : 'none in sight' })),
      { k: 'Island spine', v: `${h.num(S.spine_roads_seen_from_a_beach_km, 1)} of ${h.num(S.spine_roads_km, 1)} km` },
    ];
    return {
      kicker: b ? `Open sand beach ${b.id}` : 'Dark-sky, turtle-safe coast', title: b ? 'Treated as a turtle nesting zone' : 'Dark beaches, amber lights',
      sub: `A light is likely to affect turtles when it can be seen from the nesting beach, and effects were seen up to ${S.light_reach_km_counted} km away. ${src('guidelines', h)}`,
      rows,
      notes: [
        ...D.rules.map((r, i) => `${i + 1}. ${r}`),
        `Fixtures: ${src('fwc', h)}. Species in the protected seascape: ${src('siplas', h)}.`,
        `!The one recorded nest: ${D.recorded_nest} ${src('pna', h)} No coordinates were published, so it is not drawn.`,
        `!Not recorded nest sites: every open sand beach is protected the same way. Sight lines run on the surface model, so trees block light; sky glow is not modelled. ${h.own(D.note, 'limits')}`,
      ],
    };
  }

  return {
    group, nearest, legend, card,
    setOn(on, plan) { group.visible = on; planOnly.visible = on && plan; },
    get beaches() { return D.beaches; },
  };
}
