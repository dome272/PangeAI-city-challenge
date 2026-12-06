// The guided fly-through: three minutes, ending with every worst-case layer on.
// Captions take their numbers from the same data as the panels, so they cannot drift from the plan files.
// The flight is a list of shots. In each shot the camera drifts slowly from one pose to another so the subject stays
// in the frame for as long as its caption is up; between shots it flies over in a few seconds, in an arc if it is far.
// Pause holds the flight and its clock while the caption stays up. A click, drag or scroll on the map pauses too and
// frees the view, so a stray touch never ends the flight; Resume flies back to where it stopped.
import { Y } from './geo.js';

export function initTour(app, ui) {
  const T = app.data.twin, VIL = app.data.villages.villages, F = ui.F, num = ui.num, short = ui.short;
  const cap = document.getElementById('caption'), btn = document.getElementById('tour'), pauseBtn = document.getElementById('pause');
  const END = 180;
  const gy = (x, z) => Math.max(Y(x, z), 0);
  const up = (x, z, h) => [x, gy(x, z) + h, z];                 // a point h metres above the ground or the sea
  const at = (x, z, h = 8) => [x, gy(x, z) + h, z];
  const place = (n) => T.day_use.find((d) => d.name === n).xz;
  const pick = (id) => app.picks.find((p) => p.id === id);
  const [GLx, GLz] = place('General Luna'), hub = VIL[0].hub;
  const R2 = pick('R2'), TW = pick('T07'), D1 = pick('D01');
  // the add-ons: the building yard beside the hub of Village 01, the farm mound nearest the homes scene, the General Luna dock
  const YD = app.picks.find((p) => p.kind === 'yard' && p.data.village === 'V01');
  const FM = app.picks.filter((p) => p.kind === 'farm').sort((a, b) => Math.hypot(a.x - TW.x, a.z - TW.z) - Math.hypot(b.x - TW.x, b.z - TW.z))[0];
  const docks = app.picks.filter((p) => p.kind === 'dock'), DK = docks.find((p) => p.data.name === 'General Luna');
  // the underground shelter is looked at from in front of its portal
  const front = (s, deg, dist) => { const a = (s.rot ?? 0.87) + deg * Math.PI / 180; return [s.x + Math.cos(a) * dist, s.z + Math.sin(a) * dist]; };

  // ---- shots: t = second the caption changes, tr = seconds of flight to get there, a and b = [camera, look-at]
  const S = [
    // 0 the island today
    { t: 0, tr: 0, a: [[3500, 26000, 40000], [0, 0, 8000]], b: [[6500, 21500, 35500], [300, 0, 9000]] },
    // 1 where people live
    { t: 6, tr: 3.5, a: [[13500, 7000, 24500], [6000, 0, 12500]], b: [[12500, 4800, 21500], [7000, 0, 12500]] },
    // 2 the coast today, at General Luna
    { t: 14, tr: 3.5, a: [up(GLx + 800, GLz + 1350, 430), at(GLx, GLz)], b: [up(GLx + 1450, GLz + 250, 340), at(GLx + 150, GLz - 450)] },
    // 3 landslide and wildfire zones inland
    { t: 22, tr: 4, a: [[10500, 4200, 9500], [2500, 0, 2500]], b: [[8500, 5000, 7500], [500, 0, 500]] },
    // 4 the nine village sites between the zones
    { t: 30, tr: 3.5, a: [[3000, 8800, 12500], [-1200, 0, -800]], b: [[1200, 7600, 10500], [-2000, 0, -1500]] },
    // 5 the redesign appears, seen over Village 01
    { t: 39, tr: 3.5, a: [[hub.x + 2100, 1700, hub.z + 2900], at(hub.x, hub.z, 20)], b: [[hub.x + 1250, 950, hub.z + 1750], at(hub.x, hub.z, 20)] },
    // 6 the hub of Village 01
    { t: 48, tr: 3, a: [up(hub.x + 330, hub.z + 430, 175), at(hub.x, hub.z, 12)], b: [up(hub.x - 260, hub.z + 420, 135), at(hub.x, hub.z, 12)] },
    // 7 add-ons at the hub: the cistern under the square, the sand heat stores, the building yard next door
    { t: 56, tr: 2, a: [up(YD.x - 150, YD.z + 250, 120), at((YD.x + hub.x) / 2, (YD.z + hub.z) / 2, 8)], b: [up(YD.x + 60, YD.z + 230, 95), at((YD.x * 2 + hub.x) / 3, (YD.z * 2 + hub.z) / 3, 8)] },
    // 8 an underground shelter
    { t: 62, tr: 3.5, a: [up(...front(R2, 26, 170), 64), [R2.x, R2.y + 6, R2.z]], b: [up(...front(R2, -10, 100), 36), [R2.x, R2.y + 5, R2.z]] },
    // 9 homes, in the neighbourhood below refuge tower T07
    { t: 70, tr: 4, a: [up(TW.x + 215, TW.z + 260, 70), at(TW.x + 70, TW.z + 85, 4)], b: [up(TW.x + 120, TW.z + 160, 46), at(TW.x + 35, TW.z + 45, 6)] },
    // 10 add-ons between the homes: bike lanes, and the fire rule for homes beside kept forest
    { t: 77, tr: 1.5, a: [up(TW.x + 105, TW.z + 150, 44), at(TW.x + 32, TW.z + 42, 6)], b: [up(TW.x + 60, TW.z + 165, 40), at(TW.x + 20, TW.z + 40, 6)] },
    // 11 the refuge tower
    { t: 83, tr: 2.5, a: [up(TW.x + 78, TW.z + 98, 52), [TW.x, TW.y + 10, TW.z]], b: [up(TW.x - 55, TW.z + 112, 46), [TW.x, TW.y + 11, TW.z]] },
    // 12 the alarm: the same neighbourhood from further up, sirens sounding and walkway lights running to the tower
    { t: 90, tr: 2.5, a: [up(TW.x + 170, TW.z + 210, 130), at(TW.x, TW.z, 6)], b: [up(TW.x + 70, TW.z + 255, 150), at(TW.x - 15, TW.z + 10, 6)] },
    // 13 add-on: the farm land and the raised farm mound of the same village
    { t: 98, tr: 3, a: [up(FM.x + 250, FM.z + 310, 150), at(FM.x, FM.z, 6)], b: [up(FM.x + 110, FM.z + 250, 100), at(FM.x, FM.z, 6)] },
    // 14 a canopy viaduct, on the main road west of Village 01
    { t: 104, tr: 4, a: [up(-7095, -1650, 44), at(-7414, -2024, 20)], b: [up(-7225, -2040, 31), at(-7470, -2030, 14)] },
    // 15 Cloud 9 and its day-use tower
    { t: 112, tr: 4.5, a: [up(D1.x + 330, D1.z + 390, 150), [D1.x, D1.y + 10, D1.z]], b: [up(D1.x + 260, D1.z + 120, 95), [D1.x, D1.y + 10, D1.z]] },
    // 16 add-ons on the coast: the General Luna solar dock with its electric bancas, and the beaches kept dark
    { t: 119, tr: 3, a: [up(DK.x + 330, DK.z + 420, 190), [DK.x, 6, DK.z]], b: [up(DK.x + 170, DK.z + 330, 130), [DK.x, 6, DK.z]] },
    // 17 General Luna as a day-use place
    { t: 126, tr: 2.5, a: [up(GLx + 520, GLz + 760, 250), at(GLx, GLz)], b: [up(GLx + 330, GLz + 500, 135), at(GLx, GLz, 6)] },
    // 18 the same coast in the worst-case storm tide
    { t: 133, tr: 1.5, a: [up(GLx + 300, GLz + 455, 122), at(GLx, GLz, 6)], b: [up(GLx + 120, GLz + 520, 150), at(GLx - 60, GLz - 40, 6)] },
    // 19 back up over the island for the other worst cases
    { t: 141, tr: 6, a: [[9000, 19000, 34000], [0, 0, 8500]], b: [[2000, 24000, 38500], [0, 0, 8500]] },
  ];
  const K = [];
  S.forEach((s, i) => {
    if (i > 0 && s.tr > 0) {
      // a far hop climbs on the way, so the camera never ploughs through the canopy
      const [pb, qb] = S[i - 1].b, [pa, qa] = s.a;
      const dist = Math.hypot(pa[0] - pb[0], pa[2] - pb[2]), top = Math.min(pb[1], pa[1]) + Math.min(0.3 * dist, 3200);
      if (top > Math.max(pb[1], pa[1]) + 40) K.push({ t: s.t + s.tr * 0.5, p: [(pb[0] + pa[0]) / 2, top, (pb[2] + pa[2]) / 2], q: qb.map((v, j) => v + (qa[j] - v) * 0.6) });
    }
    K.push({ t: s.t + s.tr, p: s.a[0], q: s.a[1] });
    K.push({ t: i + 1 < S.length ? S[i + 1].t : END, p: s.b[0], q: s.b[1] });
  });
  // monotone cubic interpolation (Fritsch and Carlson): smooth, and it never overshoots a keyframe
  const ts = K.map((k) => k.t);
  const curve = (ys) => {
    const n = ys.length, h = [], d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) { h[i] = ts[i + 1] - ts[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
    for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    return (i, u) => {
      const u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h[i] * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h[i] * m[i + 1];
    };
  };
  const cp = [0, 1, 2].map((j) => curve(K.map((k) => k.p[j]))), cq = [0, 1, 2].map((j) => curve(K.map((k) => k.q[j])));
  function pose(t) {
    let i = 0;
    while (i < K.length - 2 && t >= ts[i + 1]) i++;
    const u = Math.min(1, Math.max(0, (t - ts[i]) / (ts[i + 1] - ts[i])));
    return { p: cp.map((f) => f(i, u)), q: cq.map((f) => f(i, u)) };
  }

  // ---- captions
  const today = Object.fromEntries(T.today_rows.map((r) => [r.hazard.split(' (')[0], short(r.residents)]));
  const plan = Object.fromEntries(T.exposure.map((r) => [r.hazard, short(r.plan)]));
  const net = T.roads.total_plan_network, canopy = Math.floor(Math.min(...VIL.map((v) => v.canopy_kept_share)) * 100);
  const towers = app.picks.filter((p) => p.kind === 'tower').length, dayTowers = app.picks.filter((p) => p.kind === 'daytower').length;
  const DRAW = '<span class="chip draw">illustration</span>', W = ui.W;
  // numbers for the add-on scenes, each read from the data its layer draws
  const WL = app.data.water, MOB = app.data.mobility.summary, sand = T.village_props.V01.sand;
  const cistern = WL.cisterns.find((c) => c.village === 'V01').volume_m3;
  const bancas = docks.reduce((a, d) => a + d.data.bancas, 0), ferries = docks.reduce((a, d) => a + d.data.ferries, 0);
  const OWN = (doc, label = 'own design') => ui.own(`data/siargao/${doc}`, label);
  const C = [
    [0, `<b>Siargao today.</b> ${num(T.stats.residents_2025)} residents. ${ui.CHECK}`],
    [6, `Every bright cell is a 100 m square where people live in 2025. ${ui.GRID}`],
    [14, `General Luna. The belt within 300 m of the sea holds, island-wide: ${ui.fact('Coastal belt (300 m)')}`],
    [22, `Inland is not safe either. ${today.Landslide} residents live in the landslide zone and ${today.Wildfire} in the wildfire zone. ${ui.CHECK}`],
    [30, `The whole island shakes and nearly all of it can liquefy, so no site escapes that. The plan avoids what it can: nine village sites outside the landslide, wildfire, coastal flood and river flood zones. ${ui.SITES}`],
    [39, `<b>The redesign.</b> Everyone moves inland. Landslide ${today.Landslide} → ${plan.Landslide}, wildfire ${today.Wildfire} → ${plan.Wildfire}, coastal flood ${today['Coastal flood']} → ${plan['Coastal flood']} residents in the zone. ${ui.CHECK} ${ui.SITES}`],
    [48, `Village 01, the island hub: ${num(VIL[0].residents)} residents around a raised shelter-school, a hospital, a market, a battery hall and sand heat stores. ${ui.own('data/siargao/master_plan_v1.md', 'plan')} ${DRAW}`],
    [56, `<b>What the hub holds.</b> Roof rain fills a cistern under the square, ${num(cistern)} m³. ${sand.silos} sand silos keep ${sand.heat_mwh} MWh of spare solar as heat. The yard next door builds homes from bamboo and coconut wood. ${OWN('water_loop_v1.md', 'own sizing')} ${OWN('sand_battery_v1.md', 'own sizing')} ${OWN('building_yards_v1.md')}`],
    [62, `${F.shelters_total} shelters, ${F.shelters_within_1km_pct}% of residents within 1 km. This one is cut into limestone, for typhoons and heat. It closes on a tsunami alert. ${ui.own('data/siargao/shelters_v3.md')}`],
    [70, `Homes are light and low, on stiff raft foundations that can be re-levelled after a quake. Solar on every roof, and at least ${canopy}% of the canopy stays in every village as drawn. ${ui.own('data/siargao/quake_liquefaction_design_v1.md', 'house standard')} ${DRAW}`],
    [77, `Between the homes: ${num(MOB.village_spine_km, 1)} km of bike lanes and free e-bikes at ${MOB.stations} stations. Homes stand beside kept forest, so each gets a metal roof and a strip with nothing that burns; the trees stay. ${OWN('mobility_v1.md')} ${OWN('village_fire_design_v1.md')}`],
    [83, `After a strong quake: go up, on foot. ${towers} refuge towers and the raised shelters put a deck within a 400 m walk for ${num(T.tsunami.exposed_within_400m_after)} of ${num(T.tsunami.exposed_residents)} exposed residents. Tsunami is not a PangeAI layer: this rests on a cited study and own rules. ${ui.own('data/siargao/refuge_towers_v1.md', 'own estimate')}`],
    [90, `<b>The island sounds its own alarm.</b> ${W.sensors_total} sensors, ${W.counts.siren} sirens, and walkway lights that run to the nearest refuge. A local tsunami leaves ${ui.LT.lead_time}. ${ui.PHIV} Own design, not a PangeAI layer. ${ui.WOWN}`],
    [98, `Every village farms its own land: ${num(app.farms.F.total.farm_ha)} ha of fields and pasture island-wide, and a raised mound where the animals wait out a flood. ${OWN('farms_v1.md')}`],
    [104, `Main roads stay where they are. Where they cross the landslide zone they are lifted above the forest: ${num(net.km_viaduct, 1)} of ${num(net.km, 1)} km. A bike path runs beside every plan road, ${num(MOB.bike_path_km, 1)} km. ${ui.own('analysis/twin/s03_roads.py', 'own measurement')} ${ui.GRID}`],
    [112, `The surf stays. Cloud 9 becomes a day-use place, and each of the ${dayTowers} day-use places on the coast gets a refuge tower. ${ui.own('data/siargao/refuge_towers_v1.md')}`],
    [119, `Boats go electric: ${num(bancas)} bancas and ${ferries} e-ferries charge at ${docks.length} solar docks. After dark the coast stays dark: ${app.dark.beaches.length} beach stretches are kept as turtle nesting zones, with no lamps on the sand and amber light only where a beach can see it. ${OWN('electric_bancas_v1.md')} ${OWN('dark_sky_coast_v1.md')}`],
    [126, `General Luna in the redesign. Nobody sleeps within 300 m of the sea, and ${F.replant_ha} ha of vacated land is replanted. ${ui.own('data/siargao/replanting_plan.md')}`],
    [133, `Now the worst cases, on the redesigned island. <b>Coastal flood:</b> a 1-in-1000-year storm tide on 2100 sea level, drawn as ${ui.floodLevel.toFixed(2)} m of extra sea. ${today['Coastal flood']} → ${plan['Coastal flood']} residents in the zone. ${ui.SITES}`],
    [141, `<b>Landslide.</b> ${today.Landslide} → ${plan.Landslide} residents in the zone. ${ui.SITES}`],
    [148, `<b>Wildfire.</b> ${today.Wildfire} → ${plan.Wildfire} residents in the zone. ${ui.SITES}`],
    [154, `<b>Heat.</b> ${today.Heat} → ${plan.Heat} residents in the zone. Answered with canopy, solar cooling and cool shelters. ${ui.SITES}`],
    [160, `<b>Liquefaction.</b> ${today.Liquefaction} → ${plan.Liquefaction} residents in the zone. The only land outside it is land with no data, and nobody is placed there to game the count. ${ui.SITES}`],
    [167, `<b>Earthquake.</b> ${F.pga} of shaking, the whole island. It cannot be avoided, so everything is built for it. ${ui.GRID}`],
    [174, `Every hazard that siting can avoid is at zero. The rest is built for, and stated openly.`],
  ];
  const ev = [
    [0, () => { app.warn.alarm(false); app.state.hazards.clear(); for (const l of ['vill', 'belt', 'pop', 'cover', 'reach', 'geo', 'warn', 'move', 'boat', 'water', 'yard', 'dark']) app.state.layers.delete(l); app.setLayer('bound', true); app.setScenario('today', true); }],
    [6, () => app.setLayer('pop', true)],
    [14, () => { app.setLayer('pop', false); app.setLayer('belt', true); }],
    [22, () => { app.setLayer('belt', false); app.setLayer('bound', false); app.setHazard('slide', true); app.setHazard('fire', true); }],
    [30, () => app.setLayer('vill', true)],
    [39, () => { app.setHazard('slide', false); app.setHazard('fire', false); }],
    [42.5, (i) => app.setScenario('plan', i)],
    [46.5, () => app.setLayer('vill', false)],
    [56, () => app.setLayer('water', true)],
    [62, () => app.setLayer('water', false)],
    [77, () => app.setLayer('move', true)],
    [83, () => app.setLayer('move', false)],
    [85.5, () => app.setLayer('reach', true)],
    // the alarm as it is `t - 90` seconds after the tsunami wail began, so a still frame taken later shows it under way
    [90, (i, t) => { app.setLayer('reach', false); app.setLayer('warn', true); app.warn.alarm(true, Math.max(0, t - 90)); }],
    [98, () => { app.warn.alarm(false); app.setLayer('warn', false); }],
    [104, () => { app.setHazard('slide', true); app.setLayer('move', true); }],
    [112, () => { app.setHazard('slide', false); app.setLayer('move', false); }],
    [119, () => { app.setLayer('boat', true); app.setLayer('dark', true); }],
    [126, () => { app.setLayer('boat', false); app.setLayer('dark', false); app.setLayer('belt', true); }],
    [134.5, () => app.setHazard('flood', true)],
    [141, () => { app.setLayer('belt', false); app.setHazard('slide', true); }],
    [148, () => app.setHazard('fire', true)], [154, () => app.setHazard('heat', true)],
    [160, () => app.setHazard('liq', true)], [167, () => app.setHazard('quake', true)],
  ].map(([t, fn]) => ({ t, fn, done: false }));

  let shown = -1;
  const HINT = '<div class="hint">Paused. Space bar or Resume to go on. Drag the map to look around.</div>';
  // where the camera stands and looks at second t of the flight (never lower than 25 m above the ground)
  function camAt(t) {
    const { p, q } = pose(t);
    return { p: [p[0], Math.max(p[1], gy(p[0], p[2]) + 25), p[2]], q };
  }
  function setCam(p, q) {
    app.camera.position.set(p[0], p[1], p[2]);
    app.controls.target.set(q[0], q[1], q[2]);
    app.camera.lookAt(app.controls.target);
  }
  function apply(t, instant) {
    for (const e of ev) if (!e.done && e.t <= t) { e.fn(instant, t); e.done = true; }
    const { p, q } = camAt(t);
    setCam(p, q);
    let c = -1;
    while (c + 1 < C.length && t >= C[c + 1][0]) c++;
    if (c !== shown) { shown = c; cap.innerHTML = c < 0 ? '' : `${C[c][1]}${HINT}<div id="tourbar"><i></i></div>`; if (tour.playing) say(c, t); }
    const bar = cap.querySelector('#tourbar i');
    if (bar) bar.style.width = `${Math.min(100, t / END * 100).toFixed(1)}%`;
  }
  // ---- voice-over: one spoken line per scene (analysis/twin/s14_narration.py), started with its caption, so the voice
  // stays with the pictures even on a slow machine. It holds with Pause and can be switched off; ?voice=0 starts without.
  const voiceBtn = document.getElementById('voice');
  const voice = { on: !/^(0|off|no)$/.test(app.params.get('voice') || ''), lines: null, el: new Audio(), held: false };
  voice.el.preload = 'auto';
  fetch('data/narration.json').then((r) => (r.ok ? r.json() : null)).then((j) => { voice.lines = j && j.lines; showVoice(); }).catch(() => showVoice());
  function showVoice() { voiceBtn.textContent = voice.on ? 'Voice on' : 'Voice off'; voiceBtn.classList.toggle('off', !voice.on); voiceBtn.style.display = voice.lines ? '' : 'none'; }
  const play = () => { const p = voice.el.play(); if (p) p.catch(() => {}); };          // a browser may refuse sound before the first click
  function say(c, t) {
    const L = voice.lines && voice.lines[c];
    voice.el.pause(); voice.held = false;
    if (!L || !voice.on) return;
    const off = t - L.t;
    if (off > L.secs - 0.3) return;                         // joined the scene after its line was over
    voice.el.src = `audio/${L.file}`;
    if (off > 0.3) voice.el.addEventListener('loadedmetadata', () => { voice.el.currentTime = off; }, { once: true });
    play();
  }
  function hush() { voice.el.pause(); voice.held = false; }
  voiceBtn.onclick = () => {
    voiceBtn.blur(); voice.on = !voice.on; showVoice();
    if (!voice.on) hush(); else if (tour.playing && !tour.paused) say(shown, Math.min(tour.t, END));
  };
  app.voice = voice;
  // ---- pause. free: the person has touched the map, so the view is theirs until Resume. back: the short flight
  // from wherever they left the view to the place where the flight was paused; the clock waits for it.
  let free = false, back = null;
  const PAUSE = '<i class="pz"></i>Pause', RESUME = '▶ Resume';
  function setPaused(on) {
    if (!tour.playing || tour.paused === on) return;
    tour.paused = on;
    if (on) { voice.held = !voice.el.paused && !voice.el.ended; voice.el.pause(); } else if (voice.held && voice.on) { voice.held = false; play(); }
    if (!on) { back = free ? { p: app.camera.position.toArray(), q: app.controls.target.toArray(), u: 0 } : null; free = false; app.controls.enabled = false; }
    showPause();
  }
  function showPause() {
    document.body.classList.toggle('tour-paused', tour.paused);
    pauseBtn.innerHTML = tour.paused ? RESUME : PAUSE;
    pauseBtn.classList.toggle('primary', tour.paused);
  }
  function clearPause() { tour.paused = false; free = false; back = null; hush(); showPause(); }
  // a click, drag or scroll on the map while the flight is on: pause, and hand the view over
  function touch() {
    if (!tour.playing) return;
    setPaused(true);
    free = true; app.controls.enabled = true;
  }
  const tour = app.tour = {
    playing: false, paused: false, t: 0, END, shots: S,
    pause() { setPaused(true); }, resume() { setPaused(false); }, toggle() { setPaused(!tour.paused); },
    start(from = 0) {
      if (app.warn.drill.step >= 0) app.warn.drill.stop();
      if (mv.playing) mv.stop();
      tour.t = from; tour.playing = true; shown = -1;
      clearPause();
      for (const e of ev) e.done = false;
      document.body.classList.add('touring'); cap.classList.add('on');
      app.controls.enabled = false; btn.textContent = '■ Stop the fly-through';
      apply(from, true);
    },
    stop(finished) {
      tour.playing = false;
      clearPause();
      app.warn.alarm(false);
      document.body.classList.remove('touring');
      app.controls.enabled = true; btn.textContent = '▶ Fly-through, 3 min';
      if (finished) setTimeout(() => { if (!tour.playing) cap.classList.remove('on'); }, 12000); else cap.classList.remove('on');
      ui.overview();
    },
    seek(t) { tour.start(t); tour.playing = false; hush(); app.settle(); },            // one still frame of the tour (used for checks and stills)
    look(x, z, h, tx, tz, th) { app.setView(up(x, z, h), at(tx, tz, th)); },   // a view given as heights above the ground
  };
  // buttons give up the keyboard focus after a click, so that the space bar pauses instead of pressing them again
  btn.onclick = () => { btn.blur(); if (tour.playing) tour.stop(false); else tour.start(0); };
  pauseBtn.onclick = () => { pauseBtn.blur(); tour.toggle(); };
  // listening on the window, on the way down, so the view is already free when the map controls get the same event.
  // The map is the 3D view and the labels that float over it; buttons and panels are not the map.
  const onMap = (e) => { if (e.target instanceof Element && e.target.closest('#view, #labels')) { touch(); if (mv.playing) mv.stop(); } };
  window.addEventListener('pointerdown', onMap, true);
  window.addEventListener('wheel', onMap, { capture: true, passive: true });
  app.hooks.push((dt) => {
    if (!tour.playing) return;
    if (tour.paused) {                                   // hold the picture steady until the person takes the view
      if (!free) { const { p, q } = camAt(Math.min(tour.t, END)); setCam(p, q); }
      return;
    }
    if (back) {
      const { p, q } = camAt(Math.min(tour.t, END));
      back.u += dt / 0.9;
      if (back.u < 1 && Math.hypot(back.p[0] - p[0], back.p[1] - p[1], back.p[2] - p[2]) + Math.hypot(back.q[0] - q[0], back.q[1] - q[1], back.q[2] - q[2]) > 1) {
        const k = back.u * back.u * (3 - 2 * back.u), mix = (a, b) => a.map((v, j) => v + (b[j] - v) * k);
        setCam(mix(back.p, p), mix(back.q, q));
        return;
      }
      back = null;
    }
    tour.t += dt;
    apply(Math.min(tour.t, END), false);
    if (tour.t >= END) tour.stop(true);
  });
  // ---- the move, in one unbroken shot: residents today, the same residents after the move, then the two zones that
  // siting avoids. Made for the film; it is not part of the 3-minute flight. twin.moveScene.start(), or ?move=1.
  const MA = [[3500, 26000, 40000], [0, 0, 8000]], MB = [[5200, 23500, 36800], [250, 0, 8600]];
  const MC = [
    [0, `<b>Today.</b> ${num(T.stats.residents_2025)} residents. Every bright cell is a 100 m square where people live. ${ui.GRID}`],
    [4, `<b>The move.</b> The same ${num(T.stats.residents_2025)} residents, in nine villages inland. ${ui.own('data/siargao/README.md', 'own arithmetic: spread evenly over each site')}`],
    [10, `Landslide and wildfire zones on. Residents inside: ${today.Landslide} → ${plan.Landslide} and ${today.Wildfire} → ${plan.Wildfire}. ${ui.CHECK} ${ui.SITES}`],
  ];
  const mev = [
    [0, () => { app.warn.alarm(false); app.state.hazards.clear(); for (const l of ['vill', 'belt', 'cover', 'reach', 'geo', 'warn', 'move', 'boat', 'water', 'yard', 'dark']) app.state.layers.delete(l); app.setLayer('bound', true); app.setLayer('pop', true); app.setScenario('today', true); }],
    [4, (i) => app.setScenario('plan', i)],
    [10, () => { app.setHazard('slide', true); app.setHazard('fire', true); }],
  ].map(([t, fn]) => ({ t, fn, done: false }));
  let mshown = -1;
  function mapply(t, instant) {
    for (const e of mev) if (!e.done && e.t <= t) { e.fn(instant); e.done = true; }
    const u = Math.min(1, t / mv.END), k = u * u * (3 - 2 * u), mix = (a, b) => a.map((v, j) => v + (b[j] - v) * k);
    setCam(mix(MA[0], MB[0]), mix(MA[1], MB[1]));
    let c = -1;
    while (c + 1 < MC.length && t >= MC[c + 1][0]) c++;
    if (c !== mshown) { mshown = c; cap.innerHTML = `${MC[c][1]}<div id="tourbar"><i></i></div>`; }
    cap.querySelector('#tourbar i').style.width = `${(u * 100).toFixed(1)}%`;
  }
  const mv = app.moveScene = {
    playing: false, t: 0, END: 16,
    start(from = 0) {
      if (tour.playing) tour.stop(false);
      if (app.warn.drill.step >= 0) app.warn.drill.stop();
      mv.t = from; mv.playing = true; mshown = -1;
      for (const e of mev) e.done = false;
      document.body.classList.add('touring', 'moving'); cap.classList.add('on');
      app.controls.enabled = false;
      mapply(from, true);
    },
    // it ends on its last picture: zones on, residents after the move, and the controls handed back
    stop() { mv.playing = false; document.body.classList.remove('touring', 'moving'); cap.classList.remove('on'); app.controls.enabled = true; },
    seek(t) { mv.start(t); mv.playing = false; app.settle(); },
  };
  app.hooks.push((dt) => {
    if (!mv.playing) return;
    mv.t += dt;
    mapply(Math.min(mv.t, mv.END), false);
    if (mv.t >= mv.END + 2) mv.stop();
  });
  if (app.params.has('move')) setTimeout(() => mv.start(parseFloat(app.params.get('move')) || 0), 600);
  if (app.params.has('tour')) setTimeout(() => tour.start(parseFloat(app.params.get('tour')) || 0), 600);
}
