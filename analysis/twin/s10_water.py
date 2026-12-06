"""Pack the rain-to-tap water loop for the twin: twin/data/water.json.

Reads only plan files (the plan owns them; the twin does not change them):
  data/siargao/water_loop_v1.json     sizing per village, water balance cases, inputs   (analysis/water_loop.py)
  data/siargao/water_loop_v1.geojson  wetland polygons W-V01..W-V09 and hub cistern points C-V01..C-V09
  data/siargao/water_loop_check_v1.csv  PangeAI read_sites check of each wetland
  data/siargao/water_loop_v1.md       the result sentence and the outside-source links
  data/siargao/call_log.csv           receipts for every call id shown (the build stops if one is missing)

Kept apart from twin.json (s07_pack.py) so the water loop can change without repacking the rest.
Run from the repo root: python3 analysis/twin/s10_water.py
"""
import csv, json, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import to_scene, PLAN as D, OUT

loop = json.load(open(D + 'water_loop_v1.json'))
geo = json.load(open(D + 'water_loop_v1.geojson'))['features']
check = {r['id']: r for r in csv.DictReader(open(D + 'water_loop_check_v1.csv'))}
md = open(D + 'water_loop_v1.md').read()


def grab(pattern):
    m = re.search(pattern, md, re.S)
    assert m, f'water_loop_v1.md changed: {pattern}'
    return re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', re.sub(r'\s+', ' ', m.group(1))).strip()     # drop link markup


def ring(coords):
    xs, zs = to_scene([c[0] for c in coords], [c[1] for c in coords])
    return [round(float(v), 1) for xz in zip(xs, zs) for v in xz]


wetlands, cisterns = [], []
for f in geo:
    p = f['properties']
    if p['kind'] == 'constructed_wetland':
        g = f['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        wetlands.append(dict(id=f['id'], village=p['village'], area_m2=p['area_m2'], serves=p['serves'],
                             rings=[ring(pl[0]) for pl in polys], check=check[f['id']]))
    else:
        x, z = to_scene(*f['geometry']['coordinates'])
        cisterns.append(dict(id=f['id'], village=p['village'], volume_m3=p['volume_m3'], x=round(float(x), 1), z=round(float(z), 1)))
assert len(wetlands) == 9 and len(cisterns) == 9, 'water_loop_v1.geojson: expected 9 wetlands and 9 cisterns'

links = dict(re.findall(r'\[([^\]]+)\]\((https?://[^)]+)\)', md))
out = dict(
    note='Packed by analysis/twin/s10_water.py from data/siargao/water_loop_v1.* (plan files). Own sizing, not PangeAI numbers, except the read_sites checks.',
    result=grab(r'\*\*Result:\*\* (.*?)\n\n'),
    cost=grab(r'\*\*Honest cost:\*\* (.*?)\n\n'),
    why=grab(r'\*\*Why this matters on Siargao\.\*\* (.*?)\(\['),
    villages={v['id']: v for v in loop['villages']}, total=loop['total'], rain_mm=loop['rain_mm'], rain_annual_mm=loop['rain_annual_mm'],
    driest_three_months=loop['driest_three_months'], assumptions=loop['assumptions'],
    wetlands=wetlands, cisterns=cisterns,
    links=dict(rain=links['Surigao station'], drought=links['PAGASA climate advisories'], who=links['WHO 2020'],
               sphere=links['Sphere standard 1'], wetland=links['UN-Habitat 2008'], runoff=links['Biswas & Mandal 2014, Table 1'],
               odette=links['GMA News, 10 January 2022']),
)
# receipts: every call id the water layer shows must be in the plan's call log; their rows ride along for the Receipts panel
log = {r['call_id']: r for r in csv.DictReader(open(D + 'call_log.csv'))}
shown = set(re.findall(r'\b[0-9a-f]{16}\b', json.dumps(out))) | {'3f26c33667c17730', '4afd90a7ba5e82e9', '6b6488e9ac30e65e', '57c7b1a4a9f46a7e'}
missing = sorted(c for c in shown if c not in log)
assert not missing, f'call ids not in call_log.csv: {missing}'
out['calls'] = [log[c] for c in sorted(shown)]
json.dump(out, open(f'{OUT}/water.json', 'w'), separators=(',', ':'))
print('twin/data/water.json:', os.path.getsize(f'{OUT}/water.json'), 'bytes;', len(out['calls']), 'receipts')
