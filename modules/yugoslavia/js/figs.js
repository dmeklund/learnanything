/* Volume XVI figures. Hero: sovereignty over the eight federal units. Figs 4.1-4.3: war-loss accounting.
   Fig 7.1: regional income. Fig 8.1: the collective presidency. Fig 9.1: the 1980s economy.
   Fig 11.1: who a republic border leaves outside. Figs 13.1, 15.1: counting the 1990s. */

/* ---------------------------------------------------------------- Hero */
(function () {
  const root = Lab.$('#hero-states');
  if (!root) return;
  const svg = Lab.$('svg', root), input = Lab.$('#hs-step', root), cap = Lab.$('.hs-cap', root);
  const TILES = { Slovenia: [0, 0, 1, 1], Croatia: [1, 0, 2, 1], Vojvodina: [3, 0, 1, 1], Bosnia: [1, 1, 2, 1], Serbia: [3, 1, 1, 1], Montenegro: [2, 2, 1, 1], Kosovo: [3, 2, 1, 1], Macedonia: [3, 3, 1, 1] };
  const all = (s) => Object.fromEntries(YU.UNITS.map((u) => [u, s]));
  const Y = 'Yugoslavia', FRY = 'FR Yugoslavia', SM = 'Serbia & Mont.';
  const STOPS = [
    ['1918', 'Kingdom of Serbs, Croats and Slovenes, proclaimed 1 December 1918.', all('Kingdom SCS')],
    ['1929', 'Renamed Kingdom of Yugoslavia in October 1929, under royal dictatorship.', all('Kingdom of Y.')],
    ['1941', 'Axis partition, April 1941. Tiles simplify: Italy also took much of Dalmatia, and the zones shifted during the war.', { Slovenia: 'Annexed', Croatia: 'NDH', Bosnia: 'NDH', Vojvodina: 'Hungary, Germans', Serbia: 'German occ.', Montenegro: 'Italian occ.', Kosovo: 'Italian Albania', Macedonia: 'Bulgaria' }],
    ['1945', 'One state again: a federation of six republics, with Vojvodina and Kosovo as autonomous units inside Serbia.', all(Y)],
    ['6/1991', 'Slovenia and Croatia declare independence on 25 June 1991.', { ...all(Y), Slovenia: 'Slovenia', Croatia: 'Croatia' }],
    ['9/1991', 'Macedonia declares independence on 25 September 1991.', { ...all(Y), Slovenia: 'Slovenia', Croatia: 'Croatia', Macedonia: 'Macedonia' }],
    ['3/1992', 'Bosnia and Herzegovina declares independence on 3 March 1992.', { ...all(Y), Slovenia: 'Slovenia', Croatia: 'Croatia', Macedonia: 'Macedonia', Bosnia: 'Bosnia' }],
    ['4/1992', 'Serbia and Montenegro form the Federal Republic of Yugoslavia on 27 April 1992.', { ...all(FRY), Slovenia: 'Slovenia', Croatia: 'Croatia', Macedonia: 'Macedonia', Bosnia: 'Bosnia' }],
    ['2003', 'The name Yugoslavia is retired in February 2003 for the State Union of Serbia and Montenegro.', { ...all(SM), Slovenia: 'Slovenia', Croatia: 'Croatia', Macedonia: 'Macedonia', Bosnia: 'Bosnia' }],
    ['2006', 'Montenegro leaves the union in June 2006 after a referendum.', { ...all('Serbia'), Slovenia: 'Slovenia', Croatia: 'Croatia', Macedonia: 'Macedonia', Bosnia: 'Bosnia', Montenegro: 'Montenegro' }],
    ['2008', 'Kosovo declares independence on 17 February 2008. Serbia and many UN members do not recognize it.', { ...all('Serbia'), Slovenia: 'Slovenia', Croatia: 'Croatia', Macedonia: 'Macedonia', Bosnia: 'Bosnia', Montenegro: 'Montenegro', Kosovo: 'Kosovo*' }],
  ];
  let idx = 3;
  function draw() {
    const W = YU.frame(svg, 320), g = 4, cw = (W - g * 3) / 4, ch = 74;
    const stop = STOPS[idx], states = [...new Set(YU.UNITS.map((u) => stop[2][u]))];
    const tokens = ['--s1', '--s2', '--s3'];
    YU.UNITS.forEach((u) => {
      const [c, r, sw] = TILES[u], x = c * (cw + g), y = r * (ch + g), w = sw * cw + (sw - 1) * g;
      const k = states.indexOf(stop[2][u]);
      const col = Lab.rgb(tokens[k % 3]), a = [0.30, 0.55, 0.18][Math.floor(k / 3) % 3];
      Lab.svg('rect', { x, y, width: w, height: ch, rx: 2, fill: Lab.rgbStr(col, a), stroke: Lab.css('--rule') }, svg);
      YU.text(svg, x + 8, y + 19, u, { size: W < 460 ? 10 : 12, fill: Lab.css('--ink'), weight: 500 });
      YU.text(svg, x + 8, y + 40, stop[2][u], { size: W < 460 ? 9 : 11, fill: Lab.css('--ink-2') });
    });
    cap.innerHTML = `<b>${stop[0]}</b> · ${states.length} ${states.length === 1 ? 'state' : 'authorities'}. ${stop[1]}`;
  }
  Lab.slider(input, (v) => STOPS[v][0], (v) => { idx = v; draw(); });
  Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 4.1 deficit arithmetic */
(function () {
  const root = Lab.$('#fig-deficit');
  if (!root) return;
  const svg = Lab.$('svg', root), out = Lab.$('.readouts', root), tip = Lab.tip(svg.parentElement);
  const P41 = 15.97, CENSUS = 15.772;
  let g = 1.2, births = 0.4, mig = 0.2, ready = false;
  function draw() {
    if (!ready) return;
    const W = YU.frame(svg, 250), L = W < 460 ? 118 : 160, R = 22, x = Lab.scale(0, 2.4, L, W - R);
    const expected = P41 * Math.pow(1 + g / 100, 7), loss = expected - CENSUS, real = loss - births - mig;
    for (let v = 0; v <= 2.4; v += 0.4) {
      YU.line(svg, x(v), 8, x(v), 206, Lab.css('--grid'));
      YU.text(svg, x(v), 224, v.toFixed(1), { anchor: 'middle', size: 10, fill: Lab.css('--ink-3') });
    }
    YU.text(svg, W - R, 244, 'million people', { anchor: 'end', size: 10, fill: Lab.css('--ink-3') });
    const rows = [['Population deficit', 0, loss, '--s1', 'Expected 1948 population minus the census count.'], ['Births not born', loss - births, loss, '--s3', 'Lower wartime fertility. These people never existed, so they are not deaths.'], ['Net emigration', loss - births - mig, loss - births, '--s3', 'People who left and did not return.'], ['Implied deaths', 0, real, '--s2', 'What remains after the two subtractions.']];
    rows.forEach((r, i) => {
      const y = 16 + i * 48, a = Math.max(0, r[1]), b = Math.max(0, r[2]);
      YU.text(svg, 0, y + 19, r[0], { size: W < 460 ? 10 : 12, fill: Lab.css('--ink-2') });
      const m = Lab.svg('rect', { x: x(a), y, width: Math.max(1, x(b) - x(a)), height: 28, fill: Lab.css(r[3]) }, svg);
      YU.hover(m, tip, (x(a) + x(b)) / 2, y, `<b>${(r[2] - r[1]).toFixed(2)} M</b><br>${r[4]}`);
    });
    [[1.706, 'Official 1946'], [1.02, 'Kočović, Žerjavić']].forEach(([v, s], i) => {
      YU.line(svg, x(v), 8, x(v), 206, Lab.css('--ink'), 1.25, '4 3');
      YU.text(svg, x(v) + (i ? -4 : 4), 12 + (i ? 0 : 0), s, { size: 10, anchor: i ? 'end' : 'start', fill: Lab.css('--ink') });
    });
    out.innerHTML = `<span>Expected 1948 <b>${expected.toFixed(2)} M</b></span><span>Census 1948 <b>${CENSUS.toFixed(2)} M</b></span><span>Deficit <b>${loss.toFixed(2)} M</b></span><span>Implied deaths <b>${real.toFixed(2)} M</b></span>`;
  }
  Lab.slider(Lab.$('#df-g', root), (v) => v.toFixed(2) + '%/yr', (v) => { g = v; draw(); });
  Lab.slider(Lab.$('#df-b', root), (v) => v.toFixed(2) + ' M', (v) => { births = v; draw(); });
  Lab.slider(Lab.$('#df-m', root), (v) => v.toFixed(2) + ' M', (v) => { mig = v; ready = true; draw(); });
  Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 4.2 two demographers */
(function () {
  const root = Lab.$('#fig-demog');
  if (!root) return;
  const svg = Lab.$('svg', root), tip = Lab.tip(svg.parentElement);
  const D = [['Serbs', 487, 530], ['Croats', 207, 192], ['Others', 124, 125], ['Muslims', 86, 103], ['Jews', 60, 57], ['Montenegrins', 50, 20], ['Slovenes', 32, 42]];
  function draw() {
    const W = YU.frame(svg, 300), L = 100, R = 18, x = Lab.scale(0, 600, L, W - R);
    [0, 200, 400, 600].forEach((v) => { YU.line(svg, x(v), 22, x(v), 268, Lab.css('--grid')); YU.text(svg, x(v), 284, v + 'k', { anchor: 'middle', size: 10, fill: Lab.css('--ink-3') }); });
    D.forEach((d, i) => {
      const y = 38 + i * 34;
      YU.text(svg, 0, y + 4, d[0], { size: 12 });
      YU.line(svg, x(d[1]), y, x(d[2]), y, Lab.css('--rule'), 3);
      [[1, '--s1', 'Kočović'], [2, '--s2', 'Žerjavić']].forEach(([k, c, n]) => {
        const m = Lab.svg('circle', { cx: x(d[k]), cy: y, r: 6, fill: Lab.css(c), stroke: Lab.css('--paper-3') }, svg);
        YU.hover(m, tip, x(d[k]), y - 6, `<b>${d[0]}</b><br>${n}: ${d[k]},000`);
      });
    });
    Lab.svg('circle', { cx: L + 5, cy: 9, r: 5, fill: Lab.css('--s1') }, svg); YU.text(svg, L + 15, 13, 'Kočović 1985 · total 1,014,000', { size: 10 });
    if (W > 520) { Lab.svg('circle', { cx: L + 225, cy: 9, r: 5, fill: Lab.css('--s2') }, svg); YU.text(svg, L + 235, 13, 'Žerjavić 1989 · total 1,027,000', { size: 10 }); }
    else { Lab.svg('circle', { cx: L + 5, cy: 296, r: 5, fill: Lab.css('--s2') }, svg); YU.text(svg, L + 15, 299, 'Žerjavić 1989 · total 1,027,000', { size: 10 }); }
  }
  draw(); Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 4.3 Jasenovac */
(function () {
  const root = Lab.$('#fig-jas');
  if (!root) return;
  const svg = Lab.$('svg', root), tip = Lab.tip(svg.parentElement);
  const D = [
    ['Žerjavić estimate', 48000, 52000, 'Demographic reconstruction', 0],
    ['1964 federal census of victims', 49874, 49874, 'Contemporary list', 0],
    ['1964 survey, identified', 59188, 59188, 'Contemporary list', 0],
    ['Kočović estimate', 70000, 70000, 'Demographic reconstruction', 0],
    ['Memorial site name list', 83145, 83145, 'Named individuals, to 2013', 1],
    ['USHMM estimate', 77000, 99000, 'Museum synthesis', 1],
    ['Nazi SD report', 120000, 120000, 'Wartime report', 0],
    ['Croatian National Committee, 1945', 500000, 600000, 'Postwar commission', 2],
  ];
  function draw() {
    const narrow = (svg.parentElement.clientWidth || 640) < 500, h = 40 + D.length * (narrow ? 42 : 30);
    const W = YU.frame(svg, h), L = narrow ? 8 : 230, R = 22, x = Lab.logScale(30000, 800000, L, W - R), rowH = narrow ? 42 : 30;
    [30000, 100000, 300000, 800000].forEach((v) => { YU.line(svg, x(v), 8, x(v), h - 26, Lab.css('--grid')); YU.text(svg, x(v), h - 10, (v / 1000) + 'k', { anchor: 'middle', size: 10, fill: Lab.css('--ink-3') }); });
    D.forEach((d, i) => {
      const y = narrow ? 34 + i * rowH : 26 + i * rowH, c = Lab.css(['--ink-3', '--s1', '--s2'][d[4]]);
      if (narrow) YU.text(svg, L, y - 12, d[0], { size: 10 }); else YU.text(svg, 0, y + 4, d[0], { size: 11 });
      const a = x(d[1]), b = x(d[2]);
      const m = d[1] === d[2] ? Lab.svg('circle', { cx: a, cy: y, r: 6, fill: c }, svg) : Lab.svg('rect', { x: a - 3, y: y - 5, width: b - a + 6, height: 10, rx: 5, fill: c }, svg);
      YU.hover(m, tip, (a + b) / 2, y - 6, `<b>${d[0]}</b><br>${d[1] === d[2] ? YU.fmtN(d[1]) : YU.fmtN(d[1]) + '–' + YU.fmtN(d[2])}<br>${d[3]}`);
    });
  }
  draw(); Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 7.1 regional income */
(function () {
  const root = Lab.$('#fig-income');
  if (!root) return;
  const svg = Lab.$('svg', root), sel = Lab.$('#in-unit', root), out = Lab.$('.readouts', root), tip = Lab.tip(svg.parentElement);
  YU.UNITS.forEach((u) => sel.appendChild(Lab.el('option', { value: u }, u)));
  sel.value = 'Kosovo';
  function draw() {
    const W = YU.frame(svg, 330), L = 36, R = W < 460 ? 12 : 84, T = 12, B = 300;
    const yrs = YU.INCOME_YEARS, x = Lab.scale(1953, 1989, L, W - R), y = Lab.scale(0, 220, B, T);
    [0, 50, 100, 150, 200].forEach((v) => { YU.line(svg, L, y(v), W - R, y(v), v === 100 ? Lab.css('--ink-3') : Lab.css('--grid')); YU.text(svg, L - 6, y(v) + 4, v, { anchor: 'end', size: 10, fill: Lab.css('--ink-3') }); });
    [1953, 1965, 1975, 1989].forEach((v) => YU.text(svg, x(v), B + 18, v, { anchor: 'middle', size: 10, fill: Lab.css('--ink-3') }));
    const pick = sel.value;
    [...YU.UNITS.filter((u) => u !== pick), pick].forEach((u) => {
      const on = u === pick, d = YU.INCOME[u].map((v, i) => `${i ? 'L' : 'M'}${x(yrs[i])},${y(v)}`).join('');
      Lab.svg('path', { d, fill: 'none', stroke: on ? Lab.css('--s2') : Lab.css('--rule'), 'stroke-width': on ? 2.5 : 1.25 }, svg);
      YU.INCOME[u].forEach((v, i) => {
        const m = Lab.svg('circle', { cx: x(yrs[i]), cy: y(v), r: on ? 4 : 7, fill: on ? Lab.css('--s2') : 'transparent' }, svg);
        YU.hover(m, tip, x(yrs[i]), y(v) - 5, `<b>${u}, ${yrs[i]}</b><br>Index ${v.toFixed(1)}`);
      });
      if (W >= 460 && (on || u === 'Slovenia')) YU.text(svg, W - R + 6, y(YU.INCOME[u][8]) + 4, u, { size: 11, fill: Lab.css('--ink') });
    });
    const S = YU.INCOME.Slovenia, K = YU.INCOME.Kosovo, P = YU.INCOME[pick];
    out.innerHTML = `<span>Slovenia ÷ Kosovo 1953 <b>${(S[0] / K[0]).toFixed(1)}×</b></span><span>1989 <b>${(S[8] / K[8]).toFixed(1)}×</b></span><span>${pick} 1953→1989 <b>${P[0].toFixed(1)} → ${P[8].toFixed(1)}</b></span>`;
  }
  sel.addEventListener('change', draw);
  draw(); Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 8.1 presidency */
(function () {
  const root = Lab.$('#fig-pres');
  if (!root) return;
  const svg = Lab.$('svg', root), mode = Lab.$('#pr-mode', root), out = Lab.$('.readouts', root), box = Lab.$('.pr-votes', root), tip = Lab.tip(svg.parentElement);
  const M = [['Serbia', 'Jović'], ['Montenegro', 'Bućin'], ['Vojvodina', 'Kostić'], ['Kosovo', 'Sapunxhiu'], ['Bosnia', 'Bogićević'], ['Macedonia', 'Tupurkovski'], ['Croatia', 'Mesić'], ['Slovenia', 'Drnovšek']];
  const inputs = M.map((m, i) => {
    const id = 'pr-v' + i;
    const w = Lab.el('label', { class: 'pr-seat', for: id }, `<input type="checkbox" id="${id}"><span><b>${m[0]}</b> ${m[1]}</span>`);
    box.appendChild(w);
    return w.querySelector('input');
  });
  const totalPop = YU.UNITS.reduce((a, u) => a + YU.POP91[u], 0);
  const rules = () => {
    if (mode.value === 'pop') return { w: M.map((m) => YU.POP91[m[0]]), q: totalPop / 2 + 1, name: 'more than half of population' };
    if (mode.value === 'all') return { w: M.map(() => 1), q: 8, name: 'all eight' };
    return { w: M.map(() => 1), q: 5, name: '5 of 8' };
  };
  function banzhaf(w, q) {
    const n = w.length, swing = new Array(n).fill(0);
    for (let s = 0; s < (1 << n); s++) {
      let t = 0; for (let i = 0; i < n; i++) if (s & (1 << i)) t += w[i];
      if (t < q) continue;
      for (let i = 0; i < n; i++) if ((s & (1 << i)) && t - w[i] < q) swing[i]++;
    }
    const tot = swing.reduce((a, b) => a + b, 0) || 1;
    return swing.map((v) => v / tot);
  }
  function draw() {
    const r = rules(), b = banzhaf(r.w, r.q), W = YU.frame(svg, 262), L = 92, R = 58, x = Lab.scale(0, 0.5, L, W - R);
    [0, 0.25, 0.5].forEach((v) => { YU.line(svg, x(v), 4, x(v), 232, Lab.css('--grid')); YU.text(svg, x(v), 250, Math.round(v * 100) + '%', { anchor: 'middle', size: 10, fill: Lab.css('--ink-3') }); });
    M.forEach((m, i) => {
      const y = 8 + i * 28, yes = inputs[i].checked;
      YU.text(svg, 0, y + 14, m[0], { size: 12 });
      const bar = Lab.svg('rect', { x: L, y, width: Math.max(1, x(b[i]) - L), height: 20, fill: Lab.css(yes ? '--s2' : '--s1') }, svg);
      YU.text(svg, x(b[i]) + 5, y + 14, (b[i] * 100).toFixed(1) + '%', { size: 11, fill: Lab.css('--ink') });
      YU.hover(bar, tip, x(b[i]) / 2 + L / 2, y, `<b>${m[0]}</b><br>Banzhaf power ${(b[i] * 100).toFixed(1)}%<br>Share of 1991 population ${(YU.POP91[m[0]] / totalPop * 100).toFixed(1)}%`);
    });
    const sum = r.w.reduce((a, w, i) => a + (inputs[i].checked ? w : 0), 0), passed = sum >= r.q;
    const shown = mode.value === 'pop' ? (sum / totalPop * 100).toFixed(1) + '%' : `${inputs.filter((c) => c.checked).length} of 8`;
    out.innerHTML = `<span>Rule <b>${r.name}</b></span><span>In favour <b>${shown}</b></span><span>Emergency powers <b>${passed ? 'adopted' : 'refused'}</b></span>`;
  }
  const preset = (on) => { inputs.forEach((c, i) => { c.checked = on.includes(i); }); draw(); };
  Lab.$('#pr-first', root).addEventListener('click', () => preset([0, 1, 2, 3]));
  Lab.$('#pr-second', root).addEventListener('click', () => preset([0, 1, 2]));
  Lab.$('#pr-swing', root).addEventListener('click', () => preset([0, 1, 2, 3, 4]));
  inputs.forEach((c) => c.addEventListener('change', draw));
  mode.addEventListener('change', draw);
  preset([0, 1, 2, 3]); Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 9.1 the 1980s */
(function () {
  const root = Lab.$('#fig-econ');
  if (!root) return;
  const svg = Lab.$('svg', root), sel = Lab.$('#ec-m', root), tip = Lab.tip(svg.parentElement);
  const S = {
    debt: { unit: 'US$ billion', log: false, max: 25, ticks: [0, 5, 10, 15, 20, 25], pts: [[1965, 1.2], [1971, 3.177], [1973, 4.7], [1980, 18.9], [1982, 20], [1987, 21.961], [1988, 21]] },
    inf: { unit: 'percent per year, log scale', log: true, min: 10, max: 10000, ticks: [10, 100, 1000, 10000], pts: [[1965, 34.6], [1973, 20], [1980, 27], [1982, 40], [1987, 167], [1989, 2700]] },
    un: { unit: 'percent', log: false, max: 20, ticks: [0, 5, 10, 15, 20], pts: [[1965, 6.6], [1971, 6.7], [1973, 9.1], [1980, 13.8], [1982, 14.4], [1987, 16.1], [1989, 15]] },
  };
  function draw() {
    const s = S[sel.value], W = YU.frame(svg, 290), L = 46, R = 14, T = 12, B = 256;
    const x = Lab.scale(1964, 1990, L, W - R), y = s.log ? Lab.logScale(s.min, s.max, B, T) : Lab.scale(0, s.max, B, T);
    s.ticks.forEach((v) => { YU.line(svg, L, y(v), W - R, y(v), Lab.css('--grid')); YU.text(svg, L - 6, y(v) + 4, v.toLocaleString('en-US'), { anchor: 'end', size: 10, fill: Lab.css('--ink-3') }); });
    [1965, 1975, 1980, 1985, 1989].forEach((v) => YU.text(svg, x(v), B + 18, v, { anchor: 'middle', size: 10, fill: Lab.css('--ink-3') }));
    YU.text(svg, W - R, 284, s.unit, { anchor: 'end', size: 10, fill: Lab.css('--ink-3') });
    Lab.svg('path', { d: s.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0])},${y(p[1])}`).join(''), fill: 'none', stroke: Lab.css('--s1'), 'stroke-width': 2 }, svg);
    s.pts.forEach((p) => {
      const m = Lab.svg('circle', { cx: x(p[0]), cy: y(p[1]), r: 5, fill: Lab.css('--s1'), stroke: Lab.css('--paper-3') }, svg);
      YU.hover(m, tip, x(p[0]), y(p[1]) - 6, `<b>${p[0]}</b><br>${p[1].toLocaleString('en-US')}${sel.value === 'inf' && p[0] === 1989 ? '<br>Estimates for 1989 run from 1,000 to 2,700' : ''}`);
    });
    const l = s.pts[s.pts.length - 1];
    YU.text(svg, x(l[0]) - 8, y(l[1]) - 10, l[1].toLocaleString('en-US'), { anchor: 'end', size: 11, fill: Lab.css('--ink') });
  }
  sel.addEventListener('change', draw);
  draw(); Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 11.1 outside the border */
(function () {
  const root = Lab.$('#fig-border');
  if (!root) return;
  const svg = Lab.$('svg', root), sel = Lab.$('#bo-n', root), kos = Lab.$('#bo-k', root), out = Lab.$('.readouts', root), tip = Lab.tip(svg.parentElement);
  Object.keys(YU.NATIONS).forEach((n) => sel.appendChild(Lab.el('option', { value: n }, n)));
  function draw() {
    const n = YU.NATIONS[sel.value], merged = kos.checked;
    const at = { ...n.at };
    if (merged && at.Kosovo) { at.Serbia = (at.Serbia || 0) + at.Kosovo; delete at.Kosovo; }
    const homeKey = merged && n.home === 'Kosovo' ? 'Serbia' : n.home;
    const listed = Object.values(at).reduce((a, b) => a + b, 0), un = Math.max(0, n.total - listed);
    const rows = Object.entries(at).sort((a, b) => b[1] - a[1]);
    if (un > 5000) rows.push(['Unassigned', un]);
    const W = YU.frame(svg, 36 + rows.length * 32), L = 106, R = 88, x = Lab.scale(0, rows[0][1], L, W - R);
    rows.forEach((r, i) => {
      const y = 8 + i * 32, home = r[0] === homeKey, label = r[0] === 'Serbia' ? (merged ? 'Serbia, all' : 'Serbia + Voj.') : r[0];
      YU.text(svg, 0, y + 15, label, { size: 12 });
      const m = Lab.svg('rect', { x: L, y, width: Math.max(1, x(r[1]) - L), height: 22, fill: Lab.css(home ? '--s1' : r[0] === 'Unassigned' ? '--rule' : '--s2') }, svg);
      YU.text(svg, x(r[1]) + 5, y + 15, YU.fmtN(r[1]), { size: 11, fill: Lab.css('--ink') });
      YU.hover(m, tip, (L + x(r[1])) / 2, y, `<b>${sel.value} in ${label}</b><br>${YU.fmtN(r[1])}, ${(r[1] / n.total * 100).toFixed(1)}% of the nation`);
    });
    const outside = n.total - (at[homeKey] || 0);
    out.innerHTML = `<span>Inside <b>${homeKey}</b> <b>${(100 - outside / n.total * 100).toFixed(1)}%</b></span><span>Outside <b>${YU.fmtN(outside)}</b></span><span>Share outside <b>${(outside / n.total * 100).toFixed(1)}%</b></span>`;
  }
  sel.addEventListener('change', draw); kos.addEventListener('change', draw);
  sel.value = 'Serbs'; draw(); Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 13.1 Bosnia's dead */
(function () {
  const root = Lab.$('#fig-bih');
  if (!root) return;
  const svg = Lab.$('svg', root), sel = Lab.$('#bh-v', root), tip = Lab.tip(svg.parentElement);
  const CL = [['ICTY demographers, minimum', 89186, '--s1', 'Lower bound, 2010'], ['RDC Book of the Dead', 101040, '--s1', 'Named records, June 2012 tally'], ['ICTY demographers, estimate', 104732, '--s1', 'Tabeau unit, 2010'], ['Public Health Institute, 1995', 146340, '--s2', 'Wartime tally, October 1995'], ['Figure common in the war years', 200000, '--s2', 'Often included missing and injured']];
  const GR = [['Bosniaks', 62013, 68101], ['Serbs', 24953, 22779], ['Croats', 8403, 8858]];
  function draw() {
    const W = YU.frame(svg, 250), narrow = W < 500, L = narrow ? 8 : 214, R = 62;
    if (sel.value === 'claims') {
      const x = Lab.scale(0, 200000, L, W - R), rowH = 46;
      CL.forEach((c, i) => {
        const y = 22 + i * rowH - (narrow ? 0 : 8);
        YU.text(svg, narrow ? L : 0, narrow ? y - 4 : y + 12, c[0], { size: 11 });
        const m = Lab.svg('rect', { x: L, y, width: x(c[1]) - L, height: 18, fill: Lab.css(c[2]) }, svg);
        YU.text(svg, x(c[1]) + 5, y + 13, YU.fmtN(c[1]), { size: 11, fill: Lab.css('--ink') });
        YU.hover(m, tip, (L + x(c[1])) / 2, y, `<b>${c[0]}</b><br>${YU.fmtN(c[1])}<br>${c[3]}`);
      });
    } else {
      const L2 = 80, x = Lab.scale(0, 70000, L2, W - 66);
      [['RDC 2012', '--s1'], ['ICTY 2010', '--s2']].forEach(([n, c], k) => { Lab.svg('rect', { x: L2 + k * 96, y: 2, width: 12, height: 12, fill: Lab.css(c) }, svg); YU.text(svg, L2 + 16 + k * 96, 13, n, { size: 10 }); });
      GR.forEach((g, i) => {
        const y = 32 + i * 70;
        YU.text(svg, 0, y + 22, g[0], { size: 12 });
        [1, 2].forEach((k) => {
          const yy = y + (k - 1) * 24, m = Lab.svg('rect', { x: L2, y: yy, width: x(g[k]) - L2, height: 20, fill: Lab.css(k === 1 ? '--s1' : '--s2') }, svg);
          YU.text(svg, x(g[k]) + 5, yy + 14, YU.fmtN(g[k]), { size: 11, fill: Lab.css('--ink') });
          YU.hover(m, tip, (L2 + x(g[k])) / 2, yy, `<b>${g[0]}</b><br>${k === 1 ? 'RDC' : 'ICTY'}: ${YU.fmtN(g[k])}`);
        });
      });
    }
  }
  sel.addEventListener('change', draw);
  draw(); Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();

/* ---------------------------------------------------------------- Fig 15.1 ICTY */
(function () {
  const root = Lab.$('#fig-icty');
  if (!root) return;
  const svg = Lab.$('svg', root), tip = Lab.tip(svg.parentElement);
  const C = [['Sentenced', 93, '--s1'], ['Acquitted', 18, '--s3'], ['Referred to national courts', 13, '--s2'], ['Withdrawn, or accused died', 37, '--rule']];
  function draw() {
    const W = svg.parentElement.clientWidth || 640, per = W < 460 ? 18 : 27, s = Math.floor((W - per * 3) / per), rows = Math.ceil(161 / per);
    const h = rows * (s + 3) + 62; YU.frame(svg, h);
    let k = 0;
    C.forEach((c) => {
      for (let i = 0; i < c[1]; i++, k++) {
        const x = (k % per) * (s + 3), y = Math.floor(k / per) * (s + 3);
        const m = Lab.svg('rect', { x, y, width: s, height: s, fill: Lab.css(c[2]) }, svg);
        YU.hover(m, tip, x + s / 2, y, `<b>${c[0]}</b><br>${c[1]} of 161 accused`);
      }
    });
    let lx = 0, ly = rows * (s + 3) + 14;
    C.forEach((c) => {
      const lab = `${c[0]} ${c[1]}`, w = 22 + lab.length * 6.8;
      if (lx + w > W) { lx = 0; ly += 20; }
      Lab.svg('rect', { x: lx, y: ly - 10, width: 12, height: 12, fill: Lab.css(c[2]) }, svg);
      YU.text(svg, lx + 17, ly, lab, { size: 11 }); lx += w + 8;
    });
  }
  draw(); Lab.onTheme(draw); Lab.onResize(svg.parentElement, draw);
})();
