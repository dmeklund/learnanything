/* Interests graph for the home page: the knowledge base drawn as a slowly moving
   constellation. Six category hubs, one node per volume with a glyph for its subject,
   and edges where two subjects actually meet. Hover or focus a node to bring it and its
   neighbours forward; a volume opens its own page, a hub opens that category of the
   knowledge base.

   Glyphs are line art in a 20 x 20 box centred on the origin: an array of [d] or
   [d, class] paths plus [x, y] or [x, y, class] dots. The classes are the animation
   kit in site.css (flow, spin, trace, draw, tilt, fall, blink-n, grow-n); paths without
   one stay still. Nothing animates when the graph is off screen or the reader asked for
   reduced motion. */
(function () {
  const root = Lab.$('#interests');
  if (!root) return;
  const stage = Lab.$('.interests-stage', root);
  const note = Lab.$('.interests-note', root);
  const noteHint = note.textContent;

  /* ---- Data ---- */
  // Ring order keeps categories that share edges next to each other.
  const CATS = [
    {
      id: 'math', name: 'Math',
      glyph: [['M-8-8V7.5H8'], ['M-6.5 4.5C-2.5 4.5-1.5-2.5 1.5-5 4-7 5.5-6.5 8-6.5']],
      dots: [[1.5, -5]],
    },
    {
      id: 'physics', name: 'Physics',
      glyph: [['M-9.5 0a9.5 4.2 0 1 0 19 0 9.5 4.2 0 1 0-19 0', 'spin'],
        ['M4.75 8.23a9.5 4.2 60 1 0-9.5-16.46 9.5 4.2 60 1 0 9.5 16.46', 'spin']],
      dots: [[0, 0], [9.5, 0, 'spin']],
    },
    {
      id: 'medtech', name: 'Medtech',
      glyph: [['M-9.5 1h4l2-6.5 2.5 11 2-4.5h3.5', 'trace-bg'], ['M-9.5 1h4l2-6.5 2.5 11 2-4.5h3.5', 'trace']],
    },
    {
      id: 'biology', name: 'Biology',
      glyph: [['M0 9.5C-7.5 3.5-7.5-4.5 0-9.5 7.5-4.5 7.5 3.5 0 9.5Z'], ['M0 9.5V-7'], ['M0-2.5-4.5 1M0-2.5 4.5 1M0 3.5-3.5 6M0 3.5 3.5 6']],
    },
    {
      id: 'history', name: 'History',
      glyph: [['M-6.5-8.5h13M-6.5 8.5h13'], ['M-6-8.5 0 0-6 8.5M6-8.5 0 0 6 8.5']],
      dots: [[0, 2, 'fall']],
    },
    {
      id: 'policy', name: 'Policy',
      glyph: [['M0-8.5V7M-5.5 7h11'], ['M-7.5-6H7.5', 'tilt'], ['M-7.5-6v2.2M-10-3.8h5M7.5-6v2.2M5-3.8h5', 'tilt']],
    },
  ];

  const TOPICS = [
    {
      id: 'ai-evolution', cat: 'math', title: 'From Neuron to Transformer', sub: 'Artificial intelligence',
      glyph: [['M-8.5-7 0.2-1.6M-8.5 0H0M-8.5 7 0.2 1.6M6 0h3.5'], ['M-3 0a3 3 0 1 1 6 0 3 3 0 1 1-6 0']],
      dots: [[-8.5, -7, 'blink-1'], [-8.5, 0, 'blink-2'], [-8.5, 7, 'blink-3']],
    },
    {
      id: 'convex-opt', cat: 'math', title: 'Downhill', sub: 'Convex optimization',
      glyph: [['M-9-7Q0 11 9-7']],
      dots: [[-6, 0, 'blink-1'], [-3.4, 4.6, 'blink-2'], [0, 6.4, 'blink-3']],
    },
    {
      id: 'comp-chem', cat: 'physics', title: 'Ab Initio', sub: 'Computational chemistry',
      glyph: [['M-3.5-5.2A6 6 0 1 0-3.5 5.2 6 6 0 1 0 3.5-5.2 6 6 0 1 0 3.5 5.2']],
      dots: [[-3.5, 0, 'blink-1'], [3.5, 0, 'blink-3']],
    },
    {
      id: 'electrodynamics', cat: 'physics', title: 'Field Lines', sub: 'Classical electrodynamics',
      glyph: [['M-7 0Q0-10 7 0', 'flow'], ['M-7 0Q0 10 7 0', 'flow'], ['M-7 0H7', 'flow']],
      dots: [[-7, 0], [7, 0]],
    },
    {
      id: 'qed', cat: 'physics', title: 'Loops', sub: 'Quantum field theory and QED', draft: true,
      glyph: [['M-9.5 0h4M5.5 0h4'], ['M-5.5 0a5.5 5.5 0 0 1 11 0 5.5 5.5 0 0 1-11 0', 'flow']],
      dots: [[-5.5, 0], [5.5, 0]],
    },
    {
      id: 'medical-imaging', cat: 'medtech', title: 'Echo, Slice, Spin', sub: 'Medical imaging',
      glyph: [['M-5-4.5A8 8 0 0 1-5 4.5', 'blink-1'], ['M-1-7A11 11 0 0 1-1 7', 'blink-2'], ['M3-9.5A14 14 0 0 1 3 9.5', 'blink-3']],
      dots: [[-7.5, 0]],
    },
    {
      id: 'sequencing', cat: 'medtech', title: 'Base Calls', sub: 'DNA sequencing',
      glyph: [['M0-9.5C6.5-6.8 6.5-2.7 0 0-6.5 2.7-6.5 6.8 0 9.5M0-9.5C-6.5-6.8-6.5-2.7 0 0 6.5 2.7 6.5 6.8 0 9.5'],
        ['M-5.2-4.8h10.4', 'blink-1'], ['M-5.2 4.8h10.4', 'blink-3']],
    },
    {
      id: 'hcs-imaging', cat: 'medtech', title: 'Pinhole', sub: 'Fluorescence and high-content imaging',
      glyph: [['M-9.5-9.5-1.2 0-9.5 9.5', 'flow'], ['M0-9.5V-3M0 3V9.5'], ['M2.2-4.5 9.5-8M2.2 4.5 9.5 8', 'flow']],
    },
    {
      id: 'radiotherapy', cat: 'medtech', title: 'Isodose', sub: 'Radiation therapy',
      glyph: [['M-5-9.5-1.6-4.5M5-9.5 1.6-4.5', 'flow'],
        ['M-8.5 2.5a8.5 6 0 1 1 17 0 8.5 6 0 1 1-17 0'], ['M-4.4 2.5a4.4 3 0 1 1 8.8 0 4.4 3 0 1 1-8.8 0', 'blink-2']],
      dots: [[0, 2.5]],
    },
    {
      id: 'flow-cytometry', cat: 'medtech', title: 'Single File', sub: 'Flow cytometry',
      glyph: [['M-8.5-9Q-2.6-3-2.6 9M8.5-9Q2.6-3 2.6 9']],
      dots: [[0, -4.5, 'fall'], [0, 0.5, 'fall'], [0, 5.5, 'fall']],
    },
    {
      id: 'immunobiology', cat: 'biology', title: 'Self and Nonself', sub: 'Immunobiology',
      glyph: [['M0 9V1M0 1-6.5-7M0 1 6.5-7M-9-8.5h5M5-8.5h5']],
    },
    {
      id: 'organoids', cat: 'biology', title: 'Budding', sub: 'Organoids',
      glyph: [['M-6.5-3.5A7 7 0 1 0 5-6'],
        ['M-7.5-6a3 3 0 1 1 4.5-1.5', 'grow-1'], ['M6-8a3.2 3.2 0 1 1 1.5 4.6', 'grow-2'], ['M7 5a2.8 2.8 0 1 1-4.2 1.6', 'grow-3']],
      dots: [[0, 0]],
    },
    {
      id: 'cancer-genetics', cat: 'biology', title: 'Two Hits', sub: 'Cancer genetics',
      glyph: [['M-4.5-9v18M4.5-9v18'], ['M-7-5.5l5 5M-7-0.5l5-5', 'blink-1'], ['M2-0.5l5 5M2 4.5l5-5', 'blink-3']],
    },
    {
      id: 'yugoslavia', cat: 'history', title: 'Brotherhood and Unity', sub: 'History of Yugoslavia',
      glyph: [['M0-9.5 2.8-2.9 9.9-2.3 4.5 2.4 6.1 9.4 0 5.7-6.1 9.4-4.5 2.4-9.9-2.3-2.8-2.9Z']],
    },
    {
      id: 'lihtc', cat: 'policy', title: 'Section 42', sub: 'Affordable housing finance',
      glyph: [['M-9 0 0-8 9 0M-7 0v9h14V0M-3.5 3.5h7M0 3.5V9']],
    },
    {
      id: 'device-regulation', cat: 'policy', title: 'Cleared for Market', sub: 'Device and diagnostic regulation',
      glyph: [['M-6.5-9.5h9l4 4v15h-13ZM2.5-9.5v4h4'], ['M-3.5 2.5-1 5l4.5-5', 'draw']],
    },
  ];

  // Edges between volumes whose subjects actually meet.
  const LINKS = [
    ['ai-evolution', 'convex-opt'], ['ai-evolution', 'comp-chem'], ['ai-evolution', 'hcs-imaging'],
    ['ai-evolution', 'device-regulation'], ['convex-opt', 'comp-chem'], ['convex-opt', 'radiotherapy'],
    ['comp-chem', 'qed'], ['electrodynamics', 'qed'], ['electrodynamics', 'radiotherapy'],
    ['electrodynamics', 'medical-imaging'], ['medical-imaging', 'radiotherapy'],
    ['medical-imaging', 'device-regulation'], ['sequencing', 'cancer-genetics'],
    ['sequencing', 'device-regulation'], ['cancer-genetics', 'flow-cytometry'],
    ['cancer-genetics', 'organoids'], ['cancer-genetics', 'radiotherapy'],
    ['flow-cytometry', 'immunobiology'], ['flow-cytometry', 'hcs-imaging'],
    ['hcs-imaging', 'organoids'],
  ];

  // Each category gets a slice of the ring proportional to how many volumes it holds.
  (function () {
    let acc = 0;
    const start = -150;
    CATS.forEach((c) => {
      c.count = TOPICS.filter((t) => t.cat === c.id).length;
      c.span = (360 * c.count) / TOPICS.length;
      c.deg = start + acc + c.span / 2;
      acc += c.span;
    });
  })();

  /* ---- Build the scene graph ---- */
  const svg = Lab.svg('svg', { class: 'interests-svg', 'aria-label': 'Map of the knowledge base: six categories and the volumes under them' }, stage);
  const gLinks = Lab.svg('g', { class: 'links' }, svg);
  const gNodes = Lab.svg('g', { class: 'nodes' }, svg);

  const nodes = [];
  const byId = {};

  CATS.forEach((c, i) => {
    const n = { ...c, kind: 'cat', x: 0, y: 0, vx: 0, vy: 0, want: 0, i };
    nodes.push(n); byId[c.id] = n;
  });
  TOPICS.forEach((t) => {
    const n = { ...t, kind: 'topic', x: 0, y: 0, vx: 0, vy: 0, want: 0, hub: byId[t.cat] };
    nodes.push(n); byId[t.id] = n;
  });

  const edges = [];
  TOPICS.forEach((t) => edges.push({ a: byId[t.id], b: byId[t.cat], rest: 1, spring: 0.028 }));
  LINKS.forEach(([a, b]) => edges.push({ a: byId[a], b: byId[b], rest: 2.1, spring: 0.006, cross: true }));

  edges.forEach((e) => {
    e.el = Lab.svg('line', { class: 'ilink' + (e.cross ? ' cross' : '') }, gLinks);
    (e.a.near ||= new Set()).add(e.b);
    (e.b.near ||= new Set()).add(e.a);
  });

  // A volume opens its own page; a draft has none published, so it opens its category.
  function href(n) {
    if (n.kind === 'cat') return 'knowledge/index.html#' + n.id;
    return n.draft ? 'knowledge/index.html#' + n.cat : 'modules/' + n.id + '/index.html';
  }

  nodes.forEach((n) => {
    const a = Lab.svg('a', {
      class: 'inode ' + n.kind + (n.draft ? ' draft' : ''), href: href(n),
      'aria-label': n.kind === 'cat'
        ? n.name + ', ' + n.count + ' volumes in the knowledge base'
        : n.title + ', ' + n.sub + (n.draft ? ', being drafted' : ''),
    }, gNodes);
    Lab.svg('title', {}, a).textContent = n.kind === 'cat' ? n.name : n.title + ' · ' + n.sub + (n.draft ? ' · being drafted' : '');
    const mark = Lab.svg('g', { class: 'mark' }, a);
    Lab.svg('circle', { class: 'hit', r: n.kind === 'cat' ? 34 : 29 }, mark);
    Lab.svg('circle', { class: 'ring', r: n.kind === 'cat' ? 27 : 20 }, mark);
    const g = Lab.svg('g', n.kind === 'cat' ? { class: 'glyph', transform: 'scale(1.26)' } : { class: 'glyph' }, mark);
    (n.glyph || []).forEach(([d, cls]) => Lab.svg('path', cls ? { d, class: cls } : { d }, g));
    (n.dots || []).forEach(([x, y, cls]) => Lab.svg('circle', { class: 'dot' + (cls ? ' ' + cls : ''), cx: x, cy: y, r: 1.5 }, g));
    const label = Lab.svg('text', { class: 'ilabel', 'text-anchor': 'middle' }, a);
    label.textContent = n.kind === 'cat' ? n.name : n.title;
    n.el = a; n.mark = mark; n.label = label;
  });

  /* ---- Layout and forces ---- */
  let W = 0, H = 0, S = 1, cx = 0, cy = 0, rx = 0, ry = 0, L = 1;
  let pointer = null, held = null, t0 = performance.now();

  function measure() {
    W = stage.clientWidth || 900;
    H = stage.clientHeight || 520;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const narrow = W < 620;
    S = Math.max(0.62, Math.min(1.05, Math.min(W / 980, H / 540)));
    cx = W / 2; cy = H / 2;
    // Narrow screens get a portrait ring, so the clusters stack instead of crowding sideways.
    rx = narrow ? Math.min(W * 0.31, 165) : Math.min(W * 0.36, 395);
    ry = narrow ? Math.min(H * 0.31, 195) : Math.min(H * 0.27, 158);
    L = (narrow ? 84 : 106) * S;
    nodes.forEach((n) => { n.r = (n.kind === 'cat' ? 27 : 20) * S; });
  }

  function place() {
    nodes.forEach((n) => {
      if (n.kind === 'cat') {
        const a = (n.deg * Math.PI) / 180;
        n.x = cx + Math.cos(a) * rx; n.y = cy + Math.sin(a) * ry;
      } else {
        const sibs = TOPICS.filter((t) => t.cat === n.cat);
        const k = sibs.findIndex((t) => t.id === n.id);
        const step = sibs.length > 1 ? (n.hub.span * 0.8) / (sibs.length - 1) : 0;
        const a = ((n.hub.deg + (k - (sibs.length - 1) / 2) * step) * Math.PI) / 180;
        n.x = n.hub.x + Math.cos(a) * L; n.y = n.hub.y + Math.sin(a) * L;
      }
      n.vx = n.vy = 0;
    });
  }

  // Hub anchors drift on slow lissajous figures, so the graph never sits still.
  function anchor(n, t) {
    const a = (n.deg * Math.PI) / 180;
    const d = 0.055 * Math.min(W, H) * (Lab.reducedMotion ? 0 : 1);
    return [
      cx + Math.cos(a) * rx + d * Math.sin(t * 0.21 + n.i * 1.7),
      cy + Math.sin(a) * ry + d * Math.cos(t * 0.17 + n.i * 2.3),
    ];
  }

  function physics(t, dt, live) {
    for (const n of nodes) { n.fx = 0; n.fy = 0; }

    for (const n of nodes) {
      if (n.kind === 'cat') {
        const [ax, ay] = anchor(n, t);
        n.fx += (ax - n.x) * 0.11; n.fy += (ay - n.y) * 0.11;
      } else if (live) {
        // A small tangential push keeps each cluster slowly turning about its hub.
        const dx = n.x - n.hub.x, dy = n.y - n.hub.y, d = Math.hypot(dx, dy) || 1;
        const dir = n.hub.i % 2 ? 1 : -1;
        n.fx += (-dy / d) * 0.09 * dir * S; n.fy += (dx / d) * 0.09 * dir * S;
      }
    }

    for (const e of edges) {
      const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = (d - e.rest * L) * e.spring;
      const ux = dx / d, uy = dy / d;
      e.a.fx += ux * f; e.a.fy += uy * f;
      e.b.fx -= ux * f; e.b.fy -= uy * f;
    }

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy || 1;
        const hubs = a.kind === 'cat' && b.kind === 'cat';
        const min = a.r + b.r + (hubs ? 46 : 16) * S;
        if (d2 > min * min * 9) continue;
        const d = Math.sqrt(d2);
        const own = a.hub === b || b.hub === a;
        const f = Math.min(0.9, (min * min * 0.9) / d2) * (own ? 0.45 : hubs ? 1.5 : 1) * S;
        const ux = dx / d, uy = dy / d;
        a.fx -= ux * f; a.fy -= uy * f;
        b.fx += ux * f; b.fy += uy * f;
      }
    }

    if (pointer && live) {
      for (const n of nodes) {
        const dx = pointer[0] - n.x, dy = pointer[1] - n.y;
        const d = Math.hypot(dx, dy) || 1;
        const reach = 190 * S;
        if (d > reach) continue;
        const f = 0.5 * S * (1 - d / reach) ** 2;
        n.fx += (dx / d) * f; n.fy += (dy / d) * f;
      }
    }

    const pad = 30 * S;
    for (const n of nodes) {
      n.vx = (n.vx + n.fx * dt) * 0.9;
      n.vy = (n.vy + n.fy * dt) * 0.9;
      n.x += n.vx * dt; n.y += n.vy * dt;
      const m = n.r + pad;
      if (n.x < m) { n.x = m; n.vx *= -0.4; }
      if (n.x > W - m) { n.x = W - m; n.vx *= -0.4; }
      if (n.y < m) { n.y = m; n.vy *= -0.4; }
      if (n.y > H - m) { n.y = H - m; n.vy *= -0.4; }
    }
  }

  /* ---- Prominence ---- */
  function target(n) {
    if (held === n) return 1;
    if (held && held.near && held.near.has(n)) return 0.55;
    if (held) return 0;
    if (!pointer) return 0;
    const d = Math.hypot(pointer[0] - n.x, pointer[1] - n.y);
    const reach = 190 * S;
    return d > reach ? 0 : (1 - d / reach) ** 2 * 0.5;
  }

  function render() {
    for (const n of nodes) {
      const s = (1 + 0.28 * n.want) * S;
      n.el.setAttribute('transform', `translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`);
      n.mark.setAttribute('transform', `scale(${s.toFixed(3)})`);
      n.el.style.setProperty('--w', n.want.toFixed(3));
      n.el.classList.toggle('on', n.want > 0.5);
      n.label.setAttribute('y', (n.r * (1 + 0.28 * n.want) + 15).toFixed(1));
    }
    for (const e of edges) {
      const lit = held === e.a || held === e.b;
      const w = Math.max(e.a.want, e.b.want) * (lit ? 1 : 0.3);
      e.el.setAttribute('x1', e.a.x.toFixed(1)); e.el.setAttribute('y1', e.a.y.toFixed(1));
      e.el.setAttribute('x2', e.b.x.toFixed(1)); e.el.setAttribute('y2', e.b.y.toFixed(1));
      e.el.style.setProperty('--w', w.toFixed(3));
      e.el.classList.toggle('on', lit);
    }
  }

  function setHeld(n) {
    held = n;
    svg.classList.toggle('is-held', !!n);
    note.textContent = n
      ? (n.kind === 'cat'
        ? n.name + ' · ' + n.count + ' volumes'
        : n.title + ' · ' + n.sub + (n.draft ? ' · being drafted' : ''))
      : noteHint;
    if (!running) { nodes.forEach((x) => { x.want = target(x); }); render(); }
  }

  nodes.forEach((n) => {
    n.el.addEventListener('pointerenter', () => setHeld(n));
    n.el.addEventListener('pointerleave', () => { if (held === n) setHeld(null); });
    n.el.addEventListener('focus', () => setHeld(n));
    n.el.addEventListener('blur', () => { if (held === n) setHeld(null); });
  });
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const b = svg.getBoundingClientRect();
    pointer = [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H];
  });
  svg.addEventListener('pointerleave', () => { pointer = null; });

  /* ---- Run ---- */
  let running = false, raf = 0, last = 0;

  function frame(ts) {
    if (!running) return;
    const dt = Math.max(0.2, Math.min(2.2, (ts - last) / 16.67 || 1));
    last = ts;
    const t = (ts - t0) / 1000;
    physics(t, dt, true);
    for (const n of nodes) n.want += (target(n) - n.want) * Math.min(1, 0.16 * dt);
    render();
    raf = requestAnimationFrame(frame);
  }

  function settle(steps) {
    for (let i = 0; i < steps; i++) physics(0, 1, false);
  }

  function start() {
    if (running || Lab.reducedMotion) return;
    running = true;
    svg.classList.add('is-live');          // lets the glyph animations run
    last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    svg.classList.remove('is-live');
    cancelAnimationFrame(raf);
  }

  function build() {
    measure();
    place();
    settle(420);
    nodes.forEach((n) => { n.want = target(n); });
    render();
  }

  build();
  if (Lab.reducedMotion) {
    settle(240);
    render();
  } else {
    Lab.whenVisible(root, start, stop);
  }
  Lab.onResize(stage, () => { const was = running; stop(); build(); if (was) start(); });
})();
