/* View3D: a small WebGL renderer for the Models section.
   No dependencies. Meshes are built from primitives (box, cylinder, lathe, tube, torus arc),
   arranged in a scene graph of nodes, lit with a simple key + fill light, and viewed with an
   orbit camera. Colors are read from CSS tokens at draw time so models follow the theme.

   Usage:
     const v = View3D.create(canvas, { target: [0,0,0], distance: 600, yaw: .6, pitch: .35 });
     const n = v.node({ mesh: View3D.mesh.box(10,10,10), color: '--m-metal', part: 'gun' });
     v.root.add(n); v.request();
*/
(function () {
  /* ---------------- 4x4 matrices (column-major) ---------------- */
  const M = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) {
      const o = new Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
      return o;
    },
    T: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    S: (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
    Rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
    Ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    Rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
    chain(...ms) { return ms.reduce((a, b) => M.mul(a, b)); },
    persp(fovy, asp, n, f) {
      const t = 1 / Math.tan(fovy / 2);
      return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
    },
    lookAt(e, c, up) {
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
      let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
      l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
        -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
    },
    apply(m, p) {
      const x = p[0], y = p[1], z = p[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
    },
    dir(m, v) { return [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]]; },
  };

  /* ---------------- Mesh builders ----------------
     A mesh is { p: number[] (xyz per vertex), n: number[] (normal per vertex), lines?: bool }.
     Triangles are non-indexed; flat faces get face normals, curved surfaces smooth normals. */
  const H90 = Math.PI / 2;
  function Mesh() { return { p: [], n: [] }; }
  function tri(m, a, b, c, na, nb, nc) {
    m.p.push(...a, ...b, ...c);
    if (!na) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
      const l = Math.hypot(nx, ny, nz) || 1; na = nb = nc = [nx / l, ny / l, nz / l];
    }
    m.n.push(...na, ...nb, ...nc);
  }
  function quad(m, a, b, c, d, na, nb, nc, nd) { tri(m, a, b, c, na, nb, nc); tri(m, a, c, d, na, nc, nd); }
  // 2D polygon helpers: signed area (positive when counter-clockwise), outward edge normals, ear clipping.
  function area(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
  function edgeNormals(p) {
    return p.map((a, i) => { const b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  }
  function earcut(p) {
    const idx = p.map((_, i) => i), out = [];
    if (area(p) < 0) idx.reverse();
    const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    const inTri = (q, a, b, c) => cr(a, b, q) > 0 && cr(b, c, q) > 0 && cr(c, a, q) > 0;
    let guard = 0;
    while (idx.length > 3 && guard++ < 20000) {
      const L = idx.length; let cut = false;
      for (let k = 0; k < L; k++) {
        const i0 = idx[(k - 1 + L) % L], i1 = idx[k], i2 = idx[(k + 1) % L], c = cr(p[i0], p[i1], p[i2]);
        if (Math.abs(c) < 1e-9) { idx.splice(k, 1); cut = true; break; }   // collinear: drop the vertex
        if (c < 0) continue;                                                  // reflex corner
        if (idx.some((j) => j !== i0 && j !== i1 && j !== i2 && inTri(p[j], p[i0], p[i1], p[i2]))) continue;
        out.push([i0, i1, i2]); idx.splice(k, 1); cut = true; break;
      }
      if (!cut) break;
    }
    if (idx.length === 3) out.push(idx.slice());
    return out;
  }

  const mesh = {
    // Axis-aligned box centred at (cx, cy, cz).
    box(w, h, d, cx = 0, cy = 0, cz = 0) {
      const m = Mesh(), x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
      quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
      quad(m, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
      quad(m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
      quad(m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
      quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
      quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
      return m;
    },
    // Surface of revolution about the Y axis. profile: [[r, y], ...] walked in order.
    // Smooth normals within runs; set sharp=true for a faceted look.
    lathe(profile, seg = 32, a0 = 0, a1 = Math.PI * 2) {
      const m = Mesh();
      for (let i = 0; i < profile.length - 1; i++) {
        const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
        if (r0 === r1 && y0 === y1) continue;
        // profile-segment normal in (r, y): rotate the tangent by -90°
        let tr = r1 - r0, ty = y1 - y0; const l = Math.hypot(tr, ty); tr /= l; ty /= l;
        const nr = ty, ny = -tr;
        for (let k = 0; k < seg; k++) {
          const t0 = a0 + ((a1 - a0) * k) / seg, t1 = a0 + ((a1 - a0) * (k + 1)) / seg;
          const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
          const A = [r0 * c0, y0, r0 * s0], B = [r0 * c1, y0, r0 * s1], C = [r1 * c1, y1, r1 * s1], D = [r1 * c0, y1, r1 * s0];
          const NA = [nr * c0, ny, nr * s0], NB = [nr * c1, ny, nr * s1];
          // wind so the face normal points along (nr, ny)
          tri(m, A, D, C, NA, NA, NB); tri(m, A, C, B, NA, NB, NB);
        }
      }
      return m;
    },
    // Closed cylinder (or frustum) along Y from y0 to y1.
    cyl(r0, r1, y0, y1, seg = 32) { return mesh.lathe([[0, y0], [r0, y0], [r1, y1], [0, y1]], seg); },
    // Thick-walled tube along Y (annulus caps).
    pipe(ri, ro, y0, y1, seg = 32) { return mesh.lathe([[ri, y1], [ri, y0], [ro, y0], [ro, y1], [ri, y1]], seg); },
    // Tube of radius r along a polyline of [x,y,z] points.
    tube(pts, r, seg = 10) {
      const m = Mesh();
      const frames = [];
      let ref = [0, 1, 0];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...t); t = t.map((v) => v / l);
        if (Math.abs(t[0] * ref[0] + t[1] * ref[1] + t[2] * ref[2]) > 0.95) ref = [1, 0, 0];
        let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
        const lu = Math.hypot(...u); u = u.map((v) => v / lu);
        const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
        ref = w; frames.push([u, w]);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        for (let k = 0; k < seg; k++) {
          const ring = (j, kk) => {
            const a = (kk / seg) * Math.PI * 2, [u, w] = frames[j], c = Math.cos(a), s = Math.sin(a);
            const nrm = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s];
            return [[pts[j][0] + r * nrm[0], pts[j][1] + r * nrm[1], pts[j][2] + r * nrm[2]], nrm];
          };
          const [A, nA] = ring(i, k), [B, nB] = ring(i, k + 1), [C, nC] = ring(i + 1, k + 1), [D, nD] = ring(i + 1, k);
          tri(m, A, B, C, nA, nB, nC); tri(m, A, C, D, nA, nC, nD);
        }
      }
      return m;
    },
    // Prism: convex polygon [[x,y],...] in the XY plane, extruded from z0 to z1.
    prism(poly, z0, z1) {
      const m = Mesh();
      for (let i = 1; i < poly.length - 1; i++) {
        tri(m, [...poly[0], z1], [...poly[i], z1], [...poly[i + 1], z1]);
        tri(m, [...poly[0], z0], [...poly[i + 1], z0], [...poly[i], z0]);
      }
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        quad(m, [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]);
      }
      return m;
    },
    // Convex rectangle with rounded corners, counter-clockwise. r = [bottom-left, bottom-right, top-right, top-left].
    roundPoly(x0, y0, x1, y1, r, seg = 8) {
      const pts = [], c = [[x0 + r[0], y0 + r[0], Math.PI, r[0]], [x1 - r[1], y0 + r[1], 1.5 * Math.PI, r[1]], [x1 - r[2], y1 - r[2], 0, r[2]], [x0 + r[3], y1 - r[3], 0.5 * Math.PI, r[3]]];
      c.forEach(([cx, cy, a0, rr]) => {
        if (rr <= 0) { pts.push([cx, cy]); return; }
        for (let k = 0; k <= seg; k++) { const a = a0 + (k / seg) * H90; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
      });
      return pts;
    },
    // Extrude a convex counter-clockwise polygon from z0 to z1. Sides get smooth normals across gentle
    // corners and sharp ones across right angles; caps are optional.
    extrude(poly, z0, z1, caps = true) {
      const m = Mesh(), n = poly.length, en = [];
      for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; en.push([dy / l, -dx / l]); }
      const vn = (e, f) => { const d = e[0] * f[0] + e[1] * f[1]; if (d < 0.6) return [e[0], e[1], 0]; const x = e[0] + f[0], y = e[1] + f[1], l = Math.hypot(x, y); return [x / l, y / l, 0]; };
      for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) continue;
        const na = vn(en[i], en[(i - 1 + n) % n]), nb = vn(en[i], en[(i + 1) % n]);
        quad(m, [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], na, nb, nb, na);
      }
      if (caps) for (let i = 1; i < n - 1; i++) {
        tri(m, [...poly[0], z1], [...poly[i], z1], [...poly[i + 1], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
        tri(m, [...poly[0], z0], [...poly[i + 1], z0], [...poly[i], z0], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
      }
      return m;
    },
    // Round the corners of a closed polygon (convex or concave) with circular fillets.
    // r is one radius or one per vertex; a fillet shrinks to fit when its edges are short.
    fillet(pts, r, seg = 8) {
      const out = [], n = pts.length;
      for (let i = 0; i < n; i++) {
        const P = pts[i], A = pts[(i - 1 + n) % n], B = pts[(i + 1) % n], rr = Array.isArray(r) ? r[i] : r;
        const la = Math.hypot(A[0] - P[0], A[1] - P[1]), lb = Math.hypot(B[0] - P[0], B[1] - P[1]);
        const u = [(A[0] - P[0]) / la, (A[1] - P[1]) / la], w = [(B[0] - P[0]) / lb, (B[1] - P[1]) / lb];
        const th = Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1])));
        if (!rr || th > Math.PI - 1e-3 || th < 1e-3) { out.push(P); continue; }
        const t = Math.min(rr / Math.tan(th / 2), 0.5 * la, 0.5 * lb), r2 = t * Math.tan(th / 2);
        let bx = u[0] + w[0], by = u[1] + w[1]; const bl = Math.hypot(bx, by); bx /= bl; by /= bl;
        const cx = P[0] + (bx * r2) / Math.sin(th / 2), cy = P[1] + (by * r2) / Math.sin(th / 2);
        const a0 = Math.atan2(P[1] + u[1] * t - cy, P[0] + u[0] * t - cx), a1 = Math.atan2(P[1] + w[1] * t - cy, P[0] + w[0] * t - cx);
        let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        for (let k = 0; k <= seg; k++) { const a = a0 + (da * k) / seg; out.push([cx + r2 * Math.cos(a), cy + r2 * Math.sin(a)]); }
      }
      return out;
    },
    // Move every edge of a counter-clockwise polygon outward by d (inward when d < 0), with mitred corners.
    offset(poly, d) {
      const n = poly.length, en = edgeNormals(poly);
      return poly.map((p, i) => {
        const e0 = en[(i - 1 + n) % n], e1 = en[i];
        let nx = e0[0] + e1[0], ny = e0[1] + e1[1]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        const k = d / Math.max(0.35, nx * e1[0] + ny * e1[1]);
        return [p[0] + nx * k, p[1] + ny * k];
      });
    },
    // A slab: a polygon (any simple shape, counter-clockwise) extruded from z0 to z1 with its edges rounded
    // over by a quarter-round of radius b. Returns { body, trim }: trim holds the rounded edges of the
    // polygon edges for which trimEdge(a, b) is true (a, b: the edge's end points), so they can take another color.
    slab(poly, z0, z1, b, trimEdge = null, seg = 4) {
      if (area(poly) < 0) poly = poly.slice().reverse();
      const body = Mesh(), trim = Mesh(), n = poly.length, en = edgeNormals(poly);
      const vnrm = poly.map((p, i) => { const e0 = en[(i - 1 + n) % n], e1 = en[i]; const x = e0[0] + e1[0], y = e0[1] + e1[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
      // rings from the bottom cap edge, round the lower bevel, up the side, round the upper bevel
      const rings = [];
      for (let k = 0; k <= seg; k++) { const a = H90 - (k / seg) * H90; rings.push([b * (1 - Math.cos(a)), z0 + b - b * Math.sin(a), Math.cos(a), -Math.sin(a), true]); }
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * H90; rings.push([b * (1 - Math.cos(a)), z1 - b + b * Math.sin(a), Math.cos(a), Math.sin(a), true]); }
      const ringPts = rings.map(([ins]) => (ins > 1e-9 ? mesh.offset(poly, -ins) : poly));
      for (let r = 0; r < rings.length - 1; r++) {
        const [, za, ca, sa] = rings[r], [, zb, cb, sb] = rings[r + 1], side = r === seg;
        const Pa = ringPts[r], Pb = ringPts[r + 1];
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, m = !side && trimEdge && trimEdge(poly[i], poly[j]) ? trim : body;
          const N = (v, c, s) => [v[0] * c, v[1] * c, s];
          quad(m, [...Pa[i], za], [...Pa[j], za], [...Pb[j], zb], [...Pb[i], zb], N(vnrm[i], ca, sa), N(vnrm[j], ca, sa), N(vnrm[j], cb, sb), N(vnrm[i], cb, sb));
        }
      }
      const cap = b > 1e-9 ? mesh.offset(poly, -b) : poly;
      earcut(cap).forEach(([i, j, k]) => {
        tri(body, [...cap[i], z1], [...cap[j], z1], [...cap[k], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
        tri(body, [...cap[i], z0], [...cap[k], z0], [...cap[j], z0], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
      });
      return { body, trim };
    },
    // Line segments (unlit): pairs of points.
    lines(pairs) { const m = Mesh(); m.lines = true; pairs.forEach(([a, b]) => { m.p.push(...a, ...b); m.n.push(0, 1, 0, 0, 1, 0); }); return m; },
    // Bake a matrix into a mesh (returns a new mesh).
    xf(src, mat) {
      const m = Mesh(); m.lines = src.lines;
      for (let i = 0; i < src.p.length; i += 3) {
        const p = M.apply(mat, [src.p[i], src.p[i + 1], src.p[i + 2]]);
        const n = M.dir(mat, [src.n[i], src.n[i + 1], src.n[i + 2]]); const l = Math.hypot(...n) || 1;
        m.p.push(p[0], p[1], p[2]); m.n.push(n[0] / l, n[1] / l, n[2] / l);
      }
      return m;
    },
    merge(...ms) { const m = Mesh(); m.lines = ms[0].lines; ms.forEach((s) => { m.p.push(...s.p); m.n.push(...s.n); }); return m; },
  };

  /* ---------------- Renderer ---------------- */
  const VS = `attribute vec3 aP; attribute vec3 aN;
uniform mat4 uVP, uM; varying vec3 vN; varying vec3 vW;
void main(){ vec4 w = uM*vec4(aP,1.0); vW = w.xyz; vN = mat3(uM)*aN; gl_Position = uVP*w; }`;
  const FS = `precision mediump float;
varying vec3 vN; varying vec3 vW;
uniform vec3 uC, uEye, uBg, uCut; uniform float uA, uLit, uGlow, uClip, uBand; uniform vec4 uPlane;
void main(){
  if (uClip > 0.5) {
    float sd = dot(vW, uPlane.xyz) - uPlane.w;
    if (sd > 0.0) discard;
    if (sd > -uBand) { gl_FragColor = vec4(uCut, 1.0); return; }
  }
  if (uLit < 0.5) { gl_FragColor = vec4(uC, uA); return; }
  vec3 n = normalize(vN); vec3 v = normalize(uEye - vW);
  if (dot(n, v) < 0.0) n = -n;
  vec3 L1 = normalize(vec3(0.45, 0.85, 0.35)); vec3 L2 = normalize(vec3(-0.6, 0.2, -0.5));
  float d = 0.58*max(dot(n,L1),0.0) + 0.2*max(dot(n,L2),0.0) + 0.32 + 0.08*n.y;
  vec3 h = normalize(L1 + v); float sp = pow(max(dot(n,h),0.0), 40.0) * 0.18;
  float rim = pow(1.0 - max(dot(n,v),0.0), 3.0) * 0.12;
  vec3 c = uC*d + sp + rim*uBg;
  c = mix(c, uC, uGlow);
  gl_FragColor = vec4(c, uA);
}`;

  function create(canvas, opts = {}) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    gl.useProgram(prog);
    const loc = {}; ['aP', 'aN'].forEach((k) => (loc[k] = gl.getAttribLocation(prog, k)));
    ['uVP', 'uM', 'uC', 'uA', 'uLit', 'uEye', 'uBg', 'uGlow', 'uClip', 'uPlane', 'uCut', 'uBand'].forEach((k) => (loc[k] = gl.getUniformLocation(prog, k)));
    gl.enableVertexAttribArray(loc.aP); gl.enableVertexAttribArray(loc.aN);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const upload = (m) => {
      const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.p), gl.STATIC_DRAW);
      const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.n), gl.STATIC_DRAW);
      let cx = 0, cy = 0, cz = 0; const k = m.p.length / 3;
      for (let i = 0; i < m.p.length; i += 3) { cx += m.p[i]; cy += m.p[i + 1]; cz += m.p[i + 2]; }
      return { pb, nb, count: k, lines: !!m.lines, center: [cx / k, cy / k, cz / k] };
    };

    const colorCache = {};
    const color = (tok) => {
      if (Array.isArray(tok)) return tok;
      if (!colorCache[tok]) {
        const c = Lab.rgb(tok); colorCache[tok] = [c[0] / 255, c[1] / 255, c[2] / 255];
      }
      return colorCache[tok];
    };

    // Scene graph
    function node(o = {}) {
      const n = {
        mesh: o.mesh ? upload(o.mesh) : null, color: o.color || '--ink-3', alpha: o.alpha ?? 1, lit: o.lit ?? true, glow: o.glow || 0,
        matrix: o.matrix || M.id(), children: [], visible: o.visible ?? true, part: o.part || null, name: o.name || '',
        clip: o.clip || null,   // a node whose frame holds the section plane x = cut.x; null for no cutting
        add(c) { c.parent = n; n.children.push(c); return c; },
        setMesh(m) { n.mesh = m ? upload(m) : null; },
      };
      return n;
    }
    const root = node();

    const cam = {
      target: opts.target || [0, 0, 0], distance: opts.distance || 500, yaw: opts.yaw ?? 0.7, pitch: opts.pitch ?? 0.3,
      fov: opts.fov || 0.62, minD: opts.minD || 80, maxD: opts.maxD || 2000,
    };
    const state = { vp: M.id(), eye: [0, 0, 0], w: 1, h: 1, highlight: null, ghost: 0.22 };
    const cut = { on: false, x: 0, color: '--accent' };

    function eye() {
      const cp = Math.cos(cam.pitch);
      return [cam.target[0] + cam.distance * cp * Math.sin(cam.yaw), cam.target[1] + cam.distance * Math.sin(cam.pitch), cam.target[2] + cam.distance * cp * Math.cos(cam.yaw)];
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      state.w = w; state.h = h;
    }

    function collect(n, parentM, out, partOf) {
      if (!n.visible) return;
      const wm = M.mul(parentM, n.matrix); n.world = wm;
      const part = n.part || partOf;
      if (n.mesh) out.push({ n, wm, part });
      n.children.forEach((c) => collect(c, wm, out, part));
    }

    let raf = 0; const hooks = [];
    function draw() {
      raf = 0;
      resize();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const e = eye(); state.eye = e;
      const proj = M.persp(cam.fov, state.w / Math.max(1, state.h), Math.max(5, cam.distance * 0.05), cam.distance * 8);
      const view = M.lookAt(e, cam.target, [0, 1, 0]);
      // cam.shift moves the view centre by [x, y] CSS pixels, so the subject can sit beside a panel
      const sh = cam.shift || [0, 0];
      state.vp = M.mul(M.mul(M.T((2 * sh[0]) / state.w, (-2 * sh[1]) / state.h, 0), proj), view);
      gl.uniformMatrix4fv(loc.uVP, false, state.vp);
      gl.uniform3fv(loc.uEye, e);
      gl.uniform3fv(loc.uBg, color('--paper'));
      const items = []; collect(root, M.id(), items, null);
      const hl = state.highlight;
      const opaque = [], trans = [];
      items.forEach((it) => {
        let a = it.n.alpha;
        if (hl && !hl.has(it.part) && !it.n.mesh.lines) a = Math.min(a, state.ghost);
        it.a = a;
        if (a < 0.999) {
          const c = M.apply(it.wm, it.n.mesh.center); it.depth = Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]); trans.push(it);
        } else opaque.push(it);
      });
      trans.sort((a, b) => b.depth - a.depth);
      const drawIt = (it) => {
        const m = it.n.mesh;
        gl.bindBuffer(gl.ARRAY_BUFFER, m.pb); gl.vertexAttribPointer(loc.aP, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.nb); gl.vertexAttribPointer(loc.aN, 3, gl.FLOAT, false, 0, 0);
        gl.uniformMatrix4fv(loc.uM, false, it.wm);
        const c = typeof it.n.color === 'function' ? it.n.color() : color(it.n.color);
        gl.uniform3fv(loc.uC, c); gl.uniform1f(loc.uA, it.a);
        gl.uniform1f(loc.uLit, it.n.lit && !m.lines ? 1 : 0);
        const F = cut.on && it.n.clip && it.n.clip.world;
        gl.uniform1f(loc.uClip, F ? 1 : 0);
        if (F) {
          // The plane is x = cut.x in frame F. Open the side that faces the camera: if the eye is on the
          // kept side, mirror the plane to x = -cut.x and flip it.
          let nn = M.dir(F, [1, 0, 0]); const l = Math.hypot(...nn); nn = nn.map((q) => q / l);
          let pp = M.apply(F, [cut.x, 0, 0]), dd = nn[0] * pp[0] + nn[1] * pp[1] + nn[2] * pp[2];
          if (nn[0] * e[0] + nn[1] * e[1] + nn[2] * e[2] - dd < 0) {
            pp = M.apply(F, [-cut.x, 0, 0]); nn = nn.map((q) => -q); dd = nn[0] * pp[0] + nn[1] * pp[1] + nn[2] * pp[2];
          }
          gl.uniform4f(loc.uPlane, nn[0], nn[1], nn[2], dd);
          gl.uniform3fv(loc.uCut, color(cut.color));
          gl.uniform1f(loc.uBand, 0.25 + cam.distance * 0.0018);
        }
        gl.uniform1f(loc.uGlow, hl && hl.has(it.part) ? Math.max(it.n.glow, 0.18) : it.n.glow);
        gl.drawArrays(m.lines ? gl.LINES : gl.TRIANGLES, 0, m.count);
      };
      gl.depthMask(true); opaque.forEach(drawIt);
      gl.depthMask(false); trans.forEach(drawIt); gl.depthMask(true);
      hooks.forEach((f) => f());
    }
    const request = () => { if (!raf) raf = requestAnimationFrame(draw); };

    // Project a world point to CSS pixels; returns null when behind the camera.
    function project(p) {
      const c = M.apply(state.vp, p);
      if (c[3] <= 0) return null;
      return [(c[0] * 0.5 + 0.5) * state.w, (1 - (c[1] * 0.5 + 0.5)) * state.h, c[2]];
    }

    /* Orbit controls: drag to turn, two-finger pinch or ctrl/⌘+wheel (or wheel once focused) to zoom,
       shift-drag to pan, arrow keys and +/- when the canvas has focus. */
    const pointers = new Map(); let pinch0 = 0, dist0 = 0;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (ev) => { canvas.setPointerCapture(ev.pointerId); pointers.set(ev.pointerId, [ev.clientX, ev.clientY, ev.shiftKey]); if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); dist0 = cam.distance; } });
    canvas.addEventListener('pointermove', (ev) => {
      const p = pointers.get(ev.pointerId); if (!p) return;
      const dx = ev.clientX - p[0], dy = ev.clientY - p[1];
      if (pointers.size === 2) {
        pointers.set(ev.pointerId, [ev.clientX, ev.clientY, p[2]]);
        const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch0) zoomTo(dist0 * pinch0 / d);
        return;
      }
      pointers.set(ev.pointerId, [ev.clientX, ev.clientY, p[2]]);
      if (p[2] || ev.shiftKey) pan(dx, dy); else orbit(dx, dy);
    });
    const up = (ev) => { pointers.delete(ev.pointerId); pinch0 = 0; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (ev) => {
      if (!(ev.ctrlKey || ev.metaKey || document.activeElement === canvas)) return;
      ev.preventDefault(); zoomTo(cam.distance * Math.exp(ev.deltaY * 0.0015));
    }, { passive: false });
    canvas.addEventListener('keydown', (ev) => {
      const k = ev.key; let used = true;
      if (k === 'ArrowLeft') orbit(-24, 0); else if (k === 'ArrowRight') orbit(24, 0);
      else if (k === 'ArrowUp') orbit(0, -24); else if (k === 'ArrowDown') orbit(0, 24);
      else if (k === '+' || k === '=') zoomTo(cam.distance / 1.15); else if (k === '-' || k === '_') zoomTo(cam.distance * 1.15);
      else used = false;
      if (used) ev.preventDefault();
    });
    function orbit(dx, dy) {
      cam.yaw -= dx * 0.006; cam.pitch = Math.max(-1.2, Math.min(1.45, cam.pitch + dy * 0.005)); changed();
    }
    function pan(dx, dy) {
      const s = cam.distance * 0.0016, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      cam.target[0] -= dx * s * cy; cam.target[2] += dx * s * sy; cam.target[1] += dy * s; changed();
    }
    function zoomTo(d) { cam.distance = Math.max(cam.minD, Math.min(cam.maxD, d)); changed(); }
    const listeners = [];
    function changed() { listeners.forEach((f) => f()); request(); }

    // Smoothly move the camera (respects reduced motion).
    function fly(to, ms = 700) {
      const from = { target: cam.target.slice(), distance: cam.distance, yaw: cam.yaw, pitch: cam.pitch };
      let dyaw = (to.yaw ?? from.yaw) - from.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      const end = { target: to.target || from.target, distance: to.distance ?? from.distance, yaw: from.yaw + dyaw, pitch: to.pitch ?? from.pitch };
      if (Lab.reducedMotion) { Object.assign(cam, end, { target: end.target.slice() }); changed(); return; }
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms), k = t * t * (3 - 2 * t);
        cam.target = from.target.map((v, i) => v + (end.target[i] - v) * k);
        cam.distance = from.distance + (end.distance - from.distance) * k;
        cam.yaw = from.yaw + (end.yaw - from.yaw) * k; cam.pitch = from.pitch + (end.pitch - from.pitch) * k;
        changed(); if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    Lab.onTheme(() => { for (const k in colorCache) delete colorCache[k]; request(); });
    new ResizeObserver(request).observe(canvas);

    return {
      gl, root, cam, node, request, project, fly, state, cut,
      onFrame: (f) => hooks.push(f), onCamera: (f) => listeners.push(f),
      // part: null, one part id, or an array of ids
      setHighlight(part) { state.highlight = part == null ? null : new Set([].concat(part)); request(); },
      clearColors() { for (const k in colorCache) delete colorCache[k]; },
    };
  }

  window.View3D = { create, mesh, M };
})();
