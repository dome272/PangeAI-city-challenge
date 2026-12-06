// Frame-exact recorder for the Siargao twin (WebGL), for demoreel's "own recording" route.
// The page's clock is virtual: every captured frame advances it by exactly 1/fps, however long the
// software renderer takes to draw it. So the fly-through plays at its true speed and nothing is dropped.
// Usage: node record_twin.cjs <shot.json> <out.mp4>   (twin served at http://localhost:8000)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const [shotFile, out] = process.argv.slice(2);
const S = JSON.parse(fs.readFileSync(shotFile, 'utf8'));
const FPS = S.fps || 60, W = S.w || 1920, H = S.h || 1080;

const clock = () => {
  // pass-through until window.__freeze(); then time moves only through window.__tick(dt)
  const pn = performance.now.bind(performance), dn = Date.now.bind(Date);
  const raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window);
  let frozen = false, vt = 0, dOff = 0, q = [], timers = [], tid = 1e6;
  performance.now = () => (frozen ? vt : pn());
  Date.now = () => (frozen ? Math.round(vt + dOff) : dn());
  window.requestAnimationFrame = (cb) => { if (!frozen) return raf(cb); q.push(cb); return q.length; };
  window.setTimeout = (fn, d, ...a) => { if (!frozen) return st(fn, d, ...a); const id = ++tid; timers.push({ id, at: vt + (d || 0), fn, a }); return id; };
  const ct = window.clearTimeout.bind(window);
  window.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); ct(id); };
  window.__freeze = () => { vt = pn(); dOff = dn() - vt; frozen = true; };
  window.__tick = (ms) => {
    vt += ms;
    const due = timers.filter((t) => t.at <= vt); timers = timers.filter((t) => t.at > vt);
    for (const t of due) try { typeof t.fn === 'function' ? t.fn(...t.a) : 0; } catch (e) { console.error(e); }
    const cbs = q; q = [];
    for (const cb of cbs) cb(vt);
  };
};

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  p.on('console', (m) => { if (m.type() === 'error') console.error('page:', m.text()); });
  p.on('pageerror', (e) => console.error('pageerror:', e.message));
  await p.addInitScript(clock);
  await p.goto((S.base || 'http://localhost:8000/') + (S.query || ''), { waitUntil: 'load' });
  await p.waitForFunction(() => window.twin && window.twin.tour && window.twin.frames > 3 && !document.getElementById('loading'), null, { timeout: 300000 });
  await p.addStyleTag({ content: (S.hideUI ? '#ui{display:none!important}' : '') + (S.css || '') +
    '#__cur{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(-200px,-200px)}' });
  await p.evaluate(() => {
    const c = document.createElement('div'); c.id = '__cur';
    c.innerHTML = '<svg width="30" height="30" viewBox="0 0 64 64" style="display:block;transform-origin:4.7px 1.9px;transition:none"><path d="M10 4l40 34H30l-10 20z" fill="#111" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    window.__cur = (x, y, s) => { c.style.transform = `translate(${x - 4}px,${y - 2}px)`; c.firstChild.style.transform = `scale(${s || 1})`; };
  });
  for (const e of S.setup || []) await p.evaluate(e);
  if (S.setupFile) await p.evaluate(fs.readFileSync(path.join(path.dirname(shotFile), S.setupFile), 'utf8'));
  await p.evaluate(() => window.__freeze());
  const tick = (n = 1) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.__tick(1000 / 60 * 60 / (window.__fps || 60)); }, n);
  await p.evaluate((f) => { window.__fps = f; }, FPS);
  if (S.tour != null) await p.evaluate((t) => window.twin.tour.start(t), S.tour);
  await tick(S.warm ?? 30);                          // settle (e.g. instant events, damping) before the first frame

  const frames = out.replace(/\.mp4$/, '_frames'); fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames, { recursive: true });
  const cdp = await p.context().newCDPSession(p);
  const N = Math.round(S.dur * FPS);
  // pointer: list of {at, to:[x,y], dur} glides, {at, click:true}, {at, eval:"js"}
  const acts = (S.acts || []).map((a) => ({ ...a, done: false }));
  let cur = S.cursorStart || null, glide = null, press = 0;
  if (cur) await p.evaluate(([x, y]) => window.__cur(x, y), cur);
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const t = i / FPS;
    for (const a of acts) {
      if (a.done || a.at > t + 1e-6) continue;
      a.done = true;
      if (a.to) glide = { from: cur || a.to, to: a.to, t0: t, dur: a.dur || 0.8 };
      if (a.eval) await p.evaluate(a.eval);
      if (a.click) { await p.mouse.move(cur[0], cur[1]); await p.mouse.down(); press = 4; }
    }
    if (glide) {
      const u = Math.min(1, (t - glide.t0) / glide.dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      cur = [glide.from[0] + (glide.to[0] - glide.from[0]) * e, glide.from[1] + (glide.to[1] - glide.from[1]) * e];
      await p.mouse.move(cur[0], cur[1]);
      if (u >= 1) glide = null;
    }
    if (press > 0 && --press === 0) await p.mouse.up();
    if (cur) await p.evaluate(([x, y, s]) => window.__cur(x, y, s), [cur[0], cur[1], press > 0 ? 0.88 : 1]);
    if (S.drift) {   // slow camera move from pose a to pose b over the clip, eased
      const u = i / Math.max(1, N - 1), e = u * u * (3 - 2 * u), a = S.drift.a, z = S.drift.b, v = a.map((x, k) => x + (z[k] - x) * e);
      await p.evaluate((v) => window.twin.setView(v.slice(0, 3), v.slice(3)), v);
    }
    if (S.setupFile) await p.evaluate((t) => window.__marks && window.__marks(t), t);
    await tick(1);
    const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
    fs.writeFileSync(path.join(frames, String(i).padStart(6, '0') + '.jpg'), Buffer.from(r.data, 'base64'));
    if (i % 60 === 0) console.log(`${path.basename(out)} frame ${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await b.close();
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', path.join(frames, '%06d.jpg'), '-vf', 'format=yuv420p', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-r', String(FPS), out], { encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
  fs.rmSync(frames, { recursive: true, force: true });
  console.log('done', out, N, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's');
})().catch((e) => { console.error(e); process.exit(1); });
