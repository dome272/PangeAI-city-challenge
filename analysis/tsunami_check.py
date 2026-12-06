"""Tsunami check: elevation and distance to coast of today's residents, v1 villages and v3 shelters.
Elevation = Copernicus GLO-30 surface model (includes trees and buildings) from export_grid 57c7b1a4a9f46a7e, so ground under
forest is lower than the value. Coast distance = distance to the edge of the 100 m grid. Output: data/siargao/tsunami_check_v1.json."""
import json, numpy as np, rasterio
from rasterio.features import rasterize
from shapely.geometry import shape
from scipy import ndimage as nd
r = rasterio.open('data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif'); a = r.read(masked=True); B = {r.descriptions[i]: a[i] for i in range(r.count)}
el = B['elevation'].filled(np.nan); valid = ~np.ma.getmaskarray(B['population']); pop = B['population'].filled(0)
dist = nd.distance_transform_edt(valid) * 0.1
T = (5, 10, 15, 20); out = {'today_residents_below_m': {t: int(pop[valid & (el < t)].sum()) for t in T}, 'villages': {}, 'shelters': {}}
tot = {t: 0.0 for t in T}
for f in json.load(open('data/siargao/villages_v1.geojson'))['features']:
    m = rasterize([(shape(f['geometry']), 1)], out_shape=el.shape, transform=r.transform, all_touched=True).astype(bool) & valid
    e = el[m]; n = f['properties']['residents']
    for t in T: tot[t] += float((e < t).mean()) * n
    out['villages'][f['id']] = {'residents': n, 'elev_min_m': round(float(np.nanmin(e)), 1), 'elev_median_m': round(float(np.nanmedian(e)), 1),
                                'share_below_10m': round(float((e < 10).mean()), 2), 'share_below_20m': round(float((e < 20).mean()), 2),
                                'coast_km_min': round(float(dist[m].min()), 1), 'coast_km_median': round(float(np.median(dist[m])), 1)}
out['plan_residents_below_m_even_spread'] = {t: int(v) for t, v in tot.items()}
for s in json.load(open('data/siargao/shelters_v3.json'))['shelters']:
    i, j = r.index(s['lon'], s['lat']); out['shelters'][s['id']] = {'kind': s['kind'], 'elev_m': round(float(el[i, j]), 1), 'coast_km': round(float(dist[i, j]), 1)}
json.dump(out, open('data/siargao/tsunami_check_v1.json', 'w'), indent=1); print(json.dumps(out)[:400])
