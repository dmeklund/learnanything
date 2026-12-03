/* Step 6: the dual monitor chamber. Split plates see beam drift; two channels count monitor units. */
(function () {
  const root = Lab.$('#fig-monitor');
  if (!root) return;
  const cv = Lab.$('canvas', root), ro = Lab.$('.readouts', root);
  const { label } = LinacPlot;
  const SIGMA = 6;              // beam width at the chamber, mm (illustrative)
  const PRESET = 100, BACKUP = 2;
  const s = { drift: 1.5, servo: false, fail: false, mu1: 0, mu2: 0, on: false, by: '' };
  let raf = 0, ready = false;

  // Fraction of a Gaussian beam centred at d that lands on the left (x < 0) half of the plate.
  const erf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
  const offset = () => (s.servo ? s.drift * 0.08 : s.drift);
  const asym = () => -erf(offset() / (SIGMA * Math.SQRT2));   // (left − right) / total

  function draw() {
    if (!root.offsetParent) return;
    const { ctx, w, h } = Lab.canvas(cv, 0.5);
    const P = Lab.palette(); ctx.clearRect(0, 0, w, h);
    // chamber plate, split left/right
    const R = Math.min(h * 0.38, w * 0.2), cx = R + 18, cy = h / 2;
    const a = asym(), qL = (1 + a) / 2, qR = (1 - a) / 2;
    const col = Lab.rgb('--m-chamber');
    [[qL, Math.PI / 2, 3 * Math.PI / 2], [qR, -Math.PI / 2, Math.PI / 2]].forEach(([q, a0, a1]) => {
      ctx.fillStyle = Lab.rgbStr(col, 0.2 + 0.8 * q); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a1); ctx.fill();
    });
    ctx.strokeStyle = P.ink3; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
    // beam spot
    const sc = R / 15, bx = cx + offset() * sc;
    ctx.fillStyle = Lab.rgbStr(Lab.rgb('--s1'), 0.35); ctx.beginPath(); ctx.arc(bx, cy, SIGMA * sc, 0, 7); ctx.fill();
    ctx.fillStyle = P.s1; ctx.beginPath(); ctx.arc(bx, cy, 3, 0, 7); ctx.fill();
    label(ctx, `${(qL * 100).toFixed(0)}%`, cx - R / 2, cy + R + 12, P.ink2, 'center');
    label(ctx, `${(qR * 100).toFixed(0)}%`, cx + R / 2, cy + R + 12, P.ink2, 'center');
    // two counting channels
    const x0 = cx + R + 30, bw = w - x0 - 14, max = PRESET + 8;
    [['Channel 1', s.mu1, s.fail], ['Channel 2', s.mu2, false]].forEach(([name, mu, dead], i) => {
      const y = h * 0.28 + i * h * 0.36;
      label(ctx, name + (dead ? ' (failed)' : ''), x0, y - 12, dead ? P.s2 : P.ink2);
      ctx.fillStyle = P.paper2; ctx.fillRect(x0, y, bw, 12);
      ctx.fillStyle = i ? Lab.rgbStr(Lab.rgb('--s1'), 0.55) : P.s1; ctx.fillRect(x0, y, bw * Math.min(1, mu / max), 12);
      const stopAt = i ? PRESET + BACKUP : PRESET, xs = x0 + bw * (stopAt / max);
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xs, y - 3); ctx.lineTo(xs, y + 15); ctx.stroke();
      label(ctx, `${mu.toFixed(1)} MU`, x0 + bw, y + 26, P.ink, 'right');
    });
    const st = s.on ? 'Beam on' : s.by ? `Beam off at ${s.mu2.toFixed(1)} MU: ${s.by}` : 'Ready';
    ro.innerHTML = `<span>left − right <b>${(a * 100).toFixed(1)}%</b></span><span>steering <b>${s.servo ? (-s.drift * 0.92).toFixed(2) + ' mm' : 'off'}</b></span><span><b>${st}</b></span>`;
  }

  function deliver() {
    cancelAnimationFrame(raf);
    s.mu1 = 0; s.mu2 = 0; s.by = ''; s.on = true;
    const rate = 40;   // MU per second, sped up for display
    const finish = (by) => { s.on = false; s.by = by; draw(); };
    if (Lab.reducedMotion) {
      if (s.fail) { s.mu2 = PRESET + BACKUP; finish('backup channel 2'); } else { s.mu1 = s.mu2 = PRESET; finish('channel 1'); }
      return;
    }
    let last = performance.now();
    const step = (now) => {
      const d = ((now - last) / 1000) * rate; last = now;
      s.mu2 += d; if (!s.fail) s.mu1 = s.mu2;
      if (!s.fail && s.mu1 >= PRESET) { s.mu1 = s.mu2 = PRESET; return finish('channel 1'); }
      if (s.mu2 >= PRESET + BACKUP) { s.mu2 = PRESET + BACKUP; return finish('backup channel 2'); }
      draw(); raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  Lab.slider(Lab.$('#mo-d', root), (x) => (x >= 0 ? '+' : '') + x.toFixed(1) + ' mm', (x) => { s.drift = x; if (ready) draw(); });
  const servo = Lab.$('#mo-servo', root), fail = Lab.$('#mo-fail', root);
  servo.addEventListener('click', () => { s.servo = !s.servo; servo.setAttribute('aria-pressed', s.servo); draw(); });
  fail.addEventListener('click', () => { s.fail = !s.fail; fail.setAttribute('aria-pressed', s.fail); draw(); });
  Lab.$('#mo-go', root).addEventListener('click', deliver);
  ready = true;
  draw();
  Lab.onTheme(draw);
  Lab.onResize(cv, draw);
})();
