# Yugoslavia maps

Builds `modules/yugoslavia/js/maps-data.js`, the boundary data behind the Brotherhood and Unity hero map and Fig. 3.1.

Sources:
- [OpenHistoricalMap](https://www.openhistoricalmap.org/) boundary relations (CC0), one per state per period, fetched through its Overpass API.
- [Natural Earth](https://www.naturalearthdata.com/) 1:10m land (public domain), used as the coastline mask so that modern territorial waters are not drawn as land.

```sh
python3 -m venv /tmp/yumaps && /tmp/yumaps/bin/pip install shapely pyshp
/tmp/yumaps/bin/python tools/yugoslavia-maps/fetch.py /tmp/yumaps-data      # about 85 MB, outside the repo
/tmp/yumaps/bin/python tools/yugoslavia-maps/build.py /tmp/yumaps-data modules/yugoslavia/js/maps-data.js
```

What `build.py` does: assembles each relation's member ways into polygons, clips them to the region and the land mask, and shades only the part inside the Yugoslav outline (the 1929–41 kingdom plus the SFRY), so neighbouring countries stay grey. Where two relations overlap at one date, the more recently created entity keeps the overlap. Federal units for 1948 and 1970 come from the post-1991 state borders and Kosovo and Vojvodina, clipped to that date's outer border. Geometry is simplified to about 1 km and stored as SVG path strings; identical shapes are stored once.

Known source limitations, shown as hatched areas or noted in captions: no 1944 polygon for German-occupied Montenegro (shaded from the 1941 Italian governorate), and no holder for Vis (1931), Lastovo (1921–44), a strip south of Prizren (1921) and the Bay of Kotor (1944). The map dates and their captions are the `STOPS` list in `build.py`.
