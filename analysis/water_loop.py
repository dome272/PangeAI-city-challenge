"""Rain-to-tap water loop for the Siargao villages: roof rain -> hub cistern -> taps -> constructed wetland -> reuse.

Sizes one hub cistern and one constructed wetland per village (V01-V09) and sites each wetland on PangeAI's own grid.

Inputs
  data/siargao/villages_v1.geojson     residents and built_m2 per village (save_shapes 201072734ffd30c2, ref c62915ad2b5f9ced)
  data/siargao/master_plan_v1.geojson  hub points
  data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif  PangeAI export_grid 57c7b1a4a9f46a7e (zones, elevation, slope)
  data/siargao/coastal_belt_300m.geojson  the 300 m no-beds belt (wetlands stay out of it)

Outside numbers (each is checked in source_checks.md)
  RAIN      PAGASA climatological normals 1991-2020, Surigao station (9.78 N, 125.49 E, about 60 km west of Siargao)
  DROUGHT   PAGASA: drought = three consecutive months way below normal (more than 60% below average)
  C_ROOF    runoff coefficient of corrugated metal sheet 0.7-0.9 (Biswas & Mandal 2014, Table 1); we use 0.8
  DEMAND    WHO 2020 "Domestic water quantity, service level and health": basic about 20, intermediate about 50 L/person/day
  SPHERE    Sphere: at least 15 L/person/day for drinking, cooking and personal hygiene
  WETLAND   UN-Habitat 2008 Constructed Wetlands Manual, 5.3.2: horizontal flow wetlands need 1-2 m2 per person;
            we use the top of the range, 2 m2 per person

Own rules (stated, not sourced)
  - Everyone drinks rain: design supply 50 L/person/day (WHO intermediate), all of it from roofs.
  - Each hub cistern holds 30 days of full supply with no rain at all.
  - Rationing: below half full the taps drop to 20 L/person/day (WHO basic); below 10% to 15 L (Sphere).
  - Wetland site: 100 m grid cells outside every village, outside the landslide, wildfire and coastal flood zones and the
    300 m coast belt, slope < 8 deg, within 800 m of the village, never on mangrove, open water or natural wetland (ESA WorldCover); grown from the
    lowest cell next to the village (so sewage runs downhill), taking cells below the village's median height first, then open
    land (tree cover under half the cell) before forest, then lower cells before higher ones, then trimmed to the exact area.

Outputs: data/siargao/water_loop_v1.json, data/siargao/water_loop_v1.geojson (printed table goes into water_loop_v1.md)
Run from the repo root: python3 analysis/water_loop.py   (needs numpy, rasterio, shapely, scipy)
"""
import json, math
import numpy as np, rasterio
from scipy import ndimage as nd
from shapely.geometry import shape, mapping, box, Point
from shapely.ops import unary_union
from shapely.prepared import prep
from PIL import Image

D = 'data/siargao/'
MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
RAIN = [661.5, 468.1, 354.8, 210.5, 120.0, 158.3, 158.4, 142.9, 181.0, 250.3, 454.2, 597.3]   # mm, PAGASA Surigao 1991-2020
RAIN_ANNUAL = 3757.3
assert abs(sum(RAIN) - RAIN_ANNUAL) < 0.2
DROUGHT_KEEP = 0.40          # PAGASA drought threshold: more than 60% below average, for three months
C_ROOF = 0.8
SUPPLY, BASIC, SPHERE = 50.0, 20.0, 15.0
STORE_DAYS = 30
WET_M2_PP = 2.0
CISTERN_SHARE = 0.7          # cistern footprint as a share of the hub square (own layout rule)
HUB_R = {'V01': 95}          # hub square radius in m, as drawn by the twin (analysis/twin/s04_villages.py); 62 elsewhere

villages = json.load(open(D + 'villages_v1.geojson'))['features']
hubs = {f['properties']['id']: f['geometry']['coordinates'] for f in json.load(open(D + 'master_plan_v1.geojson'))['features']
        if f['properties']['kind'] == 'village_hub'}
belt = unary_union([shape(f['geometry']) for f in json.load(open(D + 'coastal_belt_300m.geojson'))['features']])


