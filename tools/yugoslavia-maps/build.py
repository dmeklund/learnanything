"""Build modules/yugoslavia/js/maps-data.js from the data fetch.py downloaded.
Usage: python build.py DATA_DIR modules/yugoslavia/js/maps-data.js
Prints, for each map date, land inside the Yugoslav outline that no source polygon covers;
those patches are drawn hatched as "Missing from source data"."""
import json, sys, math, pathlib, hashlib, shapely
from shapely.geometry import LineString, box, Polygon, MultiPolygon
from shapely.ops import polygonize, unary_union, linemerge

D = pathlib.Path(sys.argv[1]) / 'ohm'
OUT = pathlib.Path(sys.argv[2])
W0, E0, S0, N0 = 13.2, 23.4, 40.6, 47.0
KX = math.cos(math.radians(43.8))
SCALE = 1000 / ((E0 - W0) * KX)
H = round((N0 - S0) * SCALE)
TOL = 1.0          # simplification tolerance in output units (1 unit ~ 0.8 km)
MINAREA = 40       # drop colored slivers smaller than this (~30 km^2)
BBOX = box(W0, S0, E0, N0)

tags = {e['id']: e['tags'] for e in json.load(open(D / 'tags.json'))['elements']}


def valid(t, d):
    s, e = t.get('start_date', ''), t.get('end_date', '')
    if len(e) == 4: e += '-12-31'
    elif len(e) == 7: e += '-31'
    return s and s <= d and (not e or e > d)


_cache = {}
def geom(rid):
    if rid in _cache:
        return _cache[rid]
    el = json.load(open(D / f'geom_{rid}.json'))
    outer, inner = [], []
    for m in el.get('members', []):
        if m['type'] != 'way' or 'geometry' not in m:
            continue
        pts = [(p['lon'], p['lat']) for p in m['geometry'] if p]
        if len(pts) < 2:
            continue
        (inner if m.get('role') == 'inner' else outer).append(LineString(pts))
    o = unary_union(list(polygonize(unary_union(outer))))
    if inner:
        o = o.difference(unary_union(list(polygonize(unary_union(inner)))))
    import shapely
    g = P(shapely.set_precision(shapely.make_valid(o.buffer(0)).intersection(BBOX), 1e-6))
    _cache[rid] = g
    return g


def P(g):
    """Polygonal part only, as one (Multi)Polygon."""
    import shapely
    g = shapely.make_valid(g)
    ps = polys(g)
    return unary_union(ps) if ps else Polygon()


def proj(g):
    from shapely import affinity
    g = affinity.translate(g, -W0, -N0)
    return affinity.scale(g, KX * SCALE, -SCALE, origin=(0, 0))


def polys(g):
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]


def path(g):
    g = g.simplify(TOL, preserve_topology=True)
    out = []
    for p in polys(g):
        if p.area < 4:
            continue
        for ring in [p.exterior] + list(p.interiors):
            c = [(round(x), round(y)) for x, y in ring.coords]
            dd = []
            px, py = c[0]
            dd.append(f'M{px} {py}')
            for x, y in c[1:-1]:
                if (x, y) == (px, py):
                    continue
                dd.append(f'l{x - px} {y - py}')
                px, py = x, y
            dd.append('z')
            out.append(''.join(dd))
    return ''.join(out)


def label_pt(g):
    ps = polys(g)
    if not ps:
        return None
    big = max(ps, key=lambda p: p.area)
    pt = big.representative_point()
    return [round(pt.x), round(pt.y), round(big.area)]


SHORT = {
    'Kingdom of Serbia': 'Serbia', 'Kingdom of Montenegro': 'Montenegro', 'Austria-Hungary': 'Austria-Hungary',
    'Tsardom of Bulgaria': 'Bulgaria', 'Principality of Albania': 'Albania', 'Kingdom of Greece': 'Greece',
    'Kingdom of Romania': 'Romania', 'Kingdom of Serbs, Croats and Slovenes': 'Kingdom SCS',
    'Kingdom of Yugoslavia': 'Yugoslavia', 'Independent State of Croatia': 'NDH',
    'Territory of the Military Commander in Serbia': 'German-occupied Serbia', 'Governorate of Montenegro': 'Italian Montenegro',
    'Italian protectorate of Albania': 'Italian Albania', 'German occupation of Albania': 'German-occupied Albania',
    'Kingdom of Hungary': 'Hungary', 'German Reich': 'Germany', 'Italy': 'Italy', 'Free State of Fiume': 'Fiume',
    'Free Territory of Trieste': 'Trieste FT', 'FPR of Yugoslavia': 'Yugoslavia', 'SFR of Yugoslavia': 'Yugoslavia',
    'Yugoslavia': 'Yugoslavia', 'FYR Macedonia': 'Macedonia', 'Bosnia and Herzegovina': 'Bosnia', 'Serbia and Montenegro': 'Serbia & Mont.',
    'Operational Zone of the Adriatic Littoral': 'German OZAK', 'German occupation of Italy': 'German Adriatic zone', 'German-occupied Montenegro': 'German-occupied Montenegro',
}

