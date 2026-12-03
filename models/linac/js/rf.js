/* Chapters 1–2: the resonant cavity and electrons riding the wave in the accelerating waveguide. */

/* Bessel functions J0 and J1 by power series (accurate for the arguments used here, |x| ≤ 4). */
const Bessel = {
  J(n, x) { let s = 0, t = Math.pow(x / 2, n); for (let k = 1; k <= n; k++) t /= k; for (let k = 0; k < 30; k++) { s += t; t *= -(x * x) / (4 * (k + 1) * (k + 1 + n)); } return s; },
};

/* ---------------- Fig. 1.1: pillbox cavity ---------------- */
(function () {
  const root = Lab.$('#fig-cavity');
  if (!root) return;
  const [cvA, cvB] = Lab.$$('canvas', root);
  const ro = Lab.$('.readouts', root);
  const { axes, line, label, tag, C, beta } = LinacPlot;
  const X01 = 2.404825557695773;
  const s = { R: 4.017, g: 2.5, T: 1 };
  let t0 = performance.now(), running = false, raf = 0, ready = false;

  function derived() {
    const f = (X01 * C) / (2 * Math.PI * s.R / 100);        // Hz
    const lam = C / f * 100;                                 // cm
    const b = beta(s.T), x = s.g / (b * lam);                // gap transit in RF periods
    const T = Math.abs(x) < 1e-6 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    return { f, lam, b, x, T };
  }

  function drawSection(now) {
    const { ctx, w, h } = Lab.canvas(cvA, 0.56);
    const P = Lab.palette(), d = derived();
    ctx.clearRect(0, 0, w, h);
    const pad = 26, scale = Math.min((w - 2 * pad) / 10, (h - 2 * pad - 20) / (2 * 6.5));
    const cx = w / 2, cy = h / 2 + 4;
    const R = s.R * scale, G = s.g * scale, bore = 0.5 * scale;
    // copper walls
    ctx.fillStyle = Lab.css('--m-copper'); ctx.globalAlpha = 0.85;
    const wall = 0.45 * scale;
    ctx.fillRect(cx - G / 2 - wall, cy - R - wall, G + 2 * wall, wall);
    ctx.fillRect(cx - G / 2 - wall, cy + R, G + 2 * wall, wall);
    ctx.fillRect(cx - G / 2 - wall, cy - R, wall, R - bore);
    ctx.fillRect(cx - G / 2 - wall, cy + bore, wall, R - bore);
    ctx.fillRect(cx + G / 2, cy - R, wall, R - bore);
    ctx.fillRect(cx + G / 2, cy + bore, wall, R - bore);
    ctx.globalAlpha = 1;
    // field phase: one RF period shown as 2.4 s
    const ph = running ? ((now - t0) / 2400) * 2 * Math.PI : 0;
    const e = Math.cos(ph), bph = Math.sin(ph);
    // E_z arrows along z at several radii, length ∝ J0(2.405 r/R) cos ωt
    const nr = 9, col = Lab.rgb('--s1');
    for (let i = -nr; i <= nr; i++) {
      const r = (i / (nr + 0.6)) * s.R, amp = Bessel.J(0, (X01 * Math.abs(r)) / s.R) * e;
      const y = cy - r * scale, len = Math.max(-1, Math.min(1, amp)) * G * 0.42;
      if (Math.abs(len) < 1.5) continue;
      ctx.strokeStyle = Lab.rgbStr(col, 0.35 + 0.65 * Math.abs(amp)); ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx - len, y); ctx.lineTo(cx + len, y); ctx.stroke();
      const dir = Math.sign(len), hx = cx + len;
      ctx.beginPath(); ctx.moveTo(hx, y); ctx.lineTo(hx - dir * 6, y - 3.5); ctx.lineTo(hx - dir * 6, y + 3.5); ctx.fill();
    }
    // B_phi: circulating field strongest near the wall, shown as dots (out) and crosses (in)
    const c2 = Lab.rgb('--s3');
    [0.55, 0.85].forEach((fr) => {
      const amp = Bessel.J(1, X01 * fr) / 0.5819 * bph;
      [[-1, 1], [1, -1]].forEach(([side, sense]) => {
        const y = cy - side * fr * s.R * scale, k = amp * sense, a = Math.min(1, Math.abs(k));
        if (a < 0.08) return;
        ctx.strokeStyle = ctx.fillStyle = Lab.rgbStr(c2, a);
        for (const x of [cx - G * 0.25, cx + G * 0.25]) {
          ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.lineWidth = 1.2; ctx.stroke();
          if (k > 0) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
          else { ctx.beginPath(); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); ctx.stroke(); }
        }
      });
    });
    // axis and the electron
    line(ctx, [[pad, cy], [w - pad, cy]], P.ink3, 1, [3, 4]);
    // electron crosses the gap centred on the crest (ph = 0 mod 2π) at speed βc
    const period = 2400, transit = d.x * period;           // ms for one gap crossing
    let ex = null;
    if (running) {
      const tm = (now - t0) % period, rel = (tm > period / 2 ? tm - period : tm);  // ms from crest
      const zpos = (rel / transit) * G;                      // px from gap centre
      if (Math.abs(zpos) < w / 2 - pad) ex = cx + zpos;
    } else ex = cx;
    if (ex !== null) { ctx.fillStyle = Lab.css('--s2'); ctx.beginPath(); ctx.arc(ex, cy, 4.5, 0, 7); ctx.fill(); }
    // labels
    label(ctx, `2R = ${(2 * s.R).toFixed(2)} cm`, cx + G / 2 + wall + 8, cy - R + 8, P.ink2);
    label(ctx, `g = ${s.g.toFixed(1)} cm`, cx, cy + R + wall + 12, P.ink2, 'center');
    tag(ctx, running ? `E_z ∝ J₀(2.405 r/R) cos ωt` : 'E_z at the crest', pad - 6, 14, P.ink2, P.paper3);
  }

  function drawT() {
    const { ctx, w, h } = Lab.canvas(cvB, 0.5);
    const P = Lab.palette(), d = derived();
    ctx.clearRect(0, 0, w, h);
    const box = { x: 46, y: 26, w: w - 62, h: h - 70 };
    const { X, Y } = axes(ctx, box, [0, 1.25], [-0.25, 1], { xticks: [0, 0.25, 0.5, 0.75, 1, 1.25], yticks: [-0.2, 0, 0.2, 0.4, 0.6, 0.8, 1], xfmt: (t) => t.toString(), yfmt: (t) => t.toFixed(1), xlabel: 'transit time g/βλ  (RF periods)', ylabel: 'transit-time factor T' });
    const pts = []; for (let i = 0; i <= 200; i++) { const x = (i / 200) * 1.25; pts.push([X(x), Y(x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1)]); }
    line(ctx, pts, P.s1, 2);
    if (d.x <= 1.25) {
      ctx.fillStyle = P.s2; ctx.beginPath(); ctx.arc(X(d.x), Y(d.T), 5, 0, 7); ctx.fill();
      tag(ctx, `T = ${d.T.toFixed(2)}`, X(d.x) + 8, Y(d.T) - 14, P.ink, P.paper3);
    } else label(ctx, 'off scale →', box.x + box.w, box.y + 10, P.ink2, 'right');
  }

  function readouts() {
    const d = derived();
    ro.innerHTML = `<span>resonant frequency <b>${(d.f / 1e6).toFixed(0)} MHz</b></span><span>free-space λ <b>${d.lam.toFixed(1)} cm</b></span><span>electron speed <b>${d.b.toFixed(3)} c</b></span><span>gap transit <b>${d.x.toFixed(2)} periods</b></span><span>gain per gap at 10 MV/m <b>${(10 * s.g / 100 * d.T * 1000).toFixed(0)} keV</b></span>`;
  }
  function draw(now = performance.now()) { if (!root.offsetParent) return; drawSection(now); drawT(); readouts(); }
  function loop(now) { drawSection(now); raf = running ? requestAnimationFrame(loop) : 0; }

  Lab.slider(Lab.$('#cav-r', root), (x) => x.toFixed(2) + ' cm', (x) => { s.R = x; if (ready) draw(); });
  Lab.slider(Lab.$('#cav-g', root), (x) => x.toFixed(1) + ' cm', (x) => { s.g = x; if (ready) draw(); });
  Lab.slider(Lab.$('#cav-t', root), (x) => { const T = Math.pow(10, x); return T < 1 ? (T * 1000).toFixed(0) + ' keV' : T.toFixed(1) + ' MeV'; }, (x) => { s.T = Math.pow(10, x); if (ready) draw(); });
  ready = true;
  const play = Lab.$('#cav-play', root);
  play.addEventListener('click', () => {
    running = !running; play.setAttribute('aria-pressed', running); play.textContent = running ? 'Pause' : 'Oscillate';
    if (running) { t0 = performance.now(); if (!raf) raf = requestAnimationFrame(loop); } else draw();
  });
  if (Lab.reducedMotion) play.hidden = true;
  Lab.whenVisible(cvA, () => {}, () => { if (running) { running = false; play.setAttribute('aria-pressed', 'false'); play.textContent = 'Oscillate'; draw(); } });
  draw();
  Lab.onTheme(() => draw());
  Lab.onResize(cvA, () => draw());
})();

