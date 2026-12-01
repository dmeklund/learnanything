"""Fetch the source data for the Yugoslavia maps into DATA_DIR (keep it outside the repo).
Usage: python fetch.py DATA_DIR
Writes DATA_DIR/ohm/tags.json (every admin boundary relation in the region, tags only),
DATA_DIR/ohm/geom_<id>.json (full geometry of each relation the maps need), and
DATA_DIR/ne/ne_10m_land.* (Natural Earth 1:10m land, used as the coastline mask).
Uses curl for HTTPS because some Python installs lack CA certificates."""
import json, sys, time, pathlib, subprocess, zipfile

D = pathlib.Path(sys.argv[1]) / 'ohm'
D.mkdir(parents=True, exist_ok=True)
OVERPASS = 'https://overpass-api.openhistoricalmap.org/api/interpreter'
STOPS = ['1913-09-01', '1921-06-01', '1931-01-01', '1942-06-01', '1944-01-01', '1948-01-01',
         '1970-01-01', '1991-07-01', '1991-10-01', '1992-04-01', '1993-01-01', '2004-01-01',
         '2007-01-01', '2009-01-01']        # keep in step with STOPS in build.py
EXTRA = [2694754, 2694626]   # Vojvodina, Kosovo and Metohija (admin level 4), for the provinces


def overpass(q):
    raw = subprocess.run(['curl', '-s', '--max-time', '320', '-A', 'deklund-site-map-build/1.0', OVERPASS,
                          '--data-urlencode', 'data=' + q], capture_output=True, check=True).stdout
    return json.loads(raw)


def valid(t, d):
    s, e = t.get('start_date', ''), t.get('end_date', '')
    if len(e) == 4: e += '-12-31'
    elif len(e) == 7: e += '-31'
    return s and s <= d and (not e or e > d)


if not (D / 'tags.json').exists():
    q = '[out:json][timeout:160];relation["boundary"="administrative"]["admin_level"~"^(2|4)$"](40.8,13.3,46.9,23.1);out tags;'
    json.dump(overpass(q), open(D / 'tags.json', 'w'))
NE = D.parent / 'ne'
if not (NE / 'ne_10m_land.shp').exists():
    NE.mkdir(exist_ok=True)
    subprocess.run(['curl', '-sL', '-o', str(NE / 'land.zip'),
                    'https://naciscdn.org/naturalearth/10m/physical/ne_10m_land.zip'], check=True)
    zipfile.ZipFile(NE / 'land.zip').extractall(NE)

tags = json.load(open(D / 'tags.json'))['elements']
ids = set(EXTRA)
for e in tags:
    t = e['tags']
    if t.get('admin_level') == '2' and any(valid(t, d) for d in STOPS):
        ids.add(e['id'])
ids = sorted(ids)
print(len(ids), 'relations')
done = {int(p.stem.split('_')[1]) for p in D.glob('geom_*.json')}
todo = [i for i in ids if i not in done]
for k in range(0, len(todo), 6):
    batch = todo[k:k + 6]
    q = '[out:json][timeout:300];relation(id:%s);out geom;' % ','.join(map(str, batch))
    for attempt in range(3):
        try:
            data = overpass(q)
            break
        except Exception as ex:
            print('retry', batch, ex); time.sleep(10)
    else:
        raise SystemExit('failed ' + str(batch))
    for el in data['elements']:
        json.dump(el, open(D / f"geom_{el['id']}.json", 'w'))
    print('got', batch)
    time.sleep(2)
