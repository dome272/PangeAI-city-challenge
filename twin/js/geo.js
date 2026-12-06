// Scene geometry: one flat local frame in metres (x east, z south, y up), origin at the centre of the scene box.
// The constants come from twin.json so the page and the Python build always agree.

export const G = {
  ready: false,
  EX: 1,            // vertical exaggeration (1 = true scale); ?ex=2 in the address bar changes it
};

export function initGeo(scene, heightPixels, ex) {
  Object.assign(G, scene);
  G.EX = ex || 1;
  G.dx = G.SX / (G.DEM_W - 1);
  G.dz = G.SZ / (G.DEM_H - 1);
  G.px = G.SX / G.LC_W;       // metres per 10 m base-map pixel
  G.pz = G.SZ / G.LC_H;
  const n = G.DEM_W * G.DEM_H;
  const h = new Float32Array(n);
  const d = heightPixels.data;
  const EDGE = 1500;          // land sinks into the sea over the last 1.5 km before the edge of the scene
  for (let i = 0, k = 0; i < G.DEM_H; i++) {
    const ez = Math.min(i, G.DEM_H - 1 - i) * G.dz;
    for (let j = 0; j < G.DEM_W; j++, k++) {
      let v = ((d[k * 4] << 8) | d[k * 4 + 1]) / 50 - 50;
      if (v > 0) {
        const e = Math.min(ez, Math.min(j, G.DEM_W - 1 - j) * G.dx) / EDGE;
        if (e < 1) { const s = e * e * (3 - 2 * e); v = -2 + (v + 2) * s; }
      }
      h[k] = v;
    }
  }
  G.h = h;
  G.ready = true;
}

// Height of the terrain surface in metres (true scale), interpolated on the same triangles the mesh uses.
export function heightAt(x, z) {
  let fx = (x + G.SX / 2) / G.dx, fz = (z + G.SZ / 2) / G.dz;
  if (fx < 0 || fz < 0 || fx > G.DEM_W - 1 || fz > G.DEM_H - 1) return -9;
  let j = Math.floor(fx), i = Math.floor(fz);
  if (j >= G.DEM_W - 1) j = G.DEM_W - 2;
  if (i >= G.DEM_H - 1) i = G.DEM_H - 2;
  const u = fx - j, v = fz - i, k = i * G.DEM_W + j, h = G.h;
  const a = h[k], b = h[k + 1], c = h[k + G.DEM_W], d = h[k + G.DEM_W + 1];
  return (u + v <= 1) ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

// Height in scene units (with exaggeration applied): where to put things.
export const Y = (x, z) => heightAt(x, z) * G.EX;
// Same, but never below the water surface (for things that stand on land or float).
export const Yland = (x, z) => Math.max(heightAt(x, z), 0.2) * G.EX;

export const ll2s = (lon, lat) => [(lon - G.LON0) * G.MX, (G.LAT0 - lat) * G.MY];
export const s2ll = (x, z) => [x / G.MX + G.LON0, G.LAT0 - z / G.MY];

// Index of the 10 m base-map pixel under a scene point, or -1 outside the scene.
export function pixelAt(x, z) {
  const c = Math.floor((x + G.SX / 2) / G.px), r = Math.floor((z + G.SZ / 2) / G.pz);
  return (c < 0 || r < 0 || c >= G.LC_W || r >= G.LC_H) ? -1 : r * G.LC_W + c;
}

export function pointInRing(x, z, ring) {      // ring = flat [x0, z0, x1, z1, ...]
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], zi = ring[i + 1], xj = ring[j], zj = ring[j + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Small seeded random generator so trees and other scatter look the same on every load.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