/* ---------------- Fig. 2.1: riding the wave ---------------- */
(function () {
  const root = Lab.$('#fig-wave');
  if (!root) return;
  const [cvA, cvB] = Lab.$$('canvas', root);
  const ro = Lab.$('.readouts', root);
  const { axes, line, tag, MEC2, beta } = LinacPlot;
  const LAMBDA = 0.10497;                 // m, at 2856 MHz
  const K = (2 * Math.PI) / LAMBDA;       // rad/m
  const s = { E0: 15, Winj: 0.025, L: 0.6, mode: 'buncher' };
  const N = 48, DZ = 0.0005;
  let ready = false;

  // Buncher: wave phase velocity follows a synchronous electron designed for 15 MV/m, 25 keV, φs = −30°.
  const bw = (() => {
    const tab = []; let W = 0.025; const g = 15 * Math.cos(-Math.PI / 6);
    for (let z = 0; z <= 1.5 + 1e-9; z += DZ) { const b = beta(W); tab.push(b > 0.9995 ? 1 : b); W += g * DZ; }
    return (z) => tab[Math.min(tab.length - 1, Math.round(z / DZ))];
  })();

  function run() {
    const res = [];
    for (let i = 0; i < N; i++) {
      let phi = -Math.PI + ((i + 0.5) / N) * 2 * Math.PI, W = s.Winj, lost = false;
      const tr = [[0, W, phi]];
      for (let z = 0, k = 0; z < s.L; z += DZ, k++) {
        const bwz = s.mode === 'buncher' ? bw(z) : 1;
        // midpoint step
        const dW1 = s.E0 * Math.cos(phi), dp1 = K * (1 / beta(Math.max(W, 1e-4)) - 1 / bwz);
        const Wm = W + dW1 * DZ / 2, pm = phi + dp1 * DZ / 2;
        W += s.E0 * Math.cos(pm) * DZ; phi += K * (1 / beta(Math.max(Wm, 1e-4)) - 1 / bwz) * DZ;
        if (W <= 0.001) { lost = true; tr.push([z, 0, phi]); break; }
        if (k % 8 === 7) tr.push([z + DZ, W, phi]);
      }
      res.push({ tr, W, lost });
    }
    return res;
  }

  const wrap = (p) => { p = (p + Math.PI) % (2 * Math.PI); if (p < 0) p += 2 * Math.PI; return p - Math.PI; };

  function draw() {
    if (!root.offsetParent) return;
    const res = run(), P = Lab.palette();
    const Wmax = Math.max(...res.map((r) => r.W));
    const cap = res.filter((r) => !r.lost && r.W >= 0.9 * Wmax);
    // Energy along the guide
    {
      const { ctx, w, h } = Lab.canvas(cvA, 0.52); ctx.clearRect(0, 0, w, h);
      const top = Math.max(1, Math.ceil(s.E0 * s.L + 0.5));
      const box = { x: 44, y: 26, w: w - 58, h: h - 70 };
      const step = top > 12 ? 4 : top > 6 ? 2 : 1, yt = []; for (let t = 0; t <= top; t += step) yt.push(t);
      const xt = []; for (let t = 0; t <= s.L + 1e-9; t += s.L > 0.8 ? 0.2 : 0.1) xt.push(+t.toFixed(1));
      const { X, Y } = axes(ctx, box, [0, s.L], [0, top], { xticks: xt, yticks: yt, xlabel: 'distance along the waveguide (m)', ylabel: 'kinetic energy (MeV)' });
      res.forEach((r) => {
        const inCap = cap.includes(r);
        line(ctx, r.tr.map(([z, W]) => [X(z), Y(W)]), inCap ? P.s1 : Lab.rgbStr(Lab.rgb('--ink-3'), 0.45), inCap ? 1.4 : 1);
      });
      if (s.mode === 'buncher') { const xb = X(Math.min(s.L, 0.15)); ctx.fillStyle = Lab.rgbStr(Lab.rgb('--s2'), 0.12); ctx.fillRect(box.x, box.y, xb - box.x, box.h); tag(ctx, 'buncher', box.x + 4, box.y + 12, P.ink2, P.paper3); }
    }
    // Phase relative to the crest
    {
      const { ctx, w, h } = Lab.canvas(cvB, 0.52); ctx.clearRect(0, 0, w, h);
      const box = { x: 50, y: 26, w: w - 64, h: h - 70 };
      const xt = []; for (let t = 0; t <= s.L + 1e-9; t += s.L > 0.8 ? 0.2 : 0.1) xt.push(+t.toFixed(1));
      const { X, Y } = axes(ctx, box, [0, s.L], [-180, 180], { xticks: xt, yticks: [-180, -90, 0, 90, 180], yfmt: (t) => t + '°', xlabel: 'distance along the waveguide (m)', ylabel: 'phase behind the crest' });
      ctx.fillStyle = Lab.rgbStr(Lab.rgb('--s1'), 0.08); ctx.fillRect(box.x, Y(90), box.w, Y(-90) - Y(90));
      res.forEach((r) => {
        const inCap = cap.includes(r), col = inCap ? P.s1 : Lab.rgbStr(Lab.rgb('--ink-3'), 0.4);
        let seg = [], prev = null;
        r.tr.forEach(([z, , p]) => { const q = wrap(p); if (prev !== null && Math.abs(q - prev) > Math.PI) { line(ctx, seg, col, inCap ? 1.4 : 1); seg = []; } seg.push([X(z), Y((q * 180) / Math.PI)]); prev = q; });
        line(ctx, seg, col, inCap ? 1.4 : 1);
      });
      tag(ctx, 'accelerating half', box.x + 4, Y(75), P.ink2, P.paper3);
    }
    const mean = cap.reduce((a, r) => a + r.W, 0) / Math.max(1, cap.length);
    const sd = Math.sqrt(cap.reduce((a, r) => a + (r.W - mean) ** 2, 0) / Math.max(1, cap.length));
    const lost = res.filter((r) => r.lost).length;
    ro.innerHTML = `<span>injection speed <b>${beta(s.Winj).toFixed(2)} c</b></span><span>in the main bunch <b>${Math.round((100 * cap.length) / N)}%</b></span><span>bunch energy <b>${mean.toFixed(2)} ± ${sd.toFixed(2)} MeV</b></span><span>turned back <b>${Math.round((100 * lost) / N)}%</b></span>`;
  }

  Lab.slider(Lab.$('#wv-e', root), (x) => x.toFixed(0) + ' MV/m', (x) => { s.E0 = x; if (ready) draw(); });
  Lab.slider(Lab.$('#wv-w', root), (x) => x.toFixed(0) + ' keV', (x) => { s.Winj = x / 1000; if (ready) draw(); });
  Lab.slider(Lab.$('#wv-l', root), (x) => x.toFixed(2) + ' m', (x) => { s.L = x; if (ready) draw(); });
  const chips = Lab.$$('[data-wv]', root);
  chips.forEach((b) => b.addEventListener('click', () => { chips.forEach((c) => c.setAttribute('aria-pressed', c === b)); s.mode = b.dataset.wv; draw(); }));
  ready = true;
  draw();
  Lab.onTheme(draw);
  Lab.onResize(cvA, draw);
})();