# ------------------------------------------------------------------------------------------------ water balance
def balance(roof_m2, people, rain, days_store=STORE_DAYS, dry_from=None, dry_days=0):
    """Daily balance over two years (monthly rain spread evenly over the month; starts full on 1 Jan).
    dry_from/dry_days: a run of days with no usable rain at all (e.g. typhoon damage to gutters, or a dry spell).
    Returns lowest fill share and the days spent on each tap level in the second year."""
    cap = people * SUPPLY * days_store / 1000.0                 # m3
    s, low, lvl = cap, 1.0, {SUPPLY: 0, BASIC: 0, SPHERE: 0, 0: 0}
    day = 0
    for year in range(2):
        for m in range(12):
            inflow = roof_m2 * rain[m] / 1000.0 * C_ROOF / DAYS[m]   # m3/day
            for _ in range(DAYS[m]):
                q = 0.0 if (dry_from is not None and dry_from <= day < dry_from + dry_days) else inflow
                f = s / cap
                tap = SUPPLY if f >= 0.5 else BASIC if f >= 0.1 else SPHERE
                use = people * tap / 1000.0
                s = min(cap, s + q - use)
                if s < 0:
                    tap, s = 0, 0.0
                if year == 1:
                    lvl[tap] += 1
                    low = min(low, s / cap)
                day += 1
    return dict(lowest_fill=round(low, 3), days_at_50=lvl[SUPPLY], days_at_20=lvl[BASIC], days_at_15=lvl[SPHERE], days_empty=lvl[0])


driest3 = min(range(12), key=lambda i: sum(RAIN[(i + k) % 12] for k in range(3)))
drought = [r * (DROUGHT_KEEP if (m - driest3) % 12 < 3 else 1.0) for m, r in enumerate(RAIN)]
drought_start_day = 365 + sum(DAYS[:driest3])                      # in the second simulated year

# ------------------------------------------------------------------------------------------------ wetland siting grid
r = rasterio.open(D + 'raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif')
a = r.read(masked=True)
B = {r.descriptions[i]: a[i] for i in range(r.count)}
z = lambda k: B[k].filled(0)
valid = ~np.ma.getmaskarray(B['population'])
elev, slope = z('elevation'), z('slope')
safe = valid & (z('landslide:in_zone') == 0) & (z('wildfire:in_zone') == 0) & (z('flood_coast') == 0) & (slope < 8)
H, W = elev.shape
lat0 = (r.bounds.top + r.bounds.bottom) / 2
cell_m2 = (r.res[0] * 111320 * math.cos(math.radians(lat0))) * (r.res[1] * 110570)


def cell_box(i, j):
    x0, y0 = r.transform * (j, i)
    x1, y1 = r.transform * (j + 1, i + 1)
    return box(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))


centres = np.array([[r.transform * (j + 0.5, i + 0.5) for j in range(W)] for i in range(H)])   # lon, lat
vpolys = [shape(v['geometry']) for v in villages]
any_village = prep(unary_union(vpolys))
pbelt = prep(belt)
# ESA WorldCover 2021 at 10 m, as packed by the twin (analysis/twin/s05_plan_basemap.py: 0 water, 1 tree, 3 grass, 4 crop,
# 5 built-up, 8 mangrove, 12 road ...): share of tree cover and of mangrove/water in each 100 m cell
cover = np.array(Image.open('twin/data/cover_today.png'))
CW, CN = 125.93, 10.0925                                         # scene box west and north edge, 1/12000 deg pixels
tree = np.zeros(elev.shape); wet_now = np.zeros(elev.shape)
for i in range(H):
    for j in range(W):
        x0, y0 = r.transform * (j, i)
        x1, y1 = r.transform * (j + 1, i + 1)
        c0, c1 = int((x0 - CW) * 12000), int((x1 - CW) * 12000)
        r0, r1 = int((CN - y0) * 12000), int((CN - y1) * 12000)
        if c0 < 0 or r0 < 0 or c1 > cover.shape[1] or r1 > cover.shape[0]:
            continue
        blk = cover[r0:r1, c0:c1]
        if blk.size:
            tree[i, j] = (blk == 1).mean()
            wet_now[i, j] = np.isin(blk, (0, 7, 8)).mean()
free = safe & (wet_now <= 0.1)                                  # never on mangrove, open water or natural wetland
for i in range(H):
    for j in range(W):
        if free[i, j]:
            c = cell_box(i, j)
            if any_village.intersects(c) or pbelt.intersects(c):
                free[i, j] = False

