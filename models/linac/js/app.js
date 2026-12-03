/* The model page as an app: step rail, step cards, machine panel, sources dialog. */
(function () {
  const root = Lab.$('#fig-model');
  if (!root) return;
  const stepBtns = Lab.$$('[data-step]', root), cards = Lab.$$('[data-card]', root);
  const N = cards.length;
  let cur = 0;

  function show(i, fromModel) {
    cur = Math.max(0, Math.min(N - 1, i));
    cards.forEach((c) => (c.hidden = +c.dataset.card !== cur));
    stepBtns.forEach((b) => (+b.dataset.step === cur ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    if (!fromModel && window.LinacModel) LinacModel.go(cur, true);
    if (typeof frame === 'function') frame();
  }
  stepBtns.forEach((b) => b.addEventListener('click', () => show(+b.dataset.step)));
  root.addEventListener('linac:step', (e) => show(e.detail, true));
  Lab.$$('[data-next]', root).forEach((b) => b.addEventListener('click', () => show(cur + 1)));
  Lab.$$('[data-prev]', root).forEach((b) => b.addEventListener('click', () => show(cur - 1)));
  Lab.$$('[data-first]', root).forEach((b) => b.addEventListener('click', () => show(0)));

  // Arrow keys step through the tour unless a control has focus.
  addEventListener('keydown', (e) => {
    const t = e.target;
    if (t.closest && (t.closest('input, select, textarea, dialog') || t.tagName === 'CANVAS')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { show(cur + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { show(cur - 1); e.preventDefault(); }
  });

  // Machine panel collapses; on phones it starts closed so the model has room.
  const machine = Lab.$('.machine', root), toggle = Lab.$('.toggle', machine);
  const setOpen = (open) => { machine.dataset.open = open; toggle.setAttribute('aria-expanded', open); };
  toggle.addEventListener('click', () => setOpen(machine.dataset.open !== 'true'));
  if (innerWidth <= 860) setOpen(false);

  const dlg = Lab.$('#sources');
  Lab.$('#open-sources').addEventListener('click', () => dlg.showModal());

  // Centre the model in the space the panels leave free.
  const stage = Lab.$('.stage', root), steps = Lab.$('.steps', root);
  function frame() {
    if (!window.LinacModel) return;
    const S = stage.getBoundingClientRect(), card = cards[cur].getBoundingClientRect(), st = steps.getBoundingClientRect();
    if (innerWidth > 860) {
      const left = st.right, right = card.left;
      LinacModel.setShift((left + right) / 2 - (S.left + S.width / 2), 0);
    } else {
      const m = machine.getBoundingClientRect();
      const top = machine.dataset.open === 'true' ? m.bottom : st.bottom, bottom = card.top;
      LinacModel.setShift(0, (top + bottom) / 2 - (S.top + S.height / 2));
    }
  }
  new ResizeObserver(frame).observe(stage);
  cards.forEach((c) => new ResizeObserver(frame).observe(c));
  new ResizeObserver(frame).observe(machine);

  show(0, true);
  frame();
})();
