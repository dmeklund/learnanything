/* Chapters 3–5: bending magnet, bremsstrahlung angular distribution, flattening filter. */

/* ---------------- Fig. 3.1: dispersion through a bending magnet ---------------- */
(function () {
  const root = Lab.$('#fig-bend');
  if (!root) return;
  const cv = Lab.$('canvas', root), ro = Lab.$('.readouts', root);
  const { line, label, tag, pc } = LinacPlot;
  const s = { mode: '270a', T: 6, spread: 3, B: 0.5 };
  const DRIFT = 1.5;           // drift from magnet exit to target, in bend radii
  const WG = (40 * Math.PI) / 180; // width of the gradient sector in the achromat
  let ready = false;

  // Linear dispersion: D'' = 1 − K(u) D in units of the bend radius, u = bend angle.
  function integrate(theta, Kfn, du = 0.002) {
    let D = 0, Dp = 0; const out = [[0, 0, 0]];
    for (let u = 0; u < theta - 1e-9; u += du) {
      const h = Math.min(du, theta - u);
      const k1 = 1 - Kfn(u) * D, D1 = D + Dp * h / 2, Dp1 = Dp + k1 * h / 2;
      const k2 = 1 - Kfn(u + h / 2) * D1;
      D += Dp1 * h; Dp += k2 * h;
      out.push([u + h, D, Dp]);
    }
    return out;
  }
  // Solve for the gradient (K = 1 − n) that makes D' vanish at the middle of a 270° bend.
  const Kach = (() => {
    const mid = (3 * Math.PI) / 4;
    const f = (K) => { const t = integrate(mid, (u) => (u > mid - WG / 2 ? K : 1)); return t.at(-1)[2]; };
    let lo = 1, hi = 40; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; f(m) > 0 ? (lo = m) : (hi = m); }
    return (lo + hi) / 2;
  })();
  const MODES = {
    '90': { theta: Math.PI / 2, K: () => 1 },
    '270u': { theta: 1.5 * Math.PI, K: () => 1 },
    '270a': { theta: 1.5 * Math.PI, K: (u) => (Math.abs(u - 0.75 * Math.PI) < WG / 2 ? Kach : 1) },
  };

  function draw() {
    if (!root.offsetParent) return;
    const { ctx, w, h } = Lab.canvas(cv, 0.72);
    const P = Lab.palette(); ctx.clearRect(0, 0, w, h);
    const m = MODES[s.mode], tab = integrate(m.theta, m.K);
    const [, Dx, Dpx] = tab.at(-1);
    const is270 = m.theta > Math.PI;
    const rpx = Math.min(h * 0.26, w * 0.17);
    const c = is270 ? [w * 0.56, h * 0.36] : [w * 0.46, h * 0.36];
    const EX = 5;   // offsets and angles are drawn five times larger than life
    const orbit = (u, x) => {
      const r = rpx * (1 + x);
      return is270 ? [c[0] + r * Math.sin(u), c[1] + r * Math.cos(u)] : [c[0] + r * Math.sin(u), c[1] - r * Math.cos(u) + rpx];
    };
    // magnet outline: pole region
    ctx.save();
    ctx.fillStyle = Lab.rgbStr(Lab.rgb('--m-magnet'), 0.16); ctx.strokeStyle = Lab.rgbStr(Lab.rgb('--m-magnet'), 0.6);
    ctx.beginPath();
    if (is270) { ctx.arc(c[0], c[1], rpx * 1.55, 0, 2 * Math.PI); }
    else { ctx.moveTo(c[0], c[1] + rpx); ctx.arc(c[0], c[1] + rpx, rpx * 1.55, -Math.PI / 2, 0); ctx.closePath(); }
    ctx.fill(); ctx.stroke();
    if (s.mode === '270a') {
      ctx.fillStyle = Lab.rgbStr(Lab.rgb('--m-magnet'), 0.3);
      const a0 = 0.75 * Math.PI - WG / 2, a1 = 0.75 * Math.PI + WG / 2;
      ctx.beginPath();
      // screen angle for orbit parameter u is atan2(cos u, sin u)
      const sa = (u) => Math.atan2(Math.cos(u), Math.sin(u));
      ctx.moveTo(c[0], c[1]); ctx.arc(c[0], c[1], rpx * 1.55, sa(a0), sa(a1), true); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // incoming beam line
    const entry = orbit(0, 0);
    line(ctx, [[24, entry[1]], entry], P.ink3, 1.5);
    label(ctx, 'from waveguide', 24, entry[1] - 12, P.ink3);
    // trajectories for five momenta
    const deltas = [-1, -0.5, 0, 0.5, 1].map((k) => (k * s.spread) / 100);
    const cols = [P.s1, Lab.rgbStr(Lab.rgb('--s1'), 0.55), P.ink, Lab.rgbStr(Lab.rgb('--s2'), 0.55), P.s2];
    let spots = [];
    deltas.forEach((d, i) => {
      const pts = tab.filter((_, k) => k % 5 === 0 || k === tab.length - 1).map(([u, D]) => orbit(u, D * d * EX));
      // exit drift straight down to the target, tilted by the exit angle D'δ
      const [ux, uy] = pts.at(-1), ang = Dpx * d * EX;
      const dir = is270 ? [-ang, 1] : [ang, 1];
      const L = DRIFT * rpx; const end = [ux + dir[0] * L, uy + dir[1] * L];
      pts.push(end); spots.push(end);
      line(ctx, pts, cols[i], i === 2 ? 2 : 1.6);
    });
    // target
    const tgt = spots[2];
    ctx.fillStyle = Lab.css('--m-tungsten'); ctx.fillRect(tgt[0] - 26, tgt[1] + 2, 52, 7);
    label(ctx, 'target', tgt[0] + 32, tgt[1] + 6, P.ink2);
    if (s.mode === '270a') {
      const mid = orbit(0.75 * Math.PI, 0); tag(ctx, 'gradient sector', mid[0] - 10, mid[1] - 26, P.ink2, P.paper3, 'right');
    }
    // legend
    label(ctx, `−${s.spread}%`, w - 16, 18, P.s1, 'right'); label(ctx, 'nominal', w - 16, 34, P.ink, 'right'); label(ctx, `+${s.spread}%`, w - 16, 50, P.s2, 'right');
    label(ctx, `offsets drawn ×${EX}`, 16, h - 14, P.ink3);
    // physical numbers
    const Brho = pc(s.T) / 299.792458;           // T·m
    const rho = (Brho / s.B) * 100;              // cm
    const dpos = (Dx + Dpx * DRIFT) * rho * (s.spread / 100) * 10;   // mm at the target for +spread
    const dang = Dpx * (s.spread / 100) * 1000;  // mrad
    ro.innerHTML = `<span>magnetic rigidity <b>${Brho.toFixed(4)} T·m</b></span><span>bend radius <b>${rho.toFixed(1)} cm</b></span><span>spot shift at +${s.spread}% <b>${(Math.abs(dpos) < 0.05 ? 0 : dpos).toFixed(1)} mm</b></span><span>angle at +${s.spread}% <b>${(Math.abs(dang) < 0.5 ? 0 : dang).toFixed(0)} mrad</b></span>${s.mode === '270a' ? `<span>field index in gradient sector <b>n = ${(1 - Kach).toFixed(1)}</b></span>` : ''}`;
  }

  Lab.slider(Lab.$('#bd-t', root), (x) => x.toFixed(0) + ' MeV', (x) => { s.T = x; if (ready) draw(); });
  Lab.slider(Lab.$('#bd-b', root), (x) => x.toFixed(2) + ' T', (x) => { s.B = x; if (ready) draw(); });
  Lab.slider(Lab.$('#bd-s', root), (x) => '±' + x.toFixed(1) + '%', (x) => { s.spread = x; if (ready) draw(); });
  const chips = Lab.$$('[data-bend]', root);
  chips.forEach((b) => b.addEventListener('click', () => { chips.forEach((c) => c.setAttribute('aria-pressed', c === b)); s.mode = b.dataset.bend; draw(); }));
  ready = true;
  draw();
  Lab.onTheme(draw);
  Lab.onResize(cv, draw);
})();

