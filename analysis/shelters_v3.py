"""Shelters v3: add neighbourhood shelters until every village cell is within 1 km of a shelter, then size each shelter.
Residents are spread evenly inside each v1 village polygon (own assumption). Space standard: 20 sq ft (1.86 m2) usable floor
per person, hurricane community safe room, FEMA P-361 (2015) Table B5-2. Output: data/siargao/shelters_v3.json / .geojson."""
import json, math
import numpy as np, rasterio
from rasterio.features import rasterize
from shapely.geometry import shape, Point, mapping

M2_PP = 20 * 0.09290304; RKM = 1.0; MIN_GAIN = 8  # stop when a new shelter would bring fewer than 8 ha of village inside 1 km
r = rasterio.open('data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif')
geo = np.full((r.height, r.width), 255, np.uint8)
from rasterio.warp import reproject, Resampling
g = rasterio.open('data/siargao/geology/siargao_geology_traced.tif')
reproject(g.read(1), geo, src_transform=g.transform, src_crs=g.crs, src_nodata=255, dst_transform=r.transform, dst_crs=r.crs, dst_nodata=255, resampling=Resampling.nearest)
lat0 = 9.9; KX = 111.32 * math.cos(math.radians(lat0)); KY = 110.57
rows, cols = np.indices((r.height, r.width)); xs, ys = rasterio.transform.xy(r.transform, rows.ravel(), cols.ravel())
XS = np.array(xs).reshape(rows.shape); YS = np.array(ys).reshape(rows.shape)
vill = json.load(open('data/siargao/villages_v1.geojson'))['features']
cells = []  # (village, x, y, residents)
for f in vill:
    m = rasterize([(shape(f['geometry']), 1)], out_shape=rows.shape, transform=r.transform, all_touched=True).astype(bool)
    n = f['properties']['residents'] / m.sum()
    cells += [(f['id'], XS[i, j], YS[i, j], n) for i, j in zip(*np.nonzero(m))]
C = np.array([(c[1], c[2]) for c in cells]); W = np.array([c[3] for c in cells]); V = np.array([c[0] for c in cells])
D = lambda p: np.hypot((C[:, 0] - p[0]) * KX, (C[:, 1] - p[1]) * KY)
v2 = [f for f in json.load(open('data/siargao/master_plan_v2.geojson'))['features'] if f['properties']['kind'] in ('shelter_underground_rock', 'shelter_raised_at_hub')]
S = [{'id': ('H-' + f['properties']['id']) if f['properties']['kind'] == 'shelter_raised_at_hub' else f['properties']['id'],
      'kind': 'underground in limestone' if f['properties']['kind'] == 'shelter_underground_rock' else 'raised at hub', 'xy': tuple(f['geometry']['coordinates'])} for f in v2]
cov = np.zeros(len(C), bool)
for s in S: cov |= D(s['xy']) <= RKM
print('before: residents within 1 km', round(W[cov].sum() / W.sum(), 3))
def lime400(p):
    m = (np.hypot((XS - p[0]) * KX, (YS - p[1]) * KY) <= 0.4) & (geo != 255)
    return float((geo[m] == 1).mean()) if m.any() else 0.0
k = 0
while (~cov).any():
    gains = np.array([(~cov & (D(c) <= RKM)).sum() if True else 0 for c in C])
    # prefer rock when the gain is close (within 10% of the best)
    best = gains.max()
    if best < MIN_GAIN: break
    cand = np.nonzero(gains >= 0.9 * best)[0]
    i = max(cand, key=lambda j: (lime400(C[j]) >= 0.999, gains[j]))
    k += 1; p = tuple(C[i]); rock = lime400(p) >= 0.999
    S.append({'id': f'N{k:02d}', 'kind': 'underground in limestone (candidate)' if rock else 'raised neighbourhood shelter', 'xy': p})
    cov |= D(p) <= RKM
DD = np.stack([D(s['xy']) for s in S]); near = DD.argmin(0); dmin = DD.min(0)
print('shelters', len(S), 'new', k, 'max distance km', round(dmin.max(), 2), 'mean', round(float((dmin * W).sum() / W.sum()), 2))
feats = []; out = {'standard': 'FEMA P-361 (2015) Table B5-2: 20 sq ft (1.86 m2) usable floor per standing or seated person, hurricane community safe room',
                   'assumptions': 'residents spread evenly inside each v1 village polygon; everyone walks to the nearest shelter; 1 km service radius; visitors not counted', 'shelters': []}
for n_, s in enumerate(S):
    m = near == n_; res = float(W[m].sum()); vs = sorted(set(V[m]))
    d = {'id': s['id'], 'kind': s['kind'], 'lon': round(float(s['xy'][0]), 5), 'lat': round(float(s['xy'][1]), 5), 'villages': [str(v) for v in vs], 'residents': int(round(res)),
         'usable_floor_m2': int(round(res * M2_PP, -1)), 'farthest_resident_km': round(float(dmin[m].max()), 2) if m.any() else None,
         'limestone_share_within_400m': round(lime400(s['xy']), 2)}
    out['shelters'].append(d); print(d)
    feats.append({'type': 'Feature', 'properties': d, 'geometry': mapping(Point(*s['xy']))})
out['total_residents'] = int(round(W.sum())); out['total_usable_floor_m2'] = sum(d['usable_floor_m2'] for d in out['shelters'])
out['residents_in_rock_shelters'] = sum(d['residents'] for d in out['shelters'] if d['kind'].startswith('underground'))
out['residents_share_within_1km'] = round(float(W[dmin <= RKM].sum() / W.sum()), 3); out['max_distance_km'] = round(float(dmin.max()), 2); out['mean_distance_km'] = round(float((dmin * W).sum() / W.sum()), 2)
print({k_: v for k_, v in out.items() if k_ != 'shelters' and k_ != 'standard' and k_ != 'assumptions'})
json.dump(out, open('data/siargao/shelters_v3.json', 'w'), indent=1)
json.dump({'type': 'FeatureCollection', 'features': feats}, open('data/siargao/shelters_v3.geojson', 'w'))