DEG_M = 111320 * math.cos(math.radians(lat0))
rows, wet_feats, cis_feats = [], [], []
taken = np.zeros_like(free)
for v, vp in zip(villages, vpolys):
    p = v['properties']
    vid = 'V%02d' % int(p['name'].split()[-1])
    people, roof = p['residents'], p['built_m2']
    # village elevation from the cells whose centre is inside the village
    pv = prep(vp)
    inside = np.array([[pv.contains(Point(*centres[i, j])) for j in range(W)] for i in range(H)])
    v_elev = elev[inside]
    near = prep(vp.buffer(800 / DEG_M))
    cand = free & ~taken & np.array([[near.contains(Point(*centres[i, j])) for j in range(W)] for i in range(H)])
    touch = cand & nd.binary_dilation(inside, structure=np.ones((3, 3)))
    if not touch.any():
        touch = cand
    med = float(np.median(v_elev))
    key = lambda ij: (elev[ij] > med, tree[ij] > 0.5, elev[ij])  # below the village (gravity), then open land, then the lowest
    seed = min(zip(*np.nonzero(touch)), key=key)
    target = people * WET_M2_PP
    blob, front = {seed}, set()
    while len(blob) * cell_m2 * 0.86 < target * 1.25:     # 0.86: area kept after rounding the cell corners          # grow a little past the target, then trim to the exact area
        for (i, j) in list(blob):
            for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (i + di, j + dj)
                if 0 <= n[0] < H and 0 <= n[1] < W and cand[n] and n not in blob:
                    front.add(n)
        if not front:
            break
        nxt = min(front, key=key)
        front.discard(nxt)
        blob.add(nxt)
    for ij in blob:
        taken[ij] = True
    cells = unary_union([cell_box(*ij) for ij in blob])
    # trim: pull the edge in until the area matches the target (area in m2 on the local scale)
    m2 = lambda g: g.area * DEG_M * 110570
    lo, hi = 0.0, 60.0
    for _ in range(40):
        mid = (lo + hi) / 2
        g = cells.buffer(-mid / DEG_M, join_style=1).buffer(mid * 0.5 / DEG_M, join_style=1)
        lo, hi = (mid, hi) if m2(g) > target else (lo, mid)
    g = cells.buffer(-lo / DEG_M, join_style=1).buffer(lo * 0.5 / DEG_M, join_style=1)
    g = g.simplify(0.00002, preserve_topology=True)
    w_elev = [float(elev[ij]) for ij in blob]
    hub = hubs[vid]
    hub_r = HUB_R.get(vid, 62)
    cistern = people * SUPPLY * STORE_DAYS / 1000.0
    depth = cistern / (math.pi * hub_r ** 2 * CISTERN_SHARE)
    harvest = roof * RAIN_ANNUAL / 1000.0 * C_ROOF
    normal = balance(roof, people, RAIN)
    dry = balance(roof, people, drought)
    typhoon = balance(roof, people, RAIN, dry_from=drought_start_day, dry_days=30)        # 30 dry days at the start of the driest stretch
    worst = balance(roof, people, drought, dry_from=drought_start_day, dry_days=30)       # drought that starts with 30 days of nothing
    row = dict(id=vid, residents=people, roof_m2=roof, harvest_m3_yr=round(harvest), harvest_l_pp_day=round(harvest * 1000 / people / 365, 1),
               driest_month_l_pp_day=round(min(roof * RAIN[m] / 1000 * C_ROOF / DAYS[m] for m in range(12)) * 1000 / people, 1),
               cistern_m3=round(cistern), cistern_depth_m=round(depth, 1), hub_lon=hub[0], hub_lat=hub[1],
               wetland_m2=round(m2(g)), wetland_cells=len(blob), wetland_elev_m=round(float(np.mean(w_elev)), 1),
               village_median_elev_m=round(float(np.median(v_elev)), 1), hub_elev_m=None,
               wetland_tree_share=round(float(np.mean([tree[ij] for ij in blob])), 2),
               wastewater_m3_day=round(people * SUPPLY * 0.8 / 1000, 1),
               normal=normal, drought=dry, typhoon_30d=typhoon, drought_after_typhoon=worst)
    rows.append(row)
    wet_feats.append(dict(type='Feature', id='W-' + vid, properties=dict(kind='constructed_wetland', village=vid, area_m2=row['wetland_m2'], serves=people),
                          geometry=mapping(g)))
    cis_feats.append(dict(type='Feature', id='C-' + vid, properties=dict(kind='hub_cistern', village=vid, volume_m3=row['cistern_m3']),
                          geometry=dict(type='Point', coordinates=hub)))

