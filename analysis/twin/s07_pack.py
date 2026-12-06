"""Step 7: pack the plan's numbers and the PangeAI hazard grid into one file for the twin (twin/data/twin.json).

Nothing is invented here. Grids come from the PangeAI export (export_grid 57c7b1a4a9f46a7e), features from the plan's
GeoJSON files, and table numbers are parsed from the plan's own markdown tables so the twin shows exactly what the plan
documents say. The two call logs are carried along so every receipt can be looked up on screen.
"""
import base64, csv, json, re
import numpy as np
from rasterio import features
from rasterio.warp import reproject, Resampling
import rasterio
from shapely.geometry import shape
from shapely.ops import unary_union
from common import *

D = PLAN


def grab_id(path, pattern):
    """A call_id quoted in a plan document. Fails loudly if the document's wording changes."""
    m = re.search(pattern, open(D + path).read(), re.S)
    assert m, f'{path}: pattern not found: {pattern}'
    return m.group(1)


B, valid, r = pangeai_grid()
z = lambda k: np.nan_to_num(B[k], nan=0.0)
H, Wd = valid.shape
b64 = lambda arr, dt: base64.b64encode(np.ascontiguousarray(arr.astype(dt)).tobytes()).decode()
share8 = lambda k: np.round(np.clip(z(k), 0, 1) * 255)

villages = json.load(open(D + 'villages_v1.geojson'))['features']
vid = features.rasterize([(v['geometry'], i + 1) for i, v in enumerate(villages)], out_shape=(H, Wd), transform=r.transform, fill=0, dtype='uint8')
vid[~valid] = 0
g = rasterio.open(D + 'geology/siargao_geology_traced.tif')
geo = np.full((H, Wd), 255, 'uint8')
reproject(g.read(1).astype('uint8'), geo, src_transform=g.transform, src_crs=g.crs, src_nodata=255, dst_transform=r.transform,
          dst_crs=r.crs, dst_nodata=255, resampling=Resampling.nearest)
geo[~valid] = 255

grid = {'w': Wd, 'h': H, 'west': r.bounds.left, 'north': r.bounds.top, 'res_deg': r.res[0], 'receipt': 'export_grid 57c7b1a4a9f46a7e',
        'layers': {
            'valid': b64(valid, 'uint8'),
            'pop_x10': b64(np.round(z('population') * 10), '<u2'),
            'built_m2': b64(np.round(z('built_surface')), '<u2'),
            'liq_high': b64(share8('liquefaction:high'), 'uint8'),
            'liq_vhigh': b64(share8('liquefaction:very high'), 'uint8'),
            'liq_zone': b64(share8('liquefaction:in_zone'), 'uint8'),
            'landslide': b64(share8('landslide:in_zone'), 'uint8'),
            'wildfire': b64(share8('wildfire:in_zone'), 'uint8'),
            'flood_coast': b64(share8('flood_coast'), 'uint8'),
            'heat_zone': b64(share8('hot_days:in_zone'), 'uint8'),
            'hot_days': b64(np.round(z('hot_days')), 'uint8'),
            'pga_x100': b64(np.round(z('quake_pga') * 100), 'uint8'),
            'quake_zone': b64(share8('quake_pga:in_zone'), 'uint8'),
            'village': b64(vid, 'uint8'),
            'geology': b64(geo, 'uint8')}}

pop, built = z('population'), z('built_surface')
zones = [('quake', 'quake_pga:in_zone'), ('liquefaction', 'liquefaction:in_zone'), ('landslide', 'landslide:in_zone'),
         ('wildfire', 'wildfire:in_zone'), ('flood_coast', 'flood_coast'), ('heat', 'hot_days:in_zone')]
stats = {'residents_2025': float(pop.sum()), 'built_m2_2025': float(built.sum()),
         'today_residents_in_zone_grid': {k: float((pop * z(b)).sum()) for k, b in zones},
         'today_built_m2_in_zone_grid': {k: float((built * z(b)).sum()) for k, b in zones},
         'pga_min': float(np.nanmin(B['quake_pga'])), 'pga_max': float(np.nanmax(B['quake_pga'])),
         'hot_days_max': float(np.nanmax(B['hot_days']))}


