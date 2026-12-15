# AGENTS.md

Guidance for coding agents working in this repository. Read README.md first for the layout.

## What this project is

David Eklund's personal website, deklund.com, with three sections: a personal knowledge base of encyclopedic, interactive notes (modules, one volume per subject) on topics he is interested in (`knowledge/`), Models for detailed 3D models of equipment (`models/`), and About (`about/`). The home page is `index.html`. Top-level pages share a masthead with a `.sitenav`; set `aria-current="page"` on the current section. Homepage copy is in his first-person voice; don't invent biographical details or links. Each module is one long page with chapters, written-out math, and hand-built interactive figures. Quality bar: accurate, primary-sourced content and figures that teach a real mechanism. Do not add filler or decorative interactives.

The site deploys to Cloudflare (Workers static assets, configured in `wrangler.jsonc`) from `dist/`, built by `tools/build_site.sh`, which copies an explicit list of public files. A new top-level page or folder must be added to that list or it will not be published. Keep notes and agent files out of the list. A volume can be marked as a draft by adding `draft` to its link's class in `knowledge/index.html` (`<a class="volume draft" href="../modules/<slug>/index.html">`) plus a `<span class="draft-note">Being drafted · not yet available</span>` after its `.sub`. Locally it opens as normal; the build leaves its module out of `dist/` and strips the link's `href`, so production lists the subject without making it reachable. Remove both to publish it. Don't link to a draft module from other pages.

## Hard constraints

- **No build step, no frameworks, no npm.** Plain HTML, CSS, and classic `<script>` files (not ES modules), so pages open from `file://` and publish as Artifacts unchanged.
- **External resources** are limited to Google Fonts and MathJax 3.2.2 from `cdn.jsdelivr.net`. Do not add other CDNs, remote images, or runtime `fetch` calls; the Artifact sandbox blocks them silently. Embed any data in the JS.
- **Math goes inline in HTML** as `\( … \)` and `\[ … \]`, rendered by MathJax (SVG output). The browser parses the HTML first, so **never write a raw `<` or `>` inside math.** Use `\lt` and `\gt` (for example `x_{\lt t}`); `x_{<t}` gets read as an HTML tag and the equation breaks. In prose outside math, use `&lt;` / `&gt;`.
- Do not put attributes or classes on `<body>`. The Artifact build strips the body tag, so anything on it is lost.

## Adding a module