STOPS = [
    ('1913', '1913-09-01', 'After the Balkan Wars. Serbia and Montenegro have taken Kosovo, the Sandžak and Vardar Macedonia; Austria-Hungary holds Slovenia, Croatia, Dalmatia, Vojvodina and Bosnia.'),
    ('1921', '1921-06-01', 'The Kingdom of Serbs, Croats and Slovenes after the peace treaties. Italy holds Istria and Zadar; Fiume is a free state.'),
    ('1931', '1931-01-01', 'The Kingdom of Yugoslavia, renamed in 1929. Rijeka (Fiume) is now Italian.'),
    ('1941', '1942-06-01', 'The Axis partition, as it stood in 1942. The NDH takes Croatia, Bosnia and Syrmia; Italy annexes the Ljubljana province and much of Dalmatia; Germany annexes northern Slovenia; Hungary takes Bačka, Baranja, Međimurje and Prekmurje; Bulgaria takes most of Macedonia; Italian Albania takes most of Kosovo.'),
    ('1944', '1944-01-01', 'After Italy surrenders in September 1943, the NDH takes over the annexed Dalmatian coast, Germany rules Istria and Ljubljana as the Adriatic Littoral zone, and German forces occupy Montenegro (shaded from the former Italian governorate).'),
    ('1948', '1948-01-01', 'The federation: six republics, with Vojvodina and Kosovo inside Serbia. Istria and Rijeka are now Yugoslav; Trieste is a free territory until 1954.'),
    ('1970', '1970-01-01', 'The Socialist Federal Republic: six republics and two autonomous provinces. The 1954 Trieste settlement gave Zone B to Yugoslavia.'),
    ('6/1991', '1991-07-01', 'Slovenia and Croatia declare independence on 25 June 1991.'),
    ('9/1991', '1991-10-01', 'Macedonia declares independence after its September 1991 referendum.'),
    ('3/1992', '1992-04-01', 'Bosnia and Herzegovina declares independence on 3 March 1992.'),
    ('4/1992', '1993-01-01', 'Serbia and Montenegro form the Federal Republic of Yugoslavia on 27 April 1992.'),
    ('2003', '2004-01-01', 'The State Union of Serbia and Montenegro replaces the name Yugoslavia in February 2003.'),
    ('2006', '2007-01-01', 'Montenegro becomes independent in June 2006.'),
    ('2008', '2009-01-01', 'Kosovo declares independence on 17 February 2008; Serbia and many states do not recognize it.'),
]
# Federal units for the 1948 and 1970 stops, drawn from the post-1991 borders (which follow them)
# and clipped to that date's outer border.
UNITS = [('Slovenia', [2692858]), ('Croatia', [2692859]), ('Bosnia', [2692355]), ('Montenegro', [2692714]),
         ('Macedonia', [2692862]), ('Vojvodina', [2694754]), ('Kosovo', [2692863])]
SERBIA08, VOJ, KOS = 2692860, 2694754, 2692863

ref = P(shapely.union_all([geom(2747831), geom(2957466)], grid_size=1e-6))
# Land mask from Natural Earth 1:10m land: modern relations include territorial waters.
import shapefile
from shapely.geometry import shape
_sf = shapefile.Reader(str(D.parent / 'ne' / 'ne_10m_land.shp'))
LAND = P(shapely.union_all([P(shape(r.shape.__geo_interface__).intersection(BBOX)) for r in _sf.iterShapeRecords()
                            if shape(r.shape.__geo_interface__).intersects(BBOX)], grid_size=1e-6))
ref = P(ref.intersection(LAND, grid_size=1e-6))
_geom = geom
def geom(rid):
    key = ('land', rid)
    if key not in _cache:
        _cache[key] = P(_geom(rid).intersection(LAND, grid_size=1e-6))
    return _cache[key]          # Kingdom 1931 plus SFRY: the Yugoslav space

