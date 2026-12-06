"""Which traced geology unit sits under each village, hub and shelter, and how geology lines up with the PangeAI hazard grid.
Inputs: data/siargao/geology/siargao_geology_traced.tif (traced by Dominic from Pacle et al. 2026, Fig. 1; positional error ~300-500 m),
export_grid 57c7b1a4a9f46a7e, villages_v1.geojson, master_plan_v2.geojson. Output: data/siargao/geology_overlay_v1.json."""
import json, math
import numpy as np, rasterio
from rasterio.warp import reproject, Resampling
from rasterio.features import rasterize
from shapely.geometry import shape, Point

U = {0: 'Quaternary Alluvium', 1: 'Siargao Limestone', 2: 'Sapao Formation', 3: 'Dinagat Ophiolite'}
r = rasterio.open('data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif')
a = r.read(masked=True); B = {r.descriptions[i]: a[i] for i in range(r.count)}
valid = ~np.ma.getmaskarray(B['population']); z = lambda k: B[k].filled(0)
g = rasterio.open('data/siargao/geology/siargao_geology_traced.tif')
geo = np.full((r.height, r.width), 255, np.uint8)
reproject(g.read(1), geo, src_transform=g.transform, src_crs=g.crs, src_nodata=255, dst_transform=r.transform, dst_crs=r.crs, dst_nodata=255, resampling=Resampling.nearest)
lat0 = 9.9; KX = 111.32 * math.cos(math.radians(lat0)); KY = 110.57
cell_km2 = abs(r.transform.a) * KX * abs(r.transform.e) * KY
pop = z('population'); out = {'cell_km2': round(cell_km2, 5)}
print('bands', [d for d in r.descriptions if 'liq' in d or 'land' in d])
has = valid & (geo != 255)
out['grid_cells_with_geology_share'] = round(float(has.sum() / valid.sum()), 3)
out['residents_2025_on_cells_without_geology'] = int(pop[valid & (geo == 255)].sum())
isl = {}
for k, n in U.items():
    m = has & (geo == k)
    d = {'km2': round(float(m.sum() * cell_km2), 1), 'area_share': round(float(m.sum() / has.sum()), 3), 'residents_2025': int(round(pop[m].sum())),
         'landslide_zone_share': round(float(z('landslide:in_zone')[m].mean()), 2) if m.sum() else None,
         'liquefaction_zone_share': round(float(z('liquefaction:in_zone')[m].mean()), 2) if m.sum() else None,
         'coastal_flood_share': round(float((z('flood_coast')[m] > 0).mean()), 2) if m.sum() else None,
         'mean_slope_deg': round(float(z('slope')[m].mean()), 1) if m.sum() else None,
         'mean_elevation_m': round(float(z('elevation')[m].mean()), 1) if m.sum() else None}
    isl[n] = d; print(n, d)
out['island'] = isl
def shares(mask):
    v = geo[mask & (geo != 255)]
    return {U[k]: round(float((v == k).mean()), 2) for k in U if (v == k).any()} if v.size else {}
def near(x, y, rkm):
    geom = Point(x, y).buffer(1)  # placeholder
    rows, cols = np.indices(geo.shape); xs, ys = rasterio.transform.xy(r.transform, rows, cols)
    xs = np.array(xs).reshape(geo.shape); ys = np.array(ys).reshape(geo.shape)
    return np.hypot((xs - x) * KX, (ys - y) * KY) <= rkm
vill = json.load(open('data/siargao/villages_v1.geojson'))['features']; out['villages'] = {}; tot = {n: 0.0 for n in U.values()}
for f in vill:
    m = rasterize([(shape(f['geometry']), 1)], out_shape=geo.shape, transform=r.transform, all_touched=False).astype(bool)
    s = shares(m); n = f['properties']['residents']
    for k, v in s.items(): tot[k] += v * n
    out['villages'][f['id']] = {'residents': n, 'unit_shares': s}; print(f['id'], n, s)
out['plan_residents_by_unit_even_spread'] = {k: int(round(v)) for k, v in tot.items()}; print(out['plan_residents_by_unit_even_spread'])
pts = [f for f in json.load(open('data/siargao/master_plan_v2.geojson'))['features'] if f['properties']['kind'].startswith('shelter')]
out['shelters'] = {}
for f in pts:
    x, y = f['geometry']['coordinates']; row, col = r.index(x, y)
    d = {'kind': f['properties']['kind'], 'unit_at_point': U.get(int(geo[row, col]), 'no data'), 'unit_shares_within_400m': shares(near(x, y, 0.4))}
    out['shelters'][f['properties']['id']] = d; print(f['properties']['id'], d)
json.dump(out, open('data/siargao/geology_overlay_v1.json', 'w'), indent=1)
np.save('/tmp/geo100.npy', geo)