def md_table(path, first_header, nth=0):
    """Rows of the nth markdown table whose header starts with first_header, as lists of cell strings."""
    rows, on, seen = [], False, -1
    for line in open(path):
        if line.startswith('| ' + first_header) and not on:
            seen += 1
            on = seen == nth
            continue
        if on:
            if not line.startswith('|'):
                break
            cells = [c.strip().replace('**', '') for c in line.strip().strip('|').split('|')]
            if not set(cells[0]) <= set('-: '):
                rows.append(cells)
    return rows


energy = {c[0]: dict(pvout=c[2], wind_ms=c[3], wind_wm2=c[4], cdd=c[5], tree_share=c[6], biomass_mgc=c[7], substation_km=c[8], power_line_km=c[9])
          for c in md_table(D + 'energy_land_v1.md', 'Site') if re.match(r'V\d\d', c[0])}
micro = {c[0]: dict(demand_mwh_day=c[3], solar_mwp=c[4], roof_mwp=c[5], battery_mwh=c[6], battery_mw=c[7]) for c in md_table(D + 'solar_microgrid_v1.md', 'Site')}
sand = {c[0]: dict(heat_mwh=c[2], power_after_battery_mwh_max=c[3], spare_mwh_day=c[5], days_to_fill=c[6], silos=c[7], tonnes=c[8])
        for c in md_table(D + 'sand_battery_v1.md', 'Site')}
assert len(sand) == 10, 'sand_battery_v1.md: the sizing table changed'
exposure = [dict(hazard=c[0], today=c[1], plan=c[2]) for c in md_table(D + 'README.md', 'Hazard', 1)]
today_rows = [dict(hazard=c[0], residents=c[1]) for c in md_table(D + 'README.md', 'Hazard', 0)]
replant_facts = [dict(fact=c[0], value=c[1], receipt=c[2]) for c in md_table(D + 'replanting_plan.md', 'Fact')]
redundancy = json.load(open(D + 'road_redundancy_v1.json'))
hazcheck = {row['id']: row for row in csv.DictReader(open(D + 'shelter_hazard_check_v1.csv'))}
tsu = json.load(open(D + 'tsunami_check_v1.json'))
tow = json.load(open(D + 'refuge_towers_v1.json'))
# which village cells the plan counts as tsunami-exposed (the rule's own wording), and each village's lowest cell and nearest coast
rule_text = ' '.join(tow['rule'].split())
m_east, m_low, m_coast = (re.search(p, rule_text) for p in (r'east-coast village \(([^)]*)\)', r'below (\d+) m surface elevation', r'within (\d+) km of the coast'))
assert m_east and m_low and m_coast, 'refuge_towers_v1.json: the wording of the exposure rule changed'
exposed_rule = dict(east_coast=[q.strip() for q in m_east.group(1).split(',')], below_m=int(m_low.group(1)), coast_km=int(m_coast.group(1)))
tsu_villages = {k: dict(elev_min_m=q['elev_min_m'], coast_km_min=q['coast_km_min'], share_below_10m=q['share_below_10m'], share_below_20m=q['share_below_20m'])
                for k, q in tsu['villages'].items()}
# tower and refuge deck sizes (own estimate in the plan: 1 m2 per evacuee, each exposed resident to the nearest refuge)
sizes = json.load(open(D + 'refuge_tower_sizes_v1.json'))
tower_sizes = {k: v for k, v in sizes.items() if k != 'refuges'}
tower_sizes['towers'] = sum(1 for q in sizes['refuges'] if q['kind'] == 'tower')
tower_sizes['shelter_decks'] = sum(1 for q in sizes['refuges'] if q['kind'] != 'tower')
tower_sizes['shelter_decks_residents'] = sum(q['exposed_residents'] for q in sizes['refuges'] if q['kind'] != 'tower')
assert tower_sizes['towers_residents'] + tower_sizes['shelter_decks_residents'] == sizes['exposed_residents'], 'refuge sizes do not add up'
# buildings and residents in each hazard zone, today against the plan (plan README, "Buildings in the zone: today vs plan")
xp = json.load(open(D + 'exposure_today_vs_plan_v1.json'))
xp_key = {'quake': 'quake_pga', 'liquefaction': 'liquefaction', 'landslide': 'landslide', 'wildfire': 'wildfire', 'flood_coast': 'flood_coast',
          'heat': 'hot_days', 'flood_river': 'flood_river'}
