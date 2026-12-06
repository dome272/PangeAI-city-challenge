"""Building yards v1: a bamboo nursery and grove plus a timber workshop for every village.

Rules (our own, stated in data/siargao/building_yards_v1.md):
  workshop yard = one per village, a 70 m x 50 m clearing INSIDE the village site (so it stays outside the landslide,
                  wildfire and coastal flood zones the villages were sited to avoid), on the spot nearest the village hub
                  that keeps 8 m clear of every drawn home, lane, path, shelter and tower in the twin's illustrative
                  layout (twin/data/villages.json, analysis/twin/s04_villages.py). It holds the nursery beds, the borate
                  soaking tanks, the drying sheds and the coconut saw shed.
  grove stage 1 = land the plan already replants inland (replanting_plan.md step 3: old built-up and bare land outside
                  the villages; twin/data/cover_plan.png class 'replanted forest'), within 3 km of a village and on
                  100 m PangeAI cells inside the city boundary and outside the landslide zone (so culms can be cut and
                  carried out safely) and the coastal flood zone (bamboo does not take salt water) (export_grid
                  57c7b1a4a9f46a7e, zone rules list_layers a453cb4bd9b84973). Each pixel goes to its
                  nearest village. Patches under 0.2 ha are dropped.
  grove stage 2 = OPTION, not decided: grassland today (ESA WorldCover 2021) under the same rules, outside the 300 m
                  coast belt and outside the farm land of farms_v1.
  Groves of both stages also stay off the constructed wetlands of water_loop_v1.
Supply and demand numbers use cited figures only (see the SRC dict); everything else is marked as our assumption.
Output: data/siargao/building_yards_v1.json, data/siargao/building_yards_v1.geojson
"""
import json, os, sys, base64
import numpy as np
from PIL import Image
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage as nd
from shapely.geometry import shape, mapping, Polygon, Point, LineString, box
from shapely.ops import unary_union
from shapely import affinity
sys.path.insert(0, 'analysis/twin')
from common import W, N, LC_W, LC_H, PLAN, MX, MY, LON0, LAT0, pangeai_grid

RE_FOREST, GRASS = 9, 3
RADIUS_M, MIN_HA, YARD_W, YARD_D, CLEAR_M = 3000, 0.2, 70.0, 50.0, 8.0

# cited figures (quoted in building_yards_v1.md with links)
SRC = {
    'bundi_ha_per_building_yr': 0.29,     # Bundi et al. 2024: 0.29 ha supplies the bamboo for one CBF building a year
    'bundi_kg_per_building': 4037,        # Bundi et al. 2024: culm mass in one CBF building (dry basis)
    'bundi_culms_ha_yr': 429,             # Bundi et al. 2024: harvestable mature culms per ha per year (B. vulgaris proxy)
    'aciar_clumps_ha': 204,               # Malab et al. 2009 (ACIAR PR129) p.27: B. blumeana planted at 204 clumps/ha
    'aciar_culms_clump_yr': 4,            # Malab et al. 2009 p.26 / Virtucio p.21: four culms harvested per clump
    'aciar_first_harvest_yr': 4,          # Malab et al. 2009 p.26: harvested 4 years after planting
    'fao_m3_per_palm': 0.30,              # FAO W7731E ch.2: sawn lumber recovery 0.30 m3 per tree
    'fao_palms_per_day': 15,              # FAO W7731E annex 3: chainsaw-table saw kit, 15 trees a day
    'fao_bdft_per_day': 1500,             # same kit: 1,500 board feet per 8-hour day
}
WORKDAYS = 250                            # our assumption: saw days a year per yard
HOME_EQ_PER_BUILDING = 1.0                # our assumption: one home takes as much bamboo as one Bundi CBF building

