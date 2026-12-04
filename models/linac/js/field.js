/* Chapters 7–8: fitting an MLC to a target, and the Winston–Lutz isocentre test. */

/* ---------------- Fig. 7.1: leaf width and conformity ---------------- */
(function () {
  const root = Lab.$('#fig-mlc');
  if (!root) return;
  const cv = Lab.$('canvas', root), ro = Lab.$('.readouts', root);
  const { label } = LinacPlot;
  const s = { w: 0.5, ang: 0, rule: 'mid' };
  const SPAN = 7;                       // half-width of the beam's-eye view, cm
  let ready = false, off = null;

  // An irregular target outline (illustrative), radius as a sum of a few harmonics.
  const rTarget = (th) => 3.4 * (1 + 0.2 * Math.sin(2 * th + 0.9) + 0.12 * Math.cos(3 * th - 0.4) + 0.07 * Math.sin(5 * th + 2.1));
  const C0 = [0.4, -0.2];
  const inside = (x, y) => { const dx = x - C0[0], dy = y - C0[1]; return Math.hypot(dx, dy) <= rTarget(Math.atan2(dy, dx)); };
  // Leaf frame: u along leaf travel, v across the leaves.
  const toLeaf = (x, y, a) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];
  const toRoom = (u, v, a) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)];

  // Chord of the target along u at a given v (leaf frame): [min, max] or null.
  function chord(v, a) {
    let lo = Infinity, hi = -Infinity;
    for (let u = -SPAN; u <= SPAN; u += 0.02) { const [x, y] = toRoom(u, v, a); if (inside(x, y)) { lo = Math.min(lo, u); hi = Math.max(hi, u); } }
    return lo < hi ? [lo, hi] : null;
  }
  function leaves() {
    const a = (s.ang * Math.PI) / 180, out = [];
    for (let v0 = -SPAN; v0 < SPAN - 1e-9; v0 += s.w) {
      const v1 = v0 + s.w, subs = [];
      for (let k = 0; k <= 8; k++) subs.push(chord(v0 + (k / 8) * s.w, a));
      let L = null, R = null;
      if (s.rule === 'out') { subs.forEach((c) => { if (c) { L = Math.min(L ?? Infinity, c[0]); R = Math.max(R ?? -Infinity, c[1]); } }); }
      else if (s.rule === 'in') { if (subs.every((c) => c)) { L = Math.max(...subs.map((c) => c[0])); R = Math.min(...subs.map((c) => c[1])); } }
      else { const c = subs[4]; if (c) { L = c[0]; R = c[1]; } }
      out.push({ v0, v1, L, R: L !== null && R > L ? R : null });
    }
    return out;
  }

  function draw() {
    if (!root.offsetParent) return;
    const { ctx, w, h } = Lab.canvas(cv, 0.86);
    const P = Lab.palette(); ctx.clearRect(0, 0, w, h);
    const sc = (Math.min(w, h) - 20) / (2 * SPAN), cx = w / 2, cy = h / 2;
    const a = (s.ang * Math.PI) / 180, lv = leaves();
    // grid evaluation of agreement, painted into a small image and scaled up
    const N = 220, cell = (2 * SPAN) / N; let tA = 0, fA = 0, miss = 0, extra = 0;
    const s1 = Lab.rgb('--s1'), s2 = Lab.rgb('--s2');
    const img = new ImageData(N, N), px = img.data;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = -SPAN + (i + 0.5) * cell, y = SPAN - (j + 0.5) * cell;
      const T = inside(x, y), [u, v] = toLeaf(x, y, a);
      const k = Math.floor((v + SPAN) / s.w), l = lv[k];
      const F = !!(l && l.R !== null && u > l.L && u < l.R);
      if (T) tA++; if (F) fA++;
      let c = null, al = 0;
      if (T && !F) { miss++; c = s2; al = 0.85; } else if (F && !T) { extra++; c = s1; al = 0.4; } else if (T && F) { c = s1; al = 0.14; }
      if (!c) continue;
      const o = (j * N + i) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = al * 255;
    }
    if (!off) off = document.createElement('canvas');
    off.width = N; off.height = N; off.getContext('2d').putImageData(img, 0, 0);
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(off, cx - SPAN * sc, cy - SPAN * sc, 2 * SPAN * sc, 2 * SPAN * sc); ctx.restore();
    // leaves
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-a);
    ctx.fillStyle = Lab.rgbStr(Lab.rgb('--m-tungsten'), 0.5); ctx.strokeStyle = P.paper3; ctx.lineWidth = 1;
    lv.forEach((l) => {
      const y0 = -l.v1 * sc, hh = (l.v1 - l.v0) * sc;
      const Lx = l.R === null ? -SPAN * 1.5 * sc : l.L * sc, Rx = l.R === null ? -SPAN * 1.5 * sc : l.R * sc;
      ctx.fillRect(-SPAN * 1.5 * sc, y0, Lx + SPAN * 1.5 * sc, hh); ctx.strokeRect(-SPAN * 1.5 * sc, y0, Lx + SPAN * 1.5 * sc, hh);
      ctx.fillRect(Rx, y0, SPAN * 1.5 * sc - Rx, hh); ctx.strokeRect(Rx, y0, SPAN * 1.5 * sc - Rx, hh);
    });
    ctx.restore();
    // target outline
    ctx.strokeStyle = P.ink; ctx.lineWidth = 1.8; ctx.beginPath();
    for (let i = 0; i <= 360; i++) { const th = (i / 360) * 2 * Math.PI, r = rTarget(th); const x = C0[0] + r * Math.cos(th), y = C0[1] + r * Math.sin(th); i ? ctx.lineTo(cx + x * sc, cy - y * sc) : ctx.moveTo(cx + x * sc, cy - y * sc); }
    ctx.stroke();
    // scale bar
    ctx.fillStyle = P.ink; ctx.fillRect(14, h - 18, 2 * sc, 3); label(ctx, '2 cm', 14 + sc, h - 28, P.ink2, 'center');
    const ca = cell * cell;
    ro.innerHTML = `<span>target <b>${(tA * ca).toFixed(1)} cm²</b></span><span>field <b>${(fA * ca).toFixed(1)} cm²</b></span><span>target missed <b>${((100 * miss) / tA).toFixed(1)}%</b></span><span>field outside target <b>${((100 * extra) / Math.max(1, fA)).toFixed(1)}%</b></span><span>field ÷ target <b>${(fA / tA).toFixed(2)}</b></span>`;
  }
  // Tell the 3D model, which copies these leaves and this collimator angle while this step is open.
  const outline = Array.from({ length: 120 }, (_, i) => { const th = (i / 120) * 2 * Math.PI, r = rTarget(th); return [C0[0] + r * Math.cos(th), C0[1] + r * Math.sin(th)]; });
  const publish = () => root.dispatchEvent(new CustomEvent('linac:mlc', { bubbles: true, detail: { w: s.w, ang: s.ang, leaves: leaves(), outline } }));
  const update = () => { draw(); publish(); };
  const group = (attr, key, conv) => { const bs = Lab.$$(`[${attr}]`, root); bs.forEach((b) => b.addEventListener('click', () => { bs.forEach((c) => c.setAttribute('aria-pressed', c === b)); s[key] = conv(b.getAttribute(attr)); update(); })); };
  group('data-leaf', 'w', Number);
  group('data-rule', 'rule', String);
  Lab.slider(Lab.$('#ml-a', root), (x) => x.toFixed(0) + '°', (x) => { s.ang = x; if (ready) update(); });
  ready = true;
  update();
  Lab.onTheme(draw);
  Lab.onResize(cv, draw);
})();

