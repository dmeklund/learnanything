/* Shared data and SVG helpers for Volume XVI. Every number here is cited in the page's source list. */
window.YU = (function () {
  const UNITS = ['Slovenia', 'Croatia', 'Vojvodina', 'Serbia', 'Montenegro', 'Bosnia', 'Macedonia', 'Kosovo'];

  /* Index of per-capita output, by federal unit. */
  const INCOME_YEARS = [1953, 1955, 1960, 1965, 1970, 1975, 1980, 1985, 1989];
  const INCOME = {
    Slovenia: [161.1, 174.9, 180.4, 183.2, 193.7, 205.3, 200.5, 203.1, 199.0],
    Croatia: [115.4, 122.5, 119.2, 120.3, 123.6, 123.1, 125.6, 125.3, 125.6],
    Vojvodina: [99.4, 93.6, 107.9, 112.5, 107.4, 115.1, 113.5, 117.8, 119.0],
    Serbia: [96.8, 90.8, 96.4, 96.3, 96.5, 96.7, 98.7, 99.2, 103.1],
    Montenegro: [74.8, 77.2, 64.5, 76.3, 77.2, 69.1, 79.6, 78.0, 73.5],
    Bosnia: [85.7, 83.3, 76.0, 71.7, 67.6, 65.8, 65.6, 68.7, 67.9],
    Macedonia: [68.0, 68.4, 63.9, 66.6, 70.0, 68.0, 66.3, 64.2, 65.7],
    Kosovo: [45.8, 42.5, 37.4, 36.5, 34.1, 33.4, 28.6, 27.7, 25.6],
  };

  /* 1991 census population. */
  const POP91 = { Slovenia: 1962606, Croatia: 4784265, Vojvodina: 2012605, Serbia: 5824126, Montenegro: 615276, Bosnia: 4364574, Macedonia: 2033964, Kosovo: 1954744 };

  /* 1981 census: where each nation lived. "Serbia" here includes Vojvodina and excludes Kosovo,
     because the published series separates them that way. National totals are the census totals;
     anything the unit tables do not assign shows as "Unassigned". */
  const NATIONS = {
    Serbs: { total: 8140507, home: 'Serbia', at: { Serbia: 5972661, Kosovo: 209498, Bosnia: 1320644, Croatia: 531502, Slovenia: 41695, Macedonia: 44613, Montenegro: 19407 } },
    Croats: { total: 4428043, home: 'Croatia', at: { Croatia: 3454661, Bosnia: 758136, Serbia: 140650, Slovenia: 53882, Kosovo: 8718, Montenegro: 6904, Macedonia: 3349 } },
    Muslims: { total: 1999890, home: 'Bosnia', at: { Bosnia: 1629924, Serbia: 156604, Montenegro: 78080, Kosovo: 58562, Macedonia: 39555, Croatia: 23740, Slovenia: 13339 } },
    Slovenes: { total: 1753571, home: 'Slovenia', at: { Slovenia: 1668623, Croatia: 25136 } },
    Albanians: { total: 1730878, home: 'Kosovo', at: { Kosovo: 1226736, Macedonia: 377726, Serbia: 76296, Montenegro: 37735, Croatia: 6006, Bosnia: 4396, Slovenia: 1933 } },
    Macedonians: { total: 1341598, home: 'Macedonia', at: { Macedonia: 1281195, Serbia: 48986, Croatia: 5362, Slovenia: 3227, Kosovo: 1048, Montenegro: 875 } },
    Montenegrins: { total: 579043, home: 'Montenegro', at: { Montenegro: 400488, Serbia: 120438, Kosovo: 27028, Bosnia: 14114, Croatia: 9818, Macedonia: 3940, Slovenia: 3175 } },
  };

  const fmtN = (v) => Math.round(v).toLocaleString('en-US');

  /* Set up an SVG sized to its container; viewBox width equals rendered width. */
  function frame(svg, h) {
    const w = Math.max(280, svg.parentElement.clientWidth || 640);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('height', h);
    svg.innerHTML = '';
    return w;
  }
  function text(svg, x, y, s, o = {}) {
    const e = Lab.svg('text', { x, y, 'text-anchor': o.anchor || 'start', 'font-size': o.size || 11, fill: o.fill || Lab.css('--ink-2') }, svg);
    if (o.weight) e.setAttribute('font-weight', o.weight);
    e.textContent = s;
    return e;
  }
  function line(svg, x1, y1, x2, y2, stroke, width = 1, dash) {
    const e = Lab.svg('line', { x1, y1, x2, y2, stroke, 'stroke-width': width }, svg);
    if (dash) e.setAttribute('stroke-dasharray', dash);
    return e;
  }
  /* Attach a hover tooltip to a mark. */
  function hover(mark, tip, x, y, html) {
    mark.style.cursor = 'default';
    mark.addEventListener('mouseenter', () => tip.show(x, y, html, y + 16));
    mark.addEventListener('mouseleave', () => tip.hide());
    mark.addEventListener('click', () => tip.show(x, y, html, y + 16));
  }
  return { UNITS, INCOME_YEARS, INCOME, POP91, NATIONS, fmtN, frame, text, line, hover };
})();