lc_plan = np.array(Image.open('twin/data/cover_plan.png'))
lc_today = np.array(Image.open('twin/data/cover_today.png'))
B, valid, r = pangeai_grid()
lat = N - (np.arange(LC_H) + 0.5) / 12000
lon = W + (np.arange(LC_W) + 0.5) / 12000
gy = np.clip(np.floor((r.bounds.top - lat) / r.res[1]).astype(int), 0, r.height - 1)
gx = np.clip(np.floor((lon - r.bounds.left) / r.res[0]).astype(int), 0, r.width - 1)
up = lambda k: np.nan_to_num(B[k])[np.ix_(gy, gx)]
ls = up('landslide:in_zone') > 0
fc = up('flood_coast') > 0
inside = valid[np.ix_(gy, gx)]
wf = up('wildfire:in_zone') > 0
tr = from_origin(W, N, 1 / 12000, 1 / 12000)
ras = lambda shapes: features.rasterize(shapes, out_shape=lc_plan.shape, transform=tr, fill=0, dtype='int32')
vill = json.load(open(PLAN + 'villages_v1.geojson'))['features']
vm = ras([(shape(v['geometry']), i + 1) for i, v in enumerate(vill)])
belt = ras([(shape(json.load(open(PLAN + 'coastal_belt_300m.geojson'))['features'][0]['geometry']), 1)]) > 0
farm_file = PLAN + 'farms_v1.geojson'
farm = ras([(shape(f['geometry']), 1) for f in json.load(open(farm_file))['features'] if f['properties']['kind'] == 'farm_land']) > 0 \
    if os.path.exists(farm_file) else np.zeros_like(belt)
water_file = PLAN + 'water_loop_v1.geojson'                # constructed wetlands of the water loop stay wetlands
wet = ras([(shape(f['geometry']), 1) for f in json.load(open(water_file))['features'] if f['geometry']['type'] in ('Polygon', 'MultiPolygon')]) > 0 \
    if os.path.exists(water_file) else np.zeros_like(belt)
dist, (iy, ix) = nd.distance_transform_edt(vm == 0, sampling=10, return_indices=True)
near = (vm == 0) & (dist <= RADIUS_M) & ~ls & ~fc & inside & ~wet


def keep_patches(m):
    lab, n = nd.label(m, structure=np.ones((3, 3)))
    size_ha = nd.sum(m, lab, range(1, n + 1)) / 100
    return m & np.isin(lab, 1 + np.nonzero(size_ha >= MIN_HA)[0])


stage1 = keep_patches(near & (lc_plan == RE_FOREST))
stage2 = keep_patches(near & (lc_plan == GRASS) & (lc_today == GRASS) & ~belt & ~farm)
owner = vm[iy, ix]
PIX_HA = 0.0084239                          # one 10 m WorldCover pixel at this latitude (twin.json checks.cover.pixel_ha)

# ---- workshop yard sites, in scene metres (x east, z south), from the twin's illustrative village layout
V = json.load(open('twin/data/villages.json'))['villages']
s2ll = lambda x, z: (LON0 + x / MX, LAT0 - z / MY)


def yard_site(v):
    ring = Polygon(np.array(v['ring']).reshape(-1, 2))
    hs = np.frombuffer(base64.b64decode(v['houses']), '<f4').reshape(-1, 4)
    blocked = [Point(x, z).buffer(6) for x, z in hs[:, :2]]
    blocked += [LineString(np.array(l).reshape(-1, 2)).buffer(3) for l in v['lanes'] + v.get('paths', [])]
    blocked += [Point(s['x'], s['z']).buffer(max(s.get('clear_r', 20), s.get('w', 0) / 2 + 5)) for s in v['shelters']]
    blocked += [Point(t['x'], t['z']).buffer(15) for t in v['towers']]
    blocked.append(Point(v['hub']['x'], v['hub']['z']).buffer(v['hub']['r']))
    blk = unary_union(blocked).buffer(CLEAR_M)
    hx, hz = v['hub']['x'], v['hub']['z']
    best = None
    for rad in np.arange(v['hub']['r'] + 40, 2500, 10):
        for a in np.linspace(0, 2 * np.pi, max(12, int(rad / 8)), endpoint=False):
            cx, cz = hx + rad * np.cos(a), hz + rad * np.sin(a)
            for rot in (0, np.pi / 4, np.pi / 2, 3 * np.pi / 4):
                rect = affinity.rotate(box(cx - YARD_W / 2, cz - YARD_D / 2, cx + YARD_W / 2, cz + YARD_D / 2), rot, use_radians=True)
                if ring.contains(rect) and not rect.intersects(blk):
                    best = (cx, cz, rot, rect, rad)
                    break
            if best: break
        if best: break
    return best


