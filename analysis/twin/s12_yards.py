"""Step 12: building yards and bamboo groves for the twin (data/siargao/building_yards_v1.md).

Reads the plan's building_yards_v1.json / .geojson (built by analysis/building_yards_v1.py), the yard and grove checks
(building_yard_check_v1.csv) and the call log. Writes twin/data/yards.json:
  cells    grove land as 20 m squares in scene metres: [x, z, stage], stage 1 = on old settlement land (the plan),
           2 = on grassland (an option, not decided)
  yards    one per village: scene position, turn, and the plan's numbers for the card
  call_log the call-log rows this layer shows (the twin adds the ones twin.json does not already hold)
Run from the repo root (needs only the plan files). Does not touch twin.json.
"""
import csv, json
import numpy as np
from rasterio import features
from rasterio.transform import from_origin
from shapely.geometry import shape
from common import *

CELL = 20.0
plan = json.load(open(PLAN + 'building_yards_v1.json'))
geo = json.load(open(PLAN + 'building_yards_v1.geojson'))['features']
check = {r['site']: r for r in csv.DictReader(open(PLAN + 'building_yard_check_v1.csv'))}

tr = from_origin(W, N, 1 / 12000, 1 / 12000)
cells = []
for stage, kind in ((1, 'bamboo_grove_stage1'), (2, 'bamboo_grove_stage2')):
    g = [shape(f['geometry']) for f in geo if f['properties']['kind'] == kind]
    m = features.rasterize([(s, 1) for s in g], out_shape=(LC_H, LC_W), transform=tr, dtype='uint8') > 0
    rows, cols = np.nonzero(m)
    x, z = to_scene(W + (cols + 0.5) / 12000, N - (rows + 0.5) / 12000)
    ij = np.c_[np.floor(x / CELL), np.floor(z / CELL)].astype(np.int64)
    k, n = np.unique(ij, axis=0, return_counts=True)
    k = k[n >= 2]                                        # at least half of the 20 m square is grove
    cx, cz = (k[:, 0] + 0.5) * CELL, (k[:, 1] + 0.5) * CELL
    cells += np.c_[np.round(cx, 1), np.round(cz, 1), np.full(len(k), stage)].ravel().tolist()
    print(f'stage {stage}: {len(k)} cells, {len(k) * CELL * CELL / 1e4:.1f} ha drawn')

yards = []
for v in plan['villages']:
    y, c = v['yard'], check[f"Y-{v['village']}"]
    yards.append({'id': f"Y-{v['village']}", 'village': v['village'], 'x': y['x'], 'z': y['z'], 'rot': y['rot'], 'hub_m': y['hub_m'],
                  'w': plan['assumptions']['yard_m'][0], 'd': plan['assumptions']['yard_m'][1], 'ground_m': float(c['elevation_mean_m']),
                  'check': c['call_id'], **{k: v[k] for k in v if k.startswith('stage') or k in ('homes', 'residents')}})

ids = {'a8338f3cdb586e73', '3ad2d3339f584bdf', '0fe431ef053db2c1', 'ebe3096407465c13', '97d4e8e650203193', '51e2652ed4a1a81b',
       '57c7b1a4a9f46a7e', 'a453cb4bd9b84973'}
log = [row for row in csv.DictReader(open(PLAN + 'call_log.csv')) if row['call_id'] in ids]
assert {row['call_id'] for row in log} == ids, 'building yard call ids missing from call_log.csv'
out = {'cell_m': CELL, 'cells': cells, 'yards': yards, 'total': plan['total'], 'coconut_per_yard': plan['coconut_per_yard'],
       'sources': plan['sources'], 'assumptions': plan['assumptions'], 'call_log': log,
       'checks': {'yards': 'a8338f3cdb586e73 3ad2d3339f584bdf', 'groves': 'ebe3096407465c13 97d4e8e650203193 51e2652ed4a1a81b',
                  'saved': '0fe431ef053db2c1', 'ref': '8128eb03bd78e034'}}
json.dump(out, open(f'{OUT}/yards.json', 'w'), separators=(',', ':'))
print(len(yards), 'yards')