/* ---------------- Fig. 4.1: which way the X-rays go ---------------- */
(function () {
  const root = Lab.$('#fig-lobe');
  if (!root) return;
  const [cvA, cvB] = Lab.$$('canvas', root);
  const ro = Lab.$('.readouts', root);
  const { axes, line, label, tag, MEC2, beta } = LinacPlot;
  let T = 6, ready = false;
  const thMax = (b) => Math.acos((Math.sqrt(1 + 15 * b * b) - 1) / (3 * b));
  const f = (b, th) => Math.sin(th) ** 2 / (1 - b * Math.cos(th)) ** 5;

  function draw() {
    if (!root.offsetParent) return;
    const P = Lab.palette(), b = beta(T), g = 1 + T / MEC2, tm = thMax(b), fmax = f(b, tm);
    {
      const { ctx, w, h } = Lab.canvas(cvA, 0.62); ctx.clearRect(0, 0, w, h);
      const ox = w * 0.24, oy = h * 0.52, R = Math.min(w * 0.66, h * 0.42);
      // angle guides
      ctx.strokeStyle = P.grid; ctx.lineWidth = 1;
      [0.25, 0.5, 0.75, 1].forEach((k) => { ctx.beginPath(); ctx.arc(ox, oy, R * k, -Math.PI / 2, Math.PI / 2); ctx.stroke(); });
      [30, 60, 90, 120, 150].forEach((d) => { const a = (d * Math.PI) / 180; [1, -1].forEach((sg) => { ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + R * Math.cos(a), oy - sg * R * Math.sin(a)); ctx.stroke(); }); });
      [30, 60, 90].forEach((d) => { const a = (d * Math.PI) / 180; label(ctx, d + '°', ox + (R + 6) * Math.cos(a), oy - (R + 6) * Math.sin(a), P.ink3, d === 90 ? 'center' : 'left', d === 90 ? 'bottom' : 'middle'); });
      // lobe
      const pts = [];
      for (let i = 0; i <= 720; i++) { const th = (i / 720) * 2 * Math.PI - Math.PI, r = (f(b, Math.abs(th)) / fmax) * R; pts.push([ox + r * Math.cos(th), oy - r * Math.sin(th)]); }
      ctx.fillStyle = Lab.rgbStr(Lab.rgb('--s1'), 0.14); ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.fill();
      line(ctx, pts, P.s1, 2);
      [1, -1].forEach((sg) => line(ctx, [[ox, oy], [ox + R * Math.cos(tm), oy - sg * R * Math.sin(tm)]], P.s2, 1.5, [5, 4]));
      // electron
      line(ctx, [[12, oy], [ox - 6, oy]], P.ink, 2);
      ctx.fillStyle = P.ink; ctx.beginPath(); ctx.moveTo(ox - 4, oy); ctx.lineTo(ox - 13, oy - 5); ctx.lineTo(ox - 13, oy + 5); ctx.fill();
      label(ctx, 'electron', 12, oy - 12, P.ink2);
      tag(ctx, `θmax = ${((tm * 180) / Math.PI).toFixed(1)}°`, ox + R * Math.cos(tm) * 0.6, oy - R * Math.sin(tm) * 0.6 - 14, P.ink, P.paper3);
    }
    {
      const { ctx, w, h } = Lab.canvas(cvB, 0.48); ctx.clearRect(0, 0, w, h);
      const box = { x: 44, y: 26, w: w - 58, h: h - 70 };
      const { X, Y } = axes(ctx, box, [0.01, 25], [0, 90], { xlog: true, xticks: [0.01, 0.1, 1, 10], yticks: [0, 30, 60, 90], xfmt: (t) => (t < 1 ? t * 1000 + ' keV' : t + ' MeV'), yfmt: (t) => t + '°', xlabel: 'electron kinetic energy', ylabel: 'angle of peak emission' });
      const pts = []; for (let i = 0; i <= 200; i++) { const e = 0.01 * Math.pow(2500, i / 200); pts.push([X(e), Y((thMax(beta(e)) * 180) / Math.PI)]); }
      line(ctx, pts, P.s1, 2);
      const pg = []; for (let i = 0; i <= 200; i++) { const e = 0.01 * Math.pow(2500, i / 200), gg = 1 + e / MEC2; pg.push([X(e), Y(Math.min(90, (180 / Math.PI) / (2 * gg)))]); }
      line(ctx, pg.filter((p, i) => i > 120), P.ink3, 1.2, [4, 4]);
      const ptsx = pg.filter((p, i) => i > 120); if (ptsx.length) label(ctx, '1/(2γ)', ptsx[0][0] - 4, ptsx[0][1] - 10, P.ink3, 'right');
      ctx.fillStyle = P.s2; ctx.beginPath(); ctx.arc(X(T), Y((tm * 180) / Math.PI), 5, 0, 7); ctx.fill();
    }
    ro.innerHTML = `<span>speed <b>${b.toFixed(4)} c</b></span><span>γ <b>${g.toFixed(2)}</b></span><span>peak emission angle <b>${((tm * 180) / Math.PI).toFixed(1)}°</b></span><span>1/γ <b>${((180 / Math.PI) / g).toFixed(1)}°</b></span>`;
  }
  Lab.slider(Lab.$('#lb-e', root), (x) => { const t = Math.pow(10, x); return t < 1 ? (t * 1000).toFixed(0) + ' keV' : t.toFixed(1) + ' MeV'; }, (x) => { T = Math.pow(10, x); if (ready) draw(); });
  ready = true;
  draw();
  Lab.onTheme(draw);
  Lab.onResize(cvA, draw);
})();

