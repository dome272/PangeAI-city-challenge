// Panels, layer switches, clicks, labels and receipts.
// Rule for every number on screen: it is read from twin/data (packed from the plan files by analysis/twin/s07_pack.py)
// and carries a chip that says where it comes from: a PangeAI call_id, an own estimate with its method file,
// an outside source, open data, or "illustration" for choices made only for the drawing.
import * as THREE from 'three';
import { G, Y, heightAt, s2ll, pixelAt } from './geo.js';
import { COVER } from './terrain.js';
import { Ribbons, nearer, rgb } from './geom.js';

const REPO = 'https://github.com/dome272/pangeai-city-challenge/blob/main/';
const num = (v, d = 0) => Number(v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
const pg = (tool, id) => `<button class="chip pg" data-call="${id}" title="PangeAI tool call. Click to find it in the receipts.">${tool} ${id}</button>`;
function chips(text) {          // "read_sites a..., b..." -> one chip per call_id
  let tool = '';
  return [...String(text).matchAll(/(?:([a-z_]+)\s+)?([0-9a-f]{16})/g)].map((m) => { if (m[1]) tool = m[1]; return pg(tool, m[2]); }).join(' ');
}
const own = (doc, label = 'own estimate') => `<a class="chip own" href="${REPO}${doc}" target="_blank" rel="noopener" title="Own estimate, not a PangeAI number. Opens the method.">${label}</a>`;
const outside = (label, href) => `<a class="chip out" href="${href}" target="_blank" rel="noopener" title="Outside source, cited">${label}</a>`;
const open = (label) => `<span class="chip open" title="Open data used directly by the twin. See Sources.">${label}</span>`;
const DRAW = '<span class="chip draw" title="A choice made for the drawing. Not a plan number.">illustration</span>';
const GRID = pg('export_grid', '57c7b1a4a9f46a7e');
const short = (s) => String(s).replace(/^about /, '~').split(' (')[0];

export function initUI(app) {
  const T = app.data.twin, F = T.facts, U = app.terrain.uniforms, VIL = app.data.villages.villages;
  const ui = document.getElementById('ui'), state = app.state;
  const today = Object.fromEntries(T.today_rows.map((r) => [r.hazard.split(' (')[0], r.residents]));
  const planned = Object.fromEntries(T.exposure.map((r) => [r.hazard, r.plan]));
  const CHECK = pg('check_city', 'a6a427881d498520'), SITES = pg('read_sites', 'ec96b4cb49fe466a'), RULES = pg('list_layers', 'a453cb4bd9b84973');
  const flood = T.coast_levels, tide = Math.max(...Object.values(flood.storm_tide_rp1000_m)), floodLevel = tide + flood.sea_level_2100_m;

  const HAZ = [
    { id: 'quake', u: 'hQuake', name: 'Earthquake', color: '#ff3d97', rule: 'quake_pga', today: today['Quake shaking'], plan: `${num(T.stats.residents_2025)} (whole island)`, planSrc: GRID,
      fact: `Shaking here: ${F.pga} (475-year, on rock). Every 100 m cell of the island is in the zone.`, factSrc: own('data/siargao/quake_liquefaction_design_v1.md', 'own statistics') + GRID,
      answer: 'Cannot be avoided by siting. Homes are light, low and braced on stiff raft foundations; shelters, hospital, batteries and viaduct piers stand on deep piles.' },
    { id: 'liq', u: 'hLiq', name: 'Liquefaction', color: '#8f63f5', rule: 'liquefaction', today: today.Liquefaction, plan: planned.Liquefaction, planSrc: SITES,
      fact: `${F.liquefaction_classes}. The rest has no data.`, factSrc: own('data/siargao/quake_liquefaction_design_v1.md', 'own statistics') + GRID,
      answer: 'Nearly all mapped land is in the zone, every village included. The count goes up because the only land outside the zone is missing data, and nobody is placed there to game the number. Answer: raft foundations that can be re-levelled, ground improvement, deep piles.' },
    { id: 'slide', u: 'hSlide', name: 'Landslide', color: '#f2700a', rule: 'landslide', today: today.Landslide, plan: planned.Landslide, planSrc: SITES,
      answer: 'All nine villages lie outside the zone. Main roads that cross it are lifted onto canopy viaducts.' },
    { id: 'fire', u: 'hFire', name: 'Wildfire', color: '#ff2a05', rule: 'wildfire', today: today.Wildfire, plan: planned.Wildfire, planSrc: SITES,
      answer: 'All nine villages lie outside the zone. The four day-use refuge towers on the coast are inside it; they are non-combustible with a cleared ring, and nobody sleeps there.' },
    { id: 'flood', u: 'hFlood', name: 'Coastal flood', color: '#0d80ff', rule: 'flood_coast', today: today['Coastal flood'], plan: planned['Coastal flood'], planSrc: SITES,
      fact: `Sea drawn ${floodLevel.toFixed(2)} m higher: storm tide ${tide} m plus sea-level rise ${flood.sea_level_2100_m} m, on the 30 m surface model.`, factSrc: chips(flood.receipt),
      answer: 'Nobody sleeps within 300 m of the coast. The belt is replanted with mangrove and beach forest.' },
    { id: 'heat', u: 'hHeat', name: 'Heat', color: '#ffb020', rule: 'hot_days', today: today.Heat, plan: planned.Heat, planSrc: SITES,
      fact: `Up to ${Math.round(T.stats.hot_days_max)} days a year above 35 C in the grid.`, factSrc: GRID,
      answer: 'Island-wide by mid-century. The count goes up for the same data-gap reason as liquefaction. Answer: 70% canopy kept in every village, rooftop solar with batteries for cooling, shelters as cool rooms.' },
  ];
  const LAYERS = [
    { id: 'labels', name: 'Labels', on: true },
    { id: 'vill', name: 'Village sites', u: 'uVill' },
    { id: 'belt', name: 'Coast belt, 300 m: no beds', u: 'uBelt' },
    { id: 'bound', name: 'City boundary', u: 'uBound' },
    { id: 'pop', name: 'Residents 2025, 100 m grid', u: 'uPop' },
    { id: 'cover', name: 'Land cover, 10 m', u: 'uCover' },
    { id: 'reach', name: 'Tsunami refuge within a 400 m walk' },
    { id: 'geo', name: 'Rock type, for shelter siting only', u: 'uGeoMix' },
  ];

  // ------------------------------------------------------------------------------------------------ page skeleton
  ui.innerHTML = `
    <div id="top">
      <div class="panel brand"><h1>Siargao, rebuilt on honest ground</h1><p>3D digital twin. Every number carries its receipt.</p></div>
      <div class="panel seg" id="scenario" role="group" aria-label="Scenario">
        <button data-s="today">Today<small>2025</small></button><button data-s="plan">Redesign<small>9 villages inland</small></button>
      </div>
    </div>
    <div class="panel" id="left">
      <section>
        <h2>Worst-case hazards <span>${RULES}</span></h2>
        <div class="colhead"><span></span><span>residents in zone: today → redesign</span></div>
        ${HAZ.map((h) => { const r = T.layer_rules[h.rule]; return `<div class="hzrow"><label class="hz" data-h="${h.id}"><input type="checkbox"><span class="sw"></span><span class="dot" style="background:${h.color}"></span><span>${h.name}</span>
          <span class="nums"><b>${short(h.today)}</b> → <b class="${/worse/.test(h.plan) ? 'bad' : short(h.plan) === '0' ? 'good' : ''}">${short(h.plan)}</b></span></label><button class="info" data-info="${h.id}" title="What this layer shows and how the design answers it" aria-expanded="false">i</button></div>
          <div class="hzinfo" id="info-${h.id}"><p><em>${r.title}.</em> Worst case: ${r.worst_case}. In the zone if: ${r.in_zone_rule}. Data: ${r.licence}. ${RULES}</p>
          ${h.fact ? `<p>${h.fact} ${h.factSrc}</p>` : ''}<p><em>Redesign:</em> ${h.plan} residents in the zone ${h.planSrc}. ${h.answer}</p></div>`; }).join('')}
        <div class="btns"><button class="btn primary" id="all-on">All worst cases on</button><button class="btn" id="all-off">Clear</button></div>
        <p class="fine">Today: ${CHECK}. Redesign: residents × zone share of each village site, residents spread evenly, ${SITES}.</p>
      </section>
      <section>
        <h2>Map layers</h2>
        ${LAYERS.map((l) => `<label class="ly" data-l="${l.id}"><input type="checkbox" ${l.on ? 'checked' : ''}><span class="sw"></span><span>${l.name}</span></label>`).join('')}
      </section>
    </div>
    <div class="panel" id="compass" title="Turn the view north"><span>N</span><i></i></div>
    <div class="panel" id="right"><div class="card" id="card"></div></div>
    <div class="panel" id="legend"></div>
    <div class="panel" id="caption"></div>
    <div class="panel" id="bottom">
      <button class="btn primary" id="tour">▶ Fly-through, 3 min</button>
      <button class="btn" id="home">Whole island</button>
      <button class="btn" id="receipts">Receipts (${T.call_log.length})</button>
      <button class="btn" id="src">Sources</button>
    </div>
    <div class="panel" id="drawer"><div class="dr-head"><h2>Receipts: every PangeAI call behind this twin and the plan</h2><input id="logq" placeholder="Filter by id, tool or use" aria-label="Filter receipts"><button class="x" data-close="drawer">×</button></div>
      <div class="dr-body"><table class="log"><thead><tr><th>call_id</th><th>Tool</th><th>Asked</th><th>Answer</th><th>Used for</th></tr></thead><tbody id="logrows"></tbody></table></div></div>
    <div class="panel" id="sources"><div class="dr-head"><h2>Sources and what is illustration</h2><button class="x" data-close="sources">×</button></div><div class="dr-body" id="srcbody"></div></div>`;
  const $ = (id) => document.getElementById(id);

  // ------------------------------------------------------------------------------------------- layers and hazards
  const targets = {};
  for (const h of HAZ) targets[h.u] = 0;
  for (const l of LAYERS) if (l.u) targets[l.u] = 0;
  targets.uDim = 0; targets.flood = 0;
  let floodNow = 0;

  // rings that show a 400 m walk around every tsunami refuge (towers and raised shelters); built on first use
  let reach = null;
  function buildReach() {
    const R = new Ribbons(), circle = (x, z, r) => { const p = []; for (let i = 0; i <= 72; i++) { const a = i * Math.PI / 36; p.push(x + Math.cos(a) * r, z + Math.sin(a) * r); } return p; };
    for (const p of app.picks) {
      if (p.kind === 'tower' || p.kind === 'daytower') R.add(circle(p.x, p.z, 400), 9, Y, 3, rgb('#fbbf24'), 14);
      else if (p.kind === 'shelter' && !p.data.underground) R.add(circle(p.x, p.z, 400), 9, Y, 3, rgb('#f87171'), 14);
    }
    reach = new THREE.Mesh(R.build(), nearer(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), 0.997));
    reach.matrixAutoUpdate = false; reach.renderOrder = 4;
    app.scene.add(reach);
  }

  function sync() {
    for (const h of HAZ) { const on = state.hazards.has(h.id); targets[h.u] = on ? 1 : 0; ui.querySelector(`.hz[data-h="${h.id}"] input`).checked = on; }
    for (const l of LAYERS) { const on = state.layers.has(l.id); if (l.u) targets[l.u] = on ? 1 : 0; ui.querySelector(`.ly[data-l="${l.id}"] input`).checked = on; }
    targets.uDim = state.hazards.size ? 1 : 0;
    targets.flood = state.hazards.has('flood') ? 1 : 0;
    if (state.layers.has('reach') && !reach) buildReach();
    if (reach) reach.visible = state.layers.has('reach') && state.scenario === 'plan';
    for (const b of $('scenario').children) b.classList.toggle('on', b.dataset.s === state.scenario);
    legend();
  }
  app.setHazard = (id, on) => { on ? state.hazards.add(id) : state.hazards.delete(id); sync(); };
  app.setLayer = (id, on) => { on ? state.layers.add(id) : state.layers.delete(id); sync(); };
  app.onState = () => { sync(); overview(); };
  state.layers.add('labels');
  ui.querySelectorAll('.hz input').forEach((el) => el.addEventListener('change', () => app.setHazard(el.closest('.hz').dataset.h, el.checked)));
  ui.querySelectorAll('.ly input').forEach((el) => el.addEventListener('change', () => app.setLayer(el.closest('.ly').dataset.l, el.checked)));
  ui.querySelectorAll('.info').forEach((b) => b.addEventListener('click', () => {
    const el = $(`info-${b.dataset.info}`), on = !el.classList.contains('on');
    ui.querySelectorAll('.hzinfo.on').forEach((x) => x.classList.remove('on'));
    ui.querySelectorAll('.info').forEach((x) => x.setAttribute('aria-expanded', 'false'));
    el.classList.toggle('on', on); b.setAttribute('aria-expanded', String(on));
  }));
  $('all-on').onclick = () => { HAZ.forEach((h) => state.hazards.add(h.id)); sync(); };
  $('all-off').onclick = () => { state.hazards.clear(); sync(); };
  for (const b of $('scenario').children) b.onclick = () => app.setScenario(b.dataset.s);

  function legend() {
    const parts = [];
    if (state.hazards.has('flood')) parts.push(`<div class="lg"><b>Coastal flood</b><p>${HAZ[4].fact} ${HAZ[4].factSrc} The coloured zone is PangeAI's own ${GRID}.</p></div>`);
    if (state.layers.has('pop')) parts.push(`<div class="lg"><b>Residents 2025</b><div class="swatches"><span><i style="background:#ffd933"></i>few</span><span><i style="background:#ff1a80"></i>many per 100 m cell</span></div><p>PangeAI population grid ${GRID}</p></div>`);
    if (state.layers.has('cover')) parts.push(`<div class="lg"><b>Land cover${state.scenario === 'plan' ? ', redesign' : ' today'}</b><div class="swatches">${COVER.slice(1, state.scenario === 'plan' ? 13 : 9).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
      <p>ESA WorldCover 2021, 10 m ${open('ESA WorldCover')}${state.scenario === 'plan' ? '. Redesign classes follow the replanting rules ' + own('data/siargao/replanting_plan.md', 'plan rules') + ' and the drawn village layout ' + DRAW : ''}</p></div>`);
    if (state.layers.has('geo')) parts.push(`<div class="lg"><b>Rock type (used to site shelters, not as a hazard argument)</b><div class="swatches"><span><i style="background:#8cbff2"></i>Siargao Limestone</span><span><i style="background:#edcc73"></i>Quaternary Alluvium</span><span><i style="background:#73b373"></i>Dinagat Ophiolite</span><span><i style="background:#c78c59"></i>Sapao Formation</span></div>
      <p>Traced by hand from Fig. 1 of Pacle et al. 2026 ${outside('doi:10.5194/isprs-annals-X-5-W4-2025-353-2026', 'https://doi.org/10.5194/isprs-annals-X-5-W4-2025-353-2026')} ${own('data/siargao/geology_v1.md', 'method')}</p></div>`);
    if (state.layers.has('reach')) parts.push(`<div class="lg"><b>Tsunami refuge within a 400 m walk</b><div class="swatches"><span><i style="background:#fbbf24"></i>refuge tower</span><span><i style="background:#f87171"></i>raised shelter</span></div>
      <p>${F.tower_walk_rule} ${own('data/siargao/refuge_towers_v1.md', 'own rule')} PangeAI has no tsunami layer ${RULES}; the wave heights behind the rule (Mw 8.5: ${F.tsunami_mw85_m}, Mw 9.0: ${F.tsunami_mw90_m} on the modelled coast) are from Heidarzadeh et al. 2025 ${outside('doi:10.1016/j.oceaneng.2025.120985', 'https://doi.org/10.1016/j.oceaneng.2025.120985')}, read through a summary.</p></div>`);
    if (state.layers.has('belt')) parts.push(`<div class="lg"><b>Coast belt, 300 m</b><p>${fact('Coastal belt (300 m)')}</p></div>`);
    $('legend').innerHTML = parts.join('');
    $('legend').classList.toggle('on', parts.length > 0);
  }
  const fact = (name) => { const f = T.replant_facts.find((x) => x.fact === name); return f ? `${f.value} ${chips(f.receipt)}` : ''; };

  // ------------------------------------------------------------------------------------------------- info cards
  let selected = null;
  const cardEl = $('card');
  function card({ kicker, title, sub, rows = [], notes = [], extra = '', closable = true }) {
    cardEl.innerHTML = `<div class="card-head"><div><div class="kicker">${kicker}</div><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${closable ? '<button class="x" data-act="close" title="Back to the overview">×</button>' : ''}</div>
      <div class="rows">${rows.map((r) => r.head ? `<h3>${r.head} ${r.src || ''}</h3>` : `<div class="row"><div class="k">${r.k}</div><div class="v">${r.v}</div>${r.src ? `<div class="s">${r.src}</div>` : ''}</div>`).join('')}</div>
      ${notes.map((n) => `<p class="note${n.startsWith('!') ? ' honest' : ''}">${n.replace(/^!/, '')}</p>`).join('')}${extra}`;
    $('right').scrollTop = 0;
  }
  const HC = T.hazard_check;
  const yn = (v) => v === 'no' ? '<span class="ok">outside</span>' : v === 'yes' ? '<span class="warn">inside</span>' : `<span class="muted">${v}</span>`;
  function pointCheck(id) {
    const h = HC[id];
    if (!h) return [];
    return [{ head: 'PangeAI check at this point', src: pg('read_sites', h.read_sites_call_id) },
      { k: 'Coastal flood zone', v: yn(h.flood_coast_zone) }, { k: 'River flood zone', v: yn(h.flood_river_zone) }, { k: 'Landslide zone', v: yn(h.landslide_zone) },
      { k: 'Wildfire zone', v: yn(h.wildfire_zone) }, { k: 'Liquefaction zone', v: yn(h.liquefaction_zone) }, { k: 'Earthquake zone', v: yn(h.quake_zone) },
      { k: 'Surface elevation', v: `${h.surface_elevation_m} m, trees included` }];
  }
  const vbtn = () => `<div class="vlist">${VIL.map((v) => `<button class="btn" data-go="${v.id}">${v.id}<small>${num(v.residents)} residents</small></button>`).join('')}</div>`;

  function overview() {
    selected = null; marker.visible = false;
    if (state.scenario === 'plan') {
      const towers = app.picks.filter((p) => p.kind === 'tower').length, day = app.picks.filter((p) => p.kind === 'daytower').length, net = T.roads.total_plan_network;
      card({ closable: false, kicker: 'Redesign', title: 'Nine villages on the safest ground there is',
        sub: 'Everyone moves inland, out of every hazard that siting can avoid. The ones it cannot avoid are built for and stated openly.',
        rows: [
          { head: 'Residents in each hazard zone', src: `${CHECK} ${SITES}` },
          ...HAZ.map((h) => ({ k: h.name, v: `${short(h.today)} → <b class="${/worse/.test(h.plan) ? 'warn' : short(h.plan) === '0' ? 'ok' : ''}">${h.plan}</b>` })),
          { head: 'What is drawn' },
          { k: 'Villages', v: `${VIL.length} sites, ${num(T.summary.village_km2, 1)} km², ${num(T.stats.residents_2025)} residents`, src: pg('save_shapes', '201072734ffd30c2') + SITES },
          { k: 'Homes', v: `${num(T.homes.homes_total)} terraced homes, solar on every roof`, src: DRAW + own('data/siargao/quake_liquefaction_design_v1.md', 'house standard') },
          { k: 'Shelters', v: `${F.shelters_total}; ${F.shelters_within_1km_pct}% of residents within 1 km; ${F.shelters_floor_m2} m² of floor`, src: own('data/siargao/shelters_v3.md') + pg('save_shapes', 'fd650763e8ee2035') },
          { k: 'Refuge towers', v: `${towers} in villages, ${day} at day-use places on the coast`, src: own('data/siargao/refuge_towers_v1.md') },
          { k: 'Plan roads', v: `${num(net.km, 1)} km, of which ${num(net.km_viaduct, 1)} km lifted over the landslide zone`, src: own('analysis/twin/s03_roads.py', 'own measurement') + pg('export_features', 'a3e37f561ab2d820') + GRID },
          { k: 'Power', v: `${T.microgrid_total.solar_mwp} MWp rooftop solar, ${T.microgrid_total.battery_mwh} MWh batteries, one microgrid per village`, src: own('data/siargao/solar_microgrid_v1.md') },
          { k: 'Replanting', v: `${F.replant_ha} ha of vacated land; green land ${F.green_net}`, src: own('data/siargao/replanting_plan.md') },
        ],
        notes: ['!Siargao is hard to make safe: the whole island is in the earthquake zone and nearly all mapped land is liquefaction ground. On PangeAI\'s counts, liquefaction and heat exposure go up in this plan. We show that instead of hiding it.',
          'Click anything in the scene for its numbers: a village, a shelter, a tower, a road, the coast belt or any spot of ground.'],
        extra: vbtn() });
    } else {
      const b = app.data.buildings.length / 6;
      card({ closable: false, kicker: 'Today, 2025', title: 'Siargao Island',
        sub: `${num(T.stats.residents_2025)} residents. City boundary: ${T.call_log.find((c) => c.call_id === 'fadf453fe5ba136b').result}.`,
        rows: [
          { head: 'Residents in each hazard zone today', src: CHECK },
          ...T.today_rows.map((r) => ({ k: r.hazard, v: r.residents })),
          { head: 'What is drawn' },
          { k: 'Terrain', v: `Copernicus DEM GLO-30, 30 m posts, true scale. Matches PangeAI's elevation layer (r = ${T.checks.elevation.correlation.toFixed(3)} on ${num(T.checks.elevation.cells)} cells)`, src: open('Copernicus DEM') + pg('list_layers', 'e247144ad1074cb9') + GRID },
          { k: 'Image', v: 'Sentinel-2, 10 August 2019, 10 m', src: chips('find_scenes 9ff371b1202970ca, 0d8993bc7c2ebf17') },
          { k: 'Forest and mangroves', v: `Every tree placed from ESA WorldCover 2021, 10 m: ${num(T.checks.cover.city_ha_by_class_today.mangroves)} ha of mangroves, ${num(T.checks.cover.city_ha_by_class_today['tree cover'])} ha of tree cover in the city`, src: open('ESA WorldCover') + own('analysis/twin/s05_plan_basemap.py', 'own pixel count') },
          { k: 'Buildings', v: `${num(b)} footprints, drawn one storey high (the data has no heights)`, src: open('Overture Maps') + DRAW },
          { k: 'Coast belt, 300 m', v: fact('Coastal belt (300 m)') },
        ],
        notes: ['Switch to <b>Redesign</b> at the top to see where everyone moves, or play the fly-through.'] });
    }
  }

  function showVillage(id) {
    const v = VIL.find((x) => x.id === id), p = T.village_props[id], E = chips('read_sites e32fc3739effef99, dbbd32207c6b18b8, ec9576c8ba9e6172'), M = own('data/siargao/solar_microgrid_v1.md');
    card({ kicker: 'Village site', title: `${v.name}${id === 'V01' ? ', island hub' : ''}`, sub: v.hub.role,
      rows: [
        { k: 'Residents', v: num(v.residents), src: own('data/siargao/README.md', 'own split of the 2025 residents, about 75 per ha') },
        { k: 'Site', v: `${v.area_km2} km²`, src: pg('save_shapes', '201072734ffd30c2') },
        { head: 'PangeAI check of the site', src: SITES },
        { k: 'Landslide, wildfire, coastal flood, river flood', v: '<span class="ok">zone share 0 for all four</span>' },
        { k: 'Earthquake and liquefaction', v: '<span class="warn">inside, like nearly all of the island</span>' },
        { head: 'As drawn', src: DRAW },
        { k: 'Homes', v: `${num(v.homes)}, two storeys, ${T.homes.house.footprint_m2} m² footprint, raft foundation, solar roof` },
        { k: 'Lanes', v: `${num(v.lane_km, 1)} km in ${v.blocks} forest blocks` },
        { k: 'Canopy kept', v: `${Math.round(v.canopy_kept_share * 100)}% (plan rule: at least 70%)`, src: own('data/siargao/replanting_plan.md', 'plan rule') },
        { head: 'Power: one microgrid' },
        { k: 'Solar yield', v: `${p.energy.pvout} kWh per kWp a day`, src: E },
        { k: 'Rooftop solar', v: `${p.microgrid.solar_mwp} MWp needed, roofs fit ${p.microgrid.roof_mwp} MWp`, src: M },
        { k: 'Battery', v: `${p.microgrid.battery_mwh} MWh, ${p.microgrid.battery_mw} MW`, src: M },
        { k: 'Nearest substation', v: /^[\d.]+$/.test(p.energy.substation_km) ? `${p.energy.substation_km} km away` : p.energy.substation_km, src: E },
        { head: 'Safety net' },
        { k: 'Shelters', v: v.shelters.map((s) => `<a href="#" data-pick="${s.id}">${s.id}</a>`).join(', '), src: own('data/siargao/shelters_v3.md') },
        { k: 'Refuge towers', v: v.towers.length ? v.towers.map((t) => `<a href="#" data-pick="${t.id}">${t.id}</a>`).join(', ') : 'none needed by the 400 m rule', src: own('data/siargao/refuge_towers_v1.md') },
        { k: 'Road routes to the island hub', v: p.roads ? `${p.roads.independent_routes} independent routes, ${p.roads.km_to_island_hub} km` : 'this is the island hub', src: own('data/siargao/road_redundancy_v1.json', 'own rough check') },
      ],
      notes: ['Where each home and lane stands is an illustration. The plan fixes the site, the residents, the shelters and the towers.'] });
  }

  function showShelter(p) {
    const s = p.data, cand = s.kind.includes('candidate'), S = own('data/siargao/shelters_v3.md');
    card({ kicker: s.underground ? (cand ? 'Underground shelter, candidate site' : 'Underground shelter') : 'Raised shelter', title: s.id, sub: `${s.kind}, serves ${s.villages.join(' and ')}`,
      rows: [
        { k: 'Residents assigned', v: num(s.residents), src: S },
        { k: 'Usable floor', v: `${num(s.usable_floor_m2)} m² at ${F.shelter_m2_per_person} m² a person`, src: S + own('data/siargao/shelters_v3.md', 'FEMA P-361 Table B5-2, via a secondary source') },
        { k: 'Farthest resident', v: `${s.farthest_resident_km} km`, src: S },
        ...(s.underground ? [
          { k: 'Rock', v: `Siargao Limestone on the traced geology map${cand ? '. Needs a rock survey before it counts' : ''}`, src: outside('Pacle et al. 2026', 'https://doi.org/10.5194/isprs-annals-X-5-W4-2025-353-2026') + own('data/siargao/geology_v1.md', 'method') },
          { k: 'Use', v: 'Typhoons and heat. Closed during tsunami alerts: up, never down', src: own('data/siargao/tsunami_v1.md', 'design rule') },
        ] : [
          { k: 'Building', v: `${T.homes.shelter_storeys} storeys on piles, ${num(s.footprint_m2)} m² footprint, open underneath`, src: DRAW },
          { k: 'Tsunami', v: 'The roof is a refuge deck above 20 m elevation', src: own('data/siargao/tsunami_v1.md', 'design rule') },
        ]),
        ...pointCheck(s.id),
      ],
      notes: ['The point is inside the liquefaction zone like the rest of the island, so the shelter stands on deep piles or in rock.'] });
  }

  function showTower(p) {
    const t = p.data, day = p.kind === 'daytower', D = own('data/siargao/refuge_towers_v1.md');
    card({ kicker: day ? 'Day-use refuge tower on the coast' : 'Tsunami refuge tower', title: day ? `${t.id}, ${t.place}` : t.id, sub: day ? 'For visitors and workers. Nobody sleeps here.' : `In ${p.village}`,
      rows: [
        { k: 'Deck above ground', v: `${t.deck_above_ground_m} m`, src: D },
        { k: 'Deck rule', v: F.tower_deck_rule, src: own('data/siargao/refuge_towers_v1.md', 'own design assumption') },
        ...(day ? [] : [{ k: 'Exposed residents within 400 m', v: num(t.exposed_residents_within_400m), src: D }]),
        { k: 'Distance to the coast', v: `${t.coast_km} km`, src: D },
        ...pointCheck(t.id),
      ],
      notes: day ? ['!This tower is inside the wildfire zone (built-up land next to vegetation). Ground outside every zone is 0.4 to 1.4 km away, too far for a 10 minute warning, so the tower stays where visitors are and is built non-combustible with a cleared ring.'] :
        ['PangeAI has no tsunami layer. The tower rule rests on a cited outside study and own assumptions: see the layer "Tsunami refuge within a 400 m walk".'] });
  }

  const ROLE = { primary: 'Main road, hardened in place', secondary: 'Main road, hardened in place', cross_island: 'Cross-island road, the second spine', local_upgrade: 'Local road, upgraded', new_link: 'New access link' };
  function showRoad(hit) {
    const r = hit.road, S = T.roads.stats[r.role], all = T.roads.total_plan_network, M = own('analysis/twin/s03_roads.py', 'own measurement');
    card({ kicker: hit.lifted ? 'Canopy viaduct' : 'Plan road', title: ROLE[r.role] || 'Plan road', sub: hit.lifted ? 'This stretch crosses the landslide zone, so the road is lifted on piers and the forest stays underneath.' : 'On the ground here: outside the landslide zone.',
      rows: [
        { k: 'This class', v: `${num(S.km, 1)} km, ${num(S.km_viaduct, 1)} km of it lifted`, src: M },
        { k: 'Whole plan network', v: `${num(all.km, 1)} km, ${num(all.km_viaduct, 1)} km lifted`, src: M },
        { k: 'Rule for lifting', v: 'The road lies in a 100 m cell with any landslide share', src: GRID + RULES },
        { k: 'Road lines', v: 'Overture Maps 2026-11-18.0', src: pg('export_features', 'a3e37f561ab2d820') + open('Overture Maps') },
        { k: 'Plan document', v: `Spine ${F.spine_km}; ${F.spine_landslide_km.toLowerCase()} crosses the landslide zone; new links ${F.new_roads_km}`, src: own('data/siargao/master_plan_v1.md', 'plan estimate on simplified lines') },
      ],
      notes: ['Deck height, pier spacing and ramps are an illustration. The measured lengths differ a little from the plan document because the twin uses the detailed road lines.'] });
  }

  function showBelt() {
    const c = T.checks.cover;
    card({ kicker: 'Coast belt, 300 m', title: 'Nobody sleeps here any more', sub: 'Mangrove on sheltered shores, beach forest on open shores. Surf, boardwalks and day use stay.',
      rows: [
        { k: 'Today', v: fact('Coastal belt (300 m)') },
        { k: 'Land cover today', v: fact('Coastal belt land cover') },
        { k: 'Replanted in the belt, as drawn', v: `${num(c.plan_ha['replanted mangrove and beach forest'])} ha`, src: own('analysis/twin/s05_plan_basemap.py', 'own pixel count') + open('ESA WorldCover') },
        { k: 'Replanted island-wide, plan', v: `${F.replant_ha} ha; green land ${F.green_net}; carbon ${F.carbon_net}`, src: own('data/siargao/replanting_plan.md') },
      ],
      notes: ['The belt is a brake on smaller waves and debris. It is not a barrier against a large tsunami.'] });
  }

  function showAirport() {
    card({ kicker: 'Kept', title: T.airport.name.replace(' (kept)', ''), sub: 'The airport stays where it is.',
      rows: [{ k: 'PangeAI check', v: F.airport, src: chips(T.airport.receipt) }] });
  }

  function showPlace(d) {
    card({ kicker: state.scenario === 'plan' ? 'Day-use place' : 'Place', title: d.name, sub: state.scenario === 'plan' ? 'Stays as a low day-use place: boardwalks, cafes, boat landings. No beds.' : 'A town on the coast today.',
      rows: [
        { k: 'Position', v: d.note, src: GRID },
        ...(state.scenario === 'plan' ? [{ k: 'Buildings kept in the drawing', v: 'Those within 150 m of the refuge tower', src: DRAW }] : []),
      ] });
  }

  function showGround(x, z) {
    const [lon, lat] = s2ll(x, z), g = T.grid, L = app.gridTex.layers;
    const col = Math.floor((lon - g.west) / g.res_deg), row = Math.floor((g.north - lat) / g.res_deg), i = row * g.w + col;
    const inside = col >= 0 && row >= 0 && col < g.w && row < g.h && L.valid[i];
    const pi = pixelAt(x, z), ct = pi >= 0 ? app.data.coverToday[pi] : 0, cp = pi >= 0 ? app.data.coverPlan[pi] : 0;
    const pct = (a) => `${Math.round(a[i] / 2.55)}% of the cell`;
    const rows = [
      { k: 'Position', v: `${lat.toFixed(5)} N, ${lon.toFixed(5)} E` },
      { k: 'Surface height', v: ct === 0 ? 'water (the sea floor in the twin is drawn, not surveyed)' : `${heightAt(x, z).toFixed(1)} m, trees included`, src: open('Copernicus DEM') + pg('list_layers', 'e247144ad1074cb9') },
      { k: 'Land cover today', v: COVER[ct][0], src: open('ESA WorldCover') },
    ];
    if (state.scenario === 'plan' && cp !== ct) rows.push({ k: 'Land cover, redesign', v: COVER[cp][0], src: own('data/siargao/replanting_plan.md', 'plan rules') + DRAW });
    if (inside) rows.push({ head: 'PangeAI 100 m cell', src: GRID },
      { k: 'Residents 2025', v: num(app.gridTex.pop[i] / 10, 1) }, { k: 'Building footprint', v: `${num(app.gridTex.built[i])} m²` },
      { k: 'Earthquake shaking', v: `${(L.pga_x100[i] / 100).toFixed(2)} g, 475-year` },
      { k: 'Liquefaction zone', v: `${pct(L.liq_zone)}${L.liq_vhigh[i] > 127 ? ', very high' : L.liq_high[i] > 127 ? ', high' : ''}` },
      { k: 'Landslide zone', v: pct(L.landslide) }, { k: 'Wildfire zone', v: pct(L.wildfire) }, { k: 'Coastal flood zone', v: pct(L.flood_coast) },
      { k: 'Days above 35 C, 2041-2060', v: `${L.hot_days[i]} a year` });
    card({ kicker: 'This spot', title: inside ? 'Ground data' : 'Outside the city boundary', rows, notes: inside ? [] : ['No PangeAI grid cell here: the hazard grid was exported for the city boundary only.'] });
  }

  // selection marker
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide }));
  marker.renderOrder = 20; marker.visible = false;
  app.scene.add(marker);
  function mark(x, y, z, r) { marker.position.set(x, y + 1.5, z); marker.scale.setScalar(r); marker.visible = true; }

  function select(p, fly) {
    selected = p;
    if (p.kind === 'shelter') { showShelter(p); mark(p.x, p.y, p.z, p.r + 8); }
    else if (p.kind === 'tower' || p.kind === 'daytower') { showTower(p); mark(p.x, p.y, p.z, 14); }
    else if (p.kind === 'hub' || p.kind === 'village') { showVillage(p.id); const v = VIL.find((q) => q.id === p.id); mark(v.hub.x, Y(v.hub.x, v.hub.z), v.hub.z, v.hub.r + 6); p = { ...p, x: v.hub.x, z: v.hub.z, y: Y(v.hub.x, v.hub.z), r: 260 }; }
    else if (p.kind === 'road') { showRoad(p.hit); mark(p.x, Y(p.x, p.z), p.z, 22); }
    else if (p.kind === 'belt') { showBelt(); mark(p.x, Math.max(Y(p.x, p.z), 0), p.z, 40); }
    else if (p.kind === 'airport') { showAirport(); marker.visible = false; }
    else if (p.kind === 'place') { showPlace(p.data); marker.visible = false; }
    else { showGround(p.x, p.z); mark(p.x, Math.max(Y(p.x, p.z), 0), p.z, 50); }
    if (fly) flyTo(p.x, p.y === undefined ? Math.max(Y(p.x, p.z), 0) : p.y, p.z, Math.max(260, (p.r || 60) * 5));
  }
  app.select = select;
  const byId = (id) => app.picks.find((p) => p.id === id && p.kind !== 'hub') || (VIL.find((v) => v.id === id) && { kind: 'village', id });

  cardEl.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-go],[data-pick]');
    if (!t) return;
    e.preventDefault();
    if (t.dataset.act === 'close') overview();
    else if (t.dataset.go) { if (state.scenario !== 'plan') app.setScenario('plan'); select({ kind: 'village', id: t.dataset.go }, true); }
    else if (t.dataset.pick) select(byId(t.dataset.pick), true);
  });

  // ------------------------------------------------------------------------------------------------------ clicks
  const zones = app.data.zones;
  const zoneAt = (x, z) => {
    const c = Math.floor((x + G.SX / 2) / G.SX * zones.width), r = Math.floor((z + G.SZ / 2) / G.SZ * zones.height);
    if (c < 0 || r < 0 || c >= zones.width || r >= zones.height) return [0, 0, 0];
    const o = (r * zones.width + c) * 4;
    return [Math.round(zones.data[o] / 25), zones.data[o + 1], zones.data[o + 2]];
  };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function groundHit(o, d) {
    let t = 0, prev = 0;
    for (let i = 0; i < 3000 && t < 250000; i++) {
      t += Math.max(5, t * 0.012);
      if (o.y + d.y * t < Math.max(Y(o.x + d.x * t, o.z + d.z * t), 0)) {
        let a = prev, b = t;
        for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (o.y + d.y * m < Math.max(Y(o.x + d.x * m, o.z + d.z * m), 0)) b = m; else a = m; }
        return { t: b, x: o.x + d.x * b, z: o.z + d.z * b };
      }
      prev = t;
    }
    return null;
  }
  function pickAt(cx, cy) {
    const rect = app.renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, app.camera);
    const o = ray.ray.origin, d = ray.ray.direction, g = groundHit(o, d), planOn = state.scenario === 'plan';
    if (planOn) {
      let best = null, bt = g ? g.t + 30 : 1e9;
      for (const p of app.picks) {
        if (p.kind === 'hub') continue;
        const R = Math.max(p.r * 0.8, p.h / 2), ox = o.x - p.x, oy = o.y - (p.y + p.h / 2), oz = o.z - p.z;
        const b = ox * d.x + oy * d.y + oz * d.z, disc = b * b - (ox * ox + oy * oy + oz * oz - R * R);
        if (disc < 0) continue;
        const t = -b - Math.sqrt(disc);
        if (t > 0 && t < bt) { bt = t; best = p; }
      }
      if (best) return best;
    }
    if (!g) return null;
    const [vil, belt, air] = zoneAt(g.x, g.z);
    if (planOn) {
      const hub = app.picks.find((p) => p.kind === 'hub' && Math.hypot(p.x - g.x, p.z - g.z) < p.r);
      if (hub) return hub;
      const hit = app.roads.nearest(g.x, g.z, 16);
      if (hit) return { kind: 'road', hit, x: g.x, z: g.z };
    }
    if (air > 100) return { kind: 'airport', x: g.x, z: g.z };
    const place = T.day_use.find((q) => Math.hypot(q.xz[0] - g.x, q.xz[1] - g.z) < 160);
    if (place && (planOn || true)) { const tw = planOn && T.day_use_towers.find((q) => Math.hypot(q.x - g.x, q.z - g.z) < 150); if (tw || !planOn) return { kind: 'place', data: place, x: g.x, z: g.z }; }
    if ((planOn || state.layers.has('vill')) && vil >= 1 && vil <= VIL.length) return { kind: 'village', id: VIL[vil - 1].id, x: g.x, z: g.z };
    if ((planOn || state.layers.has('belt')) && belt > 128 && Y(g.x, g.z) > 0) return { kind: 'belt', x: g.x, z: g.z };
    return { kind: 'ground', x: g.x, z: g.z };
  }
  let down = null;
  const cv = app.renderer.domElement;
  cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; if (app.tour && app.tour.playing) app.tour.stop(); });
  cv.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5 || performance.now() - down.t > 500) return;
    const p = pickAt(e.clientX, e.clientY);
    if (p) select(p, false);
  });
  cv.addEventListener('wheel', () => { if (app.tour && app.tour.playing) app.tour.stop(); }, { passive: true });

  // ---------------------------------------------------------------------------------------------- camera moves
  let fly = null;
  function flyTo(x, y, z, dist, secs = 1.6) {
    const cam = app.camera, c = app.controls, dir = new THREE.Vector3().subVectors(cam.position, c.target);
    dir.y = 0;
    if (dir.lengthSq() < 1) dir.set(0.4, 0, 1);
    dir.normalize();
    const to = new THREE.Vector3(x + dir.x * dist * 0.78, y + dist * 0.62, z + dir.z * dist * 0.78);
    fly = { t: 0, secs, p0: cam.position.clone(), q0: c.target.clone(), p1: to, q1: new THREE.Vector3(x, y, z) };
  }
  app.flyTo = flyTo;
  app.home = () => { fly = { t: 0, secs: 2, p0: app.camera.position.clone(), q0: app.controls.target.clone(), p1: new THREE.Vector3(6500, 21000, 30000), q1: new THREE.Vector3(0, 0, 1500) }; };
  $('home').onclick = () => { app.home(); overview(); };
  $('compass').onclick = () => {
    const c = app.controls, cam = app.camera, d = Math.hypot(cam.position.x - c.target.x, cam.position.z - c.target.z);
    fly = { t: 0, secs: 0.9, p0: cam.position.clone(), q0: c.target.clone(), p1: new THREE.Vector3(c.target.x, cam.position.y, c.target.z + Math.max(d, 1)), q1: c.target.clone() };
  };

  // -------------------------------------------------------------------------------------------- receipts, sources
  const logRows = $('logrows');
  function renderLog(q = '', hit = '') {
    const s = q.toLowerCase();
    logRows.innerHTML = T.call_log.filter((c) => !s || Object.values(c).join(' ').toLowerCase().includes(s)).map((c) =>
      `<tr class="${c.call_id === hit ? 'hit' : ''}" id="log-${c.call_id}"><td class="id">${c.call_id}</td><td>${c.tool}</td><td>${c.args}</td><td>${c.result}</td><td>${c.used_for}</td></tr>`).join('');
  }
  function openLog(id = '') {
    $('logq').value = ''; renderLog('', id);
    $('drawer').classList.add('on'); $('sources').classList.remove('on');
    const row = id && $(`log-${id}`);
    if (row) row.scrollIntoView({ block: 'center' });
  }
  $('logq').addEventListener('input', (e) => renderLog(e.target.value));
  $('receipts').onclick = () => openLog();
  document.addEventListener('click', (e) => {
    const c = e.target.closest('.chip.pg');
    if (c) { e.preventDefault(); openLog(c.dataset.call); return; }
    const x = e.target.closest('[data-close]');
    if (x) $(x.dataset.close).classList.remove('on');
  });
  $('srcbody').innerHTML = `
    <h3>How to read the chips</h3>
    <p>${pg('tool', 'call_id')} a PangeAI tool call, listed under Receipts and in <a href="${REPO}data/siargao/call_log.csv" target="_blank" rel="noopener">call_log.csv</a> and <a href="${REPO}data/siargao/twin_call_log.csv" target="_blank" rel="noopener">twin_call_log.csv</a>.
    ${own('analysis/twin/README.md')} a number we worked out ourselves; the chip opens the method. ${outside('outside source', REPO + 'data/siargao/tsunami_v1.md')} a cited publication. ${open('open data')} a public dataset the twin reads directly. ${DRAW} a choice made only for the drawing.</p>
    <h3>Terrain</h3><p>Copernicus DEM GLO-30, 1 arc-second (about 30 m), drawn at full resolution and true scale. It is the dataset behind PangeAI's elevation layer (list_layers e247144ad1074cb9) and it is a surface model: heights include tree canopy and roofs. Checked against PangeAI's 100 m elevation band: correlation ${T.checks.elevation.correlation.toFixed(3)}, mean absolute difference ${T.checks.elevation.mean_abs_diff_m.toFixed(2)} m. The sea floor is not surveyed: its shape in the twin is drawn.</p>
    <p>© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.</p>
    <h3>Image</h3><p>Copernicus Sentinel-2 L2A true colour, 10 August 2019 (tiles 51PZM and 51PZL), found with PangeAI find_scenes 9ff371b1202970ca and 0d8993bc7c2ebf17. Contains modified Copernicus Sentinel data 2019. Colours were graded; shallow water is redrawn from the same image.</p>
    <h3>Forest, mangroves, land cover</h3><p>ESA WorldCover 2021 v200, 10 m (the dataset behind PangeAI's land_cover layer). © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium, CC BY 4.0. Every tree in the twin is placed on a pixel of the matching class.</p>
    <h3>Roads and buildings</h3><p>Overture Maps Foundation, release 2026-11-18.0 (the release PangeAI export_features a3e37f561ab2d820 serves): ${num(app.data.buildings.length / 6)} building footprints and the road lines. Includes data © OpenStreetMap contributors, ODbL. The data has no building heights, so today's buildings are drawn one storey high.</p>
    <h3>Hazards, residents, buildings per cell</h3><p>PangeAI export_grid 57c7b1a4a9f46a7e, 100 m. Zone rules and data licences as returned by list_layers a453cb4bd9b84973; they are quoted in the legend when a hazard layer is on.</p>
    <h3>The plan</h3><p>Village sites, shelters, towers, roads to keep, coast belt and all counts come from the plan files in <a href="${REPO}data/siargao/README.md" target="_blank" rel="noopener">data/siargao</a>. The twin reads them; it does not change them.</p>
    <h3>What is illustration</h3><ul>
      <li>Where each home and lane stands inside a village, and the look of homes, hubs, shelters and towers. The plan fixes sites, residents, shelter and tower positions, shelter floor areas and tower deck heights.</li>
      <li>${num(T.homes.homes_total)} homes is the count in the plan's house standard (a design proposal), shared between the villages by residents. It is not a PangeAI number.</li>
      <li>Viaduct deck height, pier spacing and ramps. Which stretches are lifted follows the landslide rule.</li>
      <li>Tree shapes and sizes, roof colours, the sea floor.</li></ul>
    <h3>Outside sources</h3><ul>
      <li>Rock types: Pacle, Arizala, Salisid, Cauba Jr. 2026, ISPRS Annals X-5/W4-2025, 353-359, doi:10.5194/isprs-annals-X-5-W4-2025-353-2026, CC BY 4.0, Fig. 1 traced by hand. Used for shelter siting only.</li>
      <li>Tsunami heights: Heidarzadeh et al. 2025, Ocean Engineering 329, 120985. Read through a summary; not a PangeAI layer and not a scored number.</li></ul>
    <h3>Software</h3><p>three.js r170, MIT licence. Build scripts: <a href="${REPO}analysis/twin/README.md" target="_blank" rel="noopener">analysis/twin</a>.</p>`;
  $('src').onclick = () => { $('sources').classList.add('on'); $('drawer').classList.remove('on'); };
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
    if (e.key === 'Escape') { $('drawer').classList.remove('on'); $('sources').classList.remove('on'); if (app.tour && app.tour.playing) app.tour.stop(); }
    else if (e.key === 't' || e.key === 'T') app.setScenario(state.scenario === 'plan' ? 'today' : 'plan');
    else if (e.key === 'h' || e.key === 'H') { if (state.hazards.size) state.hazards.clear(); else HAZ.forEach((h) => state.hazards.add(h.id)); sync(); }
  });

  // ------------------------------------------------------------------------------------------------------ labels
  const box = document.getElementById('labels');
  const labs = app.labels.map((l) => {
    const el = document.createElement('div');
    el.className = `lab lab-${l.kind}`;
    el.innerHTML = `<b>${l.text}</b>${l.sub ? `<i>${l.sub}</i>` : ''}`;
    el.style.display = 'none';
    el.addEventListener('click', () => {
      if (l.kind === 'village') select({ kind: 'village', id: l.id }, true);
      else if (l.kind === 'place') { if (l.id === 'airport') select({ kind: 'airport', x: l.x, z: l.z }, true); else select({ kind: 'place', data: T.day_use.find((d) => d.name === l.id), x: l.x, z: l.z, r: 80 }, true); }
      else select(byId(l.id), true);
    });
    box.appendChild(el);
    return { ...l, el, shown: false, w: Math.max(l.text.length * 7.6 + 18, (l.sub || '').length * 5.6) };
  });
  const rank = { village: 0, place: 1, raised: 2, under: 2, tower: 3 };
  labs.sort((a, b) => rank[a.kind] - rank[b.kind]);
  const v3 = new THREE.Vector3();

  // jump every fade to its end state (used for still frames of the fly-through)
  app.settle = () => { for (const key of Object.keys(targets)) if (key !== 'flood') U[key].value = targets[key]; floodNow = targets.flood; };

  // -------------------------------------------------------------------------------------------------- per frame
  app.hooks.push((dt) => {
    const k = Math.min(1, dt * 4.5);
    for (const key of Object.keys(targets)) {
      if (key === 'flood') continue;
      const u = U[key];
      u.value += (targets[key] - u.value) * k;
    }
    floodNow += (targets.flood - floodNow) * Math.min(1, dt * 1.2);
    app.water.uniforms.uFlood.value = floodNow;
    app.water.mesh.position.y = floodLevel * floodNow * G.EX;
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / fly.secs);
      const e = fly.t * fly.t * (3 - 2 * fly.t);
      app.camera.position.lerpVectors(fly.p0, fly.p1, e);
      app.controls.target.lerpVectors(fly.q0, fly.q1, e);
      if (fly.t >= 1) fly = null;
    }
    // compass
    const c = app.controls, a = Math.atan2(app.camera.position.x - c.target.x, app.camera.position.z - c.target.z);
    $('compass').lastElementChild.style.transform = `rotate(${a}rad)`;
    if (marker.visible) marker.material.opacity = 0.65 + 0.3 * Math.sin(performance.now() / 260);
    // labels
    const W = box.clientWidth, H = box.clientHeight, planOn = state.scenario === 'plan', on = state.layers.has('labels'), cam = app.camera.position;
    const taken = [];
    for (const l of labs) {
      let show = on;
      if (show) {
        const d = Math.hypot(l.x - cam.x, l.y - cam.y, l.z - cam.z);
        if (l.kind === 'village') show = (planOn || state.layers.has('vill')) && d < 90000;
        else if (l.kind === 'place') show = d < 60000 && d > 700;
        else show = planOn && d < 2400;
        if (show) { v3.set(l.x, l.y, l.z).project(app.camera); show = v3.z < 1 && Math.abs(v3.x) < 1.02 && Math.abs(v3.y) < 1.02; }
      }
      if (show) {
        const sx = (v3.x * 0.5 + 0.5) * W, sy = (-v3.y * 0.5 + 0.5) * H, hw = l.w / 2, hh = l.sub ? 46 : 32;
        for (const t of taken) if (Math.abs(t[0] - sx) < t[2] + hw && sy - hh < t[1] && t[1] - t[3] < sy) { show = false; break; }
        if (show) { taken.push([sx, sy, hw, hh]); l.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`; }
      }
      if (show !== l.shown) { l.el.style.display = show ? '' : 'none'; l.shown = show; }
    }
  });

  // start state from the address bar: ?s=plan&h=slide,fire&l=belt
  for (const h of (app.params.get('h') || '').split(',')) if (HAZ.some((x) => x.id === h)) state.hazards.add(h);
  if (app.params.get('h') === 'all') HAZ.forEach((h) => state.hazards.add(h.id));
  for (const l of (app.params.get('l') || '').split(',')) if (LAYERS.some((x) => x.id === l)) state.layers.add(l);
  sync(); overview();
  return { HAZ, LAYERS, sync, overview, select, flyTo, fact, chips, own, pg, CHECK, SITES, GRID, short, num, F, floodLevel };
}
