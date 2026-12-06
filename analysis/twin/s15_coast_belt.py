"""Step 15: the 300 m coast belt measured from the real shoreline (coastal_belt_300m_v2.geojson).

The plan's first belt outline (data/siargao/coastal_belt_300m.geojson) is a simplified ring that cuts straight across
headlands, the town front of General Luna among them, so its PangeAI reading (read_sites 4cc0f548470769ef) left out
land that is within 300 m of the sea. This step draws the belt again:
  - sea: ESA WorldCover 2021 water and mangrove (tidal ground) that connect to the edge of the scene, after closing
    channels narrower than about 40 m (a 2 pixel opening), so a creek does not carry the belt inland. The shoreline is
    therefore the landward edge of the mangrove, which is the cautious reading.
  - belt: land inside PangeAI's city boundary cells (export_grid 57c7b1a4a9f46a7e) that is tidal mangrove or lies
    within 300 m of that shoreline
  - pieces smaller than 1 ha are dropped, holes smaller than 2 ha are filled, the outline is simplified by
    about 60 m and written to 4 decimals, and the
    belt is cut into tiles of 0.1 degrees, so the whole belt fits one save_shapes call (2,000 vertices)
The file is then saved and read with PangeAI (save_shapes, read_sites); the receipts are in data/siargao/call_log.csv.
The first outline stays in the repository because the farm, yard, wetland and lighting layers were sited against it.

Output: data/siargao/coastal_belt_300m_v2.geojson and a printed comparison with the first outline.
"""
import json
import numpy as np
import shapely
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage as nd
from shapely.geometry import Polygon, shape, box, mapping
from shapely.ops import unary_union
from common import *

lc = raw('worldcover_2021.tif')[0]
water = (lc == 80) | (lc == 0)
tr_geo = from_origin(W, N, 1 / 12000, 1 / 12000)
B, valid, r = pangeai_grid()
ys = N - (np.arange(LC_H) + 0.5) / 12000
xs = W + (np.arange(LC_W) + 0.5) / 12000
yy = np.clip((ys - r.bounds.top) / -r.res[1], 0, r.height - 1).astype(int)
xx = np.clip((xs - r.bounds.left) / r.res[0], 0, r.width - 1).astype(int)
inside = ((ys <= r.bounds.top) & (ys >= r.bounds.bottom))[:, None] & ((xs >= r.bounds.left) & (xs <= r.bounds.right))[None, :]
city = valid[np.ix_(yy, xx)] & inside
land = city & ~water

tidal = water | (lc == 95)
opened = nd.binary_opening(tidal, structure=nd.generate_binary_structure(2, 2), iterations=2)
lab, n = nd.label(opened)
edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])
sea = np.isin(lab, edge[edge > 0])
dist = nd.distance_transform_edt(~sea, sampling=(PY, PX))
belt = land & (dist <= 300.0)
print('of the belt, mangrove: %.0f ha' % ((belt & (lc == 95)).sum() * PX * PY / 1e4))

ha = PX * PY / 1e4
old_shape = shape(json.load(open(PLAN + 'coastal_belt_300m.geojson'))['features'][0]['geometry'])
ras = lambda g: features.rasterize([(g, 1)], out_shape=lc.shape, transform=tr_geo, fill=0, dtype='uint8') > 0
old = ras(old_shape) & land
seaward = land & ~ras(Polygon(old_shape.exterior))
print('land within 300 m of the sea: %.0f ha' % (belt.sum() * ha))
print('first outline on land: %.0f ha; of the new belt %.0f ha lie inside it and %.0f ha outside it' % (old.sum() * ha, (belt & old).sum() * ha, (belt & ~old).sum() * ha))
print('first outline land that is farther than 300 m from the sea: %.0f ha' % ((old & ~belt).sum() * ha))
print('land seaward of the first outline: %.0f ha, of it within 300 m: %.0f ha' % (seaward.sum() * ha, (seaward & belt).sum() * ha))

polys = [shape(g) for g, v in features.shapes(belt.astype('uint8'), mask=belt, transform=tr_geo) if v == 1]
deg_m = 110600.0
TOL = 60.0
polys = [p for p in polys if p.area * deg_m * deg_m * np.cos(np.radians(9.9)) >= 10000]
nohole = lambda q: Polygon(q.exterior, [i for i in q.interiors if Polygon(i).area * deg_m * deg_m >= 20000])   # holes under 2 ha are filled
geom = unary_union([nohole(q) for q in polys]).buffer(0).simplify(TOL / deg_m, preserve_topology=True).buffer(0)
geom = unary_union([nohole(q) for q in (geom.geoms if hasattr(geom, 'geoms') else [geom])])
feats = []
T = 0.1
for ix in range(int((E - W) / T) + 1):
    for iy in range(int((N - S) / T) + 1):
        cell = box(W + ix * T, S + iy * T, W + (ix + 1) * T, S + (iy + 1) * T)
        g = geom.intersection(cell)
        if g.is_empty:
            continue
        parts = [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 0]
        if not parts:
            continue
        g = unary_union(parts)
        nv = sum(len(p.exterior.coords) + sum(len(i.coords) for i in p.interiors) for p in (g.geoms if hasattr(g, 'geoms') else [g]))
        g = shapely.set_precision(g, 0.0001)          # 4 decimals is about 11 m, the size of one land-cover pixel
        g = unary_union([nohole(q) for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area * deg_m * deg_m > 10000])
        rnd = json.loads(json.dumps(mapping(g)), parse_float=lambda s: round(float(s), 4))
        assert shape(rnd).is_valid and not g.is_empty, (ix, iy)
        g = shape(rnd)
        nv = sum(len(q.exterior.coords) + sum(len(i.coords) for i in q.interiors) for q in (g.geoms if hasattr(g, 'geoms') else [g]))
        feats.append({'type': 'Feature', 'id': 'belt_%02d_%02d' % (ix, iy), 'properties': {'name': 'Coast belt, 300 m from the shoreline, tile %d/%d' % (ix, iy), 'vertices': nv}, 'geometry': rnd})
area = sum(shape(f['geometry']).area for f in feats) * deg_m * deg_m * np.cos(np.radians(9.9)) / 1e4
print('%d tiles, %d vertices, %.0f ha as polygons' % (len(feats), sum(f['properties']['vertices'] for f in feats), area))
txt = json.dumps({'type': 'FeatureCollection', 'features': feats}, separators=(',', ':'))
open(PLAN + 'coastal_belt_300m_v2.geojson', 'w').write(txt)
print('wrote', len(txt), 'bytes')
