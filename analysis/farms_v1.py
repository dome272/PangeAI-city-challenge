"""Farms v1: fields, pasture and one raised farm mound (animal refuge) per village.

Rules (our own, stated in data/siargao/farms_v1.md):
  farm land  = open land today (ESA WorldCover 2021 grassland or cropland, read from the twin's 10 m cover raster
               twin/data/cover_today.png built by analysis/twin/s05_plan_basemap.py), on 100 m PangeAI cells outside the
               landslide, wildfire and coastal flood zones (export_grid 57c7b1a4a9f46a7e, zone rules list_layers
               a453cb4bd9b84973), outside the 300 m coast belt and the village sites, within 3 km of the village it
               serves (each pixel goes to its nearest village). Patches under 0.5 ha are dropped. No forest is cleared.
  upland     = farm land on cells at or above 20 m (the plan's tsunami refuge line, tsunami_v1.md). Livestock grazes here
               where it exists.
  mound      = one raised earthen farm mound per village (after the Bangladesh 'killa'), on the highest farm-land pixel
               that leaves room for a full-size mound (else the pixel furthest from the patch edge). Height = 20 m minus
               ground, kept between 5 m (the low end of Dominic's 5-10 m idea) and 15 m (Banglapedia: killas are
               'usually 10 to 15m high'). Top 100 m x 100 m where the patch allows (Dialogue Earth's large killa: 100 m x 100 m, about
               4 m high, 300-400 livestock); smaller where it does not, but never under 25 m (Banglapedia: top 9-25 m).
               Side slope 1:2 (illustration).
Ground height at each mound is the PangeAI read_sites point value (30 m DEM, farm_site_check_v1.csv, call_ids
a7fe0de554afd196 and 44bf9cc4b1b72a4b) once that check exists; before it, the 100 m grid cell mean is used to pick the spot.
Output: data/siargao/farms_v1.json, data/siargao/farms_v1.geojson
"""
import csv, json, math, os, sys
import numpy as np
from PIL import Image
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage as nd
from shapely.geometry import shape, mapping, Point
from shapely.ops import unary_union
sys.path.insert(0, 'analysis/twin')
from common import W, N, LC_W, LC_H, PLAN, pangeai_grid

GRASS, CROP = 3, 4
RADIUS_M, MIN_HA, REFUGE_LINE = 3000, 0.5, 20.0
H_MIN, H_MAX, TOP_MAX, TOP_MIN, SLOPE = 5.0, 15.0, 100.0, 25.0, 2.0

cov = np.array(Image.open('twin/data/cover_today.png'))
B, valid, r = pangeai_grid()
lat = N - (np.arange(LC_H) + 0.5) / 12000
lon = W + (np.arange(LC_W) + 0.5) / 12000
gy = np.floor((r.bounds.top - lat) / r.res[1]).astype(int)
gx = np.floor((lon - r.bounds.left) / r.res[0]).astype(int)
inside = ((gy >= 0) & (gy < r.height))[:, None] & ((gx >= 0) & (gx < r.width))[None, :]
gy, gx = np.clip(gy, 0, r.height - 1), np.clip(gx, 0, r.width - 1)
up = lambda k: np.nan_to_num(B[k])[np.ix_(gy, gx)]
safe = inside & valid[np.ix_(gy, gx)] & (up('landslide:in_zone') == 0) & (up('wildfire:in_zone') == 0) & (up('flood_coast') == 0)
elev = up('elevation')
coast_km = nd.distance_transform_edt(valid) * 0.1   # 100 m cells to the edge of the boundary grid, km (rough)