exposure_built = {k: dict(today_m2=xp[b]['built_m2_today'], plan_m2=xp[b]['built_m2_plan'], residents_today=xp[b]['residents_today'],
                          residents_plan=xp[b]['residents_plan']) for k, b in xp_key.items()}
built_receipts = dict(today='check_city ' + grab_id('README.md', r'Today is check_city ([0-9a-f]{16}) \(`built_m2_in_zone`'),
                      plan='read_sites ' + grab_id('README.md', r'zone_share from read_sites ([0-9a-f]{16}), summed over the 9 villages'),
                      method='analysis/exposure_today_vs_plan.py', doc='data/siargao/README.md')



def grab(path, pattern):
    """One figure quoted from a plan document. Fails loudly if the document's wording changes, so the twin never shows a stale number."""
    m = re.search(pattern, open(D + path).read(), re.S)
    assert m, f'{path}: pattern not found: {pattern}'
    return m.group(1).replace('\n', ' ').strip()


facts = {
    'shelters_total': grab('shelters_v3.md', r'\*\*(\d+) shelters\*\*'),
    'shelters_within_1km_pct': grab('shelters_v3.md', r'\*\*([\d.]+)% of residents within 1 km\*\*'),
    'shelters_mean_km': grab('shelters_v3.md', r'Mean distance ([\d.]+) km'),
    'shelters_farthest_km': grab('shelters_v3.md', r'farthest ([\d.]+) km'),
    'shelters_floor_m2': grab('shelters_v3.md', r'about ([\d,]+) m2 of usable floor'),
    'shelters_land_within_1km_pct': grab('shelters_v3.md', r'so ([\d.]+)% of village land is'),
    'shelter_m2_per_person': grab('shelters_v3.md', r'residents x ([\d.]+) m2'),
    'replant_ha': grab('replanting_plan.md', r'24 ha of bare land: (\d+) ha'),
    'village_clear_max_ha': grab('replanting_plan.md', r'streets and squares: (\d+) ha'),
    'green_net': grab('replanting_plan.md', r'\| Green land \| [^|]* \| [^|]* \| ([^|]*) \|'),
    'carbon_net': grab('replanting_plan.md', r'\| Biomass carbon \| [^|]* \| [^|]* \| ([^|]*) \|'),
    'pga': grab('quake_liquefaction_design_v1.md', r'on rock: ([\d.]+ to [\d.]+ g)'),
    'liquefaction_classes': grab('quake_liquefaction_design_v1.md', r'Liquefaction susceptibility: (.*?)\. The rest'),
    'spine_km': grab('master_plan_v1.md', r"primary and secondary roads, (about \d+ km)"),
    'spine_landslide_km': grab('master_plan_v1.md', r'(About \d+ km) crosses the landslide zone'),
    'new_roads_km': grab('master_plan_v1.md', r'short access links, (about [\d.]+ km) in total'),
    'airport': grab('master_plan_v1.md', r'read_sites efdedfc3cbf67cab: (.*?)\n'),
    'tower_deck_rule': grab('refuge_towers_v1.md', r'(Refuge deck at least .*?above the ground)'),
    'tower_walk_rule': grab('refuge_towers_v1.md', r'(Every exposed cell must be within 400 m[^.]*\.)'),
    'solar_result': grab('solar_microgrid_v1.md', r'\*\*Result:\*\* (.*?)\n'),
    'sand_result': grab('sand_battery_v1.md', r'\*\*Result:\*\* (.*?)\n'),
    'sand_role': grab('sand_battery_v1.md', r'\*\*(It works alongside the lithium batteries[^*]*)\*\*'),
    'tsunami_mw90_m': grab('tsunami_v1.md', r'\| Mw 9\.0 \| ([\d.]+ m) \|'),
    'tsunami_mw85_m': grab('tsunami_v1.md', r'\| Mw 8\.5 \| ([\d.]+ m) \|'),
    'tsunami_below_10m': grab('tsunami_v1.md', r'\| Residents below 10 m \| ([^|]*\|[^|]*) \|'),
}
plan = json.load(open(D + 'master_plan_v4.geojson'))['features']

