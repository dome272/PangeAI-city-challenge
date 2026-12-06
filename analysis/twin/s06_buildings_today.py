"""Step 6: today's buildings as simple boxes for the twin's "today" view.

Source: Overture Maps 2026-11-18.0 building footprints in the scene box (36,636; the release PangeAI export_features
serves). The data carries no heights here, so every box is drawn one storey high; that height is a drawing choice.
Each footprint is reduced to its smallest enclosing rotated rectangle.

Output: twin/data/buildings_today.json (count, source, and the boxes as base64 little-endian float32:
x, z, width, depth, rotation, in_city per building)
"""
import base64, json, math
import numpy as np
from shapely.geometry import shape
from common import *

B, valid, r = pangeai_grid()
feats = json.load(open(f'{RAW}/overture_buildings.geojson'))['features']
rows, n_city = [], 0
for f in feats:
    g = shape(f['geometry'])
    if g.is_empty:
        continue
    if g.geom_type != 'Polygon':
        g = max(g.geoms, key=lambda q: q.area)
    xy = np.c_[to_scene(*np.array(g.exterior.coords).T)]
    from shapely.geometry import Polygon
    mr = Polygon(xy).minimum_rotated_rectangle
    c = np.array(mr.exterior.coords)[:4]
    e0, e1 = c[1] - c[0], c[2] - c[1]
    w, d = np.hypot(*e0), np.hypot(*e1)
    if w < 1.5 or d < 1.5 or w * d > 20000:
        continue
    cx, cz = c.mean(0)
    lon, lat = cx / MX + LON0, LAT0 - cz / MY
    col, row = int((lon - r.bounds.left) / r.res[0]), int((r.bounds.top - lat) / r.res[1])
    city = 0 <= row < r.height and 0 <= col < r.width and bool(valid[row, col])
    n_city += city
    rows.append((cx, cz, w, d, math.atan2(e0[1], e0[0]), 1.0 if city else 0.0))
a = np.array(rows, '<f4')
json.dump({'count': len(a), 'in_city_cells': int(n_city), 'fields': ['x', 'z', 'width', 'depth', 'rotation', 'in_city'],
           'footprint_m2_in_city': float((a[:, 2] * a[:, 3] * a[:, 5]).sum()),
           'source': 'Overture Maps 2026-11-18.0 buildings, clipped to the scene box; boxes are minimum rotated rectangles',
           'data_b64': base64.b64encode(a.tobytes()).decode()},
          open(f'{OUT}/buildings_today.json', 'w'))
print('buildings', len(a), 'in city cells', n_city, 'rect footprint in city m2', round(float((a[:, 2] * a[:, 3] * a[:, 5]).sum())))
