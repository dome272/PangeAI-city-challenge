"""Step 8: pack the electric banca and solar dock plan for the twin (twin/data/bancas.json).

Reads data/siargao/electric_bancas_v1.json (made by analysis/size_bancas.py) and places it in the twin's scene frame.
Numbers are copied, not changed. What this step adds is drawing only (illustration): where each pier leaves the shore
along the bearing given in the plan, how far it reaches out, the lanes the boats shuttle along on screen, and the
on-screen ferry route to the edge of the scene. All of them are checked to lie on water in the twin's height map.
The call log rows behind the numbers are carried along so the receipts drawer can show them.
Run after s07: python3 analysis/twin/s08_bancas.py
"""
import csv, json, math, os, re
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLAN = os.path.join(ROOT, 'data', 'siargao')
OUT = os.path.join(ROOT, 'twin', 'data')

T = json.load(open(os.path.join(OUT, 'twin.json')))
S = T['scene']
im = np.array(Image.open(os.path.join(OUT, 'height.png')).convert('RGBA')).astype(np.int32)
H = ((im[..., 0] << 8) | im[..., 1]) / 50 - 50          # same decoding as twin/js/geo.js
dx, dz = S['SX'] / (S['DEM_W'] - 1), S['SZ'] / (S['DEM_H'] - 1)


def h(x, z):
    j, i = int(round((x + S['SX'] / 2) / dx)), int(round((z + S['SZ'] / 2) / dz))
    if not (0 <= i < S['DEM_H'] and 0 <= j < S['DEM_W']):
        return -9.0
    return float(H[i, j])


def ll2s(lon, lat):
    return (lon - S['LON0']) * S['MX'], (S['LAT0'] - lat) * S['MY']


def wet(x, z):
    return h(x, z) < -0.5


def along(x, z, a, d):
    return x + math.cos(a) * d, z + math.sin(a) * d


P = json.load(open(os.path.join(PLAN, 'electric_bancas_v1.json')))
docks = []
for d in P['docks']:
    x, z = ll2s(d['lon'], d['lat'])
    a = math.radians(d['pier_bearing'])
    # shore: the first water along the pier bearing (at most 1.2 km from the town point)
    s = next((t for t in range(0, 1200, 5) if wet(*along(x, z, a, t))), None)
    assert s is not None, f"{d['id']}: no water within 1.2 km along bearing {d['pier_bearing']}"
    sx, sz = along(x, z, a, s)
    pier = 140 if d['id'] != 'K01' else 180                # drawing only
    ex, ez = along(sx, sz, a, pier)
    # lane: from the pier head straight out while there is water, up to 900 m (drawing only)
    lane = next((t for t in range(20, 900, 10) if not wet(*along(ex, ez, a, t))), 900) - 20
    lx, lz = along(ex, ez, a, max(lane, 60))
    docks.append({k: d[k] for k in ('id', 'name', 'role', 'bancas', 'ferries', 'charge_kwh_day', 'pvout', 'solar_kwp', 'canopy_m2',
                                    'battery_kwh', 'elev_m', 'cover', 'wildfire', 'coastal_flood', 'liquefaction')}
                 | {'lon': d['lon'], 'lat': d['lat'], 'town': [round(x, 1), round(z, 1)], 'shore': [round(sx, 1), round(sz, 1)],
                    'head': [round(ex, 1), round(ez, 1)], 'lane_end': [round(lx, 1), round(lz, 1)], 'rot': round(a, 4),
                    'shore_from_town_m': s, 'pier_m': pier})

# ferry route on screen: from the Dapa pier head to the south edge of the scene, towards Surigao City (drawing only)
k01 = next(d for d in docks if d['id'] == 'K01')
# the channel east of the islands south of Dapa is open water all the way to the edge; the real route is not mapped here
way = [k01['head'], [-1100.0, 17700.0], [700.0, 18400.0], [750.0, S['SZ'] / 2 - 60]]
for (ax, az), (bx, bz) in zip(way, way[1:]):
    n = int(math.hypot(bx - ax, bz - az) / 20)
    bad = [i for i in range(1, n) if not wet(ax + (bx - ax) * i / n, az + (bz - az) * i / n)]
    assert not bad, f'ferry route crosses land near {ax:.0f},{az:.0f}'
route = [[round(p[0], 1), round(p[1], 1)] for p in way]

# receipts: every call_id shown must be in a call log; carry those rows along
logs = list(csv.DictReader(open(os.path.join(PLAN, 'call_log.csv')))) + list(csv.DictReader(open(os.path.join(PLAN, 'twin_call_log.csv'))))
ids = set(re.findall(r'\b[0-9a-f]{16}\b', json.dumps(P)))
rows = [c for c in logs if c['call_id'] in ids]
assert {c['call_id'] for c in rows} == ids, f'call ids missing from the call logs: {ids - {c["call_id"] for c in rows}}'

out = {k: P[k] for k in ('title', 'not_pangeai', 'receipts', 'sources', 'inputs', 'design', 'ferry', 'banca', 'totals')}
out |= {'doc': 'data/siargao/electric_bancas_v1.md', 'method': 'analysis/size_bancas.py', 'docks': docks, 'route': route,
        'route_to': 'Surigao City', 'call_log': rows,
        'drawing': 'Illustration: pier length and exact spot, pontoon, the lanes and speed of the moving boats, the shape of the boats, '
                   'how many moored boats are drawn, and the ferry route on screen.'}
json.dump(out, open(os.path.join(OUT, 'bancas.json'), 'w'), separators=(',', ':'))
for d in docks:
    print(d['id'], d['name'], 'shore', d['shore_from_town_m'], 'm from town point; lane', d['lane_end'])
print('route', route)