/* ---------------- Fig. 8.1: Winston–Lutz test ---------------- */
(function () {
  const root = Lab.$('#fig-wl');
  if (!root) return;
  const cv = Lab.$('canvas', root), ro = Lab.$('.readouts', root);
  const { label, tag } = LinacPlot;
  const s = { bx: 0.6, by: -0.4, bz: 0.3, c: 0.5, sag: 0.4 };   // mm
  const ANG = [0, 90, 180, 270];
  let ready = false;

  // Our axes: x lateral, y up, z along the gantry axis toward the couch foot.
  // At gantry angle g the imager's in-plane axis is u = (cos g, −sin g, 0); the other is the gantry axis.
  function images() {
    return ANG.map((g) => {
      const r = (g * Math.PI) / 180, u = [Math.cos(r), -Math.sin(r), 0];
      // beam axis offset: c along u (fixed in the gantry frame) and sag along the gantry axis
      const du = s.bx * u[0] + s.by * u[1] - s.c;
      const dw = s.bz - s.sag * Math.cos(r);
      return { g, du, dw };
    });
  }

  function draw() {
    if (!root.offsetParent) return;
    const { ctx, w, h } = Lab.canvas(cv, cv.clientWidth < 560 ? 1.05 : 0.3);
    const P = Lab.palette(); ctx.clearRect(0, 0, w, h);
    const im = images(), two = w < 560;
    const cols = two ? 2 : 4, size = Math.min((w - (cols + 1) * 10) / cols, two ? (h - 40) / 2 - 30 : h - 34);
    if (size <= 4) return;
    const mm = size / 30;            // 30 mm across each panel
    im.forEach((m, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x0 = 10 + col * (size + 10) + (w - cols * (size + 10) - 10) / 2, y0 = 22 + row * (size + 42);
      const cx = x0 + size / 2, cy = y0 + size / 2;
      ctx.fillStyle = P.paper3; ctx.fillRect(x0, y0, size, size); ctx.strokeStyle = P.rule; ctx.strokeRect(x0 + 0.5, y0 + 0.5, size, size);
      // 20 mm square field
      ctx.fillStyle = Lab.rgbStr(Lab.rgb('--s1'), 0.25); ctx.fillRect(cx - 10 * mm, cy - 10 * mm, 20 * mm, 20 * mm);
      // ball (5 mm diameter) shadow
      const bx = cx + m.du * mm, by = cy - m.dw * mm;
      ctx.fillStyle = Lab.rgbStr(Lab.rgb('--ink'), 0.75); ctx.beginPath(); ctx.arc(bx, by, 2.5 * mm, 0, 7); ctx.fill();
      // field centre crosshair and the magnified displacement
      ctx.strokeStyle = P.ink3; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 6, cy); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx, cy + 6); ctx.stroke();
      ctx.strokeStyle = P.s2; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + m.du * mm * 5, cy - m.dw * mm * 5); ctx.stroke();
      ctx.fillStyle = P.s2; ctx.beginPath(); ctx.arc(cx + m.du * mm * 5, cy - m.dw * mm * 5, 3, 0, 7); ctx.fill();
      label(ctx, `Gantry ${m.g}°`, x0, y0 - 9, P.ink2);
      label(ctx, `${m.du >= 0 ? '+' : ''}${m.du.toFixed(2)}, ${m.dw >= 0 ? '+' : ''}${m.dw.toFixed(2)} mm`, x0 + size, y0 + size + 11, P.ink3, 'right');
    });
    // analysis
    const [a0, a90, a180, a270] = im;
    const bx = (a0.du - a180.du) / 2, by = (a270.du - a90.du) / 2, bz = im.reduce((t, m) => t + m.dw, 0) / 4;
    const c = -(a0.du + a180.du + a90.du + a270.du) / 4, sag = (a180.dw - a0.dw) / 2;
    const radius = Math.sqrt(c * c + sag * sag);
    ro.innerHTML = `<span>ball from isocentre <b>${bx.toFixed(2)}, ${by.toFixed(2)}, ${bz.toFixed(2)} mm</b></span><span>beam offset found <b>${c.toFixed(2)} mm</b></span><span>sag found <b>${sag.toFixed(2)} mm</b></span><span>isocentre sphere radius <b class="${radius > 1 ? 'warn' : ''}">${radius.toFixed(2)} mm</b></span>`;
  }
  const fm = (x) => (x >= 0 ? '+' : '') + x.toFixed(1) + ' mm';
  Lab.slider(Lab.$('#wl-x', root), fm, (x) => { s.bx = x; if (ready) draw(); });
  Lab.slider(Lab.$('#wl-y', root), fm, (x) => { s.by = x; if (ready) draw(); });
  Lab.slider(Lab.$('#wl-z', root), fm, (x) => { s.bz = x; if (ready) draw(); });
  Lab.slider(Lab.$('#wl-c', root), (x) => x.toFixed(1) + ' mm', (x) => { s.c = x; if (ready) draw(); });
  Lab.slider(Lab.$('#wl-s', root), (x) => x.toFixed(1) + ' mm', (x) => { s.sag = x; if (ready) draw(); });
  ready = true;
  draw();
  Lab.onTheme(draw);
  Lab.onResize(cv, draw);
})();
