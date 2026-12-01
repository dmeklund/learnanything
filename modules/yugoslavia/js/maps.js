/* Volume XVI maps. Boundaries come from OpenHistoricalMap (window.YUMAP, built by a script).
   Hero: who held the lands of Yugoslavia at fourteen dates. Fig 3.1: the Axis partition, 1942 and 1944. */
window.YUMAPS = (function () {
  // Categorical fills: three validated hues at three strengths.
  const FILLS = [['--s1', 0.55], ['--s2', 0.55], ['--s3', 0.55], ['--s1', 0.25], ['--s2', 0.25], ['--s3', 0.25], ['--s1', 0.85], ['--s2', 0.85], ['--s3', 0.85]];
  const UNIT_KM = 0.8217;                       // one map unit in km (see maps-data.js header)
  const LABEL_MIN = 2600;                       // label areas larger than ~1,750 km^2 directly

  function fmtDate(d) {
    if (!d) return 'present';
    const m = d.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
    if (!m) return d;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return (m[3] ? +m[3] + ' ' : '') + (m[2] ? months[+m[2] - 1] + ' ' : '') + m[1];
  }

  /* Draw one stop into svg; return the list of colored holders with their fills for a legend. */
  function draw(svg, stop, tip) {
    const M = window.YUMAP, W = Math.max(280, svg.parentElement.clientWidth || 640), k = W / M.w, H = Math.round(M.h * k);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.innerHTML = '';
    Lab.svg('rect', { x: 0, y: 0, width: W, height: H, fill: Lab.css('--paper-3') }, svg);
    Lab.svg('rect', { x: 0, y: 0, width: W, height: H, fill: Lab.css('--signal-wash') }, svg);   // sea tint
    const g = Lab.svg('g', { transform: `scale(${k})` }, svg);
    const held = stop.f.filter((f) => f.k === 'y').sort((a, b) => (b.l ? b.l[2] : 0) - (a.l ? a.l[2] : 0));
    const fillOf = new Map(held.map((f, i) => [f, FILLS[i % FILLS.length]]));
    const common = { 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' };
    stop.f.filter((f) => f.k === 'n').forEach((f) => {
      Lab.svg('path', { d: M.paths[f.p], fill: Lab.css('--paper'), stroke: Lab.css('--rule'), 'stroke-width': 0.75, ...common }, g);
    });
    held.forEach((f) => {
      const [tok, a] = fillOf.get(f);
      const p = Lab.svg('path', { d: M.paths[f.p], fill: Lab.rgbStr(Lab.rgb(tok), a), stroke: Lab.css('--ink-2'), 'stroke-width': 1, ...common }, g);
      if (tip && f.l) {
        const x = f.l[0] * k, y = f.l[1] * k;
        const when = f.d ? `<br>${fmtDate(f.d[0])} to ${fmtDate(f.d[1])}` : '';
        p.style.cursor = 'default';
        const html = `<b>${f.n}</b>${when}`;
        p.addEventListener('mousemove', (e) => { const r = svg.getBoundingClientRect(); tip.show(e.clientX - r.left, e.clientY - r.top - 8, html, e.clientY - r.top + 16); });
        p.addEventListener('mouseleave', () => tip.hide());
        p.addEventListener('click', () => tip.show(x, y, html, y + 16));
      }
    });
    const gaps = stop.f.filter((f) => f.k === 'gap');
    if (gaps.length) {
      const defs = Lab.svg('defs', {}, svg), pat = Lab.svg('pattern', { id: svg.id + '-hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
      Lab.svg('rect', { width: 5, height: 5, fill: Lab.css('--paper') }, pat);
      Lab.svg('line', { x1: 0, y1: 0, x2: 0, y2: 5, stroke: Lab.css('--ink-3'), 'stroke-width': 1.5 }, pat);
      gaps.forEach((f) => Lab.svg('path', { d: M.paths[f.p], fill: `url(#${svg.id}-hatch)`, stroke: Lab.css('--ink-3'), 'stroke-width': 0.75, ...common }, g));
    }
    stop.f.filter((f) => f.k === 'line').forEach((f) => {
      Lab.svg('path', { d: M.paths[f.p], fill: 'none', stroke: Lab.css('--ink-2'), 'stroke-width': 1, 'stroke-dasharray': '3 3', ...common }, g);
    });
    const size = W < 460 ? 10 : 12, placed = [];
    held.forEach((f) => {
      if (!f.l || f.l[2] < LABEL_MIN * (W < 460 ? 2 : 1)) return;
      const t = Lab.svg('text', { x: f.l[0] * k, y: f.l[1] * k + size / 3, 'text-anchor': 'middle', 'font-size': size, fill: Lab.css('--ink'),
        stroke: Lab.css('--paper-3'), 'stroke-width': 3, 'paint-order': 'stroke', 'stroke-linejoin': 'round', 'pointer-events': 'none' }, svg);
      t.textContent = f.s || f.n;
      const half = t.getComputedTextLength() / 2 + 4, cx = Math.max(half, Math.min(W - half, f.l[0] * k));
      t.setAttribute('x', cx);
      const r = [cx - half, f.l[1] * k - size, cx + half, f.l[1] * k + size / 2];
      if (placed.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) { t.remove(); return; }
      placed.push(r);
    });
    // scale bar: 100 km
    const bar = 100 / UNIT_KM * k, bx = 12, by = H - 14;
    Lab.svg('path', { d: `M${bx} ${by - 4}v4h${bar}v-4`, fill: 'none', stroke: Lab.css('--ink-2'), 'stroke-width': 1.25 }, svg);
    const st = Lab.svg('text', { x: bx + bar + 6, y: by + 1, 'font-size': 10, fill: Lab.css('--ink-2') }, svg); st.textContent = '100 km';
    const items = held.map((f) => ({ name: f.s || f.n, fill: fillOf.get(f) }));
    if (gaps.length) items.push({ name: 'Missing from source data', hatch: true });
    return items;
  }

  function legend(el, items) {
    el.innerHTML = items.map((it) => {
      const c = it.hatch ? `repeating-linear-gradient(45deg, ${Lab.css('--ink-3')} 0 1.5px, ${Lab.css('--paper')} 1.5px 4px)` : Lab.rgbStr(Lab.rgb(it.fill[0]), it.fill[1]);
      return `<span class="mk"><i style="background:${c}"></i>${it.name}</span>`;
    }).join('');
  }
  return { draw, legend };
})();

/* ---------------------------------------------------------------- Hero */
(function () {
  const root = Lab.$('#hero-states');
  if (!root || !window.YUMAP) return;
  const svg = Lab.$('svg', root), input = Lab.$('#hs-step', root), cap = Lab.$('.hs-cap', root), key = Lab.$('.map-key', root);
  const tip = Lab.tip(svg.parentElement);
  input.max = YUMAP.stops.length - 1;
  let idx = +input.value;
  function draw() {
    const stop = YUMAP.stops[idx];
    YUMAPS.legend(key, YUMAPS.draw(svg, stop, tip));
    cap.innerHTML = `<b>${stop.t}</b> · ${stop.c}`;
  }
  Lab.slider(input, (v) => YUMAP.stops[v].t, (v) => { idx = v; tip.hide(); draw(); });
  Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 3.1 partition */
(function () {
  const root = Lab.$('#fig-partition');
  if (!root || !window.YUMAP) return;
  const svg = Lab.$('svg', root), sel = Lab.$('#pt-when', root), key = Lab.$('.map-key', root), cap = Lab.$('.pt-cap', root);
  const tip = Lab.tip(svg.parentElement);
  const pick = () => YUMAP.stops.find((s) => s.t === sel.value);
  function draw() {
    const stop = pick();
    YUMAPS.legend(key, YUMAPS.draw(svg, stop, tip));
    cap.textContent = stop.c;
  }
  sel.addEventListener('change', () => { tip.hide(); draw(); });
  draw(); Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();
