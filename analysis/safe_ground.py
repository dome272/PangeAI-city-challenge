"""Find Siargao ground outside the landslide, wildfire and coastal-flood zones and draw village sites.

Input : data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif  (PangeAI export_grid call_id 57c7b1a4a9f46a7e)
Output: data/siargao/safe_ground_100m.tif, data/siargao/villages_v1.geojson, docs/siargao_safe_ground.png,
        data/siargao/safe_ground_summary.json

Rules (zone rules are PangeAI's, from list_layers call_id a453cb4bd9b84973):
  safe cell = landslide:in_zone == 0 and wildfire:in_zone == 0 and flood_coast == 0
  buildable = safe and slope < 8 deg and elevation > 5 m, eroded by one cell (100 m margin from every zone edge),
              and at least 300 m inside the boundary (a first pass had two sites poking past the boundary)
Quake shaking (100% of the island) and liquefaction (every cell with liquefaction data) cannot be avoided by siting.
"""
import json, math
import numpy as np, rasterio
from rasterio import features
from scipy import ndimage as nd
from shapely.geometry import shape, mapping
from shapely.ops import unary_union

SRC = 'data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif'
r = rasterio.open(SRC)
a = r.read(masked=True)
B = {r.descriptions[i]: a[i] for i in range(r.count)}
z = lambda k: B[k].filled(0)
valid = ~np.ma.getmaskarray(B['population'])
lat0 = (r.bounds.top + r.bounds.bottom) / 2
cell_km2 = (r.res[0] * 111.32 * math.cos(math.radians(lat0))) * (r.res[1] * 110.57)

pop, built = z('population'), z('built_surface')
liq, ls, wf, co, heat = [z(k) for k in ['liquefaction:in_zone', 'landslide:in_zone', 'wildfire:in_zone', 'flood_coast', 'hot_days:in_zone']]
slope, elev = z('slope'), z('elevation')
liq_data = sum(z(f'liquefaction:{c}') for c in ['very low', 'low', 'moderate', 'high', 'very high']) > 0.5

safe = valid & (ls == 0) & (wf == 0) & (co == 0)
inland = nd.binary_erosion(valid, structure=np.ones((3, 3)), iterations=3)  # >=300 m from the boundary edge
buildable = nd.binary_erosion(safe & (slope < 8) & (elev > 5), structure=np.ones((3, 3))) & inland

# 0 outside island, 1 in a hazard zone, 2 safe from landslide/wildfire/coast, 3 buildable village ground
cls = np.where(valid, 1, 0).astype('uint8')
cls[safe] = 2
cls[buildable] = 3
prof = dict(driver='GTiff', height=r.height, width=r.width, count=1, dtype='uint8', crs=r.crs, transform=r.transform, nodata=0, compress='deflate')
with rasterio.open('data/siargao/safe_ground_100m.tif', 'w', **prof) as d:
    d.write(cls, 1)
    d.set_band_description(1, 'class: 1 hazard zone, 2 safe (no landslide/wildfire/coastal flood), 3 buildable village ground')

# village sites: the largest buildable patches, at least 0.5 km2
lab, n = nd.label(buildable)
sizes = nd.sum(buildable, lab, range(1, n + 1)) * cell_km2
order = [i + 1 for i in np.argsort(sizes)[::-1] if sizes[i] >= 0.5]
polys = []
for k in order:
    geoms = [shape(g) for g, v in features.shapes((lab == k).astype('uint8'), mask=(lab == k), transform=r.transform) if v == 1]
    g = unary_union(geoms).buffer(-0.0003)  # pull ~30 m in from the cell edges
    if g.geom_type == 'MultiPolygon':
        g = max(g.geoms, key=lambda p: p.area)
    g = g.simplify(0.0006, preserve_topology=True).buffer(0)
    g = type(g)(g.exterior)  # drop holes: keeps the vertex count inside save_shapes' limit
    polys.append(g)

