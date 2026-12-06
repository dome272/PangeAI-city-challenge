"""Step 9: farm land and the raised farm mounds for the twin (data/siargao/farms_v1.md).

Reads the plan's farms_v1.json / .geojson (built by analysis/farms_v1.py), today's 10 m cover (twin/data/cover_today.png)
and the call log. Writes twin/data/farms.json:
  cells   farm land as 20 m squares in scene metres: [x, z, kind], kind 0 = cropland today, 1 = grassland (pasture),
          2 = either, on upland (>= 20 m) cells
  mounds  one per village, scene position plus the plan's numbers
  call_log the call-log rows this layer shows (the twin adds the ones twin.json does not already hold)
Run from the repo root after s05 (any order with s08) (it needs cover_today.png). Does not touch twin.json.
"""
import csv, json
import numpy as np
from PIL import Image
from rasterio import features
from rasterio.transform import from_origin
from shapely.geometry import shape
from common import *

CELL = 20.0
plan = json.load(open(PLAN + 'farms_v1.json'))
geo = json.load(open(PLAN + 'farms_v1.geojson'))['features']
cov = np.array(Image.open(f'{OUT}/cover_today.png'))
B, valid, r = pangeai_grid()

# farm land outlines -> 10 m mask on the land-cover grid -> 20 m scene cells
tr = from_origin(W, N, 1 / 12000, 1 / 12000)
land = [f for f in geo if f['properties']['kind'] == 'farm_land']
mask = features.rasterize([(shape(f['geometry']), i + 1) for i, f in enumerate(land)], out_shape=cov.shape, transform=tr, dtype='int32')
mask[(cov != 3) & (cov != 4)] = 0                     # outline simplification can take in a few other pixels: drop them
rows, cols = np.nonzero(mask)
lon = W + (cols + 0.5) / 12000; lat = N - (rows + 0.5) / 12000
gy = np.clip(((r.bounds.top - lat) / r.res[1]).astype(int), 0, r.height - 1)
gx = np.clip(((lon - r.bounds.left) / r.res[0]).astype(int), 0, r.width - 1)
up = np.nan_to_num(B['elevation'])[gy, gx] >= 20
x, z = to_scene(lon, lat)
kind = np.where(up, 2, np.where(cov[rows, cols] == 3, 1, 0))
key = np.floor(x / CELL).astype(np.int64) * 100000 + np.floor(z / CELL).astype(np.int64)
order = np.argsort(key)
key, kind, x, z = key[order], kind[order], x[order], z[order]
first = np.r_[True, key[1:] != key[:-1]]
idx = np.flatnonzero(first)
counts = np.diff(np.r_[idx, len(key)])
keep = counts >= 2                                     # at least half of the 20 m square is farm land
cx = (np.floor(x[idx] / CELL) + 0.5) * CELL
cz = (np.floor(z[idx] / CELL) + 0.5) * CELL
k = np.array([np.bincount(kind[a:a + n], minlength=3).argmax() for a, n in zip(idx, counts)])
cells = np.c_[np.round(cx[keep], 1), np.round(cz[keep], 1), k[keep]]

mounds = []
for v in plan['villages']:
    m = v.get('mound')
    if not m:
        continue
    mx, mz = to_scene(m['lon'], m['lat'])
    mounds.append({'id': f"M-{v['village']}", 'village': v['village'], 'x': round(float(mx), 1), 'z': round(float(mz), 1),
                   **{k2: m[k2] for k2 in ('ground_m', 'ground_source', 'height_m', 'top_m', 'top_elev_m', 'fits_patch', 'reaches_refuge_line', 'coast_km')},
                   **{k2: v[k2] for k2 in ('farm_ha', 'crop_ha', 'grass_ha', 'upland_ha', 'residents')}})

ids = {'a7fe0de554afd196', '44bf9cc4b1b72a4b', '362f3d792cb2ee87', 'ab3e7284a75c8816', '57c7b1a4a9f46a7e', 'a453cb4bd9b84973'}
log = [row for row in csv.DictReader(open(PLAN + 'call_log.csv')) if row['call_id'] in ids]
assert {row['call_id'] for row in log} == ids, 'farm call ids missing from call_log.csv'
out = {'cell_m': CELL, 'cells': cells.ravel().tolist(), 'mounds': mounds, 'total': plan['total'], 'call_log': log,
       'checks': {'mounds': 'a7fe0de554afd196 44bf9cc4b1b72a4b', 'land': '362f3d792cb2ee87 ab3e7284a75c8816'}}
json.dump(out, open(f'{OUT}/farms.json', 'w'), separators=(',', ':'))
print(len(cells), 'cells,', round(len(cells) * CELL * CELL / 1e4, 1), 'ha drawn;', len(mounds), 'mounds')