/* ---------------- Fig. 5.1: designing a flattening filter ---------------- */
(function () {
  const root = Lab.$('#fig-flat');
  if (!root) return;
  const [cvA, cvB] = Lab.$$('canvas', root);
  const ro = Lab.$('.readouts', root);
  const { axes, line, label, tag } = LinacPlot;
  // Illustrative unflattened profile at 100 cm: Φ(r) = 1/(1 + (r/a)²)
  const BEAMS = { 6: { a: 27, i: 0 }, 10: { a: 20, i: 1 }, 18: { a: 15, i: 2 } };
  // Approximate mass attenuation coefficients (cm²/g) at effective energies 2, 3 and 5 MeV, and densities
  const MAT = {
    copper: { rho: 8.96, mu: [0.0420, 0.0360, 0.0309], tok: '--m-copper', name: 'Copper' },
    steel: { rho: 7.87, mu: [0.0425, 0.0362, 0.0307], tok: '--m-steel', name: 'Steel' },
    tungsten: { rho: 19.3, mu: [0.0441, 0.0404, 0.0408], tok: '--m-tungsten', name: 'Tungsten' },
  };
  const ZF = 12; // filter distance from the target, cm
  const s = { beam: 6, mat: 'steel', R: 20 };
  let ready = false;
  const phi = (r) => 1 / (1 + (r / BEAMS[s.beam].a) ** 2);
  const mu = () => MAT[s.mat].rho * MAT[s.mat].mu[BEAMS[s.beam].i];
  const thick = (r) => (Math.abs(r) >= s.R ? 0 : Math.log(phi(r) / phi(s.R)) / mu());

  function draw() {
    if (!root.offsetParent) return;
    const P = Lab.palette(), m = mu(), t0 = thick(0), rf = (s.R * ZF) / 100;
    {
      const { ctx, w, h } = Lab.canvas(cvA, 0.5); ctx.clearRect(0, 0, w, h);
      const box = { x: 44, y: 30, w: w - 60, h: h - 76 };
      const tTop = Math.max(1, Math.ceil(t0 * 2) / 2 + 0.5);
      const { X, Y } = axes(ctx, box, [-3, 3], [0, tTop], { xticks: [-3, -2, -1, 0, 1, 2, 3], yticks: [0, tTop / 2, tTop].map((v) => +v.toFixed(1)), xlabel: 'radius in the filter plane (cm)', ylabel: 'thickness (cm)' });
      const pts = []; for (let i = 0; i <= 240; i++) { const x = -3 + (i / 240) * 6; pts.push([X(x), Y(thick((x * 100) / ZF))]); }
      ctx.fillStyle = Lab.rgbStr(Lab.rgb(MAT[s.mat].tok), 0.75);
      ctx.beginPath(); ctx.moveTo(X(-3), Y(0)); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(X(3), Y(0)); ctx.closePath(); ctx.fill();
      line(ctx, pts, P.ink2, 1.2);
      tag(ctx, `${t0.toFixed(2)} cm on axis`, X(0) + 8, Y(t0) - 4, P.ink, P.paper3);
    }
    {
      const { ctx, w, h } = Lab.canvas(cvB, 0.52); ctx.clearRect(0, 0, w, h);
      const box = { x: 44, y: 30, w: w - 60, h: h - 76 };
      const { X, Y } = axes(ctx, box, [-25, 25], [0, 1.05], { xticks: [-20, -10, 0, 10, 20], yticks: [0, 0.25, 0.5, 0.75, 1], yfmt: (t) => t.toFixed(2), xlabel: 'distance from the axis at the isocentre (cm)', ylabel: 'fluence (unflattened axis = 1)' });
      const u = [], fl = [];
      for (let i = 0; i <= 250; i++) { const r = -25 + (i / 250) * 50; u.push([X(r), Y(phi(r))]); fl.push([X(r), Y(phi(r) * Math.exp(-m * thick(r)))]); }
      ctx.fillStyle = Lab.rgbStr(Lab.rgb('--s1'), 0.07); ctx.fillRect(X(-s.R), box.y, X(s.R) - X(-s.R), box.h);
      line(ctx, u, P.s2, 2); line(ctx, fl, P.s1, 2.2);
      tag(ctx, 'without filter', X(0) + 6, Y(1) + 12, P.s2, P.paper3, 'center');
      tag(ctx, 'with filter', X(0), Y(phi(s.R)) + 14, P.s1, P.paper3, 'center');
    }
    const trans = phi(s.R);
    // mass: ρ ∫ t(r_f) 2π r_f dr_f over the filter plane
    let mass = 0; const n = 400; for (let i = 0; i < n; i++) { const r = ((i + 0.5) / n) * rf; mass += thick((r * 100) / ZF) * 2 * Math.PI * r * (rf / n); }
    mass *= MAT[s.mat].rho;
    ro.innerHTML = `<span>linear attenuation μ <b>${m.toFixed(3)} cm⁻¹</b></span><span>on-axis transmission <b>${(trans * 100).toFixed(0)}%</b></span><span>dose rate without the filter <b>×${(1 / trans).toFixed(1)}</b></span><span>filter radius <b>${rf.toFixed(1)} cm</b></span><span>mass <b>${mass.toFixed(0)} g</b></span>`;
  }
  const group = (attr, key, conv) => { const bs = Lab.$$(`[${attr}]`, root); bs.forEach((b) => b.addEventListener('click', () => { bs.forEach((c) => c.setAttribute('aria-pressed', c === b)); s[key] = conv(b.getAttribute(attr)); draw(); })); };
  group('data-flat-beam', 'beam', Number);
  group('data-flat-mat', 'mat', String);
  Lab.slider(Lab.$('#fl-r', root), (x) => x.toFixed(0) + ' cm', (x) => { s.R = x; if (ready) draw(); });
  ready = true;
  draw();
  Lab.onTheme(draw);
  Lab.onResize(cvA, draw);
})();