for row in rows:
    i, j = ~r.transform * (row['hub_lon'], row['hub_lat'])
    row['hub_elev_m'] = round(float(elev[int(j), int(i)]), 1)

tot = dict(residents=sum(x['residents'] for x in rows), roof_m2=sum(x['roof_m2'] for x in rows),
           harvest_m3_yr=sum(x['harvest_m3_yr'] for x in rows), cistern_m3=sum(x['cistern_m3'] for x in rows),
           wetland_m2=sum(x['wetland_m2'] for x in rows), wastewater_m3_day=round(sum(x['wastewater_m3_day'] for x in rows), 1))
tot['harvest_l_pp_day'] = round(tot['harvest_m3_yr'] * 1000 / tot['residents'] / 365, 1)
out = dict(
    note='Rain-to-tap water loop, v1. Own sizing from PAGASA rainfall normals and the plan files; see water_loop_v1.md.',
    rain_mm=dict(zip(MONTHS, RAIN)), rain_annual_mm=RAIN_ANNUAL, driest_three_months=[MONTHS[(driest3 + k) % 12] for k in range(3)],
    drought_rain_mm=dict(zip(MONTHS, [round(x, 1) for x in drought])),
    assumptions=dict(runoff_coefficient=C_ROOF, supply_l_pp_day=SUPPLY, basic_l_pp_day=BASIC, sphere_l_pp_day=SPHERE,
                     cistern_days_full_supply=STORE_DAYS, wetland_m2_per_person=WET_M2_PP, wastewater_share=0.8,
                     cistern_footprint_share_of_hub=CISTERN_SHARE),
    villages=rows, total=tot,
    sources=dict(rain='PAGASA climatological normals 1991-2020, Surigao (pubfiles.pagasa.dost.gov.ph)',
                 drought='PAGASA climate advisories: definitions of dry spell and drought (pagasa.dost.gov.ph/climate/climate-advisories)',
                 runoff='Biswas & Mandal 2014, ISRN 751952, doi:10.1155/2014/751952, Table 1',
                 demand='WHO 2020, Domestic water quantity, service level and health (infographic)',
                 sphere='Sphere water supply standard 1, key indicator: at least 15 L/person/day',
                 wetland='UN-Habitat 2008, Constructed Wetlands Manual, section 5.3.2',
                 grid='PangeAI export_grid 57c7b1a4a9f46a7e (zones, elevation, slope)'),
)
json.dump(out, open(D + 'water_loop_v1.json', 'w'), indent=1)
rnd = lambda c: [rnd(x) for x in c] if isinstance(c, (list, tuple)) else round(c, 6)
for ft in wet_feats:
    ft['geometry']['coordinates'] = rnd(ft['geometry']['coordinates'])
json.dump(dict(type='FeatureCollection', features=wet_feats + cis_feats), open(D + 'water_loop_v1.geojson', 'w'))

f = lambda n: f'{n:,.0f}'
print('| Village | Residents | Roof m2 | Rain caught (m3/yr) | Per person (L/day, year avg) | Driest month (L/day) | Cistern (m3) | Cistern depth (m) | Wetland (m2) | Wetland vs village (m) |')
print('|---|---|---|---|---|---|---|---|---|---|')
for x in rows:
    print(f"| {x['id']} | {f(x['residents'])} | {f(x['roof_m2'])} | {f(x['harvest_m3_yr'])} | {x['harvest_l_pp_day']} | {x['driest_month_l_pp_day']} | {f(x['cistern_m3'])} | {x['cistern_depth_m']} | {f(x['wetland_m2'])} | {x['wetland_elev_m']} vs {x['village_median_elev_m']} |")
print(f"| All | {f(tot['residents'])} | {f(tot['roof_m2'])} | {f(tot['harvest_m3_yr'])} | {tot['harvest_l_pp_day']} | | {f(tot['cistern_m3'])} | | {f(tot['wetland_m2'])} | |")
print('driest three months', out['driest_three_months'])
for k in ('normal', 'drought', 'typhoon_30d', 'drought_after_typhoon'):
    print(k, rows[0][k])
