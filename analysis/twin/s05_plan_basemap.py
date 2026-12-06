"""Step 5: land-cover rasters (today and redesign) and the redesign base map, 10 m.

Today's cover is ESA WorldCover 2021 v200, recoded. The redesign cover applies the plan's rules to it:
  - replanting_plan.md step 2: inside the 300 m coast belt, built-up, bare and grass land becomes mangrove and beach forest
  - replanting_plan.md step 3: outside the villages, the rest of the built-up and bare land returns to forest
  - the airport and the plan's road corridors stay as they are; cropland stays
  - inside the villages only house lots, lanes, hub squares and shelter sites are cleared (step 4 of s04_villages.py)
The redesign base map is today's image with those changes painted in: replanted land takes the colour of the nearest
forest or mangrove, a little lighter so young planting can be told apart; cleared village land is drawn as gardens.

Areas printed at the end are measured on these rasters (our own measurement, for checking against the plan).

Output: twin/data/cover_today.png, cover_plan.png (class codes), zones.png, basemap_plan.webp, cache/cover_stats.json
"""
import json, sys
import numpy as np
from PIL import Image
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage as nd
from shapely.geometry import LineString, Polygon, shape
from shapely import affinity
from common import *

CODES = {80: 0, 10: 1, 20: 2, 30: 3, 40: 4, 50: 5, 60: 6, 90: 7, 95: 8}
NAMES = ['water', 'tree cover', 'shrubland', 'grassland', 'cropland', 'built-up', 'bare', 'wetland', 'mangroves',
         'replanted forest', 'replanted mangrove and beach forest', 'village: cleared for homes and lanes', 'road corridor']
WATER, TREE, SHRUB, GRASS, CROP, BUILT, BARE, WET, MANG, RE_FOREST, RE_COAST, CLEARED, ROAD = range(13)

lc = raw('worldcover_2021.tif')[0]
cover = np.zeros(lc.shape, 'uint8')
for k, v in CODES.items():
    cover[lc == k] = v

tr_geo = from_origin(W, N, 1 / 12000, 1 / 12000)
tr_scene = from_origin(-SX / 2, SZ / 2, PX, PY)
flip = lambda g: affinity.scale(g, 1, -1, origin=(0, 0))
ras = lambda shapes, tr, **kw: features.rasterize(shapes, out_shape=lc.shape, transform=tr, fill=0, dtype='uint8', **kw)

belt = ras([(shape(json.load(open(PLAN + 'coastal_belt_300m.geojson'))['features'][0]['geometry']), 1)], tr_geo) > 0
mp = json.load(open(PLAN + 'master_plan_v4.geojson'))['features']
airport = ras([(shape(f['geometry']).buffer(0.0004), 1) for f in mp if f['properties']['kind'] == 'airport'], tr_geo) > 0
roads = json.load(open(f'{OUT}/roads.json'))['roads']
lines = lambda pred: [(flip(LineString(np.array(r['xz']).reshape(-1, 2))), 1) for r in roads if pred(r) and len(r['xz']) >= 4]
road_plan = ras(lines(lambda r: bool(r.get('role'))), tr_scene, all_touched=True) > 0
road_today = ras(lines(lambda r: r['cls'] in ('primary', 'secondary', 'tertiary')), tr_scene, all_touched=True) > 0
vm = cache_load('village_masks')
vmask, cmask, lmask = vm['vmask'], vm['cmask'], vm['lmask']

# the city: PangeAI's boundary cells (export_grid 57c7b1a4a9f46a7e), brought to the 10 m grid
B, valid, r = pangeai_grid()
yy = np.clip(((N - (np.arange(LC_H) + 0.5) / 12000) - r.bounds.top) / -r.res[1], 0, r.height - 1).astype(int)
xx = np.clip(((W + (np.arange(LC_W) + 0.5) / 12000) - r.bounds.left) / r.res[0], 0, r.width - 1).astype(int)
inside = ((N - (np.arange(LC_H) + 0.5) / 12000) <= r.bounds.top)[:, None] & ((N - (np.arange(LC_H) + 0.5) / 12000) >= r.bounds.bottom)[:, None] \
    & ((W + (np.arange(LC_W) + 0.5) / 12000) >= r.bounds.left)[None, :] & ((W + (np.arange(LC_W) + 0.5) / 12000) <= r.bounds.right)[None, :]
