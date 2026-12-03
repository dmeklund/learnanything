/* Small canvas plotting helper shared by the linac figures. */
(function () {
  // Draw axes with gridlines into box {x, y, w, h}; returns {X, Y} scale functions.
  function axes(ctx, box, xr, yr, o = {}) {
    const P = Lab.palette();
    const X = (o.xlog ? Lab.logScale : Lab.scale)(xr[0], xr[1], box.x, box.x + box.w);
    const Y = Lab.scale(yr[0], yr[1], box.y + box.h, box.y);
    ctx.save();
    ctx.font = '11px ' + Lab.css('--f-mono');
    ctx.lineWidth = 1;
    const xt = o.xticks || [], yt = o.yticks || [];
    ctx.strokeStyle = P.grid; ctx.fillStyle = P.ink3;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    xt.forEach((t) => { const x = Math.round(X(t)) + 0.5; ctx.beginPath(); ctx.moveTo(x, box.y); ctx.lineTo(x, box.y + box.h); ctx.stroke(); ctx.fillText(o.xfmt ? o.xfmt(t) : t, x, box.y + box.h + 5); });
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    yt.forEach((t) => { const y = Math.round(Y(t)) + 0.5; ctx.beginPath(); ctx.moveTo(box.x, y); ctx.lineTo(box.x + box.w, y); ctx.stroke(); ctx.fillText(o.yfmt ? o.yfmt(t) : t, box.x - 6, y); });
    ctx.strokeStyle = P.ink3;
    ctx.beginPath(); ctx.moveTo(box.x + 0.5, box.y); ctx.lineTo(box.x + 0.5, box.y + box.h + 0.5); ctx.lineTo(box.x + box.w, box.y + box.h + 0.5); ctx.stroke();
    ctx.fillStyle = P.ink2;
    if (o.xlabel) { ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(o.xlabel, box.x + box.w / 2, box.y + box.h + 20); }
    if (o.ylabel) { ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(o.ylabel, box.x - 4 - (o.ylabelIndent || 0), box.y - 8); }
    ctx.restore();
    return { X, Y };
  }
  function line(ctx, pts, color, width = 2, dash) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.restore();
  }
  function label(ctx, text, x, y, color, align = 'left', base = 'middle', size = 11) {
    ctx.save(); ctx.font = `${size}px ${Lab.css('--f-mono')}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(text, x, y); ctx.restore();
  }
  // Fill a background tag behind a label so it stays legible over lines.
  function tag(ctx, text, x, y, fg, bg, align = 'left') {
    ctx.save(); ctx.font = `11px ${Lab.css('--f-mono')}`;
    const w = ctx.measureText(text).width + 8, x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    ctx.fillStyle = bg; ctx.fillRect(x0, y - 9, w, 18);
    ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x0 + 4, y);
    ctx.restore();
  }
  // Physics constants used across figures
  const MEC2 = 0.51099895; // MeV
  const C = 299792458;
  const beta = (T) => { const g = 1 + T / MEC2; return Math.sqrt(1 - 1 / (g * g)); };
  const pc = (T) => Math.sqrt(T * T + 2 * T * MEC2); // MeV
  window.LinacPlot = { axes, line, label, tag, MEC2, C, beta, pc };
})();
