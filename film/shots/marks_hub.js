// Outlines and labels on the sand heat stores, the cistern and the building yard of Village 01, drawn over the canvas,
// following the camera. window.__marks(t) is called by the recorder before each frame (t = seconds into the shot);
// each outline fades in at window.__marksStart + its own delay. Positions come from the twin's own scene data.
(() => {
  const a = window.twin, T = a.THREE, V = a.data.villages.villages[0];
  const hub = a.picks.find((p) => p.kind === 'hub' && p.id === 'V01');
  const sh = V.shelters.find((s) => s.at_hub), hw = sh.w / 2 + 13.5;
  const rot = (cx, cz, r) => { const c = Math.cos(r), s = Math.sin(r); return (lx, lz) => [cx + lx * c - lz * s, cz + lx * s + lz * c]; };
  const ring = (cx, cz, y, r) => Array.from({ length: 72 }, (_, i) => new T.Vector3(cx + Math.cos(i * Math.PI / 36) * r, y, cz + Math.sin(i * Math.PI / 36) * r));
  // the silo row (village.js hubBuildings): n silos 16 m apart along the hub's long axis, centred at (0, hw + 32)
  const n = parseInt(a.data.twin.village_props.V01.sand.silos, 10), HL = rot(hub.x, hub.z, hub.rot);
  const su = (n - 1) * 8 + 13, row = [];
  for (let i = 0; i < 36; i++) { const g = i * Math.PI / 18, cu = Math.cos(g), sw = Math.sin(g); const [x, z] = HL(cu * su, hw + 32 + sw * 13); row.push(new T.Vector3(x, hub.y + 6, z)); }
  const cis = a.picks.find((p) => p.kind === 'cistern' && p.village === 'V01');
  const rr = Math.hypot(cis.x - V.hub.x, cis.z - V.hub.z);       // the tank under the square: the water layer's blue ring
  const yd = a.picks.find((p) => p.kind === 'yard' && String(p.id).includes('01')), Y = yd.data, YL = rot(Y.x, Y.z, Y.rot);
  const pad = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => { const [x, z] = YL(i * (Y.w / 2 + 4), k * (Y.d / 2 + 4)); return new T.Vector3(x, yd.y + 2, z); });
  const marks = [
    { name: 'Sand heat stores', col: '#ffb347', poly: row, side: 'left', at: 0 },
    { name: 'Cistern', col: '#5ab0ff', poly: ring(V.hub.x, V.hub.z, cis.y + 1, rr), side: 'right', at: 0.7 },
    { name: 'Bamboo yard', col: '#a6e36b', poly: pad, side: 'below', at: 1.4 },
  ];
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483000';
  document.body.appendChild(svg);
  const st = document.createElement('style');
  st.textContent = '.mk-lb{position:fixed;white-space:nowrap;font:600 30px/1 system-ui,sans-serif;color:#fff;background:rgba(10,11,11,.8);padding:9px 14px 9px 12px;border-radius:9px;pointer-events:none;z-index:2147483001}' +
    '.mk-lb i{display:inline-block;width:16px;height:16px;border-radius:50%;margin-right:10px;vertical-align:-1px}';
  document.head.appendChild(st);
  for (const m of marks) {
    m.pg = document.createElementNS(NS, 'polygon');
    m.pg.setAttribute('fill', m.col + '33'); m.pg.setAttribute('stroke', m.col); m.pg.setAttribute('stroke-width', '6');
    m.pg.setAttribute('stroke-linejoin', 'round'); m.pg.style.filter = 'drop-shadow(0 0 3px rgba(0,0,0,.6))';
    svg.appendChild(m.pg);
    m.lb = document.createElement('div'); m.lb.className = 'mk-lb'; m.lb.innerHTML = `<i style="background:${m.col}"></i>${m.name}`;
    document.body.appendChild(m.lb);
  }
  window.__marksStart = 1e9;
  window.__marks = (t) => {
    const W = innerWidth, H = innerHeight;
    const P = (w) => { const v = w.clone().project(a.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
    for (const m of marks) {
      const u = Math.max(0, Math.min(1, (t - window.__marksStart - m.at) / 0.35));
      const sp = m.poly.map(P), xs = sp.map((e) => e[0]), ys = sp.map((e) => e[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const g = 1.25 - 0.25 * u;                                   // outlines settle in from slightly larger
      m.pg.setAttribute('points', sp.map((e) => `${cx + (e[0] - cx) * g},${cy + (e[1] - cy) * g}`).join(' '));
      m.pg.style.opacity = u; m.lb.style.opacity = u;
      const r = m.lb.getBoundingClientRect();
      const [lx, ly] = m.side === 'left' ? [x0 - r.width - 14, cy - r.height / 2] : m.side === 'right' ? [x1 + 14, cy - r.height / 2] : [cx - r.width / 2, y1 + 14];
      m.lb.style.left = lx + 'px'; m.lb.style.top = ly + 'px';
    }
  };
})();