paths, pindex = [], {}
def addpath(g):
    d = path(proj(g))
    if not d:
        return None
    h = hashlib.md5(d.encode()).hexdigest()
    if h not in pindex:
        pindex[h] = len(paths); paths.append(d)
    return pindex[h]

stops = []
for label, date, cap in STOPS:
    feats = []
    live = [rid for rid, t in tags.items() if t.get('admin_level') == '2' and valid(t, date)
            and (D / f'geom_{rid}.json').exists() and rid != 2923084]   # DFY claimed everything; not a holder
    # one relation per name: keep the most recently started version
    best = {}
    for rid in live:
        n = tags[rid].get('name')
        if n not in best or tags[rid].get('start_date', '') > tags[best[n]].get('start_date', ''):
            best[n] = rid
    live = list(best.values())
    # resolve overlaps inside the Yugoslav space: the more recently created entity holds contested ground
    live.sort(key=lambda r: tags[r].get('start_date', ''), reverse=True)
    taken = None
    federal = date in ('1948-01-01', '1970-01-01')
    for rid in live:
        g = geom(rid)
        if g.is_empty:
            continue
        name = tags[rid].get('name:en', tags[rid].get('name'))
        inside, outside = P(g.intersection(ref, grid_size=1e-6)), P(g.difference(ref, grid_size=1e-6))
        import shapely
        if taken is not None:
            inside = P(inside.difference(taken, grid_size=1e-6))
        taken = inside if taken is None else P(shapely.union_all([taken, inside], grid_size=1e-6))
        if not outside.is_empty and proj(outside).area > MINAREA:
            i = addpath(outside)
            if i is not None:
                feats.append({'p': i, 'k': 'n', 'n': name})
        if inside.is_empty or proj(inside).area < MINAREA:
            continue
        if federal and 'Yugoslavia' in name:
            for uname, ids in UNITS:
                ug = unary_union([geom(i) for i in ids]).intersection(g)
                if proj(ug).area < MINAREA:
                    continue
                feats.append({'p': addpath(ug), 'k': 'y', 'n': uname, 'l': label_pt(proj(ug))})
            serbia = geom(SERBIA08).difference(geom(VOJ)).difference(geom(KOS)).intersection(g)
            feats.append({'p': addpath(serbia), 'k': 'y', 'n': 'Serbia', 'l': label_pt(proj(serbia))})
            continue
        feats.append({'p': addpath(inside), 'k': 'y', 'n': name, 's': SHORT.get(name, name), 'l': label_pt(proj(inside)),
                      'd': [tags[rid].get('start_date', ''), tags[rid].get('end_date', '')]})
    if date == '1944-01-01':
        mont = geom(2695479).difference(taken)
        feats.append({'p': addpath(mont), 'k': 'y', 'n': 'German-occupied Montenegro', 's': 'German-occupied Montenegro',
                      'l': label_pt(proj(mont)), 'd': ['1943-09', '1944-12']})
    # internal provincial lines for the FRY / Serbia stops
    if date >= '1992-04-01':
        for rid in (VOJ, KOS) if date < '2009' else (VOJ,):
            feats.append({'p': addpath(geom(rid)), 'k': 'line', 'n': tags[rid].get('name:en', tags[rid].get('name'))})
    gap = P(ref.difference(taken, grid_size=1e-6)) if taken is not None else ref
    if date == '1944-01-01':
        gap = P(gap.difference(geom(2695479), grid_size=1e-6))
    gp = [p for p in polys(gap) if p.area * 111 * 111 * KX > 25]
    if gp:
        feats.append({'p': addpath(unary_union(gp)), 'k': 'gap', 'n': 'Missing from source data'})
    print('GAP', label, round(gap.area * 111 * 111 * KX), 'km2', [(round(p.centroid.x, 2), round(p.centroid.y, 2), round(p.area * 111 * 111 * KX)) for p in sorted(gp, key=lambda p: -p.area)[:6]])
    stops.append({'t': label, 'c': cap, 'f': feats})

outline = addpath(ref)
data = {'w': 1000, 'h': H, 'paths': paths, 'stops': stops}
OUT.write_text('/* Generated from OpenHistoricalMap boundaries (CC0) by a build script; do not edit by hand.\n'
               '   Projection: equirectangular, longitude scaled by cos 43.8 deg; 1 unit is about 0.8 km. */\n'
               'window.YUMAP = ' + json.dumps(data, separators=(',', ':')) + ';\n')
print('paths', len(paths), 'bytes', OUT.stat().st_size, 'H', H)
for s in stops:
    print(s['t'], [(f['n'], f['k']) for f in s['f'] if f['k'] != 'n'])