city = valid[np.ix_(yy, xx)] & inside

today = cover.copy()
today[road_today & (cover != WATER)] = ROAD

plan = cover.copy()
settle = np.isin(cover, (BUILT, BARE)) & city & (vmask == 0) & ~airport
plan[settle & ~belt] = RE_FOREST
plan[city & belt & np.isin(cover, (BUILT, BARE, GRASS)) & ~airport & (vmask == 0)] = RE_COAST
plan[(cmask > 0) & (cover != WATER)] = CLEARED
plan[road_plan & (cover != WATER)] = ROAD

# 20 m zone masks for outlines and tints in the twin: red = village number x 25, green = coast belt on land, blue = airport
zones = np.zeros((LC_H // 2, LC_W // 2, 3), 'uint8')
pool = lambda m: m.reshape(LC_H // 2, 2, LC_W // 2, 2).max((1, 3))
zones[..., 0] = pool(vmask) * 25
# The plan's belt outline is simplified (replanting_plan.md says so) and cuts straight across some headlands, General Luna
# among them, so land in front of it would be drawn as if it were outside the belt. For the tint and the click target the
# twin also counts the land on the seaward side of that outline. The plan's own numbers and the replanting drawn above still
# use the outline exactly as saved.
belt_shape = shape(json.load(open(PLAN + 'coastal_belt_300m.geojson'))['features'][0]['geometry'])
seaward = city & (cover != WATER) & ~(ras([(Polygon(belt_shape.exterior), 1)], tr_geo) > 0)
print('coast belt as drawn: %.0f ha inside the plan outline, %.0f ha of land seaward of it' % ((belt & city & (cover != WATER)).sum() * PX * PY / 1e4, seaward.sum() * PX * PY / 1e4))
zones[..., 1] = pool(((belt | seaward) & city & (cover != WATER)).astype('uint8')) * 255
zones[..., 2] = pool(airport.astype('uint8')) * 255
Image.fromarray(zones).save(f'{OUT}/zones.png', optimize=True)
Image.fromarray(today).save(f'{OUT}/cover_today.png', optimize=True)
Image.fromarray(plan).save(f'{OUT}/cover_plan.png', optimize=True)

ha = PX * PY / 10000
stats = {'pixel_ha': ha,
         'city_ha_by_class_today': {NAMES[i]: round(float(((cover == i) & city).sum() * ha), 1) for i in range(9)},
         'belt_ha_by_class_today': {NAMES[i]: round(float(((cover == i) & city & belt).sum() * ha), 1) for i in range(9)},
         'plan_ha': {'replanted forest': round(float((plan == RE_FOREST).sum() * ha), 1),
                     'replanted mangrove and beach forest': round(float((plan == RE_COAST).sum() * ha), 1),
                     'village cleared': round(float((plan == CLEARED).sum() * ha), 1),
                     'village sites': round(float((vmask > 0).sum() * ha), 1),
                     'built-up kept (airport, road surfaces)': round(float(((plan == BUILT) & city).sum() * ha), 1),
                     'mangroves standing today': round(float(((cover == MANG) & city).sum() * ha), 1)},
         'city_share_today': {NAMES[i]: round(float(((cover == i) & city).sum() / (city & (cover != WATER)).sum()), 4) for i in range(1, 9)}}
json.dump(stats, open(f'{CACHE}/cover_stats.json', 'w'), indent=1)
print(json.dumps(stats, indent=1))

# ---- redesign base map
bm = cache_load('basemap')
land, sea = bm['land'].astype('float32'), bm['sea'].astype('float32')
water = lc == 80
out = land.copy()


def forest_tile(donor, size=192):
    """A patch of real forest from the image, mirrored so it tiles without seams: the texture for replanted land."""
    depth = nd.distance_transform_edt(donor)
    cy, cx = np.unravel_index(np.argmax(depth), depth.shape)
    h = size // 2
    cy, cx = int(np.clip(cy, h, LC_H - h)), int(np.clip(cx, h, LC_W - h))
    patch = land[:, cy - h:cy + h, cx - h:cx + h]
    patch = np.concatenate([patch, patch[:, ::-1]], 1)
    return np.concatenate([patch, patch[:, :, ::-1]], 2), float(depth[cy, cx])


tree = cover == TREE
yy2, xx2 = np.mgrid[0:LC_H, 0:LC_W]
tile, depth_px = forest_tile(tree)
print('forest texture patch taken', round(depth_px * 10), 'm inside the forest')
tex = tile[:, yy2 % tile.shape[1], xx2 % tile.shape[2]]
# scattered houses that the 10 m land cover does not class as built-up: painted over too (picture only, classes unchanged)
bld = json.load(open(f'{RAW}/overture_buildings.geojson'))['features']
old = ras([(shape(f['geometry']), 1) for f in bld], tr_geo, all_touched=True) > 0
old = nd.binary_dilation(old, iterations=1) & city & (vmask == 0) & ~airport
re_f = (nd.binary_dilation(plan == RE_FOREST, iterations=1) | (old & ~belt)) & ~water & (plan != CLEARED) & (plan != ROAD) & ~airport
re_c = (nd.binary_dilation(plan == RE_COAST, iterations=1) | (old & belt)) & ~water & (plan != CLEARED) & (plan != ROAD) & ~airport
for mask, tint, k in ((re_f, np.array([112, 176, 84], 'float32'), 0.22), (re_c, np.array([86, 172, 128], 'float32'), 0.30)):
    a = nd.gaussian_filter(mask.astype('float32'), 0.8)[None]
    out = out * (1 - a) + (tex * (1 - k) + tint[:, None, None] * k) * a

# under the canopy viaducts the old road bed is drawn as forest floor (picture only; the land-cover class stays "road corridor")
via_lines = []
for r in roads:
    v = r.get('via')
    if not v:
        continue
    xz = np.array(r['xz']).reshape(-1, 2)
    i = 0
    while i < len(v):
        if v[i] == '1':
            j = i
            while j + 1 < len(v) and v[j + 1] == '1':
                j += 1
            if j > i:
                via_lines.append((flip(LineString(xz[max(0, i - 1):j + 2])), 1))
            i = j + 1
        else:
            i += 1
under = nd.binary_dilation(ras(via_lines, tr_scene, all_touched=True) > 0, iterations=1) & ~water
a = nd.gaussian_filter(under.astype('float32'), 1.0)[None] * 0.9
out = out * (1 - a) + (tex * 0.86 + np.array([70, 120, 60], 'float32')[:, None, None] * 0.14) * a

garden = np.array([150, 182, 112], 'float32')[:, None, None]
lane = np.array([212, 202, 168], 'float32')[:, None, None]
ka = nd.gaussian_filter((plan == CLEARED).astype('float32'), 0.6)[None] * 0.8
out = out * (1 - ka) + garden * ka
kl = nd.gaussian_filter(((lmask > 0) & (plan == CLEARED)).astype('float32'), 0.5)[None] * 0.7
out = out * (1 - kl) + lane * kl

a = nd.gaussian_filter(water.astype('float32'), 0.7)[None]
out = out * (1 - a) + sea * a
out8 = np.clip(out, 0, 255).astype('uint8').transpose(1, 2, 0)
Image.fromarray(out8).save(f'{OUT}/basemap_plan.webp', quality=90, method=6)
if len(sys.argv) > 1:
    im = Image.fromarray(out8)
    im.resize((825, 1140), Image.LANCZOS).save(sys.argv[1] + '/plan_all.png')
    im.crop((2500, 3500, 3300, 4300)).save(sys.argv[1] + '/plan_GL.png')
    im.crop((900, 1900, 1700, 2700)).save(sys.argv[1] + '/plan_V01.png')
