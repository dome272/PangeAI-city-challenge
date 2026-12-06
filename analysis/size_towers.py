"""Size the village refuge towers. Each tsunami-exposed village cell (rule in refuge_towers.py) sends its residents to the
nearest tsunami refuge: a raised shelter's refuge deck or a tower. Deck area = residents x 1 m2, the minimum per evacuee in
Japan's FDMA guidance (March 2013) as quoted on the NOAA/NWS ITIC-CAR vertical evacuation guidance page.
Residents are spread evenly inside each v1 village (own assumption). Output: data/siargao/refuge_tower_sizes_v1.json."""
import json, math
import numpy as np, rasterio
from rasterio.features import rasterize
from shapely.geometry import shape
from scipy import ndimage as nd
M2_PP = 1.0
r = rasterio.open('data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif'); a = r.read(masked=True); B = {r.descriptions[i]: a[i] for i in range(r.count)}
el = B['elevation'].filled(np.nan); valid = ~np.ma.getmaskarray(B['population']); dist = nd.distance_transform_edt(valid) * 0.1
KX = 111.32 * math.cos(math.radians(9.9)); KY = 110.57
rows, cols = np.indices(el.shape); xs, ys = rasterio.transform.xy(r.transform, rows.ravel(), cols.ravel())
XS = np.array(xs).reshape(el.shape); YS = np.array(ys).reshape(el.shape)
C = []; W = []
for f in json.load(open('data/siargao/villages_v1.geojson'))['features']:
    m = rasterize([(shape(f['geometry']), 1)], out_shape=el.shape, transform=r.transform, all_touched=True).astype(bool) & valid
    n = f['properties']['residents'] / m.sum()
    for i, j in zip(*np.nonzero(m)):
        if f['id'] in ('V04', 'V07', 'V09') or el[i, j] < 10 or dist[i, j] <= 1.0: C.append((XS[i, j], YS[i, j])); W.append(n)
C = np.array(C); W = np.array(W)
R = [(s['id'], s['lon'], s['lat'], 'raised shelter deck') for s in json.load(open('data/siargao/shelters_v3.json'))['shelters'] if s['kind'].startswith('raised')]
R += [(t['id'], t['lon'], t['lat'], 'tower') for t in json.load(open('data/siargao/refuge_towers_v1.json'))['towers'] if t['id'].startswith('T')]
D = np.stack([np.hypot((C[:, 0] - x) * KX, (C[:, 1] - y) * KY) for _, x, y, _ in R]); near = D.argmin(0); dmin = D.min(0)
out = {'standard': 'at least 1 m2 per evacuee: Japan FDMA guidance, March 2013, as quoted at https://www.weather.gov/itic-car/vertical_evacucation_guidance',
       'assumptions': 'residents spread evenly inside each village; each exposed resident goes to the nearest raised shelter deck or tower; visitors not counted',
       'exposed_residents': int(round(W.sum())), 'mean_walk_km': round(float((dmin * W).sum() / W.sum()), 2), 'max_walk_km': round(float(dmin.max()), 2),
       'share_within_400m': round(float(W[dmin <= 0.4].sum() / W.sum()), 3), 'refuges': []}
for k, (i, x, y, kind) in enumerate(R):
    m = near == k; n = float(W[m].sum())
    if n > 0: out['refuges'].append({'id': i, 'kind': kind, 'exposed_residents': int(round(n)), 'deck_m2': int(math.ceil(n * M2_PP / 10) * 10), 'farthest_km': round(float(dmin[m].max()), 2)})
T = [d for d in out['refuges'] if d['kind'] == 'tower']
out['towers_total_deck_m2'] = sum(d['deck_m2'] for d in T); out['towers_residents'] = sum(d['exposed_residents'] for d in T)
out['largest_tower'] = max(T, key=lambda d: d['deck_m2']); out['smallest_tower'] = min(T, key=lambda d: d['deck_m2'])
json.dump(out, open('data/siargao/refuge_tower_sizes_v1.json', 'w'), indent=1)
print({k: v for k, v in out.items() if k != 'refuges'}); print(len(T), [(d['id'], d['exposed_residents']) for d in T])