total_res = float(pop[valid].sum())
total_built = float(built[valid].sum())
K = 111.32 * 110.57 * math.cos(math.radians(lat0))  # km2 per square degree
areas = np.array([p.area * K for p in polys])
share = areas / areas.sum()
res = np.floor(share * total_res).astype(int)
res[0] += int(round(total_res)) - res.sum()
feats = []
for i, (p, rr, s, ar) in enumerate(zip(polys, res, share, areas)):
    c = p.representative_point()
    feats.append({'type': 'Feature', 'id': f'V{i+1:02d}',
                  'properties': {'name': f'Village {i+1:02d}', 'residents': int(rr), 'built_m2': round(s * total_built),
                                 'area_km2': round(ar, 3), 'density_per_ha': round(rr / (ar * 100), 1),
                                 'lon': round(c.x, 5), 'lat': round(c.y, 5)},
                  'geometry': mapping(p)})
json.dump({'type': 'FeatureCollection', 'features': feats}, open('data/siargao/villages_v1.geojson', 'w'))

summary = {
    'source_grid_call_id': '57c7b1a4a9f46a7e', 'zone_rules_call_id': 'a453cb4bd9b84973', 'cell_km2': cell_km2,
    'island_km2': valid.sum() * cell_km2, 'residents_2025': total_res, 'built_m2_2025': total_built,
    'residents_in_zone_today': {k: float((pop * v).sum()) for k, v in [('liquefaction', liq), ('landslide', ls), ('wildfire', wf), ('flood_coast', co), ('hot_days', heat)]},
    'km2_with_liquefaction_data': float((valid & liq_data).sum() * cell_km2),
    'km2_liquefaction_free': float((valid & (liq == 0)).sum() * cell_km2),
    'km2_liquefaction_free_with_data': float((valid & (liq == 0) & liq_data).sum() * cell_km2),
    'km2_safe_ls_wf_coast': float(safe.sum() * cell_km2),
    'km2_buildable': float(buildable.sum() * cell_km2),
    'km2_heat_free': float((valid & (heat == 0)).sum() * cell_km2),
    'residents_on_safe_ground_today': float(pop[safe].sum()),
    'villages': len(feats), 'village_km2': float(areas.sum()),
}
json.dump(summary, open('data/siargao/safe_ground_summary.json', 'w'), indent=1)
print(json.dumps(summary, indent=1))
for f in feats: print(f['id'], f['properties'])

# map
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap
fig, axs = plt.subplots(1, 2, figsize=(13, 9), dpi=150)
ext = [r.bounds.left, r.bounds.right, r.bounds.bottom, r.bounds.top]
ax = axs[0]
ax.imshow(np.where(valid, 1, np.nan), extent=ext, cmap=ListedColormap(['#e8e2d6']))
over = np.full(cls.shape + (4,), 0.0)
for m, col in [(ls > 0, (0.55, 0.35, 0.2, 0.55)), (wf > 0, (0.9, 0.3, 0.1, 0.6)), (co > 0, (0.1, 0.4, 0.9, 0.8))]:
    over[m & valid] = col
ax.imshow(over, extent=ext)
ax.set_title('Today: landslide (brown), wildfire (orange), coastal flood (blue)\nLiquefaction and quake shaking cover the whole island', fontsize=9)
ax = axs[1]
ax.imshow(np.where(valid, cls, np.nan), extent=ext, cmap=ListedColormap(['#d9c9b8', '#b9dca8', '#2e8b57']), vmin=1, vmax=3)
for f in feats:
    g = shape(f['geometry']); x, y = g.exterior.xy
    ax.plot(x, y, color='black', lw=0.8)
    ax.text(f['properties']['lon'], f['properties']['lat'], f['id'], fontsize=6, ha='center')
ax.set_title(f"Safe ground: light green = outside landslide/wildfire/coastal flood ({summary['km2_safe_ls_wf_coast']:.0f} km2)\n"
             f"dark green = buildable (slope<8, >5 m, 100 m margin; {summary['km2_buildable']:.0f} km2), outlines = village sites", fontsize=9)
for ax in axs: ax.set_aspect(1 / math.cos(math.radians(lat0)))
fig.suptitle('Siargao: where 108,183 residents can live (PangeAI export_grid 57c7b1a4a9f46a7e)', fontsize=11)
fig.tight_layout()
import os; os.makedirs('docs', exist_ok=True)
fig.savefig('docs/siargao_safe_ground.png')