out = {'rule': __doc__.strip(), 'sources': SRC, 'assumptions': {'saw_workdays_per_year': WORKDAYS, 'home_equivalent_per_cbf_building': HOME_EQ_PER_BUILDING,
       'yard_m': [YARD_W, YARD_D]}, 'grid_call_id': '57c7b1a4a9f46a7e', 'villages': []}
feats = []
culms_ha = SRC['aciar_clumps_ha'] * SRC['aciar_culms_clump_yr']
for i, f in enumerate(vill):
    vid = f'V{i + 1:02d}'
    v = next(x for x in V if x['id'] == vid)
    rec = {'village': vid, 'residents': v['residents'], 'homes': v['homes']}
    for name, m in (('stage1', stage1), ('stage2', stage2)):
        mm = m & (owner == i + 1)
        ha = round(float(mm.sum() * PIX_HA), 1)
        rec[f'{name}_ha'] = ha
        rec[f'{name}_wildfire_ha'] = round(float((mm & wf).sum() * PIX_HA), 1)
        if ha:
            g = unary_union([shape(g) for g, val in features.shapes(mm.astype('uint8'), mask=mm, transform=tr) if val == 1]).simplify(0.00008).buffer(0)
            feats.append({'type': 'Feature', 'properties': {'kind': f'bamboo_grove_{name}', 'village': vid, 'ha': ha}, 'geometry': mapping(g)})
    for name in ('stage1', 'stage2'):
        ha = rec[f'{name}_ha']
        rec[f'{name}_clumps'] = int(round(ha * SRC['aciar_clumps_ha'], -1))
        rec[f'{name}_culms_yr_low'] = int(round(ha * SRC['bundi_culms_ha_yr'], -1))
        rec[f'{name}_culms_yr_high'] = int(round(ha * culms_ha, -1))
        rec[f'{name}_homes_yr'] = round(ha / SRC['bundi_ha_per_building_yr'] / HOME_EQ_PER_BUILDING, 0)
    site = yard_site(v)
    if site:
        cx, cz, rot, rect, rad = site
        lo, la = s2ll(cx, cz)
        ring_ll = [list(map(lambda t: round(t, 6), s2ll(x, z))) for x, z in rect.exterior.coords]
        rec['yard'] = {'x': round(float(cx), 1), 'z': round(float(cz), 1), 'rot': round(rot, 4), 'lon': round(float(lo), 6), 'lat': round(float(la), 6),
                       'hub_m': round(float(rad), 0), 'area_m2': YARD_W * YARD_D}
        feats.append({'type': 'Feature', 'properties': {'kind': 'workshop_yard', 'village': vid, 'hub_m': rec['yard']['hub_m'], 'area_m2': YARD_W * YARD_D},
                      'geometry': {'type': 'Polygon', 'coordinates': [ring_ll]}})
    out['villages'].append(rec)
    print(rec)

palms_yr = SRC['fao_palms_per_day'] * WORKDAYS
out['coconut_per_yard'] = {'palms_yr': palms_yr, 'lumber_m3_yr': round(palms_yr * SRC['fao_m3_per_palm']),
                           'bdft_yr': SRC['fao_bdft_per_day'] * WORKDAYS}
tot = lambda k: round(sum(x[k] for x in out['villages']), 1)
keys = [k for k in out['villages'][0] if k.startswith('stage')] + ['homes', 'residents']
out['total'] = {k: tot(k) for k in keys}
out['total']['yards'] = sum('yard' in x for x in out['villages'])
out['total']['palms_yr_all_yards'] = palms_yr * out['total']['yards']
out['total']['lumber_m3_yr_all_yards'] = out['coconut_per_yard']['lumber_m3_yr'] * out['total']['yards']
print(out['total'], out['coconut_per_yard'])
json.dump(out, open(PLAN + 'building_yards_v1.json', 'w'), indent=1)
json.dump({'type': 'FeatureCollection', 'features': feats}, open(PLAN + 'building_yards_v1.geojson', 'w'))
