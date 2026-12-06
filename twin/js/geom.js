// A tiny mesh builder: coloured flat-shaded triangles, enough for low-poly buildings.
import * as THREE from 'three';

export class Builder {
  // base: the ground height the following triangles stand on (they "grow" out of it when the redesign appears).
  // tint: 1 if the following triangles take the per-instance colour (walls), 0 if they keep their own (roof, glass).
  constructor() { this.p = []; this.c = []; this.b = []; this.t = []; this.base = 0; this.tint = 0; }

  tri(a, b, c, col) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) { this.c.push(col[0], col[1], col[2]); this.b.push(this.base); this.t.push(this.tint); }
    return this;
  }

  quad(a, b, c, d, col) { return this.tri(a, b, c, col).tri(a, c, d, col); }

  // Axis-aligned box centred on (cx, cz), from y0 to y1, optionally turned by rot around its centre. No bottom face.
  box(cx, y0, cz, sx, y1, sz, col, rot = 0, top = col) {
    const hx = sx / 2, hz = sz / 2, c = Math.cos(rot), s = Math.sin(rot);
    const P = (lx, y, lz) => [cx + lx * c - lz * s, y, cz + lx * s + lz * c];
    const a = P(-hx, y0, -hz), b = P(hx, y0, -hz), d = P(-hx, y0, hz), e = P(hx, y0, hz);
    const A = P(-hx, y1, -hz), B = P(hx, y1, -hz), D = P(-hx, y1, hz), E = P(hx, y1, hz);
    this.quad(A, D, E, B, top);
    this.quad(a, A, B, b, col).quad(b, B, E, e, col).quad(e, E, D, d, col).quad(d, D, A, a, col);
    return this;
  }

  // Hip roof over a rectangle (long axis along local x): eaves at y0, ridge at y1.
  hip(cx, y0, cz, sx, y1, sz, colLong, colEnd, rot = 0) {
    const hx = sx / 2, hz = sz / 2, r = Math.max(0, hx - hz), c = Math.cos(rot), s = Math.sin(rot);
    const P = (lx, y, lz) => [cx + lx * c - lz * s, y, cz + lx * s + lz * c];
    const a = P(-hx, y0, -hz), b = P(hx, y0, -hz), d = P(-hx, y0, hz), e = P(hx, y0, hz), r0 = P(-r, y1, 0), r1 = P(r, y1, 0);
    this.quad(a, r0, r1, b, colLong).quad(e, r1, r0, d, colLong);
    this.tri(a, d, r0, colEnd).tri(b, r1, e, colEnd);
    return this;
  }

  // Upright prism from a closed outline [[x, z], ...] (counter-clockwise seen from above), with a top cap.
  prism(outline, y0, y1, col, top = col, cap = true) {
    const n = outline.length;
    let cx = 0, cz = 0;
    for (const [x, z] of outline) { cx += x / n; cz += z / n; }
    for (let i = 0; i < n; i++) {
      const [x0, z0] = outline[i], [x1, z1] = outline[(i + 1) % n];
      this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z1], [x1, y0, z1], col);
      if (cap) this.tri([cx, y1, cz], [x1, y1, z1], [x0, y1, z0], top);
    }
    return this;
  }

  cyl(cx, y0, cz, r, y1, col, seg = 8, top = col) {
    const o = [];
    for (let i = 0; i < seg; i++) { const a = -i * 2 * Math.PI / seg; o.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    return this.prism(o, y0, y1, col, top);
  }

  // Sloping slab (a ramp): rectangle in plan, top at ya on the -x end and yb on the +x end, th thick.
  ramp(cx, cz, sx, sz, ya, yb, th, col, rot = 0) {
    const hx = sx / 2, hz = sz / 2, c = Math.cos(rot), s = Math.sin(rot);
    const P = (lx, y, lz) => [cx + lx * c - lz * s, y, cz + lx * s + lz * c];
    const A = P(-hx, ya, -hz), B = P(hx, yb, -hz), D = P(-hx, ya, hz), E = P(hx, yb, hz);
    const a = P(-hx, ya - th, -hz), b = P(hx, yb - th, -hz), d = P(-hx, ya - th, hz), e = P(hx, yb - th, hz);
    this.quad(A, D, E, B, col).quad(a, b, e, d, col);
    this.quad(a, A, B, b, col).quad(b, B, E, e, col).quad(e, E, D, d, col).quad(d, D, A, a, col);
    return this;
  }

  // Flat polygon (fan from the centroid) at height y.
  poly(outline, y, col) {
    const n = outline.length;
    let cx = 0, cz = 0;
    for (const [x, z] of outline) { cx += x / n; cz += z / n; }
    for (let i = 0; i < n; i++) { const [x0, z0] = outline[i], [x1, z1] = outline[(i + 1) % n]; this.tri([cx, y, cz], [x1, y, z1], [x0, y, z0], col); }
    return this;
  }

  get count() { return this.p.length / 9; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('base', new THREE.Float32BufferAttribute(this.b, 1));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.t, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// Colours are written as sRGB hex and converted to the renderer's linear working space.
export const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// Stadium outline (rectangle with half-round ends), long axis along local x, turned by rot.
export function stadium(cx, cz, len, wid, rot = 0, seg = 7, inset = 0) {
  const r = wid / 2 - inset, half = Math.max(0, len / 2 - wid / 2), c = Math.cos(rot), s = Math.sin(rot), out = [];
  const P = (lx, lz) => [cx + lx * c - lz * s, cz + lx * s + lz * c];
  for (let i = 0; i <= seg; i++) { const a = Math.PI / 2 - i * Math.PI / seg; out.push(P(half + Math.cos(a) * r, Math.sin(a) * r)); }
  for (let i = 0; i <= seg; i++) { const a = -Math.PI / 2 - i * Math.PI / seg; out.push(P(-half + Math.cos(a) * r, Math.sin(a) * r)); }
  return out.reverse();
}

// Rectangle with rounded corners, long axis along local x, turned by rot.
export function roundRect(cx, cz, len, wid, rot = 0, rad = 4, seg = 4) {
  const hx = len / 2 - rad, hz = wid / 2 - rad, c = Math.cos(rot), s = Math.sin(rot), out = [];
  const corners = [[hx, hz, 0], [-hx, hz, Math.PI / 2], [-hx, -hz, Math.PI], [hx, -hz, 1.5 * Math.PI]];
  for (const [ox, oz, a0] of corners) for (let i = 0; i <= seg; i++) {
    const a = a0 + i * Math.PI / 2 / seg, lx = ox + Math.cos(a) * rad, lz = oz + Math.sin(a) * rad;
    out.push([cx + lx * c - lz * s, cz + lx * s + lz * c]);
  }
  return out;
}

export function ring(cx, cz, r, seg = 8, a0 = 0) {
  const out = [];
  for (let i = 0; i < seg; i++) { const a = a0 + i * 2 * Math.PI / seg; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return out;
}

// Ribbons that lie on the ground (lanes, roads): an indexed strip mesh builder.
export class Ribbons {
  constructor() { this.p = []; this.c = []; this.i = []; }

  // pts: flat [x, z, ...]; height(x, z) gives the surface; the strip is resampled every `step` metres.
  add(pts, width, height, lift, col, step = 3) {
    const hw = width / 2;
    let px = pts[0], pz = pts[1], first = true, base = 0;
    const put = (x, z, dx, dz) => {
      const nx = -dz * hw, nz = dx * hw;
      this.p.push(x + nx, height(x + nx, z + nz) + lift, z + nz, x - nx, height(x - nx, z - nz) + lift, z - nz);
      this.c.push(col[0], col[1], col[2], col[0], col[1], col[2]);
      const k = this.p.length / 3 - 2;
      if (!first) this.i.push(base, k, base + 1, base + 1, k, k + 1);
      base = k; first = false;
    };
    for (let s = 2; s < pts.length; s += 2) {
      const qx = pts[s], qz = pts[s + 1], len = Math.hypot(qx - px, qz - pz);
      if (len < 0.01) continue;
      const dx = (qx - px) / len, dz = (qz - pz) / len, n = Math.max(1, Math.round(len / step));
      for (let k = (s === 2 ? 0 : 1); k <= n; k++) put(px + (qx - px) * k / n, pz + (qz - pz) * k / n, dx, dz);
      px = qx; pz = qz;
    }
    return this;
  }

  // A paved disc that follows the ground (rings of quads); every fourth ring takes the second colour.
  disc(cx, cz, r, height, lift, col, col2 = col, seg = 56, dr = 5) {
    const rings = Math.max(2, Math.round(r / dr)), start = this.p.length / 3;
    this.p.push(cx, height(cx, cz) + lift, cz);
    this.c.push(col[0], col[1], col[2]);
    for (let k = 1; k <= rings; k++) {
      const rr = r * k / rings, cc = (k % 4 === 0 || k === rings) ? col2 : col;
      for (let i = 0; i < seg; i++) {
        const a = i * 2 * Math.PI / seg, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
        this.p.push(x, height(x, z) + lift, z);
        this.c.push(cc[0], cc[1], cc[2]);
      }
    }
    for (let i = 0; i < seg; i++) this.i.push(start, start + 1 + (i + 1) % seg, start + 1 + i);
    for (let k = 1; k < rings; k++) for (let i = 0; i < seg; i++) {
      const a = start + 1 + (k - 1) * seg + i, b = start + 1 + (k - 1) * seg + (i + 1) % seg;
      this.i.push(a, b, a + seg, b, b + seg, a + seg);
    }
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// Things lying on the ground are drawn a touch nearer than they are, so the terrain never flickers through them.
export function nearer(material, k = 0.9988) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <logdepthbuf_fragment>',
      `#if defined( USE_LOGDEPTHBUF )\n gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth * ${k.toFixed(5)} ) * logDepthBufFC * 0.5;\n#endif`);
  };
  return material;
}

// Material for buildings: vertex colours, optional per-instance wall tint, and a shared "grow" factor (0 = flat, 1 = built).
export function buildingMaterial(grow, opts = {}, unlit = false) {
  const m = new (unlit ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial)({ vertexColors: true, side: THREE.DoubleSide, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGrow = grow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uGrow;\nattribute float base;\nattribute float tint;')
      .replace('#include <color_vertex>', 'vColor = color;\n#ifdef USE_INSTANCING_COLOR\n vColor.xyz *= mix(vec3(1.0), instanceColor.xyz, tint);\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y = base + (transformed.y - base) * uGrow;');
  };
  return m;
}
