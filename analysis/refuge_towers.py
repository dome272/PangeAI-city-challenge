"""Tsunami refuge towers. Rule: every 100 m village cell that is 'tsunami-exposed' must be within 400 m (about a 5 minute walk)
of a raised shelter or a refuge tower. Exposed = in an east-coast village (V04, V07, V09), or below 10 m surface elevation,
or within 1 km of the coast. Underground shelters do not count (closed in tsunami alerts). Plus one day-use tower at each
coast day-use place (positions approximate). Output: data/siargao/refuge_towers_v1.json / .geojson."""
import json, math
import numpy as np, rasterio
from rasterio.features import rasterize
from shapely.geometry import shape, Point, mapping
from scipy import ndimage as nd
RKM = 0.4; MIN_GAIN = 3
r = rasterio.open('data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif'); a = r.read(masked=True); B = {r.descriptions[i]: a[i] for i in range(r.count)}
el = B['elevation'].filled(np.nan); valid = ~np.ma.getmaskarray(B['population']); dist = nd.distance_transform_edt(valid) * 0.1
lat0 = 9.9; KX = 111.32 * math.cos(math.radians(lat0)); KY = 110.57
rows, cols = np.indices(el.shape); xs, ys = rasterio.transform.xy(r.transform, rows.ravel(), cols.ravel())
XS = np.array(xs).reshape(el.shape); YS = np.array(ys).reshape(el.shape)
cells = []
for f in json.load(open('data/siargao/villages_v1.geojson'))['features']:
    m = rasterize([(shape(f['geometry']), 1)], out_shape=el.shape, transform=r.transform, all_touched=True).astype(bool) & valid
    n = f['properties']['residents'] / m.sum()
    for i, j in zip(*np.nonzero(m)):
        exp = f['id'] in ('V04', 'V07', 'V09') or el[i, j] < 10 or dist[i, j] <= 1.0
        cells.append((f['id'], XS[i, j], YS[i, j], n, exp, el[i, j], dist[i, j]))
C = np.array([(c[1], c[2]) for c in cells]); W = np.array([c[3] for c in cells]); E = np.array([c[4] for c in cells]); V = np.array([c[0] for c in cells])
D = lambda p: np.hypot((C[:, 0] - p[0]) * KX, (C[:, 1] - p[1]) * KY)
SH = json.load(open('data/siargao/shelters_v3.json'))['shelters']
raised = [(s['lon'], s['lat']) for s in SH if s['kind'].startswith('raised')]
cov = np.zeros(len(C), bool)
for p in raised: cov |= D(p) <= RKM
print('exposed residents', int(W[E].sum()), 'already within 400 m of a raised shelter', int(W[E & cov].sum()))
T = []
while (E & ~cov).any():
    gains = np.array([(E & ~cov & (D(c) <= RKM)).sum() for c in C]); i = int(gains.argmax())
    if gains[i] < MIN_GAIN: break
    T.append({'id': f'T{len(T) + 1:02d}', 'kind': 'village refuge tower', 'xy': tuple(C[i]), 'village': str(V[i])}); cov |= D(C[i]) <= RKM
DAY = [('Cloud 9 surf (approx.)', 126.166, 9.812), ('General Luna (approx.)', 126.156, 9.784), ('Dapa port (approx.)', 126.050, 9.755), ('Del Carmen (approx.)', 125.972, 9.871)]
out = {'rule': __doc__.strip(), 'exposed_residents_even_spread': int(W[E].sum()), 'exposed_within_400m_after': int(W[E & cov].sum()), 'towers': []}
feats = []
for t in T:
    m = E & (D(t['xy']) <= RKM); i, j = r.index(*t['xy'])
    d = {'id': t['id'], 'kind': t['kind'], 'village': t['village'], 'lon': round(float(t['xy'][0]), 5), 'lat': round(float(t['xy'][1]), 5),
         'exposed_residents_within_400m': int(W[m].sum()), 'surface_elev_m': round(float(el[i, j]), 1), 'coast_km': round(float(dist[i, j]), 1)}
    out['towers'].append(d); feats.append({'type': 'Feature', 'properties': d, 'geometry': mapping(Point(d['lon'], d['lat']))})
for k, (n, x, y) in enumerate(DAY, 1):
    d = {'id': f'D{k:02d}', 'kind': 'day-use coast refuge tower', 'place': n, 'lon': x, 'lat': y, 'note': 'position approximate, to confirm'}
    out['towers'].append(d); feats.append({'type': 'Feature', 'properties': d, 'geometry': mapping(Point(x, y))})
for d in out['towers']: print(d)
print(out['exposed_residents_even_spread'], out['exposed_within_400m_after'])
json.dump(out, open('data/siargao/refuge_towers_v1.json', 'w'), indent=1)
json.dump({'type': 'FeatureCollection', 'features': feats}, open('data/siargao/refuge_towers_v1.geojson', 'w'))