# early warning system (own design in the plan, not a PangeAI output): points with scene positions, tables, quoted lines
ws = json.load(open(D + 'warning_system_v1.json'))
unlink = lambda t: re.sub(r'\s+', ' ', re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', t)).strip()      # markdown links -> their text
wnote = lambda pattern: unlink(grab('warning_system_v1.md', pattern))
wpoints = []
for q in ws['points']:
    x, zz = to_scene(q['lon'], q['lat'])
    q = dict({k: v for k, v in q.items() if k not in ('source', 'status')}, x=round(float(x), 1), z=round(float(zz), 1))
    if q.get('moved_from'):
        mx, mz = to_scene(*q['moved_from'])
        q['moved_m'] = round(float(np.hypot(mx - x, mz - zz)))
    wpoints.append(q)
kinds = {}
for q in wpoints:
    kinds[q['kind']] = kinds.get(q['kind'], 0) + 1
for rule in ws['sensor_rules']:
    assert kinds.get(rule['kind']) == rule['count'], f"warning points do not match the rule count for {rule['kind']}"
assert kinds['siren'] == ws['siren_reach']['sirens_total'], 'siren points do not match siren_reach'
# what each kind of sensor measures and where it goes, from the table in the note; the counts must match the points
SENSOR_KIND = {'Seismic + GNSS station': 'seismic', 'Tide gauge': 'tide_gauge', 'Slope station': 'slope_station',
               'Weather station': 'weather_station', 'Smoke camera': 'smoke_camera'}
sensor_table = {}
for name, count, rule, measures in md_table(D + 'warning_system_v1.md', 'Sensor'):
    assert kinds[SENSOR_KIND[name]] == int(count), f'{name}: the note says {count}, the points file has {kinds[SENSOR_KIND[name]]}'
    sensor_table[SENSOR_KIND[name]] = dict(placement=unlink(rule), measures=measures)
assert set(sensor_table) == set(SENSOR_KIND.values()), 'sensor table in the note has changed'


def wreceipt(word):
    """The call ids of one line of the plan's receipts for the warning system."""
    hit = [v for k, v in ws['pangeai_receipts'].items() if word in k]
    assert len(hit) == 1, f'warning receipts: no single entry about {word}'
    return ' '.join(re.findall(r'[0-9a-f]{16}', hit[0]))


local_tsunami = [q for q in ws['lead_times'] if q['hazard'].lower().startswith('local tsunami')]
assert len(local_tsunami) == 1 and local_tsunami[0].get('url'), 'lead time for a local tsunami: row or source link missing'
warning = dict(
    points=wpoints, counts=kinds, sensors_total=sum(kinds[k] for k in ('seismic', 'tide_gauge', 'slope_station', 'weather_station', 'smoke_camera')),
    sensor_rules={q['kind']: q['rule'] for q in ws['sensor_rules']}, sensor_table=sensor_table, receipts=ws['pangeai_receipts'],
    receipt_ids=dict(sensors=wreceipt('sensor sites'), hosts=wreceipt('siren hosts'), day_towers=wreceipt('day-use towers')),
    siren_reach=dict(ws['siren_reach'], all=ws['siren_reach'][f"all_{ws['siren_reach']['sirens_total']}_sirens"]),
    lead_times=ws['lead_times'], lead_local_tsunami=local_tsunami[0], thresholds=ws['thresholds'], siren_tones=ws['siren_tones'],
    timeline=ws['local_tsunami_timeline_s'], timeline_source=ws['timeline_source'],
    quotes=dict(
        sensors_heading=wnote(r'## Sense: (\d+ sensors) \(own design\)'),
        station_power=wnote(r'(Each station has its own solar panel and a 72 h battery[^.]*\.)'),
        siren_power=wnote(r'(Each siren runs 48 h on its own battery[^.]*\.)'),
        position_note=wnote(r'\(positions by [^,]+, (read off the plan image, about 200 m\s+error)'),
        check_slope_station=wnote(r'- \*\*Slope stations:\*\* (.*?)\n- \*\*'),
        check_seismic=wnote(r'- \*\*Seismic stations:\*\* (.*?)\n- \*\*'),
        check_smoke_camera=wnote(r'- \*\*Smoke cameras:\*\* (.*?)\n- \*\*'),
        check_tide_gauge=wnote(r'- \*\*Tide gauges:\*\* (.*?)\n- \*\*'),
        check_radio_mast=wnote(r'- \*\*Radio mast:\*\* (.*?)\n'),
        centre=wnote(r'## Predict: one warning centre \(own design\)\s+(.*?combines PHIVOLCS, PAGASA and MGB advisories)'),
        walkway=wnote(r'- \*\*Walkway lights\*\* (switch to the hazard colour[^\n]*)'),
        why=wnote(r'## Why the island needs its own alarm\s+(The fastest threat sets the design\..*?\(GMA News, 30 Jul 2025\)\.)'),
        reach_assumption=wnote(r'(Assuming a 1 km audible reach, which is a planning assumption and not a measured sound range)'),
        open_check=wnote(r"- (Siren sound range, the quake-alert seconds and all own thresholds need an engineer's check\.)"),
        not_pangeai=wnote(r'\*\*(Nothing in this note is a PangeAI output\.)\*\*'),
    ))
assert warning['quotes']['sensors_heading'] == f"{warning['sensors_total']} sensors", 'sensor count in the note differs from the points'
tower_rows = {c[0]: c for c in md_table(D + 'refuge_towers_v1.md', 'Tower')}     # coast distance and deck height per tower
day_towers = []
for t in tow['towers']:
    if t['kind'].startswith('day-use'):
        x, z = to_scene(t['lon'], t['lat'])
        row = tower_rows[t['id']]
        day_towers.append(dict(id=t['id'], kind=t['kind'], place=t['place'], x=round(float(x), 1), z=round(float(z), 1), lon=t['lon'], lat=t['lat'],
                               surface_elev_m=t['pangeai_surface_elev_m'], coast_km=float(row[5]), deck_above_ground_m=float(row[6]),
                               wildfire_zone=t['wildfire_zone'], note=t.get('note', '')))
sc = lambda lon, lat: [round(float(v), 1) for v in to_scene(lon, lat)]

# city boundary from the grid's own cells (more exact than the preview outline), simplified to about 30 m
polys = [shape(gm) for gm, v in features.shapes(valid.astype('uint8'), mask=valid, transform=r.transform) if v == 1]
bnd = unary_union(polys).simplify(0.00035)
rings = []
for p in (bnd.geoms if hasattr(bnd, 'geoms') else [bnd]):
    if p.area > 4 * r.res[0] ** 2:
        for ring in [p.exterior, *p.interiors]:
            x, zz = to_scene(*np.array(ring.coords).T)
            rings.append([round(float(v), 1) for v in np.c_[x, zz].reshape(-1)])
belt = shape(json.load(open(D + 'coastal_belt_300m.geojson'))['features'][0]['geometry'])
belt_rings = []
for ring in [belt.exterior, *belt.interiors]:
    x, zz = to_scene(*np.array(ring.coords).T)
    belt_rings.append([round(float(v), 1) for v in np.c_[x, zz].reshape(-1)])

out = {
    'built_by': 'analysis/twin/s07_pack.py',
    'scene': dict(W=W, E=E, S=S, N=N, LON0=LON0, LAT0=LAT0, MX=MX, MY=MY, SX=SX, SZ=SZ, DEM_W=DEM_W, DEM_H=DEM_H, LC_W=LC_W, LC_H=LC_H),
    'grid': grid, 'stats': stats,
    'summary': json.load(open(D + 'safe_ground_summary.json')),
    'exposure': exposure, 'today_rows': today_rows,
    'village_props': {f'V{i + 1:02d}': dict(v['properties'], energy=energy[f'V{i + 1:02d}'], microgrid=micro[f'V{i + 1:02d}'], sand=sand[f'V{i + 1:02d}'],
                                              roads=redundancy.get(f'V{i + 1:02d}')) for i, v in enumerate(villages)},
    'microgrid_total': micro['All'],
    'sand_total': sand['All'],
    'replant_facts': replant_facts,
    'hazard_check': hazcheck,
    'tsunami': dict(today_residents_below_m=tsu.get('today_residents_below_m'), exposed_residents=tow['exposed_residents_even_spread'],
                    exposed_within_400m_after=tow['exposed_within_400m_after'], day_use_note=tow.get('day_use_towers', ''),
                    villages=tsu_villages, exposed_rule=exposed_rule),
    'tower_sizes': tower_sizes,
    'warning': warning,
    'exposure_built': exposure_built, 'built_receipts': built_receipts,
    'links': [dict(f['properties'], a=sc(*f['geometry']['coordinates'][0]), b=sc(*f['geometry']['coordinates'][-1])) for f in plan if f['properties']['kind'] == 'new_link_road'],
    'airport': [dict(f['properties'], ring=[c for pt in f['geometry']['coordinates'][0] for c in sc(*pt)]) for f in plan if f['properties']['kind'] == 'airport'][0],
    'day_use': [dict(f['properties'], xz=sc(*f['geometry']['coordinates'])) for f in plan if f['properties']['kind'] == 'day_use_coast'],
    'day_use_towers': day_towers,
    'facts': facts,
    'layer_rules': {l['name']: l for l in json.load(open(D + 'twin_layer_rules.json'))['layers']},
    'boundary': rings, 'coast_belt': belt_rings,
    # read_sites f9c97b6877613ad4 (see data/siargao/twin_call_log.csv): values as returned by the tool
    'coast_levels': dict(receipt='read_sites f9c97b6877613ad4', sea_level_2100_m=1.106,
                         storm_tide_rp1000_m={'Cloud 9': 1.453, 'Dapa': 1.856, 'Del Carmen': 1.856, 'north tip': 1.841, 'island centre': 1.856}),
    'checks': dict(elevation=json.load(open(f'{CACHE}/elevation_check.json')), cover=json.load(open(f'{CACHE}/cover_stats.json'))),
    'roads': {k: v for k, v in json.load(open(f'{OUT}/roads.json')).items() if k != 'roads'},
    'homes': {k: v for k, v in json.load(open(f'{OUT}/villages.json')).items() if k != 'villages'},
    'call_log': list(csv.DictReader(open(D + 'call_log.csv'))) + list(csv.DictReader(open(D + 'twin_call_log.csv'))),
}

# guard: every PangeAI call id that the twin can show, in its data or written in its code, is in one of the two call logs
def strings(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for k, v in o.items():
            yield k
            yield from strings(v)
    elif isinstance(o, list):
        for v in o:
            yield from strings(v)


import glob, os
logged = {c['call_id'] for c in out['call_log']}
shown = set(re.findall(r'\b[0-9a-f]{16}\b', ' '.join(strings({k: v for k, v in out.items() if k not in ('call_log', 'grid')}))))
for f in glob.glob(os.path.join(os.path.dirname(OUT.rstrip('/')), 'js', '*.js')):
    shown |= set(re.findall(r'\b[0-9a-f]{16}\b', open(f).read()))
assert shown <= logged, f'call ids shown by the twin but missing from the call logs: {sorted(shown - logged)}'
json.dump(out, open(f'{OUT}/twin.json', 'w'), separators=(',', ':'))
print('twin.json', os.path.getsize(f'{OUT}/twin.json') // 1024, 'KB;', len(shown), 'call ids shown, all in the call logs')
print('exposure', exposure)
print('built in zone', {k: (v['today_m2'], v['plan_m2']) for k, v in exposure_built.items()}, built_receipts)
print('tower sizes', tower_sizes)
print('warning', kinds, warning['sensors_total'], 'sensors;', {k: (v[:90] + '...' if len(v) > 90 else v) for k, v in warning['quotes'].items()})
print('today', today_rows)
print('replant', replant_facts[:3], '...')
print('boundary rings', len(rings), [len(x) // 2 for x in rings][:8], 'belt rings', len(belt_rings))
print('facts', facts)
print('stats', {k: (round(v) if isinstance(v, float) else {a: round(b2) for a, b2 in v.items()}) for k, v in stats.items() if k != 'pga_min' and k != 'pga_max'})
