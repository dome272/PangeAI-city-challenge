// Panels, layer switches, clicks, labels and receipts.
// Rule for every number on screen: it is read from twin/data (packed from the plan files by analysis/twin/s07_pack.py)
// and carries a chip that says where it comes from: a PangeAI call_id, an own estimate with its method file,
// an outside source, open data, or "illustration" for choices made only for the drawing.
import * as THREE from 'three';
import { G, Y, heightAt, s2ll, pixelAt } from './geo.js';
import { COVER } from './terrain.js';
import { Ribbons, nearer, rgb } from './geom.js';
import { WKIND, pinIcon } from './warn.js';

const REPO = 'https://github.com/dome272/pangeai-city-challenge/blob/main/';
const num = (v, d = 0) => Number(v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
const pg = (tool, id) => `<button class="chip pg" data-call="${id}" title="PangeAI tool call. Click to find it in the receipts.">${tool} ${id}</button>`;
let TOOL = {};                  // call_id -> tool, from the two call logs
function chips(text) {          // "read_sites a..., b..." -> one chip per call_id; the tool name comes from the call logs
  let tool = '';
  return [...String(text).matchAll(/(?:([a-z_]+)\s+)?([0-9a-f]{16})/g)].map((m) => { tool = TOOL[m[2]] || m[1] || tool; return pg(tool, m[2]); }).join(' ');
}
const own = (doc, label = 'own estimate') => `<a class="chip own" href="${REPO}${doc}" target="_blank" rel="noopener" title="Own estimate, not a PangeAI number. Opens the method.">${label}</a>`;
const outside = (label, href) => `<a class="chip out" href="${href}" target="_blank" rel="noopener" title="Outside source, cited">${label}</a>`;
const open = (label) => `<span class="chip open" title="Open data used directly by the twin. See Sources.">${label}</span>`;
const DRAW = '<span class="chip draw" title="A choice made for the drawing. Not a plan number.">illustration</span>';
const GRID = pg('export_grid', '57c7b1a4a9f46a7e');
const short = (s) => String(s).replace(/^about /, '~').split(' (')[0];
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const secs = (s) => (s < 60 ? `${s} s` : `${Math.round(s / 60)} min`);

export function initUI(app) {
  const T = app.data.twin, F = T.facts, U = app.terrain.uniforms, VIL = app.data.villages.villages, WL = app.data.water;
  const ui = document.getElementById('ui'), state = app.state;
  TOOL = Object.fromEntries(T.call_log.map((c) => [c.call_id, c.tool]));
  const today = Object.fromEntries(T.today_rows.map((r) => [r.hazard.split(' (')[0], r.residents]));
  const planned = Object.fromEntries(T.exposure.map((r) => [r.hazard, r.plan]));
  const CHECK = pg('check_city', 'a6a427881d498520'), SITES = pg('read_sites', 'ec96b4cb49fe466a'), RULES = pg('list_layers', 'a453cb4bd9b84973');
  const flood = T.coast_levels, tide = Math.max(...Object.values(flood.storm_tide_rp1000_m)), floodLevel = tide + flood.sea_level_2100_m;
  // tower sizes, buildings in the zones and the early warning system: all read from the plan files
  const Z = T.tower_sizes, TSIZE = own('data/siargao/refuge_towers_v1.md', 'own estimate');
  const FDMA = outside('Japan FDMA 2013, via NOAA/NWS', (Z.standard.match(/https?:\/\/\S+/) || [`${REPO}data/siargao/refuge_towers_v1.md`])[0]);
  const BR = T.built_receipts, BTODAY = chips(BR.today), BPLAN = `${chips(BR.plan)} ${own(BR.method, 'own arithmetic')}`;
  const BKEY = { quake: 'quake', liq: 'liquefaction', slide: 'landslide', fire: 'wildfire', flood: 'flood_coast', heat: 'heat' };
  const W = T.warning, WQ = W.quotes, WR = W.siren_reach, WDOC = 'data/siargao/warning_system_v1.md';
  const WOWN = own(WDOC, 'own design'), WEST = own(WDOC, 'own estimate'), WSENS = chips(W.receipt_ids.sensors);
  const LT = W.lead_local_tsunami, PHIV = outside(LT.source, LT.url);
  const wsrc = (r) => (r.url ? outside(r.source.split(';')[0], r.url) : own(WDOC, r.source)) + (r.url_curve ? outside(r.source.split(' from ')[1] || 'curve', r.url_curve) : '');
  state.unit = app.params.get('u') === 'built' ? 'built' : 'res';        // what the hazard rows count: residents or buildings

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
  for (const h of HAZ) h.built = T.exposure_built[BKEY[h.id]];
  const LAYERS = [
    { id: 'labels', name: 'Labels', on: true },
    { id: 'vill', name: 'Village sites', u: 'uVill' },
    { id: 'belt', name: 'Coast belt, 300 m: no beds', u: 'uBelt' },
    { id: 'bound', name: 'City boundary', u: 'uBound' },
    { id: 'pop', name: 'Residents, 100 m grid: today or after the move', u: 'uPop' },
    { id: 'cover', name: 'Land cover, 10 m', u: 'uCover' },
    { id: 'reach', name: 'Tsunami refuge within a 400 m walk' },
    { id: 'warn', name: 'Warning system: sensors, sirens, lights' },
    { id: 'move', name: 'Bike paths, e-bikes, charging' },
    { id: 'boat', name: 'Electric bancas and solar docks' },
    { id: 'water', name: 'Water loop: cisterns and wetland parks' },
    { id: 'geo', name: 'Rock type, for shelter siting only', u: 'uGeoMix' },
    { id: 'yard', name: 'Bamboo groves on grassland (option)' },
    { id: 'dark', name: 'Dark-sky coast: turtle beaches, amber lights' },
  ];
  const HELP = { pg, own, outside, open, DRAW, num, chips };        // chips for the dark-sky layer's legend and cards (darksky.js)

  // ------------------------------------------------------------------------------------------------ page skeleton
  ui.innerHTML = `
    <div id="top">
      <div class="panel brand"><h1>Siargao, Philippines</h1></div>
      <div class="panel seg" id="scenario" role="group" aria-label="Scenario">
        <button data-s="today">Today<small>2025</small></button><button data-s="plan">Redesign<small>9 villages inland</small></button>
      </div>
    </div>
    <div class="panel" id="left">
      <section>
        <h2>Worst-case hazards <span>${RULES}</span></h2>
        <div class="colhead"><span class="unit" role="group" aria-label="What the rows count"><button data-unit="res">residents</button><button data-unit="built">buildings, ha</button></span><span>in zone: today → redesign</span></div>
        ${HAZ.map((h) => { const r = T.layer_rules[h.rule]; return `<div class="hzrow"><label class="hz" data-h="${h.id}"><input type="checkbox"><span class="sw"></span><span class="dot" style="background:${h.color}"></span><span>${h.name}</span>
          <span class="nums"></span></label><button class="info" data-info="${h.id}" title="What this layer shows and how the design answers it" aria-expanded="false">i</button></div>
          <div class="hzinfo" id="info-${h.id}"><p><em>${r.title}.</em> Worst case: ${r.worst_case}. In the zone if: ${r.in_zone_rule}. Data: ${r.licence}. ${RULES}</p>
          ${h.fact ? `<p>${h.fact} ${h.factSrc}</p>` : ''}<p><em>Redesign:</em> ${h.plan} residents in the zone ${h.planSrc}. ${h.answer}</p>
          <p><em>Buildings:</em> ${num(h.built.today_m2)} m² of building footprint in the zone today ${BTODAY}, ${num(h.built.plan_m2)} m² in the redesign ${BPLAN}.</p></div>`; }).join('')}
        <div class="btns"><button class="btn primary" id="all-on">All worst cases on</button><button class="btn" id="all-off">Clear</button></div>
        <p class="fine" id="unitnote"></p>
      </section>
      <section>
        <h2>Map layers</h2>
        ${LAYERS.map((l) => `<label class="ly" data-l="${l.id}"><input type="checkbox" ${l.on ? 'checked' : ''}><span class="sw"></span><span>${l.name}</span></label>`).join('')}
      </section>
    </div>
    <div class="panel" id="compass" title="Turn the view north"><span>N</span><i></i></div>
    <div class="panel" id="right"><div class="card" id="card"></div></div>
    <button class="panel btn" id="cardopen" title="Show the details panel again">Details</button>
    <div class="panel" id="legend"></div>
    <div class="panel" id="caption"></div>
    <div class="panel" id="bottom">
      <button class="btn primary" id="tour">▶ Fly-through, 3 min</button>
      <button class="btn" id="pause" title="Pause or resume the fly-through (space bar)"><i class="pz"></i>Pause</button>
      <button class="btn" id="voice" title="Switch the spoken commentary of the fly-through on or off">Voice on</button>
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
    app.warn.setOn(state.layers.has('warn') && state.scenario === 'plan');
    app.mobility.setOn(state.layers.has('move') && state.scenario === 'plan');
    app.boats.setOn(state.layers.has('boat') && state.scenario === 'plan');
    app.waterloop.setOn(state.layers.has('water') && state.scenario === 'plan');
    app.yards.setOption(state.layers.has('yard') && state.scenario === 'plan');
    if (app.dark) app.dark.setOn(state.layers.has('dark'), state.scenario === 'plan');
    for (const b of $('scenario').children) b.classList.toggle('on', b.dataset.s === state.scenario);
    legend();
  }
  app.setHazard = (id, on) => { on ? state.hazards.add(id) : state.hazards.delete(id); sync(); };
  app.setLayer = (id, on) => { on ? state.layers.add(id) : state.layers.delete(id); sync(); };
  app.onState = () => { sync(); overview(); };
  state.layers.add('labels');
  ui.querySelectorAll('.hz input').forEach((el) => el.addEventListener('change', () => app.setHazard(el.closest('.hz').dataset.h, el.checked)));
  ui.querySelectorAll('.ly input').forEach((el) => el.addEventListener('change', () => {
    const id = el.closest('.ly').dataset.l;
    if (id === 'warn' && el.checked) warnOn();        // the warning system, the bike network and the water loop belong to the redesign
    else if (id === 'move' && el.checked) { state.layers.add('move'); if (state.scenario !== 'plan') app.setScenario('plan'); else sync(); }
    else if (id === 'boat' && el.checked) boatOn();
    else if (id === 'water' && el.checked) waterOn();
    else if (id === 'yard' && el.checked) { state.layers.add('yard'); if (state.scenario !== 'plan') app.setScenario('plan'); else sync(); }   // an option of the redesign
    else app.setLayer(id, el.checked);
  }));
  function boatOn() { state.layers.add('boat'); if (state.scenario !== 'plan') app.setScenario('plan'); else sync(); }        // boats belong to the redesign too
  function warnOn() { state.layers.add('warn'); if (state.scenario !== 'plan') app.setScenario('plan'); else sync(); }
  function waterOn() { state.layers.add('water'); if (state.scenario !== 'plan') app.setScenario('plan'); else sync(); }

  // the hazard rows count residents or buildings in the zone
  function renderNums() {
    const built = state.unit === 'built';
    for (const h of HAZ) {
      const el = ui.querySelector(`.hz[data-h="${h.id}"] .nums`), b = h.built;
      if (built) { el.title = `${num(b.today_m2)} m² → ${num(b.plan_m2)} m² of building footprint`; el.innerHTML = `<b>${num(b.today_m2 / 1e4, 1)}</b> → <b class="${b.plan_m2 === 0 ? 'good' : b.plan_m2 > b.today_m2 ? 'bad' : ''}">${b.plan_m2 === 0 ? '0' : num(b.plan_m2 / 1e4, 1)}</b>`; }
      else { el.title = ''; el.innerHTML = `<b>${short(h.today)}</b> → <b class="${/worse/.test(h.plan) ? 'bad' : short(h.plan) === '0' ? 'good' : ''}">${short(h.plan)}</b>`; }
    }
    ui.querySelectorAll('.unit button').forEach((b) => b.classList.toggle('on', b.dataset.unit === state.unit));
    $('unitnote').innerHTML = built
      ? `Building footprint in hectares (1 ha = 10,000 m²); exact m² under each <i>i</i>. Today: ${BTODAY}. Redesign: the same footprint rebuilt in the villages, each village's share × its zone share, ${BPLAN}.`
      : `Today: ${CHECK}. Redesign: residents × zone share of each village site, residents spread evenly, ${SITES}.`;
  }
  function setUnit(u) { state.unit = u === 'built' ? 'built' : 'res'; renderNums(); if (!selected) overview(); }
  ui.querySelectorAll('.unit button').forEach((b) => b.addEventListener('click', () => setUnit(b.dataset.unit)));
  ui.querySelectorAll('.info').forEach((b) => b.addEventListener('click', () => {
    const el = $(`info-${b.dataset.info}`), on = !el.classList.contains('on');
    ui.querySelectorAll('.hzinfo.on').forEach((x) => x.classList.remove('on'));
    ui.querySelectorAll('.info').forEach((x) => x.setAttribute('aria-expanded', 'false'));
    el.classList.toggle('on', on); b.setAttribute('aria-expanded', String(on));
  }));
  $('all-on').onclick = () => { HAZ.forEach((h) => state.hazards.add(h.id)); sync(); };
  $('all-off').onclick = () => { state.hazards.clear(); sync(); };
  for (const b of $('scenario').children) b.onclick = () => app.setScenario(b.dataset.s);

  // the warning system's legend holds its switch for the alarm drill; while the drill plays it lists the timeline
  const WORDER = ['seismic', 'tide_gauge', 'slope_station', 'smoke_camera', 'weather_station', 'siren', 'control_centre', 'backup_centre', 'radio_mast'];
  const pinImg = (k) => `<img class="pin" src="${pinIcon(k)}" alt="">`;
  const clockText = (s) => `T + ${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function warnLegend() {
    const d = app.warn.drill, live = d.step >= 0;
    const title = `<b>Early warning system</b> ${WOWN}`, head = `${title}<div class="swatches pins">${WORDER.map((k) => `<span>${pinImg(k)}${W.counts[k] > 1 ? `${W.counts[k]} ` : ''}${WKIND[k].many}</span>`).join('')}</div>`;
    if (state.scenario !== 'plan') return `<div class="lg">${head}<p>It belongs to the redesign. Switch to <em>Redesign</em> at the top to see it.</p></div>`;
    const stop = '<div class="btns"><button class="btn primary" data-act="drill">■ Stop the drill</button><button class="btn" data-act="warncard">How it works</button></div>';
    // while the drill plays the legend shows only the timeline, so it stays small
    const drill = live ? `<div class="drill"><div class="drillhead"><b>Tsunami alarm drill</b><span id="drillclock">${clockText(d.clock)}</span></div>
      <ol>${d.timeline.map(([t, text], i) => `<li class="${i < d.step ? 'done' : i === d.step ? 'now' : ''}"><span>${secs(t)}</span>${cap(text)}</li>`).join('')}</ol>
      <p>Timings after the rupture: the plan's ${WEST}. The ${LT.lead_time} window: ${PHIV}. Played faster than real time ${DRAW}</p></div>` : '';
    if (live) return `<div class="lg">${title}${drill}${stop}</div>`;
    return `<div class="lg">${head}
      <p>The island's own design, not a PangeAI output. Every sensor point was checked with PangeAI ${WSENS}. Device shapes, rings and light pulses are drawn ${DRAW}</p>
      <div class="btns"><button class="btn primary" data-act="drill">▶ Tsunami alarm drill</button><button class="btn" data-act="warncard">How it works</button></div></div>`;
  }
  app.onDrill = () => legend();

  function legend() {
    const parts = [];
    if (state.layers.has('warn')) parts.push(warnLegend());
    if (state.layers.has('boat')) parts.push(app.boats.legend(BH));
    if (state.layers.has('water')) parts.push(`<div class="lg"><b>Water loop: rain to tap</b><div class="swatches"><span><i style="background:#5ab0ff"></i>cistern under the hub square</span><span><i style="background:#5ad1e6"></i>wetland park</span><span><i style="background:#9ad37a"></i>used water to the wetland</span></div>
      <p>${cap(WL.result)} ${own('data/siargao/water_loop_v1.md', 'own sizing')} ${outside('PAGASA rainfall', WL.links.rain)}</p>
      <div class="btns"><button class="btn" data-act="watercard">All the numbers</button></div></div>`);
    if (state.hazards.has('flood')) parts.push(`<div class="lg"><b>Coastal flood</b><p>${HAZ[4].fact} ${HAZ[4].factSrc} The coloured zone is PangeAI's own ${GRID}.</p></div>`);
    if (state.layers.has('pop')) parts.push(`<div class="lg"><b>${state.scenario === 'plan' ? 'Residents after the move' : 'Residents 2025'}</b><div class="swatches"><span><i style="background:#ffd933"></i>few</span><span><i style="background:#ff1a80"></i>many per 100 m cell</span></div><p>${state.scenario === 'plan' ? `The same ${num(T.stats.residents_2025)} residents, spread evenly over each village site ${own('data/siargao/README.md', 'own arithmetic')}` : `PangeAI population grid ${GRID}`}</p></div>`);
    if (state.layers.has('cover')) parts.push(`<div class="lg"><b>Land cover${state.scenario === 'plan' ? ', redesign' : ' today'}</b><div class="swatches">${COVER.slice(1, state.scenario === 'plan' ? 13 : 9).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
      <p>ESA WorldCover 2021, 10 m ${open('ESA WorldCover')}${state.scenario === 'plan' ? '. Redesign classes follow the replanting rules ' + own('data/siargao/replanting_plan.md', 'plan rules') + ' and the drawn village layout ' + DRAW : ''}</p></div>`);
    if (state.layers.has('geo')) parts.push(`<div class="lg"><b>Rock type (used to site shelters, not as a hazard argument)</b><div class="swatches"><span><i style="background:#8cbff2"></i>Siargao Limestone</span><span><i style="background:#edcc73"></i>Quaternary Alluvium</span><span><i style="background:#73b373"></i>Dinagat Ophiolite</span><span><i style="background:#c78c59"></i>Sapao Formation</span></div>
      <p>Traced by hand from Fig. 1 of Pacle et al. 2026 ${outside('doi:10.5194/isprs-annals-X-5-W4-2025-353-2026', 'https://doi.org/10.5194/isprs-annals-X-5-W4-2025-353-2026')} ${own('data/siargao/geology_v1.md', 'method')}</p></div>`);
    if (state.layers.has('reach')) parts.push(`<div class="lg"><b>Tsunami refuge within a 400 m walk</b><div class="swatches"><span><i style="background:#fbbf24"></i>refuge tower</span><span><i style="background:#f87171"></i>raised shelter</span></div>
      <p>${F.tower_walk_rule} ${own('data/siargao/refuge_towers_v1.md', 'own rule')} PangeAI has no tsunami layer ${RULES}; the wave heights behind the rule (Mw 8.5: ${F.tsunami_mw85_m}, Mw 9.0: ${F.tsunami_mw90_m} on the modelled coast) are from Heidarzadeh et al. 2025 ${outside('doi:10.1016/j.oceaneng.2025.120985', 'https://doi.org/10.1016/j.oceaneng.2025.120985')}, read through a summary.</p></div>`);
    if (state.layers.has('yard')) parts.push(`<div class="lg"><b>Bamboo groves</b><div class="swatches"><span><i style="background:#8fb85a"></i>on old settlement land (plan)</span><span><i style="background:#d6d08a"></i>on grassland (option, not in the plan)</span></div><p>${own('data/siargao/building_yards_v1.md', 'own rule')} ${chips(app.yards.D.checks.groves)} One clump per 20 m square is drawn ${DRAW}</p></div>`);
    if (state.layers.has('belt')) parts.push(`<div class="lg"><b>Coast belt, 300 m</b><p>${fact('Coastal belt (300 m)')}</p></div>`);
    if (state.layers.has('move')) { const m = MOB.summary, k = m.stations_by_kind; parts.push(`<div class="lg"><b>Bike paths, free e-bikes, charging</b><div class="swatches"><span><i style="background:#34d399"></i>bike path beside the plan roads</span><span><i style="background:#a7f3d0"></i>bike lane in a village</span></div>
      <p>${num(m.bike_path_km, 1)} km of bike path, ${num(m.bike_path_lifted_km, 1)} km of it lifted with the road onto the viaducts ${MOWN}. ${num(m.village_spine_km, 1)} km of bike lanes in the villages, from each hub to every shelter and tower ${DRAW}. ${m.stations} stations: ${k.hub} at the village hubs, ${k.gate} where a village spine meets the road, ${k.airport} at the airport, ${k.coast} at the day-use coast ${MDES}. Click a station.</p></div>`); }
    if (state.layers.has('dark') && app.dark) parts.push(app.dark.legend(HELP, state.scenario === 'plan'));
    $('legend').innerHTML = parts.join('');
    $('legend').classList.toggle('on', parts.length > 0);
  }
  const MOB = app.data.mobility, MDOC = 'data/siargao/mobility_v1.md', MOWN = own('analysis/twin/s08_mobility.py', 'own measurement'), MDES = own(MDOC, 'own design');
  const fact = (name) => { const f = T.replant_facts.find((x) => x.fact === name); return f ? `${f.value} ${chips(f.receipt)}` : ''; };
  $('legend').addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    if (t.dataset.act === 'drill') { const d = app.warn.drill; if (d.step >= 0) d.stop(); else d.start(); }
    else if (t.dataset.act === 'warncard') showWarning();
    else if (t.dataset.act === 'boatcard') showBoats();
    else if (t.dataset.act === 'watercard') showWater(null);
    else if (t.dataset.act === 'darkcard') { selected = { kind: 'darksky' }; card(app.dark.card(HELP)); }
  });

  // ------------------------------------------------------------------------------------------------- info cards
  let selected = null;
  const BH = { own, outside, chips, num, DRAW };                     // receipt chips for the boats module (boats.js)
  function showBoats() { if (!state.layers.has('boat')) boatOn(); selected = { kind: 'boats' }; marker.visible = false; card(app.boats.card(selected, BH)); }
  const cardEl = $('card');
  // the details panel can be put away for more room on the map; a small Details button brings it back
  function hideCard(on) { document.body.classList.toggle('card-hidden', on); }
  $('cardopen').onclick = () => hideCard(false);
  function card({ kicker, title, sub, lead = '', rows = [], notes = [], extra = '', closable = true }) {
    cardEl.innerHTML = `<div class="card-head"><div><div class="kicker">${kicker}</div><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div><div class="card-btns"><button class="x" data-act="hide" title="Hide this panel for more room on the map">–</button>${closable ? '<button class="x" data-act="close" title="Back to the overview">×</button>' : ''}</div></div>${lead}
      <div class="rows">${rows.map((r) => r.head ? `<h3>${r.head} ${r.src || ''}</h3>` : `<div class="row"><div class="k">${r.k}</div><div class="v">${r.v}</div>${r.src ? `<div class="s">${r.src}</div>` : ''}</div>`).join('')}</div>
      ${notes.map((n) => `<p class="note${n.startsWith('!') ? ' honest' : ''}">${n.replace(/^!/, '')}</p>`).join('')}${extra}`;
    $('right').scrollTop = 0;
    if (closable) hideCard(false);                                    // a card for something just clicked brings the panel back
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
  // residents or buildings in each hazard zone, for the overview cards
  function zoneRows(planOn) {
    const swap = (u, label) => `<a href="#" class="swap" data-unit="${u}">${label}</a>`;
    if (state.unit === 'built') return [
      { head: `Building footprint in each hazard zone${planOn ? '' : ' today'}, m²`, src: `${BTODAY}${planOn ? ` ${BPLAN}` : ''} ${swap('res', 'show residents')}` },
      ...HAZ.map((h) => ({ k: h.name, v: planOn ? `${num(h.built.today_m2)} → <b class="${h.built.plan_m2 === 0 ? 'ok' : h.built.plan_m2 > h.built.today_m2 ? 'warn' : ''}">${num(h.built.plan_m2)}</b>` : num(h.built.today_m2) })),
      ...(planOn ? [{ k: 'How it is counted', v: 'The same footprint as today is rebuilt in the villages, shared out by residents. In the zone: each village\'s footprint × its zone share', src: own(BR.doc, 'plan table') }] : []),
    ];
    return planOn ? [
      { head: 'Residents in each hazard zone', src: `${CHECK} ${SITES} ${swap('built', 'show buildings')}` },
      ...HAZ.map((h) => ({ k: h.name, v: `${short(h.today)} → <b class="${/worse/.test(h.plan) ? 'warn' : short(h.plan) === '0' ? 'ok' : ''}">${h.plan}</b>` })),
    ] : [
      { head: 'Residents in each hazard zone today', src: `${CHECK} ${swap('built', 'show buildings')}` },
      ...T.today_rows.map((r) => ({ k: r.hazard, v: r.residents })),
    ];
  }
  const sirenRow = (id) => { const sr = app.warn.byHost[id]; return sr ? [{ k: 'Siren', v: `${sr.id}: ${sr.rule.replace(' on an existing plan structure', '')}. <a href="#" data-act="warn">Warning system</a>`, src: WOWN }] : []; };

  function overview() {
    selected = null; marker.visible = false;
    if (state.scenario === 'plan') {
      const towers = app.picks.filter((p) => p.kind === 'tower').length, day = app.picks.filter((p) => p.kind === 'daytower').length, net = T.roads.total_plan_network;
      card({ closable: false, kicker: 'Redesign', title: 'Nine villages on the safest ground there is',
        sub: 'Everyone moves inland, out of every hazard that siting can avoid. The ones it cannot avoid are built for and stated openly.',
        rows: [
          ...zoneRows(true),
          { head: 'What is drawn' },
          { k: 'Villages', v: `${VIL.length} sites, ${num(T.summary.village_km2, 1)} km², ${num(T.stats.residents_2025)} residents`, src: pg('save_shapes', '201072734ffd30c2') + SITES },
          { k: 'Homes', v: `${num(T.homes.homes_total)} terraced homes, solar on every roof`, src: DRAW + own('data/siargao/quake_liquefaction_design_v1.md', 'house standard') },
          { k: 'Water', v: `Rain to tap: ${num(WL.total.cistern_m3)} m³ of cisterns under the hubs, ${num(WL.total.wetland_m2 / 1e4, 1)} ha of wetland parks. <a href="#" data-act="water">Show it</a>`, src: own('data/siargao/water_loop_v1.md', 'own sizing') + outside('PAGASA rainfall', WL.links.rain) },
          { k: 'Shelters', v: `${F.shelters_total}; ${F.shelters_within_1km_pct}% of residents within 1 km; ${F.shelters_floor_m2} m² of floor`, src: own('data/siargao/shelters_v3.md') + pg('save_shapes', 'fd650763e8ee2035') },
          { k: 'Refuge towers', v: `${towers} in villages, sized for ${num(Z.towers_residents)} residents with ${num(Z.towers_total_deck_m2)} m² of deck; ${day} at day-use places on the coast`, src: own('data/siargao/refuge_towers_v1.md') + FDMA },
          { k: 'Warning system', v: `${W.sensors_total} sensors, ${W.counts.siren} sirens, a warning centre with a mirror copy. <a href="#" data-act="warn">Show it</a>`, src: WOWN },
          { k: 'Plan roads', v: `${num(net.km, 1)} km, of which ${num(net.km_viaduct, 1)} km lifted over the landslide zone`, src: own('analysis/twin/s03_roads.py', 'own measurement') + pg('export_features', 'a3e37f561ab2d820') + GRID },
          { k: 'Power', v: `${T.microgrid_total.solar_mwp} MWp rooftop solar, ${T.microgrid_total.battery_mwh} MWh batteries, one microgrid per village`, src: own('data/siargao/solar_microgrid_v1.md') },
          { k: 'Sand heat stores', v: `${T.sand_total.silos} silos, ${T.sand_total.heat_mwh} MWh of heat at the village hubs, alongside the batteries`, src: own('data/siargao/sand_battery_v1.md', 'own sizing') },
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
          ...zoneRows(false),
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
        { head: 'Fire: homes beside kept forest', src: own('data/siargao/village_fire_design_v1.md', 'own design') },
        { k: 'Design answer', v: 'The zone share above is 0, but the zone is fixed and cannot see the forest the plan keeps. So: metal roofs, ember mesh on vents, a strip with nothing that burns around every home, raked ground and pruned branches under the nearest trees, lanes as breaks, smoke cameras on the ridges. The trees stay. <span class="warn">Not sized, and not checked by a fire engineer.</span>' },
        { head: 'Water: rain to tap', src: own('data/siargao/water_loop_v1.md', 'own sizing') },
        { k: 'Cistern and wetland', v: `${num(WL.villages[id].cistern_m3)} m³ under the hub, ${num(WL.villages[id].wetland_m2)} m² wetland park. <a href="#" data-pick="W-${id}">Water loop</a>` },
        { head: 'Power: one microgrid' },
        { k: 'Solar yield', v: `${p.energy.pvout} kWh per kWp a day`, src: E },
        { k: 'Rooftop solar', v: `${p.microgrid.solar_mwp} MWp needed, roofs fit ${p.microgrid.roof_mwp} MWp`, src: M },
        { k: 'Battery', v: `${p.microgrid.battery_mwh} MWh, ${p.microgrid.battery_mw} MW`, src: M },
        { k: 'Sand heat store', v: `${p.sand.silos} silo${p.sand.silos === '1' ? '' : 's'}, ${p.sand.heat_mwh} MWh of heat from spare solar, full in about ${p.sand.days_to_fill} days. Heat for drying copra and crops, the kitchen and hot water; in a typhoon, up to ${p.sand.power_after_battery_mwh_max} MWh of power once the battery is empty (best case)`, src: own('data/siargao/sand_battery_v1.md', 'own sizing') },
        { k: 'Nearest substation', v: /^[\d.]+$/.test(p.energy.substation_km) ? `${p.energy.substation_km} km away` : p.energy.substation_km, src: E },
        { head: 'Safety net' },
        { k: 'Shelters', v: v.shelters.map((s) => `<a href="#" data-pick="${s.id}">${s.id}</a>`).join(', '), src: own('data/siargao/shelters_v3.md') },
        { k: 'Refuge towers', v: v.towers.length ? v.towers.map((t) => `<a href="#" data-pick="${t.id}">${t.id}</a>`).join(', ') : 'none needed by the 400 m rule', src: own('data/siargao/refuge_towers_v1.md') },
        { k: 'Road routes to the island hub', v: p.roads ? `${p.roads.independent_routes} independent routes, ${p.roads.km_to_island_hub} km` : 'this is the island hub', src: own('data/siargao/road_redundancy_v1.json', 'own rough check') },
      ],
      notes: ['Where each home and lane stands is an illustration. The plan fixes the site, the residents, the shelters and the towers.'] });
  }

  // the water loop: one village (vid) or the whole island (vid null)
  function showWater(vid) {
    const OWN = own('data/siargao/water_loop_v1.md', 'own sizing'), BAL = own('analysis/water_loop.py', 'own daily balance'), A = WL.assumptions;
    const rain = outside('PAGASA Surigao 1991-2020', WL.links.rain), pct = (f) => `${Math.round(f * 100)}%`;
    const last = (c) => `${c.days_at_50} days at ${A.supply_l_pp_day} L, ${c.days_at_20} at ${A.basic_l_pp_day} L, ${c.days_empty ? `<span class="warn">${c.days_empty} empty</span>` : '<span class="ok">never empty</span>'}; lowest ${pct(c.lowest_fill)}`;
    const notes = [`${WL.why} ${outside('GMA News', WL.links.odette)}`, 'Sizes, sites and the water balance are own estimates from the plan files; only the check of each wetland site is PangeAI\'s. The reed beds, channels, pump houses and flow lines are an illustration.'];
    if (!vid) {
      card({ kicker: 'Redesign', title: 'Water loop: rain to tap', sub: 'Roof rain, a cistern under every hub, taps, then a wetland park that cleans the used water. No river, well field or outside pipe.',
        lead: `<p class="note">${cap(WL.result)} ${OWN}</p>`,
        rows: [
          { k: 'Rainfall', v: `${num(WL.rain_annual_mm, 1)} mm a year; driest month May, ${WL.rain_mm.May} mm`, src: rain + pg('list_layers', '6b6488e9ac30e65e') },
          { k: 'Roofs', v: `${num(WL.total.roof_m2)} m², runoff coefficient ${A.runoff_coefficient}`, src: outside('Biswas & Mandal 2014', WL.links.runoff) },
          { k: 'Rain caught', v: `${num(WL.total.harvest_m3_yr)} m³ a year, about ${WL.total.harvest_l_pp_day} L per person a day`, src: OWN },
          { k: 'Supply', v: `${A.supply_l_pp_day} L per person a day; ${A.basic_l_pp_day} L when a cistern is under half full, ${A.sphere_l_pp_day} L under 10%`, src: outside('WHO 2020', WL.links.who) + outside('Sphere', WL.links.sphere) },
          { k: 'Cisterns', v: `${num(WL.total.cistern_m3)} m³ in all: ${A.cistern_days_full_supply} days of full supply with no rain`, src: OWN },
          { k: 'Wetland parks', v: `${num(WL.total.wetland_m2 / 1e4, 1)} ha at ${A.wetland_m2_per_person} m² per resident, for ${num(WL.total.wastewater_m3_day)} m³ of used water a day`, src: outside('UN-Habitat 2008', WL.links.wetland) },
          { head: 'Per village' },
          ...Object.values(WL.villages).map((x) => ({ k: `<a href="#" data-pick="W-${x.id}">${VIL.find((q) => q.id === x.id).name}</a>`, v: `${num(x.cistern_m3)} m³ cistern, ${num(x.wetland_m2)} m² wetland` })),
        ],
        notes: [`!Honest cost: ${WL.cost}`, ...notes] });
      return;
    }
    const v = VIL.find((q) => q.id === vid), x = WL.villages[vid], w = WL.wetlands.find((q) => q.village === vid), c = w.check;
    const share = (k, name) => +c[k] > 0 ? `${name} ${Math.round(c[k] * 100)}%` : null;
    card({ kicker: 'Water loop', title: `${v.name}: rain to tap`, sub: 'Roof rain, the cistern under the hub, taps, then the wetland park below the village',
      lead: `<div class="btns"><button class="btn" data-act="watermap">The whole island's water loop</button></div>`,
      rows: [
        { k: 'Residents', v: num(x.residents) },
        { k: 'Rain caught', v: `${num(x.harvest_m3_yr)} m³ a year from ${num(x.roof_m2)} m² of roofs, about ${x.harvest_l_pp_day} L per person a day`, src: rain + OWN },
        { k: 'Driest month', v: `May: ${x.driest_month_l_pp_day} L per person a day, against a supply of ${A.supply_l_pp_day} L; the cistern covers the gap`, src: rain },
        { k: 'Cistern', v: `${num(x.cistern_m3)} m³ under the hub square, ${x.cistern_depth_m} m deep over ${pct(A.cistern_footprint_share_of_hub)} of the square`, src: OWN },
        { head: 'Does it last?', src: BAL },
        { k: 'Normal year', v: last(x.normal) },
        { k: 'Drought: May to July at 40% of normal rain', v: last(x.drought), src: outside('PAGASA drought definition', WL.links.drought) },
        { k: '30 days with no usable rain', v: last(x.typhoon_30d) },
        { k: 'Both together', v: last(x.drought_after_typhoon) },
        { head: `Wetland park ${w.id}`, src: pg('read_sites', c.read_sites) },
        { k: 'Area', v: `${num(w.area_m2)} m², ${(w.area_m2 / w.serves).toFixed(1)} m² per resident (rule of thumb: 1 to 2)`, src: outside('UN-Habitat 2008', WL.links.wetland) },
        { k: 'Used water', v: `${num(x.wastewater_m3_day, 1)} m³ a day` },
        { k: 'Hazard check', v: `<span class="ok">zone share 0 for landslide, wildfire, coastal flood and river flood</span>; liquefaction zone, like the whole island` },
        { k: 'Height', v: `about ${x.wetland_elev_m} m; the village's median is ${x.village_median_elev_m} m${x.wetland_elev_m < x.village_median_elev_m ? ', so used water runs there by gravity' : ''}`, src: GRID },
        { k: 'Land today', v: [share('tree_cover_share', 'tree cover'), share('grassland_share', 'grassland'), share('cropland_share', 'cropland'), share('built_up_share', 'built-up'), share('mangrove_share', 'mangrove')].filter(Boolean).join(', ') },
      ],
      notes });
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
          ...(s.refuge_people ? [{ k: 'Refuge deck', v: `Sized for ${num(s.refuge_people)} people, the exposed residents with no nearer refuge: ${num(s.refuge_deck_m2)} m² at 1 m² a person. The roof as drawn has ${num(s.footprint_m2)} m²`, src: TSIZE + FDMA + DRAW }] : []),
        ]),
        ...sirenRow(s.id),
        ...pointCheck(s.id),
      ],
      notes: ['The point is inside the liquefaction zone like the rest of the island, so the shelter stands on deep piles or in rock.'] });
  }

  function showTower(p) {
    const t = p.data, day = p.kind === 'daytower', D = own('data/siargao/refuge_towers_v1.md');
    card({ kicker: day ? 'Day-use refuge tower on the coast' : 'Tsunami refuge tower', title: day ? `${t.id}, ${t.place}` : t.id, sub: day ? 'For visitors and workers. Nobody sleeps here.' : `In ${p.village}`,
      rows: [
        ...(day ? [{ k: 'Capacity', v: 'Not sized: there is no visitor count in the data', src: D }] : t.people ? [
          { k: 'Sized for', v: `${num(t.people)} people: the exposed residents with no nearer refuge`, src: TSIZE },
          { k: 'Deck area', v: `${num(t.deck_m2)} m², at least 1 m² a person`, src: TSIZE + FDMA },
          { k: 'Farthest resident', v: `${t.farthest_km} km`, src: TSIZE },
          { k: 'As drawn', v: t.decks > 1 ? `${t.decks} round decks, one above the other, each ${Math.round(t.deck_r * 2)} m across` : `One round deck, ${Math.round(t.deck_r * 2)} m across`, src: DRAW },
        ] : []),
        { k: !day && t.decks > 1 ? 'Lowest deck above ground' : 'Deck above ground', v: `${t.deck_above_ground_m} m`, src: D },
        { k: 'Deck rule', v: F.tower_deck_rule, src: own('data/siargao/refuge_towers_v1.md', 'own design assumption') },
        ...(day ? [] : [{ k: 'Exposed residents within 400 m', v: `${num(t.exposed_residents_within_400m)}, counting also those with a nearer refuge`, src: D }]),
        { k: 'Distance to the coast', v: `${t.coast_km} km`, src: D },
        ...sirenRow(t.id),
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

  function showStation(p) {
    const s = p.data, v = s.village && MOB.villages.find((q) => q.id === s.village), vil = v && VIL.find((q) => q.id === v.id);
    const zs = Object.entries(s.zones).filter(([, x]) => x > 0).map(([k]) => k), out = ['coastal flood', 'landslide', 'wildfire'].filter((k) => !(s.zones[k] > 0));
    const rows = [
      { k: 'Offers', v: cap(s.offers.join(', ')) + '. Free to use', src: MDES },
      { k: 'Why here', v: cap(s.why), src: MDES },
      { k: 'Hazard zones here', v: `${zs.length ? `<span class="warn">inside: ${zs.join(', ')}</span>. ` : ''}${out.length ? `<span class="ok">outside: ${out.join(', ')}</span>` : ''}`, src: GRID },
      { k: 'Power', v: 'From the village microgrid: rooftop solar and batteries. The canopy carries its own solar panels', src: own('data/siargao/solar_microgrid_v1.md', 'plan microgrid') },
    ];
    if (v) {
      rows.push({ k: 'Nearest village by bike', v: `${MOB.villages.find((q) => q.id === v.nearest_village.id).name}, ${num(v.nearest_village.ride_km, 1)} km along the bike paths`, src: MOWN });
      if (v.id !== 'V01') rows.push({ k: 'To the island hub (Village 01)', v: `${num(v.ride_to_island_hub_km, 1)} km`, src: MOWN });
      rows.push({ k: 'Bike lane in the village', v: `${num(v.spine_km, 2)} km, from the hub to ${v.spine_reaches.filter((x) => x !== 'road').length} shelters and towers and out to the road`, src: DRAW });
    }
    card({ kicker: 'Mobility station', title: vil ? `${vil.name}${s.kind === 'gate' ? ', at the road' : ', hub'}` : s.why.split(',')[0], sub: s.kind === 'coast' ? 'Day use only. Bikes and chargers are taken up to the village before a storm.' : '',
      rows, notes: ['The number of bikes and chargers drawn and the shape of the station are an illustration; the plan does not size them yet.'] });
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
      { k: 'Residents 2025', v: num(app.gridTex.pop[i] / 10, 1) }, ...(state.scenario === 'plan' ? [{ k: 'Residents after the move', v: `${num(app.gridTex.popPlan[i], 1)}, spread evenly over the village site`, src: own('data/siargao/README.md', 'own arithmetic') }] : []), { k: 'Building footprint', v: `${num(app.gridTex.built[i])} m²` },
      { k: 'Earthquake shaking', v: `${(L.pga_x100[i] / 100).toFixed(2)} g, 475-year` },
      { k: 'Liquefaction zone', v: `${pct(L.liq_zone)}${L.liq_vhigh[i] > 127 ? ', very high' : L.liq_high[i] > 127 ? ', high' : ''}` },
      { k: 'Landslide zone', v: pct(L.landslide) }, { k: 'Wildfire zone', v: pct(L.wildfire) }, { k: 'Coastal flood zone', v: pct(L.flood_coast) },
      { k: 'Days above 35 C, 2041-2060', v: `${L.hot_days[i]} a year` });
    card({ kicker: 'This spot', title: inside ? 'Ground data' : 'Outside the city boundary', rows, notes: inside ? [] : ['No PangeAI grid cell here: the hazard grid was exported for the city boundary only.'] });
  }

  // ---- the early warning system: one card for the whole system, one for each sensor
  const det = (title, src, rows) => `<details class="more"><summary>${title} ${src}</summary>${rows.map((r) => `<div class="row"><div class="k">${r.k}</div><div class="v">${r.v}</div>${r.src ? `<div class="s">${r.src}</div>` : ''}</div>`).join('')}</details>`;
  const levels = (r) => ['yellow', 'orange', 'red'].filter((c) => r[c]).map((c) => `<span class="lvl lvl-${c[0]}">${c}</span> ${r[c]}`).join('<br>');
  function showWarning() {
    selected = { kind: 'warning' }; marker.visible = false;
    const n = W.counts, tb = W.sensor_table, mast = W.points.find((q) => q.kind === 'radio_mast');
    // villages with no tower and no raised shelter deck for the lights to run to, and what the plan's tsunami check says about them
    const XR = T.tsunami.exposed_rule;
    const steady = VIL.filter((v) => !v.towers.length && !v.shelters.some((x) => !x.underground)).map((v) => {
      const c = T.tsunami.villages[v.id], clear = c && !XR.east_coast.includes(v.id) && c.elev_min_m >= XR.below_m && c.coast_km_min >= XR.coast_km;
      return clear ? `${v.name} has no tower and no raised shelter deck. Its lowest 100 m cell is at ${c.elev_min_m} m in the surface model and its nearest coast is ${c.coast_km_min} km away, so none of it counts as tsunami-exposed under the plan's rule (below ${XR.below_m} m, or within ${XR.coast_km} km of the coast, or an east-coast village)`
        : `${v.name} has no tower and no raised shelter deck`;
    });
    card({ kicker: 'Redesign', title: 'The island sounds its own alarm', sub: `${WQ.why} ${PHIV}`,
      lead: `<div class="btns"><button class="btn primary" data-act="drill">▶ Tsunami alarm drill</button><button class="btn" data-act="warnmap">Show it on the map</button></div>`,
      rows: [
        { head: `Sense: ${WQ.sensors_heading}`, src: WOWN },
        ...['seismic', 'tide_gauge', 'slope_station', 'weather_station', 'smoke_camera'].map((k) => ({ k: `${pinImg(k)}${n[k]} ${WKIND[k].many}`, v: `${tb[k].measures}. ${tb[k].placement}` })),
        { k: 'Power and links', v: WQ.station_power },
        { k: 'PangeAI check', v: `Every sensor point was read with read_sites. Sensor points were ${WQ.position_note}`, src: WSENS },
        { head: 'Predict: one warning centre', src: WOWN },
        { k: `${pinImg('control_centre')}Centre and mirror`, v: `${WQ.centre}.` },
        { head: `Warn: ${n.siren} sirens, radio, walkway lights`, src: WOWN },
        { k: `${pinImg('siren')}Sirens`, v: `${WR.sirens_on_shelters} on shelters, ${WR.sirens_on_village_towers} on village refuge towers, ${WR.sirens_on_day_use_towers} on day-use towers. ${WQ.siren_power}`, src: chips(`${W.receipt_ids.hosts} ${W.receipt_ids.day_towers}`) },
        { k: 'Reach', v: `${WQ.reach_assumption}, the ${WR.sirens_total} sirens reach ${WR.all.village_land_within_reach_pct}% of village land. The farthest village point is ${WR.all.farthest_village_point_km} km from a siren`, src: own('analysis/warning_sirens.py', 'own estimate') },
        ...(mast ? [{ k: `${pinImg('radio_mast')}Radio`, v: cap(mast.role), src: pg('read_sites', mast.read_sites) }] : []),
        { k: 'Walkway lights', v: `They ${WQ.walkway} In the twin they run along the drawn lanes to the nearest refuge tower or raised shelter deck of the same village`, src: DRAW },
        ...(steady.length ? [{ k: 'Lights that stay steady', v: steady.join('. '), src: own('data/siargao/tsunami_check_v1.json', 'own estimate') + own('data/siargao/refuge_towers_v1.md', 'own rule') }] : []),
      ],
      notes: [`!${WQ.not_pangeai} It is the island's own design, with its outside sources linked row by row below. ${WQ.open_check}`],
      extra: det('A local tsunami, second by second', WEST, W.timeline.map(([t, text]) => ({ k: secs(t), v: cap(text) })))
        + det('Lead times and where people go', '', W.lead_times.map((r) => ({ k: r.hazard, v: `${cap(r.lead_time)}. First warning: ${r.first_warning}. Go to: ${r.go_to}`, src: wsrc(r) })))
        + det('Trigger levels', '', W.thresholds.map((r) => ({ k: r.hazard, v: levels(r), src: wsrc(r) })))
        + det('Siren tones, lights and voice', WOWN, W.siren_tones.map((r) => ({ k: r.hazard, v: `${cap(r.tone)}. Light: ${r.light}. Voice: “${r.voice}”` }))) });
  }
  const inout = (v) => (v ? '<b>inside</b>' : 'outside');
  function showSensor(p) {
    const d = p.data, kind = WKIND[d.kind], centre = d.kind === 'control_centre' || d.kind === 'backup_centre', tb = W.sensor_table[d.kind];
    const vil = d.village && VIL.find((v) => v.id === d.village), hostHub = d.host && VIL.find((v) => `hub ${v.id}` === d.host), hostPick = d.host && !hostHub && byId(d.host);
    const where = hostHub ? `At the hub of <a href="#" data-pick="${hostHub.id}">${hostHub.name}</a>` : hostPick ? `At <a href="#" data-pick="${d.host}">${d.host}</a>` : '';
    const rows = [];
    if (centre) rows.push({ k: 'Where', v: where, src: WOWN }, { k: 'As drawn', v: 'A flag and a dish on the building it sits in', src: DRAW });
    else {
      if (d.instruments || d.role) rows.push({ k: d.role ? 'Role' : 'Instruments', v: cap(d.instruments || d.role), src: WOWN });
      if (tb) rows.push({ k: 'Measures', v: tb.measures, src: WOWN });
      rows.push({ k: 'Placement rule', v: cap(tb ? tb.placement : W.sensor_rules[d.kind] || d.rule), src: WOWN });
      if (where) rows.push({ k: 'Where', v: hostHub ? where : `${where}. ${cap(d.rule)}`, src: DRAW });
    }
    if (d.read_sites) {
      rows.push({ k: 'Position', v: `${d.lat.toFixed(5)} N, ${d.lon.toFixed(5)} E${d.moved_from ? '' : `, ${WQ.position_note}`}`, src: own('data/siargao/warning_sensors_v1.geojson', 'plan file') });
      if (p.aside > 0.5) rows.push({ k: 'As drawn', v: `${num(p.aside)} m beside this point, to keep clear of a drawn home`, src: DRAW });
      if (d.moved_from) rows.push({ k: 'Re-sited', v: `Moved ${(d.moved_m / 1000).toFixed(2)} km from where it was first drawn`, src: own('data/siargao/warning_resite_v1.json', 'own re-siting') + pg('read_sites', d.first_read_sites) });
      rows.push({ head: 'PangeAI check at this point', src: pg('read_sites', d.read_sites) },
        { k: 'Surface elevation', v: `${d.pangeai_elev_m} m, trees included` }, { k: 'Slope', v: `${d.pangeai_slope_deg} degrees` },
        { k: 'Landslide zone', v: inout(d.landslide_zone) }, { k: 'Wildfire zone', v: inout(d.wildfire_zone) },
        { k: 'Coastal flood zone', v: inout(d.flood_coast_zone) }, { k: 'River flood zone', v: inout(d.flood_river_zone) });
      if (d.outside_boundary) rows.push({ k: 'City boundary', v: 'Just outside it, at the water' });
    }
    // what the plan's check says: first the sentence about this very point, then the check of the whole group
    const check = WQ[`check_${d.kind}`], notes = [];
    if (check) {
      const own1 = check.split(/\.\s+(?=[A-Z])/).find((x) => x.includes(d.id));
      if (own1) notes.push(`!${own1.replace(/\.$/, '')}.`);
      notes.push(`Plan check of this group: ${check}`);
    }
    if (centre) notes.push(`${WQ.centre}.`);
    notes.push(`Part of the island's own warning system, not a PangeAI output${d.read_sites ? '; only the check of its site is PangeAI\'s' : ''}. ${centre || d.host ? 'Where exactly it stands at its host is an illustration.' : 'The shape of the device is an illustration.'}`);
    card({ kicker: centre ? 'Early warning system' : kind.name, title: centre ? kind.name : d.id, sub: centre ? `${cap(d.rule)}.` : vil ? `For ${vil.name}` : d.place || '',
      lead: `<div class="btns"><button class="btn" data-act="warn">${pinImg(d.kind)}The whole warning system</button></div>`, rows, notes });
  }

  // selection marker
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide }));
  marker.renderOrder = 20; marker.visible = false;
  app.scene.add(marker);
  function mark(x, y, z, r) { marker.position.set(x, y + 1.5, z); marker.scale.setScalar(r); marker.visible = true; }

  function select(p, fly) {
    if (p.kind === 'sirenpin') p = byId(p.host) || p;                  // a siren pin opens the tower or shelter it stands on
    selected = p;
    if (p.kind === 'shelter') { showShelter(p); mark(p.x, p.y, p.z, p.r + 8); }
    else if (p.kind === 'sensor') { showSensor(p); mark(p.x, p.y, p.z, Math.max(p.r, 5) + 5); }
    else if (p.kind === 'tower' || p.kind === 'daytower') { showTower(p); mark(p.x, p.y, p.z, 14); }
    else if (p.kind === 'farm') { app.farms.show(p, { card, chips, own, outside, DRAW, num }); mark(p.x, p.top, p.z, p.r); }
    else if (p.kind === 'dock' || p.kind === 'ferry') { selected = p; card(app.boats.card(p, BH)); mark(p.x, Math.max(Y(p.x, p.z), 0), p.z, p.r); }
    else if (p.kind === 'wetland' || p.kind === 'cistern') { showWater(p.village); mark(p.x, p.y, p.z, p.kind === 'wetland' ? p.r : 12); }
    else if (p.kind === 'yard') { app.yards.show(p, { card, chips, own, outside, DRAW, num }); mark(p.x, p.y, p.z, p.r + 10); }
    else if (p.kind === 'hub' || p.kind === 'village') { showVillage(p.id); const v = VIL.find((q) => q.id === p.id); mark(v.hub.x, Y(v.hub.x, v.hub.z), v.hub.z, v.hub.r + 6); p = { ...p, x: v.hub.x, z: v.hub.z, y: Y(v.hub.x, v.hub.z), r: 260 }; }
    else if (p.kind === 'station') { showStation(p); mark(p.x, p.y, p.z, p.r + 6); }
    else if (p.kind === 'road') { showRoad(p.hit); mark(p.x, Y(p.x, p.z), p.z, 22); }
    else if (p.kind === 'belt') { showBelt(); mark(p.x, Math.max(Y(p.x, p.z), 0), p.z, 40); }
    else if (p.kind === 'airport') { showAirport(); marker.visible = false; }
    else if (p.kind === 'beach') { card(app.dark.card(HELP, p.b)); mark(p.x, Math.max(Y(p.x, p.z), 0), p.z, 40); }
    else if (p.kind === 'place') { showPlace(p.data); marker.visible = false; }
    else { showGround(p.x, p.z); mark(p.x, Math.max(Y(p.x, p.z), 0), p.z, 50); }
    if (fly) flyTo(p.x, p.y === undefined ? Math.max(Y(p.x, p.z), 0) : p.y, p.z, Math.max(260, (p.r || 60) * 5));
  }
  app.select = select;
  const byId = (id) => app.picks.find((p) => p.id === id && p.kind !== 'hub') || (VIL.find((v) => v.id === id) && { kind: 'village', id });

  cardEl.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-go],[data-pick],[data-unit]');
    if (!t) return;
    e.preventDefault();
    if (t.dataset.unit) setUnit(t.dataset.unit);
    else if (t.dataset.act === 'close') overview();
    else if (t.dataset.act === 'hide') hideCard(true);
    else if (t.dataset.act === 'warn') { warnOn(); showWarning(); }
    else if (t.dataset.act === 'boatcard') showBoats();
    else if (t.dataset.act === 'water' || t.dataset.act === 'watermap') { waterOn(); showWater(null); }
    else if (t.dataset.act === 'warnmap') { warnOn(); showWarning(); app.home(); }
    else if (t.dataset.act === 'drill') { warnOn(); showWarning(); app.warn.drill.start(); }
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
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), pinV = new THREE.Vector3();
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
    const o = ray.ray.origin, d = ray.ray.direction, g = groundHit(o, d), planOn = state.scenario === 'plan', pinsOn = planOn && app.warn.on;
    if (pinsOn) {                                                    // the pins of the warning system: the nearest one within a few pixels
      let best = null, bd = 13;
      for (const p of app.warn.picks) {
        pinV.set(p.x, p.pinY, p.z).project(app.camera);
        if (pinV.z > 1) continue;
        const dd = Math.hypot((pinV.x * 0.5 + 0.5) * rect.width + rect.left - cx, (-pinV.y * 0.5 + 0.5) * rect.height + rect.top - cy);
        if (dd < bd) { bd = dd; best = p; }
      }
      if (best) return best;
    }
    if (planOn) {
      let best = null, bt = g ? g.t + 30 : 1e9;
      for (const p of app.picks) {
        if (p.kind === 'hub' || p.kind === 'sirenpin' || (p.kind === 'sensor' && !pinsOn) || ((p.kind === 'dock' || p.kind === 'ferry') && !app.boats.on)) continue;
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
    if (state.layers.has('dark') && app.dark) { const b = app.dark.nearest(g.x, g.z, 60); if (b) return { kind: 'beach', b, x: g.x, z: g.z }; }
    if (air > 100) return { kind: 'airport', x: g.x, z: g.z };
    const place = T.day_use.find((q) => Math.hypot(q.xz[0] - g.x, q.xz[1] - g.z) < 160);
    if (place && (planOn || true)) { const tw = planOn && T.day_use_towers.find((q) => Math.hypot(q.x - g.x, q.z - g.z) < 150); if (tw || !planOn) return { kind: 'place', data: place, x: g.x, z: g.z }; }
    if ((planOn || state.layers.has('vill')) && vil >= 1 && vil <= VIL.length) return { kind: 'village', id: VIL[vil - 1].id, x: g.x, z: g.z };
    if ((planOn || state.layers.has('belt')) && belt > 128 && Y(g.x, g.z) > 0) return { kind: 'belt', x: g.x, z: g.z };
    return { kind: 'ground', x: g.x, z: g.z };
  }
  let down = null;
  const cv = app.renderer.domElement;
  cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  cv.addEventListener('pointerup', (e) => {
    if (app.tour && app.tour.playing) return;             // during the fly-through a touch on the map pauses it (tour.js) and selects nothing
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5 || performance.now() - down.t > 500) return;
    const p = pickAt(e.clientX, e.clientY);
    if (p) select(p, false);
  });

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
    <h3>Early warning system</h3><p>The island's own design, written up in <a href="${REPO}${WDOC}" target="_blank" rel="noopener">warning_system_v1.md</a>. ${WQ.not_pangeai} Which devices exist, where they stand, the placement rules, lead times, trigger levels, siren tones and the alarm timeline are read from that note and its data file; its outside sources (PAGASA, PHIVOLCS and others) are linked row by row on the warning system card. The sensor points were ${WQ.position_note}, and each was checked with PangeAI ${WSENS}. The ${num(WR.reach_km_assumed)} km siren reach is a planning assumption, not a measured sound range.</p>
    <h3>What is illustration</h3><ul>
      <li>Where each home and lane stands inside a village, and the look of homes, hubs, shelters and towers. The plan fixes sites, residents, shelter and tower positions, shelter floor areas, tower deck heights and tower deck areas.</li>
      <li>How a refuge tower's deck area is drawn: round decks of at most ${num(T.homes.tower_deck_max_m2)} m² each, one above the other. The area and the people it is sized for are the plan's.</li>
      <li>The warning system's device shapes, the exact spot of a device on its host building, the rings of the alarm drill (siren rings travel at the speed of sound and fade at the assumed reach), the walkway lights and the way along the drawn lanes that their pulses run, and the speed of the drill.</li>
      <li>${num(T.homes.homes_total)} homes is the count in the plan's house standard (a design proposal), shared between the villages by residents. It is not a PangeAI number.</li>
      <li>Viaduct deck height, pier spacing and ramps. Which stretches are lifted follows the landslide rule.</li>
      <li>The voice in the fly-through is synthetic: <a href="https://github.com/thewh1teagle/kokoro-onnx" target="_blank" rel="noopener">Kokoro</a>, an open-weight text-to-speech model. Its lines are a short spoken version of the captions; the numbers it speaks are the captions' numbers rounded to the nearest thousand.</li>
      <li>The side of the road the bike path runs on and its width, the bike lanes' place on the drawn village lanes, and the shape of the mobility stations with the bikes and chargers drawn at them. Where the paths run and the stations stand follows the rules in <a href="${REPO}data/siargao/mobility_v1.md" target="_blank" rel="noopener">mobility_v1.md</a>.</li>
      <li>On the farm mounds: barn, solar roof, water tank, seed beds, ramp and animals, and the crop rows on the farm land. Where the farm land and the mounds are, the mound heights and top sizes are the plan's (farms_v1.md).</li>
      <li>In the building yards: sheds, tanks, beds, logs and their layout; in the bamboo groves, the clumps (one per 20 m square). Where yards and groves are and every number on their cards are the plan's (building_yards_v1.md).</li>
      <li>Tree shapes and sizes, roof colours, the sea floor.</li></ul>
    <h3>Outside sources</h3><ul>
      <li>Rock types: Pacle, Arizala, Salisid, Cauba Jr. 2026, ISPRS Annals X-5/W4-2025, 353-359, doi:10.5194/isprs-annals-X-5-W4-2025-353-2026, CC BY 4.0, Fig. 1 traced by hand. Used for shelter siting only.</li>
      <li>Tsunami heights: Heidarzadeh et al. 2025, Ocean Engineering 329, 120985. Read through a summary; not a PangeAI layer and not a scored number.</li>
      <li>Farms: Banglapedia "Killa" and Dialogue Earth (raised earth mounds for livestock), DA SAAD Surigao del Norte (crops and livestock in the province), CGIAR 2021 (root crops after typhoon Ompong), Faria et al. 2023, Animals 13(3):329 (solar panel shade for cattle). Read through summaries; see farms_v1.md.</li></ul>
      <li>Building yards: Bundi et al. 2024, Sustainability 16(2):498 (bamboo per CBF building, land per building a year); Malab et al. 2009, ACIAR PR129 (Bambusa blumeana clumps and harvest); FAO W7731E (coconut lumber per palm, saw kit); Rappler 2021 (palms felled by Odette in Caraga). Read through summaries; see building_yards_v1.md.</li></ul>
    <h3>Software</h3><p>three.js r170, MIT licence. Build scripts: <a href="${REPO}analysis/twin/README.md" target="_blank" rel="noopener">analysis/twin</a>.</p>`;
  $('src').onclick = () => { $('sources').classList.add('on'); $('drawer').classList.remove('on'); };
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
    if (e.key === 'Escape') { $('drawer').classList.remove('on'); $('sources').classList.remove('on'); if (app.tour && app.tour.playing) app.tour.stop(); if (app.moveScene && app.moveScene.playing) app.moveScene.stop(); }
    else if (e.key === ' ' || e.code === 'Space') { if (app.tour && app.tour.playing) { e.preventDefault(); if (!e.repeat) app.tour.toggle(); } }
    else if (e.key === 't' || e.key === 'T') app.setScenario(state.scenario === 'plan' ? 'today' : 'plan');
    else if (e.key === 'h' || e.key === 'H') { if (state.hazards.size) state.hazards.clear(); else HAZ.forEach((h) => state.hazards.add(h.id)); sync(); }
  });

  // the space bar belongs to the fly-through while it is on: it must not also press a button that still has the focus
  window.addEventListener('keyup', (e) => { if ((e.key === ' ' || e.code === 'Space') && app.tour && app.tour.playing) e.preventDefault(); });

  // ------------------------------------------------------------------------------------------------------ labels
  const box = document.getElementById('labels');
  const labs = app.labels.map((l) => {
    const el = document.createElement('div');
    el.className = `lab lab-${l.kind}${l.cls ? ` ${l.cls}` : ''}`;
    el.innerHTML = `<b>${l.text}</b>${l.sub ? `<i>${l.sub}</i>` : ''}`;
    el.style.display = 'none';
    el.addEventListener('click', () => {
      if (app.tour && app.tour.playing) return;           // during the fly-through a touch on a label pauses it (tour.js)
      if (l.kind === 'village') select({ kind: 'village', id: l.id }, true);
      else if (l.kind === 'place') { if (l.id === 'airport') select({ kind: 'airport', x: l.x, z: l.z }, true); else select({ kind: 'place', data: T.day_use.find((d) => d.name === l.id), x: l.x, z: l.z, r: 80 }, true); }
      else select(byId(l.id), true);
    });
    box.appendChild(el);
    return { ...l, el, shown: false, w: Math.max(l.text.length * 7.6 + 18, (l.sub || '').length * 5.6) };
  });
  const rank = { village: 0, place: 1, warn: 2, move: 2, boat: 2, water: 2, raised: 3, under: 3, tower: 4, farm: 4, yard: 4 };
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
    if (app.warn.drill.step >= 0) { const el = $('drillclock'); if (el) el.textContent = clockText(app.warn.drill.clock); }
    // labels
    const W = box.clientWidth, H = box.clientHeight, planOn = state.scenario === 'plan', on = state.layers.has('labels'), cam = app.camera.position;
    const taken = [];
    for (const l of labs) {
      let show = on;
      if (show) {
        const d = Math.hypot(l.x - cam.x, l.y - cam.y, l.z - cam.z);
        if (l.kind === 'village') show = (planOn || state.layers.has('vill')) && d < 90000;
        else if (l.kind === 'place') show = d < 60000 && d > 700;
        else if (l.kind === 'warn') show = planOn && app.warn.on && d < 14000;
        else if (l.kind === 'move') show = planOn && app.mobility.on && d < 9000;
        else if (l.kind === 'boat') show = planOn && app.boats.on && d < 30000;
        else if (l.kind === 'water') show = planOn && app.waterloop.on && d < 16000;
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
  renderNums(); sync(); overview();
  if (app.params.has('drill')) { warnOn(); setTimeout(() => app.warn.drill.start(), 900); }        // ?drill=1 opens on the alarm drill
  return { HAZ, LAYERS, sync, overview, select, flyTo, fact, chips, own, pg, outside, CHECK, SITES, GRID, DRAW, short, num, F, floodLevel, W, WOWN, PHIV, LT, showWarning };
}