tr = from_origin(W, N, 1 / 12000, 1 / 12000)
ras = lambda shapes: features.rasterize(shapes, out_shape=cov.shape, transform=tr, fill=0, dtype='int32')
belt = ras([(shape(json.load(open(PLAN + 'coastal_belt_300m.geojson'))['features'][0]['geometry']), 1)]) > 0
vill = json.load(open(PLAN + 'villages_v1.geojson'))['features']
vm = ras([(shape(v['geometry']), i + 1) for i, v in enumerate(vill)])
openl = ((cov == GRASS) | (cov == CROP)) & safe & ~belt & (vm == 0)
dist, (iy, ix) = nd.distance_transform_edt(vm == 0, sampling=10, return_indices=True)
farm = openl & (dist <= RADIUS_M)
lab, n = nd.label(farm, structure=np.ones((3, 3)))
size_ha = nd.sum(farm, lab, range(1, n + 1)) / 100
farm &= np.isin(lab, 1 + np.nonzero(size_ha >= MIN_HA)[0])
owner = np.where(farm, vm[iy, ix], 0)

CHECK = PLAN + 'farm_site_check_v1.csv'
pt = {r['site']: r for r in csv.DictReader(open(CHECK))} if os.path.exists(CHECK) else {}
out, feats = {'rule': __doc__.strip(), 'grid_call_id': '57c7b1a4a9f46a7e', 'villages': []}, []
for i, v in enumerate(vill):
    vid = v['properties'].get('id') or v.get('id')
    m = owner == i + 1
    ha = m.sum() / 100
    rec = {'village': vid, 'residents': v['properties']['residents'], 'farm_ha': round(ha, 2),
           'grass_ha': round((m & (cov == GRASS)).sum() / 100, 2), 'crop_ha': round((m & (cov == CROP)).sum() / 100, 2),
           'upland_ha': round((m & (elev >= REFUGE_LINE)).sum() / 100, 2)}
    if ha:
        geoms = [shape(g) for g, val in features.shapes(m.astype('uint8'), mask=m, transform=tr) if val == 1]
        g = unary_union(geoms).simplify(0.00005).buffer(0)
        feats.append({'type': 'Feature', 'properties': {'kind': 'farm_land', 'village': vid, 'ha': rec['farm_ha'],
                      'upland_ha': rec['upland_ha']}, 'geometry': mapping(g)})
        e = nd.distance_transform_edt(m, sampling=10)
        room = m & (e >= TOP_MAX / 2 + SLOPE * H_MAX)
        score = np.where(room, elev, -1) if room.any() else np.where(m, e + 0.01 * elev, -1)
        y, x = np.unravel_index(int(score.argmax()), m.shape)
        ground = float(elev[y, x]); edge = float(e[y, x]); src = 'grid 57c7b1a4a9f46a7e'
        if f'M-{vid}' in pt:
            ground, src = float(pt[f'M-{vid}']['elevation_m']), 'read_sites ' + pt[f'M-{vid}']['call_id']
        h = float(np.clip(REFUGE_LINE - ground, H_MIN, H_MAX))
        top = float(min(TOP_MAX, 2 * (edge - SLOPE * h)))
        rec['mound'] = {'lon': round(float(lon[x]), 5), 'lat': round(float(lat[y]), 5), 'ground_m': round(ground, 1), 'ground_source': src,
                        'height_m': round(h, 1), 'top_m': round(top, 0) if top >= TOP_MIN else TOP_MIN,
                        'top_elev_m': round(ground + h, 1),
                        'coast_km': round(float(coast_km[gy[y], gx[x]]), 1), 'fits_patch': top >= TOP_MIN,
                        'reaches_refuge_line': ground + h >= REFUGE_LINE}
        feats.append({'type': 'Feature', 'properties': {'kind': 'farm_mound', 'village': vid, **rec['mound']},
                      'geometry': mapping(Point(rec['mound']['lon'], rec['mound']['lat']))})
    out['villages'].append(rec)
    print(rec)
tot = lambda k: round(sum(x[k] for x in out['villages']), 2)
out['total'] = {k: tot(k) for k in ('farm_ha', 'grass_ha', 'crop_ha', 'upland_ha')}
print(out['total'])
json.dump(out, open(PLAN + 'farms_v1.json', 'w'), indent=1)
json.dump({'type': 'FeatureCollection', 'features': feats}, open(PLAN + 'farms_v1.geojson', 'w'))