1. Create `modules/<slug>/index.html` by copying the structure of `modules/ai-evolution/index.html`: masthead (brand links to `../../index.html`, and the `a.where` label, the module's subject, links to `../../knowledge/index.html`), `.module` grid with an empty `<nav class="rail"><ol></ol></nav>`, `<main class="content">`, a `.hero`, then `<section class="chapter">` elements.
2. Give each chapter an `id`, a `data-year` (or a short label such as `Pro` or `Ref`), and a `data-short` title. `Lab.rail()` builds the sidebar navigation from these attributes, so don't hand-write rail links.
3. Put figure scripts in `modules/<slug>/js/`, grouped by chapter range. Load `../../assets/js/lab.js` first, then your scripts, then call `Lab.rail()` at the end of the page.
4. Add a `.volume` link to the right category section (Math, Physics, Biology, Medtech, History, or Policy; add a new category when none fits) of `knowledge/index.html` (links are `../modules/<slug>/index.html`), with the title in `h2` and a short subject line in `.sub`. Volumes are not numbered: no `.no` badge, no `Vol. N` in the module's `a.where`, hero `.label`, or footer.
5. Add the volume to the home page interests graph in `assets/js/interests.js`: an entry in `TOPICS` (id = slug, its category, title, subject line, and a glyph drawn in a 20 x 20 box centred on the origin), plus any `LINKS` to volumes whose subjects it genuinely meets. A draft volume gets `draft: true`. Volume nodes link to `modules/<slug>/index.html` and category hubs to `knowledge/index.html#<category>`; a `draft: true` node links to its category instead, so drafts stay unreachable. Category hubs carry glyphs too, in `CATS`.
6. Update the module table in README.md, mark the topic `[x]` in TODO.md, and remove it from the "Next up" list at the bottom of `knowledge/index.html` (that list mirrors the unchecked TODO items). Update the volume count and "Most recent" line on the home page card, the counts in the interests graph heading, and the count on the About page.

## Adding a model

Models are different from modules. A model page is a single full-screen app built around the 3D model: no long prose and no page scrolling (`html, body { overflow: hidden }`). Explanation lives in small interactive pieces, not paragraphs. See `models/linac/` for the pattern:

- A fixed app bar (brand, `a.where` linking to `../index.html`, title, a Sources button that opens a `<dialog>` with the sources and a note on what is approximate).
- The WebGL stage fills the rest of the screen. Build it with `assets/js/view3d.js` (load it after `lab.js`): mesh primitives (`box`, `cyl`, `pipe`, `lathe`, `tube`, `prism`, `lines`), a scene graph of nodes with a `part` id for highlighting (one id or several), an orbit camera, `cam.shift` to centre the subject in the space the panels leave free, and section cutting: give a node `clip: frameNode` and set `v.cut.on` / `v.cut.x`, and the shader discards everything past the plane x = cut.x in that frame (on whichever side faces the camera) and paints the cut edge. Build covers as thin double-skinned shells so a cut shows a wall: `G.lathe` for turned parts, `G.roundPoly` + `G.extrude` for boxes, and `G.slab` for any side profile (concave allowed; shape it with `G.fillet`, inset the inner skin with `G.offset`), which rounds its edges and can split chosen edges off as a trim band, and offer On / Cutaway / Ghost / Off covers with a cut-depth slider. Color meshes with CSS tokens only; give each model `--m-*` material tokens in its `<style>` block, in all three light/dark blocks. Fall back to a message when WebGL is unavailable.
- A numbered step rail that follows how the instrument works. Each step flies the camera to its part, highlights it, and opens a floating card: a title, one or two sentences, at most one line of math, a live widget that computes the real mechanism, and a one-line note on anything illustrative. Numbered hotspots in the 3D view open the same steps.
- A collapsible machine panel for operating the instrument (rotations, modes, settings).
- On phones the rail becomes a strip, the card a bottom sheet, and the machine panel starts collapsed.

Widgets in hidden cards must skip drawing until shown (check `root.offsetParent`) and redraw on resize. List the model on `models/index.html` (numbered 1, 2, …), mark it `[x]` under Models in TODO.md and remove it from that page's Next up list, update the home page Models card, and add it to the README's Models table.

## Writing a figure

Markup pattern:

```html
<figure class="bench" id="fig-something">
  <div class="bench-head"><span class="fig">Fig. 3.1</span><span class="label">Interactive</span><h4>Title</h4></div>
  <!-- .stage (responsive columns), .controls with .ctl blocks, canvas.plot or svg.plot, .readouts -->
  <figcaption class="caption">What to try, and what to notice.</figcaption>
</figure>
```

Script pattern: one IIFE per figure that looks up its root by id and returns early if it's missing.

```js
(function () {
  const root = Lab.$('#fig-something');
  if (!root) return;
  function draw() { /* read colors with Lab.palette() / Lab.rgb('--s1') at draw time */ }
  Lab.slider(Lab.$('#some-input', root), Lab.fmt.fixed(2), (v) => { /* update state */ draw(); });
  draw();
  Lab.onTheme(draw);            // redraw when light/dark changes
  Lab.onResize(canvas, draw);   // for canvases
})();
```

Rules:

- **Read colors from CSS tokens at draw time** (`Lab.palette()`, `Lab.rgb()`), never hard-coded hex values, and always register `Lab.onTheme(draw)`. Canvas and SVG output must be correct in both themes.
- `Lab.slider` calls its callback immediately on bind. Do not reference `const`/`let` variables declared later in the IIFE from that callback (temporal dead zone); bind sliders after everything they touch is defined, or guard with a `ready` flag.
- Use `Lab.canvas(cv)` for DPR-correct sizing. Animation loops must pause offscreen (`Lab.whenVisible`) and respect `Lab.reducedMotion`. With reduced motion, compute the end state and draw it once.
- Every figure must look complete on page load, with no blank canvas waiting for a click.
- Give every form control a stable `id` and a `<label for>`.
- Use seeded randomness (`Lab.rng(seed)`) for datasets so figures look the same on every load.
- If a figure uses illustrative rather than real data, say so in its caption.
- `site.css` sets `svg text { font-family: var(--f-mono) }`, which overrides a `font-family` attribute. To use another face in SVG, set it with an inline `style`.
- Size SVG diagrams to their container (viewBox width = rendered pixel width, redraw with `Lab.onResize`) and switch to a narrower layout on phones, rather than giving them a `min-width` and a horizontal scrollbar. Measure text before drawing it into boxes, and use numbered markers with a key instead of free-floating edge labels when lines can cross.

## Charts

- Series colors in fixed order: `--s1` (cobalt), `--s2` (amber), `--s3` (magenta). These passed a color-vision-deficiency check in both themes; add a new hue only after re-validating.
- Use one y-axis per chart (no dual axes), gridlines in `--grid`, and text in ink tokens, never in a series color.
- Every SVG chart gets hover tooltips via `Lab.tip(wrap)` inside a `.chart-wrap`. `tip.show(x, y, html, yBelow)` keeps the tooltip inside the wrap: it slides sideways at the edges and flips below the mark (to `yBelow`) when there is no room above. Don't put a tooltip wrap inside an `overflow` container, which clips it.
- Label only key points directly (first, last, or notable); put the rest in tooltips.

## Design system

All tokens live at the top of `assets/css/site.css`: light palette on `:root`, with dark overrides in both `@media (prefers-color-scheme: dark)` (guarded by `:not([data-theme="light"])`) and `[data-theme="dark"]`. Style components through tokens only, and define any new token in all three places. A module may give itself its own identity by overriding tokens (colors, `--f-display`, `--f-body`, `--rail`) in a `<style>` block on its page, after the `site.css` link; follow the same three-block light/dark pattern and validate any new chart palette. See `modules/lihtc/index.html`. A dark-first module (light as the alternate) must also restate its dark tokens inside `@media (prefers-color-scheme: dark) :root:not([data-theme="light"])` and `:root[data-theme="dark"]`, because site.css's own dark blocks outrank a bare `:root`; see `modules/hcs-imaging/index.html`. Reuse the existing components (`.bench`, `.ctl`, `.readouts`, `.chip`, `.defn`, `.events`, `.glossary`, `.sources`) before writing new CSS. Keep running prose inside `.prose` (66ch measure).

### Own-words passages

`.own-words` marks a passage that David wrote entirely himself, with no AI drafting or editing. Agents must never write, rewrite, or copyedit text inside an `.own-words` block, and must never wrap their own text in one; only add the markup around text David supplies verbatim and says is his. It sits in the `.prose` flow like a paragraph:

```html
<div class="own-words">
  <p>Text in David's own words.</p>
  <p class="sig">DE</p>          <!-- optional signature -->
</div>
```

The label defaults to "In my own words"; override it with `data-label="…"`.

## Writing style

- Plain, direct sentences in active voice. Avoid em-dash asides, "not X, but Y" constructions, and stock phrases.
- Introduce each idea historically (who, when, what problem), then give the math, then the figure, then the consequences.
- Every factual claim should be traceable to the module's sources list. When a number is uncertain or disputed, say so rather than rounding it into certainty.

## Verifying changes

- Syntax-check scripts: `for f in assets/js/lab.js modules/*/js/*.js; do node --check "$f"; done`
- Render headless and look for console errors (macOS). Headless Chrome will not lay out narrower than 500px, so a 400px screenshot looks clipped even when the page fits; check `document.documentElement.scrollWidth` instead:
  ```sh
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --window-size=1400,5000 \
    --virtual-time-budget=8000 --enable-logging=stderr --v=0 --screenshot=/tmp/shot.png \
    "file://$PWD/modules/ai-evolution/index.html" 2>&1 | grep -i console
  ```
- After changing a published module, rebuild with `tools/build_artifact.py` and republish to the same Artifact URL (listed in README.md).
