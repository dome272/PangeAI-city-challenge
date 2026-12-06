// Loads every data file the twin needs and reports progress.
import * as THREE from 'three';

const BASE = new URL('../data/', import.meta.url).href;

async function fetchWithProgress(name, onBytes) {
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); n += value.length; onBytes(value.length);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

async function pixels(bytes, type) {
  const bmp = await createImageBitmap(new Blob([bytes], { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(bmp.width, bmp.height)
    : Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const img = ctx.getImageData(0, 0, bmp.width, bmp.height);
  bmp.close && bmp.close();
  return img;
}

function channel(img, c = 0) {
  const n = img.width * img.height, out = new Uint8Array(n), d = img.data;
  for (let i = 0; i < n; i++) out[i] = d[i * 4 + c];
  return out;
}

async function texture(bytes, type, maxSize) {
  let bmp = await createImageBitmap(new Blob([bytes], { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  if (Math.max(bmp.width, bmp.height) > maxSize) {      // very old graphics cards: shrink the base map to fit
    const s = maxSize / Math.max(bmp.width, bmp.height);
    bmp = await createImageBitmap(bmp, { resizeWidth: Math.floor(bmp.width * s), resizeHeight: Math.floor(bmp.height * s), resizeQuality: 'high' });
  }
  const t = new THREE.Texture(bmp);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;                      // row 0 of the image is the north edge
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const FILES = {           // name: approximate size in bytes, for the progress bar
  'twin.json': 1.9e6, 'villages.json': 6e5, 'roads.json': 1.06e6, 'height.png': 1e6, 'cover_today.png': 2.7e5,
  'cover_plan.png': 2.9e5, 'zones.png': 4e4, 'basemap_today.webp': 1.7e6, 'basemap_plan.webp': 1.7e6, 'buildings_today.json': 1.17e6, 'mobility.json': 1.6e5,
  'water.json': 2e4,
};

export async function loadAll(onProgress, maxTex) {
  const total = Object.values(FILES).reduce((a, b) => a + b, 0);
  let got = 0;
  const bump = (n) => { got += n; onProgress(Math.min(0.999, got / total)); };
  const raw = {};
  await Promise.all(Object.keys(FILES).map(async (f) => { raw[f] = await fetchWithProgress(f, bump); }));
  const text = (f) => JSON.parse(new TextDecoder().decode(raw[f]));
  const out = { twin: text('twin.json'), villages: text('villages.json'), roads: text('roads.json'), mobility: text('mobility.json') };
  out.height = await pixels(raw['height.png'], 'image/png');
  const ct = await pixels(raw['cover_today.png'], 'image/png');
  out.coverToday = channel(ct);
  out.coverPlan = channel(await pixels(raw['cover_plan.png'], 'image/png'));
  out.coverSize = [ct.width, ct.height];
  out.zones = await pixels(raw['zones.png'], 'image/png');
  out.texToday = await texture(raw['basemap_today.webp'], 'image/webp', maxTex);
  out.texPlan = await texture(raw['basemap_plan.webp'], 'image/webp', maxTex);
  out.buildings = new Float32Array(b64bytes(text('buildings_today.json').data_b64).buffer);
  out.water = text('water.json');                              // water loop (analysis/twin/s11_water.py); its receipts join the list
  for (const c of out.water.calls) if (!out.twin.call_log.some((x) => x.call_id === c.call_id)) out.twin.call_log.push(c);
  onProgress(1);
  return out;
}

export function b64bytes(s) {
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
