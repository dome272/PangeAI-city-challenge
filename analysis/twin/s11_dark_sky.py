"""Step 11: pack the dark-sky, turtle-safe coast for the twin (twin/data/darksky.json).

Reads only plan files written by analysis/turtle_coast.py and the plan note data/siargao/dark_sky_coast_v1.md:
  turtle_beaches_v1.geojson, dark_sky_in_sight_v1.geojson, dark_sky_coast_v1.json, turtle_beaches_read_sites_v1.json,
  the "Lighting rules" list and the "What is known" list of dark_sky_coast_v1.md, and the two call logs.
It stops if the note's rule list changes shape or if a PangeAI call id it shows is missing from the call log.
This step is separate from s07 so twin.json does not change; the page loads darksky.json on its own.
Run from the repo root after s07:  python3 analysis/twin/s11_dark_sky.py
"""
import csv, json, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import PLAN, OUT, to_scene

D = PLAN
r1 = lambda v: round(float(v), 1)


def flat(coords):
    x, z = to_scene([c[0] for c in coords], [c[1] for c in coords])
    return [r1(v) for pair in zip(x, z) for v in pair]


def rings(geom):
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    return [flat(p[0]) for p in polys]


beaches = []
for f in json.load(open(D + 'turtle_beaches_v1.geojson'))['features']:
    p = f['properties']
    x, z = to_scene(p['lon'], p['lat'])
    beaches.append(dict(id=p['id'], length_m=p['length_m'], area_ha=p['area_ha'], nearest_village=p['nearest_village'],
                        nearest_village_km=p['nearest_village_km'], x=r1(x), z=r1(z), rings=rings(f['geometry'])))

village_pts, road_lines = [], []
for f in json.load(open(D + 'dark_sky_in_sight_v1.geojson'))['features']:
    g = f['geometry']
    if g['type'] == 'Point':
        x, z = to_scene(*g['coordinates'])
        village_pts += [r1(x), r1(z)]
    else:
        road_lines.append(flat(g['coordinates']))

S = json.load(open(D + 'dark_sky_coast_v1.json'))
RS = json.load(open(D + 'turtle_beaches_read_sites_v1.json'))
receipt = re.search(r'\b([0-9a-f]{16})\b', RS['source']).group(1)

note = open(D + 'dark_sky_coast_v1.md').read()
sec = re.search(r'## Lighting rules\n\n(.*?)\n\n', note, re.S)
assert sec, 'dark_sky_coast_v1.md: "## Lighting rules" list not found'
rules = [re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', re.sub(r'\*\*', '', m)) for m in re.findall(r'^\d+\. (.+)$', sec.group(1), re.M)]
assert len(rules) == 5, f'dark_sky_coast_v1.md: expected 5 lighting rules, found {len(rules)}'
nest = re.search(r'\*\*One recorded nest\*\*: (.*?)\n  \(\[Philippine News Agency', note, re.S)
assert nest, 'dark_sky_coast_v1.md: recorded nest sentence not found'

out = {
    'note': 'data/siargao/dark_sky_coast_v1.md', 'method': 'analysis/turtle_coast.py',
    'beaches': beaches, 'in_sight': {'village_points': village_pts, 'roads': road_lines, 'village_point_spacing_m': 100},
    'summary': {k: v for k, v in S.items() if k != 'villages'}, 'villages': S['villages'],
    'pangeai': dict(receipt=receipt, tool='read_sites', **{k: RS[k] for k in ('land_cover_shares', 'elevation_m', 'distance_to_protected_areas_km', 'zone_share')}),
    'scenes': ['9ff371b1202970ca', '0d8993bc7c2ebf17'],
    'rules': rules,
    'recorded_nest': re.sub(r'\s+', ' ', nest.group(1)).strip(),
    'sources': {
        'guidelines': ['National Light Pollution Guidelines for Wildlife 2019 (CMS/IOSEA/MOS8/Doc.11.1)',
                       'https://saiga.cms.int/sites/default/files/document/cms_iosea_mos8_doc.11.1_light-pollution-guidelines_e.pdf'],
        'fwc': ['FWC Wildlife Lighting Criteria', 'https://myfwc.com/conservation/you-conserve/lighting/criteria/'],
        'pna': ['Philippine News Agency, 30 March 2023', 'https://www.pna.gov.ph/articles/1198572'],
        'siplas': ['SIPLAS Management Plan 2021-2030', 'https://rsistest.ramsar.org/RISapp/files/57292175/documents/PH2553_mgt230606.pdf'],
    },
}

log = {c['call_id']: c for f in ('call_log.csv', 'twin_call_log.csv') for c in csv.DictReader(open(D + f))}
shown = set(re.findall(r'\b[0-9a-f]{16}\b', json.dumps(out)))
missing = shown - set(log)
assert not missing, f'call ids in darksky.json missing from both call logs: {sorted(missing)}'
out['call_log'] = [log[i] for i in sorted(shown)]
json.dump(out, open(f'{OUT}/darksky.json', 'w'), separators=(',', ':'))
print('darksky.json', os.path.getsize(f'{OUT}/darksky.json') // 1024, 'KB;', len(beaches), 'beaches,', len(village_pts) // 2,
      'village points,', len(road_lines), 'road stretches; call ids', sorted(shown))
