/* Model 1: a C-arm medical linac in 3D.
   Units are centimetres. The isocentre is the origin, Y is up, the gantry turns about the Z axis,
   and the gantry stand sits at negative Z. In the gantry frame the beam points down (-Y) and the
   x-ray target is at y = 100 (SAD 100 cm). Dimensions follow the common layout of modern machines
   and are approximate; they are not taken from any one manufacturer's drawings. */
(function () {
  const root = Lab.$('#fig-model');
  if (!root || !window.View3D) return;
  const canvas = Lab.$('canvas', root);
  const v = View3D.create(canvas, { target: [10, 30, -50], distance: 560, yaw: 0.85, pitch: 0.28, minD: 60, maxD: 1400 });
  if (!v) { Lab.$('.model-fallback', root).hidden = false; canvas.hidden = true; return; }
  const { mesh: G, M } = View3D;
  const H = Math.PI / 2;

  /* ---------------- Geometry constants ---------------- */
  const SAD = 100, FLOOR = -130;
  const BEAM_Y = 118, BEND_R = 7, BEND_C = [7, BEAM_Y + BEND_R]; // bending-magnet orbit centre (z, y)
  const WG = { z0: -100, z1: -8, cell: 5.25 };                     // accelerating waveguide along z
  const JAW_Y = { top: 72, bot: 64 }, JAW_X = { top: 63, bot: 55 }; // upper (Y) and lower (X) jaws
  const MLC = { top: 54, bot: 48 };
  const dist = (y) => SAD - y;                                     // distance from source

  /* MLC leaf pairs at isocentre: 10 × 1 cm, 40 × 0.5 cm, 10 × 1 cm (60 pairs, 40 cm). */
  const PAIRS = [];
  { let z = -20; for (let i = 0; i < 60; i++) { const w = i < 10 || i >= 50 ? 1 : 0.5; PAIRS.push([z, z + w]); z += w; } }

  const state = { gantry: 0, coll: 0, couch: 0, fx: 10, fy: 10, shape: 'circle', covers: 'cut', cut: 85, beam: true, mode: 'x', k: 0 };

  /* ---------------- Helpers ---------------- */
  const part = (o) => v.node(o);
  const alongZ = (m) => G.xf(m, M.Rx(H));                 // lathe/cyl built on Y → along Z
  const alongX = (m) => G.xf(m, M.Rz(-H));                // along Y → along X
  const sphere = (r, seg = 16) => { const p = []; for (let i = 0; i <= 10; i++) { const a = -H + (i / 10) * Math.PI; p.push([r * Math.cos(a), r * Math.sin(a)]); } return G.lathe(p, seg); };
  const half = (prof, seg = 28) => G.lathe(prof, seg, H, 3 * H);  // keeps the x ≤ 0 half: a cutaway

  /* ---------------- Room ---------------- */
  const room = v.root;
  {
    const pairs = [];
    for (let k = -300; k <= 300; k += 25) { pairs.push([[k, FLOOR, -300], [k, FLOOR, 300]]); pairs.push([[-300, FLOOR, k], [300, FLOOR, k]]); }
    room.add(part({ mesh: G.lines(pairs), color: '--grid', lit: false }));
    // Room lasers crossing at the isocentre
    const L = [[[-260, 0, 0], [260, 0, 0]], [[0, 0, -130], [0, 0, 260]], [[0, FLOOR, 0], [0, 40, 0]]];
    room.add(part({ mesh: G.lines(L), color: '--s3', lit: false, part: 'iso', name: 'lasers' }));
    room.add(part({ mesh: sphere(1.6), color: '--s3', glow: 0.6, part: 'iso' }));
  }

  /* ---------------- Covers ----------------
     Each cover is a thin shell: an outer skin and an inner skin 2 cm inside it. In cutaway mode a
     section plane (x = cut, in the frame of the node that carries the cover) slices both skins, and the
     shader paints the cut edge. */
  const covers = [];   // { node, inner } pairs that follow the covers setting
  function shell(parent, outer, inner, o) {
    const a = parent.add(part(Object.assign({ mesh: outer, color: '--m-shell' }, o)));
    const b = inner ? parent.add(part(Object.assign({}, o, { mesh: inner, color: '--m-shell-in' }))) : null;
    covers.push({ node: a, inner: b });
    return a;
  }
  // A rounded box as two skins; xf maps the extrusion frame (u, v, w) into place.
  function shellBox(parent, x0, y0, x1, y1, r, z0, z1, t, xf, o) {
    const out = G.extrude(G.roundPoly(x0, y0, x1, y1, r), z0, z1);
    const inn = t ? G.extrude(G.roundPoly(x0 + t, y0 + t, x1 - t, y1 - t, r.map((q) => Math.max(0, q - t))), z0 + t, z1 - t) : null;
    return shell(parent, xf ? G.xf(out, xf) : out, inn && (xf ? G.xf(inn, xf) : inn), o);
  }
  // A surface of revolution about Y as two skins (inner radius t smaller).
  function shellLathe(parent, prof, t, seg, o, xf) {
    // inner profile: each point moved inward along the average normal of its two profile segments
    const nrm = (a, b) => { const tr = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tr, ty) || 1; return [ty / l, -tr / l]; };
    const innerProf = prof.map((p, i) => {
      const n1 = i > 0 ? nrm(prof[i - 1], p) : null, n2 = i < prof.length - 1 ? nrm(p, prof[i + 1]) : null;
      let nx = (n1 ? n1[0] : 0) + (n2 ? n2[0] : 0), ny = (n1 ? n1[1] : 0) + (n2 ? n2[1] : 0); const l = Math.hypot(nx, ny) || 1;
      return [Math.max(0, p[0] + (t * nx) / l), p[1] + (t * ny) / l];   // profiles walk so this normal points inward
    });
    const out = G.lathe(prof, seg), inn = G.lathe(innerProf, seg);
    return shell(parent, xf ? G.xf(out, xf) : out, xf ? G.xf(inn, xf) : inn, o);
  }
  const SWAP_ZYX = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1];   // (u, v, w) → (z, y, x)

  /* Stand, modulator, RF source (fixed to the room) */
  shellBox(room, -100, FLOOR, 100, 160, [0, 0, 60, 60], -262, -162, 2.5, null, { part: 'stand', clip: room });
  shellBox(room, 120, FLOOR, 180, FLOOR + 190, [0, 0, 8, 8], -232, -170, 2, null, { part: 'modulator', clip: room });
  room.add(part({ mesh: G.extrude(G.roundPoly(-104, FLOOR, 104, FLOOR + 6, [0, 0, 3, 3]), -266, -150), color: '--m-shell-2', part: 'stand' }));
  // Klystron (or magnetron) standing in the stand, its RF waveguide, circulator and the rotary joint
  room.add(part({ mesh: G.merge(G.cyl(9, 9, -40, 30), G.cyl(13, 13, 30, 46), G.xf(G.cyl(6, 6, -60, -40), M.id())), color: '--m-rf', part: 'rf', matrix: M.T(38, 0, -195) }));
  room.add(part({ mesh: G.merge(G.box(6, 30, 4, 38, 60, -195), G.box(34, 6, 4, 21, 75, -195), G.box(6, 75, 4, 4, 40, -195), G.box(6, 6, 33, 4, 3, -180.5)), color: '--m-copper', part: 'rf' }));
  room.add(part({ mesh: G.box(14, 14, 10, 38, 50, -195), color: '--m-steel', part: 'rf', name: 'circulator' }));
  room.add(part({ mesh: alongZ(G.cyl(5, 5, -166, -156)), color: '--m-steel', part: 'rf', name: 'rotary joint' }));

  /* ---------------- Gantry (rotates about Z) ---------------- */
  const gantry = room.add(part({}));
  // Drum: the rotating face of the stand (a lathe about the gantry axis)
  shellLathe(gantry, [[0, -146], [94, -146], [103, -148], [108, -153], [108, -162]], 2, 72, { part: 'stand', clip: gantry }, M.Rx(H));
  // Gantry bearing ring inside the drum
  gantry.add(part({ mesh: alongZ(G.pipe(84, 90, -160, -150, 64)), color: '--m-steel', part: 'stand' }));
  // Arm over the waveguide: a side profile (z, y) with a rounded nose, extruded across x
  shellBox(gantry, -150, 98, 26, 160, [0, 14, 30, 10], -36, 36, 2, SWAP_ZYX, { part: 'guide', clip: gantry });
  // Treatment head: turned about the beam axis
  shellLathe(gantry, [[34, 100], [37, 93], [37, 75], [34, 66], [30, 61]], 2, 56, { part: 'target', clip: gantry });
  // MV imager arm and housing
  gantry.add(part({ mesh: G.extrude(G.roundPoly(-5, -62, 5, -54, [3, 3, 3, 3]), -150, -24), color: '--m-shell-2', part: 'epid' }));
  shellBox(gantry, -27, -27, 27, 27, [6, 6, 6, 6], 46, 54, 1.5, M.Rx(H), { part: 'epid', clip: gantry });
  // kV tube and kV panel housings
  shellBox(gantry, 102, -14, 126, 14, [5, 5, 5, 5], -16, 16, 1.5, null, { part: 'kv', clip: gantry });
  shellBox(gantry, -54, -24, -47, 24, [2, 2, 2, 2], -24, 24, 1, null, { part: 'kv', clip: gantry });

  // RF feed inside the gantry: from the rotary joint, up inside the drum, along the arm to the coupler
  gantry.add(part({ mesh: G.merge(G.box(6, 6, 6, 4, 3, -155), G.box(6, BEAM_Y + 3, 6, 4, (BEAM_Y + 6) / 2 + 1, -155), G.box(6, 6, 98, 4, BEAM_Y + 6, -109), G.box(6, 4, 6, 4, BEAM_Y + 4, -60)), color: '--m-copper', part: 'rf' }));

  // Electron gun
  gantry.add(part({ mesh: alongZ(G.merge(G.cyl(4.5, 4.5, -118, -104), G.cyl(3, 3, -104, -100), G.lathe([[0, -122], [2.4, -122], [4.5, -118]], 24))), color: '--m-steel', part: 'gun', matrix: M.T(0, BEAM_Y, 0) }));
  gantry.add(part({ mesh: alongZ(G.cyl(2.4, 2.4, -128, -122)), color: '--m-shell', part: 'gun', matrix: M.T(0, BEAM_Y, 0) }));

  // Accelerating waveguide: copper cells with irises, drawn as a half-section so the irises show
  {
    const prof = []; const n = Math.round((WG.z1 - WG.z0) / WG.cell);
    for (let i = 0; i < n; i++) {
      const a = WG.z0 + i * WG.cell, b = a + WG.cell, t = 0.45;
      prof.push([0.6, a], [5.2, a], [5.2, a + t], [4.4, a + t], [4.4, b - t], [5.2, b - t], [5.2, b], [0.6, b]);
    }
    // keep the profile as one connected run (bore → wall → iris → bore …)
    const run = []; prof.forEach((p) => run.push(p));
    const body = alongZ(half(run.map(([r, z]) => [r, z]), 30));
    gantry.add(part({ mesh: body, color: '--m-copper', part: 'guide', matrix: M.T(0, BEAM_Y, 0) }));
    // ghosted outer skin on the cut side
    gantry.add(part({ mesh: alongZ(G.lathe([[5.2, WG.z0], [5.2, WG.z1]], 30, -H, H)), color: '--m-copper', alpha: 0.22, part: 'guide', matrix: M.T(0, BEAM_Y, 0) }));
    // side-coupling cells between accelerating cells, alternating above and below
    const cc = [];
    for (let i = 1; i < n; i++) {
      const z = WG.z0 + i * WG.cell, s = i % 2 ? 1 : -1;
      cc.push(G.xf(G.cyl(1.8, 1.8, -1.5, 1.5, 16), M.chain(M.T(0, BEAM_Y + s * 6, z), M.Rz(0))));
    }
    gantry.add(part({ mesh: G.merge(...cc), color: '--m-copper', part: 'guide' }));
  }

  // Bending magnet: pole pieces either side of the orbit and the vacuum chamber
  {
    const [cz, cy] = BEND_C;
    const pole = G.cyl(BEND_R + 6, BEND_R + 6, 1.2, 6, 40);
    gantry.add(part({ mesh: G.xf(alongX(pole), M.T(0, cy, cz)), color: '--m-magnet', part: 'magnet' }));
    gantry.add(part({ mesh: G.xf(alongX(pole), M.chain(M.T(0, cy, cz), M.S(-1, 1, 1))), color: '--m-magnet', alpha: 0.35, part: 'magnet' }));
    gantry.add(part({ mesh: G.xf(alongX(G.pipe(BEND_R + 6, BEND_R + 9, -5.5, 5.5, 40)), M.T(0, cy, cz)), color: '--m-coil', part: 'magnet' }));
  }

  // Electron path: gun → waveguide → drift → 270° orbit → down to the target
  const ePath = [[0, BEAM_Y, -118]];
  ePath.push([0, BEAM_Y, BEND_C[0]]);
  for (let i = 1; i <= 54; i++) { const a = (i / 54) * 3 * H; ePath.push([0, BEND_C[1] - BEND_R * Math.cos(a), BEND_C[0] + BEND_R * Math.sin(a)]); }
  ePath.push([0, SAD, 0]);
  const eBeam = gantry.add(part({ mesh: G.tube(ePath, 0.35, 8), color: '--s2', glow: 0.55, part: 'magnet' }));
  const eLen = [0]; for (let i = 1; i < ePath.length; i++) eLen.push(eLen[i - 1] + Math.hypot(...ePath[i].map((c, k) => c - ePath[i - 1][k])));
  const at = (s) => {
    s = ((s % eLen.at(-1)) + eLen.at(-1)) % eLen.at(-1);
    let i = 1; while (eLen[i] < s) i++;
    const t = (s - eLen[i - 1]) / (eLen[i] - eLen[i - 1]), a = ePath[i - 1], b = ePath[i];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  const bunchMesh = sphere(0.9, 10);
  const bunches = Array.from({ length: 7 }, () => gantry.add(part({ mesh: bunchMesh, color: '--s2', glow: 0.9, part: 'guide' })));

  /* ---------------- Treatment head internals (gantry frame, along -Y) ---------------- */
  // Target (tungsten button on a copper backing)
  // It sits on a carriage that slides aside in electron mode.
  const targetCar = gantry.add(part({}));
  targetCar.add(part({ mesh: G.merge(G.cyl(1.2, 1.2, SAD - 0.15, SAD + 0.15, 20), G.cyl(2.2, 2.2, SAD + 0.15, SAD + 0.9, 20)), color: '--m-tungsten', part: 'target' }));
  targetCar.add(part({ mesh: G.box(10, 0.6, 3, 6, SAD + 0.6, 0), color: '--m-copper', part: 'target' }));
  // Primary collimator: tungsten block with a conical bore (half section)
  {
    const tn = Math.tan((15.5 * Math.PI) / 180), y0 = SAD - 1, y1 = SAD - 8;
    gantry.add(part({ mesh: half([[dist(y0) * tn, y0], [8, y0], [8, y1], [dist(y1) * tn, y1], [dist(y0) * tn, y0]]), color: '--m-tungsten', part: 'primary' }));
  }
  // Flattening filter: a turned cone whose thickness falls with radius
  // Flattening filter and electron scattering foil share a carousel that swaps them on the beam axis.
  const carousel = gantry.add(part({}));
  carousel.add(part({ mesh: G.cyl(1.6, 1.6, 87.9, 88.05, 24), matrix: M.T(9, 0, 0), color: '--m-steel', part: 'filter', name: 'scattering foil' }));
  carousel.add(part({ mesh: G.box(14, 0.5, 4, 4.5, 87.4, 0), color: '--m-shell-2', part: 'filter' }));
  const filterNode = carousel.add(part({ mesh: G.lathe([[0, 88 + 2.1], [0.35, 88 + 1.75], [0.9, 88 + 1.15], [1.6, 88 + 0.55], [2.4, 88.12], [3, 88.12], [3, 87.6], [0, 87.6]], 32), color: '--m-steel', part: 'filter' }));
  // Monitor chamber: two thin plates in a ring
  gantry.add(part({ mesh: G.merge(G.pipe(4.6, 5.4, 83.6, 85.4, 32), G.cyl(4.6, 4.6, 84.4, 84.6, 32)), color: '--m-chamber', part: 'chamber' }));
  gantry.add(part({ mesh: G.cyl(4.6, 4.6, 83.7, 85.3, 32), color: '--m-chamber', alpha: 0.25, part: 'chamber' }));
  // Field-light mirror (thin plate at 45°)
  gantry.add(part({ mesh: G.xf(G.box(9, 0.15, 9), M.chain(M.T(0, 79, 0), M.Rz(Math.PI / 4))), color: '--m-steel', alpha: 0.45, part: 'chamber', name: 'mirror' }));

  // Collimator assembly (rotates about the beam axis)
  const coll = gantry.add(part({}));
  shellLathe(coll, [[30, 61.5], [31, 58], [31, 46], [29, 43], [24, 42], [9, 42]], 1.5, 56, { part: 'mlc', clip: gantry });
  const jawsNode = coll.add(part({ color: '--m-tungsten', part: 'jaws' }));
  const mlcNode = coll.add(part({ color: '--m-tungsten', part: 'mlc' }));
  const fieldNode = coll.add(part({ color: '--s1', alpha: 0.26, glow: 0.45, part: 'iso' }));
  const lightNode = coll.add(part({ color: '--s1', alpha: 0.6, glow: 0.8, lit: false, part: 'iso' }));
  // Electron applicator: an open frame that trims the field a few centimetres above the skin
  const applicator = coll.add(part({ mesh: G.merge(G.box(0.6, 33, 15, -7.5, 26.5, 0), G.box(0.6, 33, 15, 7.5, 26.5, 0), G.box(15, 33, 0.6, 0, 26.5, -7.5), G.box(15, 33, 0.6, 0, 26.5, 7.5), G.box(30, 1.5, 30, 0, 42, 0)), color: '--m-shell-2', part: 'jaws', name: 'electron applicator', visible: false }));
  const beamColor = () => Lab.rgb(state.mode === 'e' ? '--s2' : '--s1').map((c) => c / 255);
  fieldNode.color = beamColor; lightNode.color = beamColor;

  // Imagers: MV panel opposite the source, kV tube and kV panel at 90°
  gantry.add(part({ mesh: G.box(43, 3, 43, 0, -50, 0), color: '--m-panel', part: 'epid' }));
  // kV tube (anode housing and port), kV flat panel, and their support arms
  gantry.add(part({ mesh: G.merge(alongX(G.cyl(7, 7, 106, 122, 24)), G.xf(G.cyl(5, 3, 0, 4, 20), M.chain(M.T(102, 0, 0), M.Rz(H)))), color: '--m-steel', part: 'kv' }));
  gantry.add(part({ mesh: G.box(2, 40, 40, -50.5, 0, 0), color: '--m-panel', part: 'kv' }));
  gantry.add(part({ mesh: G.merge(G.extrude(G.roundPoly(110, -4, 120, 4, [3, 3, 3, 3]), -150, -16), G.extrude(G.roundPoly(-56, -4, -48, 4, [3, 3, 3, 3]), -150, -24)), color: '--m-shell-2', part: 'kv' }));

  /* ---------------- Couch (rotates about the vertical axis through the isocentre) ---------------- */
  const couch = room.add(part({}));
  couch.add(part({ mesh: G.cyl(70, 70, FLOOR, FLOOR + 1, 64), color: '--m-shell-2', part: 'couch' }));
  couch.add(part({ mesh: G.box(53, 5, 200, 0, -20.5, 60), color: '--m-couch', part: 'couch' }));
  shellBox(couch, -20, FLOOR + 8, 20, -23, [4, 4, 6, 6], 85, 135, 1.5, null, { part: 'couch', clip: couch });
  couch.add(part({ mesh: G.box(70, 8, 90, 0, FLOOR + 4, 110), color: '--m-shell-2', part: 'couch' }));
  // Phantom patient: an elliptical water cylinder
  couch.add(part({ mesh: G.xf(alongZ(G.cyl(16, 16, -45, 45, 40)), M.chain(M.T(0, -6, 10), M.S(1, 0.75, 1))), color: '--m-phantom', alpha: 0.32, part: 'couch', name: 'phantom' }));

  /* ---------------- Variable geometry: jaws, MLC, beam ---------------- */
  // MLC leaf tips at the isocentre plane for each pair, [left, right].
  // Photon mode follows the field and MLC settings; electron mode opens the jaws to 20 cm and parks the leaves.
  const eff = () => (state.mode === 'e' ? { X: 10, Y: 10, shape: 'open' } : { X: state.fx / 2, Y: state.fy / 2, shape: state.shape });
  function aperture() {
    const { X, Y, shape } = eff(), park = -X - 0.5;
    return PAIRS.map(([z0, z1]) => {
      const zc = (z0 + z1) / 2;
      if (zc < -Y || zc > Y) return [park, park];
      let a, b;
      switch (shape) {
        case 'open': a = -X; b = X; break;
        case 'circle': { const R = Math.min(X, Y, 6); if (Math.abs(zc) >= R) return [park, park]; const h = Math.sqrt(R * R - zc * zc); a = -h; b = h; break; }
        case 'cshape': {
          // A horseshoe: outer radius 7, inner 3.5, opening toward +x. Each pair can only open one gap,
          // so it spans the whole horseshoe at that row (the MLC cannot follow the notch).
          const Ro = Math.min(7, X, Y), Ri = 3.5; if (Math.abs(zc) >= Ro) return [park, park];
          const ho = Math.sqrt(Ro * Ro - zc * zc);
          a = -ho; b = Math.abs(zc) < Ri ? -Math.sqrt(Ri * Ri - zc * zc) : ho; break;
        }
        case 'offaxis': { if (zc < -2 || zc > 3) return [park, park]; a = 1; b = Math.min(X, 6); break; }
      }
      a = Math.max(a, -X); b = Math.min(b, X);
      return b > a ? [a, b] : [park, park];
    });
  }
  function rebuild() {
    const { X, Y } = eff();
    // Jaws with faces on the diverging ray
    const jx = (e, s) => { const t = JAW_X.top, b = JAW_X.bot; const xi = e * dist(t) / SAD, xb = e * dist(b) / SAD; return G.prism([[xi, t], [xi + s * 14, t], [xb + s * 14, b], [xb, b]], -13, 13); };
    const swap = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1];
    const jy = (e, s) => { const t = JAW_Y.top, b = JAW_Y.bot; const zi = e * dist(t) / SAD, zb = e * dist(b) / SAD; return G.xf(G.prism([[zi, t], [zi + s * 14, t], [zb + s * 14, b], [zb, b]], -12, 12), swap); };
    jawsNode.setMesh(G.merge(jx(-X, -1), jx(X, 1), jy(-Y, -1), jy(Y, 1)));
    // MLC leaves
    const ap = aperture(), sM = dist((MLC.top + MLC.bot) / 2) / SAD, yc = (MLC.top + MLC.bot) / 2, hh = MLC.top - MLC.bot;
    const leaves = [];
    PAIRS.forEach(([z0, z1], i) => {
      const [a, b] = ap[i], d = (z1 - z0) * sM - 0.04, zc = ((z0 + z1) / 2) * sM;
      leaves.push(G.box(16, hh, d, a * sM - 8, yc, zc), G.box(16, hh, d, b * sM + 8, yc, zc));
    });
    mlcNode.setMesh(G.merge(...leaves));
    // Beam: one thin pyramid per open leaf pair, from the source to 40 cm past the isocentre
    const src = [0, SAD, 0], faces = G.lines([]); faces.lines = false;
    const light = { p: [], n: [] };
    const tri = (m, a, b, c) => { m.p.push(...a, ...b, ...c); m.n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); };
    if (state.mode === 'e') {
      // 10 x 10 cm electron field from the scattering foil, stopping a few centimetres into the phantom
      const far = (SAD - 2) / SAD, P = (x, z) => [x * far, 2, z * far], h = 5;
      const A = P(-h, -h), B = P(h, -h), C = P(h, h), D = P(-h, h);
      tri(faces, src, A, B); tri(faces, src, B, C); tri(faces, src, C, D); tri(faces, src, D, A);
      tri(light, [-h, 0.05, -h], [h, 0.05, -h], [h, 0.05, h]); tri(light, [-h, 0.05, -h], [h, 0.05, h], [-h, 0.05, h]);
      fieldNode.setMesh(faces); lightNode.setMesh(light);
      out.area.textContent = '100 cm²'; v.request(); return;
    }
    const far = 1.4;
    ap.forEach(([a, b], i) => {
      if (b <= a) return;
      let [z0, z1] = PAIRS[i]; z0 = Math.max(z0, -Y); z1 = Math.min(z1, Y); if (z1 <= z0) return;
      const P = (x, z) => [x * far, SAD - SAD * far, z * far];
      const A = P(a, z0), B = P(b, z0), C = P(b, z1), D = P(a, z1);
      tri(faces, src, A, D); tri(faces, src, B, C);
      const prev = ap[i - 1], next = ap[i + 1];
      if (!prev || prev[1] <= prev[0] || z0 === -Y) tri(faces, src, A, B);
      if (!next || next[1] <= next[0] || z1 === Y) tri(faces, src, D, C);
      const Q = (x, z) => [x, 0.05, z];
      tri(light, Q(a, z0), Q(b, z0), Q(b, z1)); tri(light, Q(a, z0), Q(b, z1), Q(a, z1));
    });
    fieldNode.setMesh(faces.p.length ? faces : null);
    lightNode.setMesh(light.p.length ? light : null);
    // readouts
    let area = 0; ap.forEach(([a, b], i) => { if (b > a) { const [z0, z1] = PAIRS[i]; area += (b - a) * (Math.min(z1, Y) - Math.max(z0, -Y)); } });
    out.area.textContent = area.toFixed(0) + ' cm²';
    v.request();
  }

  function pose() {
    gantry.matrix = M.Rz((-state.gantry * Math.PI) / 180);
    coll.matrix = M.Ry((state.coll * Math.PI) / 180);
    couch.matrix = M.Ry((state.couch * Math.PI) / 180);
    v.request();
  }
  // Covers: on (closed shells), cut (sliced open by the section plane), ghost (see-through), off.
  function applyCovers() {
    const c = state.covers, a = c === 'ghost' ? 0.18 : 1;
    covers.forEach(({ node, inner }) => {
      node.visible = c !== 'off'; node.alpha = a;
      if (inner) inner.visible = c === 'cut';
    });
    v.cut.on = c === 'cut';
    v.cut.x = 70 - 0.8 * state.cut;
    cutCtl.hidden = c !== 'cut';
    v.request();
  }
  function applyBeam() {
    [fieldNode, lightNode, eBeam, ...bunches].forEach((n) => (n.visible = state.beam));
    v.request(); loop();
  }

  /* ---------------- Parts, steps and hotspots ---------------- */
  // Anchor points for each part, in the frame of the node that carries it.
  const ANCHOR = {
    rf: [room, [38, 52, -195]], guide: [gantry, [0, BEAM_Y + 10, -55]],
    magnet: [gantry, [0, BEND_C[1] + BEND_R + 4, BEND_C[0]]], target: [gantry, [0, SAD + 2, 0]], filter: [gantry, [3, 89, 0]],
    chamber: [gantry, [5.4, 84.5, 0]], jaws: [coll, [0, JAW_Y.top + 2, 14]], iso: [room, [0, 0, 0]],
  };
  const HOME = { target: [10, 30, -50], distance: 560, yaw: 0.85, pitch: 0.28 };
  // The tour follows the beam. Each step highlights some parts and flies to one of them.
  const STEPS = [
    { parts: null },
    { parts: ['rf', 'modulator'], at: 'rf', dist: 330, yaw: 0.9, pitch: 0.2 },
    { parts: ['gun', 'guide'], at: 'guide', dist: 200, yaw: 1.25, pitch: 0.22 },
    { parts: ['magnet'], at: 'magnet', dist: 110, yaw: -1.5, pitch: 0.1 },
    { parts: ['target'], at: 'target', dist: 45, yaw: 0.9, pitch: 0.25 },
    { parts: ['filter'], at: 'filter', dist: 45, yaw: 0.9, pitch: 0.3 },
    { parts: ['chamber'], at: 'chamber', dist: 48, yaw: 0.9, pitch: 0.35 },
    { parts: ['primary', 'jaws', 'mlc'], at: 'jaws', dist: 170, yaw: 0.7, pitch: -0.12 },
    { parts: ['iso', 'couch', 'epid', 'kv'], at: 'iso', dist: 360, yaw: 0.6, pitch: 0.3 },
  ];
  const titles = Lab.$$('[data-step-title]').map((e) => e.textContent);
  const dots = Lab.$('.hotspots', root);
  STEPS.forEach((st, i) => {
    if (!st.at) return;
    st.btn = Lab.el('button', { type: 'button', class: 'hotspot', 'aria-label': `${i}. ${titles[i] || st.at}`, title: titles[i] || '' }, String(i));
    st.btn.addEventListener('click', () => go(i));
    dots.appendChild(st.btn);
  });
  const world = (id) => { const [n, p] = ANCHOR[id]; return M.apply(n.world || M.id(), p).slice(0, 3); };
  let current = 0;
  function go(i, quiet) {
    current = i; const st = STEPS[i];
    v.setHighlight(st.parts);
    STEPS.forEach((s2, j) => s2.btn && s2.btn.classList.toggle('on', j === i));
    if (st.at) v.fly({ target: world(st.at), distance: st.dist, yaw: st.yaw, pitch: st.pitch });
    else v.fly(Object.assign({}, HOME, { target: HOME.target.slice() }));
    if (!quiet) root.dispatchEvent(new CustomEvent('linac:step', { detail: i }));
  }
  v.onFrame(() => {
    STEPS.forEach((st) => {
      if (!st.btn) return;
      const s2 = v.project(world(st.at));
      if (!s2 || s2[2] > 1) { st.btn.hidden = true; return; }
      st.btn.hidden = false; st.btn.style.transform = `translate(${s2[0]}px, ${s2[1]}px) translate(-50%, -50%)`;
    });
  });
  window.LinacModel = { go, steps: STEPS.length, get step() { return current; }, setShift(x, y) { v.cam.shift = [x, y]; v.request(); } };

  /* ---------------- Controls ---------------- */
  const out = { area: Lab.$('#m-area', root) };
  const deg = (x) => x.toFixed(0) + '°';
  Lab.slider(Lab.$('#m-gantry', root), deg, (x) => { state.gantry = x; pose(); });
  Lab.slider(Lab.$('#m-coll', root), deg, (x) => { state.coll = x; pose(); });
  Lab.slider(Lab.$('#m-couch', root), deg, (x) => { state.couch = x; pose(); });
  Lab.slider(Lab.$('#m-fx', root), (x) => x.toFixed(0) + ' cm', (x) => { state.fx = x; rebuild(); });
  Lab.slider(Lab.$('#m-fy', root), (x) => x.toFixed(0) + ' cm', (x) => { state.fy = x; rebuild(); });
  const chipGroup = (attr, key, fn) => {
    const bs = Lab.$$(`[${attr}]`, root);
    bs.forEach((b) => b.addEventListener('click', () => { bs.forEach((c) => c.setAttribute('aria-pressed', c === b)); state[key] = b.getAttribute(attr); fn(); }));
  };
  chipGroup('data-shape', 'shape', rebuild);
  chipGroup('data-covers', 'covers', applyCovers);
  const cutCtl = Lab.$('#m-cut', root).closest('.ctl');
  Lab.slider(Lab.$('#m-cut', root), (x) => x.toFixed(0) + '%', (x) => { state.cut = x; applyCovers(); });
  chipGroup('data-mode', 'mode', setMode);
  // Electron mode: slide the target aside, turn the carousel to the foil, fit the applicator.
  let modeAnim = 0;
  function placeCarriages() {
    targetCar.matrix = M.T(9 * state.k, 0, 0);
    carousel.matrix = M.T(-9 * state.k, 0, 0);
    applicator.visible = state.k > 0.98;
    v.request();
  }
  function setMode() {
    rebuild();
    const goal = state.mode === 'e' ? 1 : 0;
    cancelAnimationFrame(modeAnim);
    if (Lab.reducedMotion) { state.k = goal; placeCarriages(); return; }
    const k0 = state.k, t0 = performance.now();
    const step = (now) => { const t = Math.min(1, (now - t0) / 700); state.k = k0 + (goal - k0) * t * t * (3 - 2 * t); placeCarriages(); if (t < 1) modeAnim = requestAnimationFrame(step); };
    modeAnim = requestAnimationFrame(step);
  }
  const beamBtn = Lab.$('#m-beam', root);
  beamBtn.addEventListener('click', () => { state.beam = !state.beam; beamBtn.setAttribute('aria-pressed', state.beam); applyBeam(); });
  Lab.$('#m-reset', root).addEventListener('click', () => go(0));
  const arcBtn = Lab.$('#m-arc', root), gIn = Lab.$('#m-gantry', root);
  let arc = 0;
  arcBtn.addEventListener('click', () => {
    if (arc) { cancelAnimationFrame(arc); arc = 0; arcBtn.setAttribute('aria-pressed', 'false'); return; }
    if (Lab.reducedMotion) { gIn.value = 180; gIn.dispatchEvent(new Event('input')); return; }
    arcBtn.setAttribute('aria-pressed', 'true');
    let g = parseFloat(gIn.value), last = performance.now();
    const step = (now) => {
      g += (now - last) * 0.06; last = now; if (g > 180) g -= 360;
      gIn.value = g; gIn.dispatchEvent(new Event('input'));
      arc = requestAnimationFrame(step);
    };
    arc = requestAnimationFrame(step);
  });

  /* ---------------- Electron bunches ---------------- */
  let visible = false, anim = 0;
  function placeBunches(t) {
    const L = eLen.at(-1);
    bunches.forEach((n, i) => { const p = at(t * 60 + (i / bunches.length) * L); n.matrix = M.T(p[0], p[1], p[2]); });
  }
  function loop() {
    if (anim || !visible || !state.beam || Lab.reducedMotion) { if (Lab.reducedMotion) { placeBunches(0); v.request(); } return; }
    const step = (now) => { placeBunches(now / 1000); v.request(); anim = visible && state.beam ? requestAnimationFrame(step) : 0; };
    anim = requestAnimationFrame(step);
  }
  Lab.whenVisible(canvas, () => { visible = true; loop(); }, () => { visible = false; });

  pose(); rebuild(); applyCovers(); applyBeam(); placeBunches(0); placeCarriages(); go(0, true);
})();
