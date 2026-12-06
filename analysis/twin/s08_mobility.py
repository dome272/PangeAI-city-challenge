"""Step 8: bike paths, free e-bike stations and charging points for the redesign (twin/data/mobility.json and
data/siargao/mobility_v1.json / .geojson).

Plan choices (written up in data/siargao/mobility_v1.md):
- A two-way bike path runs beside every road of the plan network, so every village is joined to every other one and to
  the airport. Where the road is lifted onto a canopy viaduct, the bike path is lifted with it.
- Inside each village, a bike lane runs along the drawn lanes from the hub to every shelter and refuge tower and out to
  the plan road ("bike spine").
- A mobility station (free e-bikes, chargers for e-bikes, e-scooters and cars) stands at every village hub, at the
  airport and at the four day-use places on the coast. Where a hub is more than GATE_M from the plan road, a smaller
  station (e-bikes and e-scooter chargers) stands where the village's bike spine meets the road.

Measured here, from files already in the repo (nothing is invented):
- lengths of the bike paths from twin/data/roads.json (Overture road geometry, plan roles, lifted stretches),
- ride distances between villages along the plan road network,
- the hazard zones each station stands in, read from the PangeAI grid (export_grid 57c7b1a4a9f46a7e).
The lanes inside a village are the twin's drawn layout (s04_villages.py), so the spine lengths are illustration.

Needs only numpy and rasterio. Run from the repo root after s03 and s04: python3 analysis/twin/s08_mobility.py
"""
import heapq, json, math, os, sys
from collections import defaultdict
import numpy as np
import rasterio

sys.path.insert(0, os.path.dirname(__file__))
OUT, PLAN = 'twin/data', 'data/siargao/'
GRID = PLAN + 'raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif'
JOIN_ROAD = 12.0     # road samples of different roads closer than this are one junction (samples are 10 m apart)
JOIN_LANE = 6.0      # lane ends closer than this touch (same rule as the twin's walkway lights)
GATE_M = 300.0       # a hub farther than this from the plan road gets a second, smaller station at the road

twin = json.load(open(OUT + '/twin.json'))
S = twin['scene']
roads = [r for r in json.load(open(OUT + '/roads.json'))['roads'] if r.get('role')]
villages = json.load(open(OUT + '/villages.json'))['villages']


def to_ll(x, z):
    return round(S['LON0'] + x / S['MX'], 6), round(S['LAT0'] - z / S['MY'], 6)


# ---------------------------------------------------------------- the plan road network as a graph of 10 m samples
X, Z, RID, VIA = [], [], [], []
adj = defaultdict(list)
for ri, r in enumerate(roads):
    xz = r['xz']
    n = len(xz) // 2
    base = len(X)
    for i in range(n):
        X.append(xz[2 * i]); Z.append(xz[2 * i + 1]); RID.append(ri)
        VIA.append(1 if r.get('via') and r['via'][i] == '1' else 0)
        if i:
            w = math.hypot(xz[2 * i] - xz[2 * i - 2], xz[2 * i + 1] - xz[2 * i - 1])
            adj[base + i].append((base + i - 1, w)); adj[base + i - 1].append((base + i, w))
X, Z = np.array(X), np.array(Z)
cell = defaultdict(list)
for k in range(len(X)):
    cell[(int(X[k] // JOIN_ROAD), int(Z[k] // JOIN_ROAD))].append(k)
for k in range(len(X)):
    cx, cz = int(X[k] // JOIN_ROAD), int(Z[k] // JOIN_ROAD)
    for dx in (-1, 0, 1):
        for dz in (-1, 0, 1):
            for j in cell.get((cx + dx, cz + dz), ()):
                if j > k and RID[j] != RID[k]:
                    w = math.hypot(X[k] - X[j], Z[k] - Z[j])
                    if w <= JOIN_ROAD:
                        adj[k].append((j, w)); adj[j].append((k, w))


def dijkstra(adj, src, n):
    d = np.full(n, np.inf)
    d[src] = 0
    q = [(0.0, src)]
    prev = {}
    while q:
        dd, v = heapq.heappop(q)
        if dd > d[v]:
            continue
        for u, w in adj[v]:
            if dd + w < d[u]:
                d[u] = dd + w; prev[u] = v
                heapq.heappush(q, (d[u], u))
    return d, prev


MAIN = None


def nearest_road(x, z):
    d2 = (X - x) ** 2 + (Z - z) ** 2
    if MAIN is not None:
        d2 = np.where(MAIN, d2, np.inf)
    k = int(np.argmin(d2))
    return k, float(math.hypot(X[k] - x, Z[k] - z))


# lengths: the whole plan network gets a bike path; lifted where the road is lifted
seg_len = lambda r: sum(math.hypot(r['xz'][i + 2] - r['xz'][i], r['xz'][i + 3] - r['xz'][i + 1]) for i in range(0, len(r['xz']) - 2, 2))
path_m = sum(seg_len(r) for r in roads)
lifted_m = 0.0
for r in roads:
    if not r.get('via'):
        continue
    xz = r['xz']
    for i in range(len(xz) // 2 - 1):
        if r['via'][i] == '1' and r['via'][i + 1] == '1':
            lifted_m += math.hypot(xz[2 * i + 2] - xz[2 * i], xz[2 * i + 3] - xz[2 * i + 1])

# connectivity of the network
comp = np.full(len(X), -1)
nc = 0
for s in range(len(X)):
    if comp[s] >= 0:
        continue
    st = [s]; comp[s] = nc
    while st:
        v = st.pop()
        for u, _ in adj[v]:
            if comp[u] < 0:
                comp[u] = nc; st.append(u)
    nc += 1
comp_m = defaultdict(float)
for ri, r in enumerate(roads):
    comp_m[int(comp[next(k for k in range(len(RID)) if RID[k] == ri)])] += seg_len(r)

MAIN = comp == max(comp_m, key=comp_m.get)       # villages and stations join the connected main network

def chains(edges, P):
    """Join a set of graph edges into polylines [x0, z0, x1, z1, ...] that break only at junctions and ends."""
    nb = defaultdict(list)
    for a, b in edges:
        nb[a].append(b); nb[b].append(a)
    seen, out = set(), []
    def walk(a, b):
        line = [a, b]; seen.add((min(a, b), max(a, b)))
        while len(nb[b]) == 2:
            c = nb[b][0] if nb[b][1] == line[-2] else nb[b][1]
            if (min(b, c), max(b, c)) in seen:
                break
            seen.add((min(b, c), max(b, c))); line.append(c); b = c
        return [round(q, 1) for i in line for q in P[i]]
    for a in nb:
        if len(nb[a]) != 2:
            for b in nb[a]:
                if (min(a, b), max(a, b)) not in seen:
                    out.append(walk(a, b))
    for a, b in edges:                       # closed loops
        if (min(a, b), max(a, b)) not in seen:
            out.append(walk(a, b))
    return out


# ---------------------------------------------------------------- per village: road access, bike spine
VILL = []
for v in villages:
    hx, hz = v['hub']['x'], v['hub']['z']
    gate_k, access = nearest_road(hx, hz)
    # lane graph: points every 5 m along each drawn lane; points of two lanes within JOIN_LANE touch
    P, A, LN = [], defaultdict(list), []
    for li, (x0, z0, x1, z1) in enumerate(v['lanes']):
        Ll = math.hypot(x1 - x0, z1 - z0)
        if Ll < 0.5:
            continue
        n = max(1, round(Ll / 5))
        for k in range(n + 1):
            P.append((x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n)); LN.append(li)
            if k:
                a = len(P) - 1
                A[a].append((a - 1, Ll / n)); A[a - 1].append((a, Ll / n))
    pc = defaultdict(list)
    for i, (x, z) in enumerate(P):
        pc[(int(x // JOIN_LANE), int(z // JOIN_LANE))].append(i)
    for i, (x, z) in enumerate(P):
        cx, cz = int(x // JOIN_LANE), int(z // JOIN_LANE)
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for j in pc.get((cx + dx, cz + dz), ()):
                    if j > i and LN[j] != LN[i]:
                        w = math.hypot(P[j][0] - x, P[j][1] - z)
                        if w <= JOIN_LANE:
                            A[i].append((j, w)); A[j].append((i, w))
    PA = np.array(P)
    near = lambda x, z: int(np.argmin((PA[:, 0] - x) ** 2 + (PA[:, 1] - z) ** 2))
    start = near(hx, hz)
    d, prev = dijkstra(A, start, len(P))
    targets = [('road', X[gate_k], Z[gate_k])] + [(s['id'], s['x'], s['z']) for s in v['shelters']] + [(t['id'], t['x'], t['z']) for t in v['towers']]
    used, reached, missed = set(), [], []
    end_gate = None
    for name, tx, tz in targets:
        t = near(tx, tz)
        if not np.isfinite(d[t]):
            missed.append(name); continue
        reached.append(name)
        if name == 'road':
            end_gate = t
        while t != start:
            p = prev[t]; used.add((min(p, t), max(p, t))); t = p
    spine = chains(used, P)
    links = [[round(hx, 1), round(hz, 1), round(P[start][0], 1), round(P[start][1], 1)]]          # hub square to the lanes
    if end_gate is not None:
        links.append([round(P[end_gate][0], 1), round(P[end_gate][1], 1), round(float(X[gate_k]), 1), round(float(Z[gate_k]), 1)])
    L = lambda lines: sum(math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) for l in lines for i in range(0, len(l) - 2, 2))
    VILL.append({'id': v['id'], 'name': v['name'], 'hub': [round(hx, 1), round(hz, 1)], 'hub_r': v['hub']['r'],
                 'road_point': [round(float(X[gate_k]), 1), round(float(Z[gate_k]), 1)], 'road_k': gate_k,
                 'hub_to_road_m': round(access), 'spine': spine, 'links': links,
                 'spine_km': round(L(spine) / 1000, 2), 'link_km': round(L(links) / 1000, 2),
                 'spine_reaches': reached, 'spine_misses': missed})

# ride distances between villages: hub -> lanes -> road point -> network -> road point -> lanes -> hub.
# The in-village part is taken as the straight hub-to-road distance (a lower bound), so rides are slightly short.
ids = [v['id'] for v in VILL]
ride = {}
for v in VILL:
    d, _ = dijkstra(adj, v['road_k'], len(X))
    ride[v['id']] = {w['id']: (float(d[w['road_k']]) + v['hub_to_road_m'] + w['hub_to_road_m']) / 1000 for w in VILL if w['id'] != v['id']}
for v in VILL:
    r = ride[v['id']]
    near_id = min(r, key=r.get)
    v['nearest_village'] = {'id': near_id, 'ride_km': round(r[near_id], 1) if np.isfinite(r[near_id]) else None}
    v['ride_to_island_hub_km'] = round(r['V01'], 1) if v['id'] != 'V01' and np.isfinite(r['V01']) else (0.0 if v['id'] == 'V01' else None)
    v['ride_km'] = {k: (round(x, 1) if np.isfinite(x) else None) for k, x in r.items()}

# ---------------------------------------------------------------- stations
grid = rasterio.open(GRID)
bands = {name: grid.read(i + 1) for i, name in enumerate(grid.descriptions)}
ZONES = {'coastal flood': 'flood_coast', 'landslide': 'landslide:in_zone', 'wildfire': 'wildfire:in_zone',
         'liquefaction': 'liquefaction:in_zone', 'earthquake': 'quake_pga:in_zone'}


def zones_at(x, z):
    lon, lat = to_ll(x, z)
    row, col = grid.index(lon, lat)
    out = {}
    for k, b in ZONES.items():
        val = bands[b][row, col] if 0 <= row < grid.height and 0 <= col < grid.width else np.nan
        out[k] = None if not np.isfinite(val) else round(float(val), 2)
    return out


FULL = ['free e-bikes', 'e-bike chargers', 'e-scooter chargers', 'car chargers']
SMALL = ['free e-bikes', 'e-bike chargers', 'e-scooter chargers']
stations = []


def add(sid, kind, x, z, offers, why, village=None):
    stations.append({'id': sid, 'kind': kind, 'x': round(float(x), 1), 'z': round(float(z), 1), 'village': village, 'offers': offers,
                     'why': why, 'zones': zones_at(x, z)})


for v in VILL:
    hx, hz = v['hub']
    gx, gz = v['road_point']
    a = math.atan2(gz - hz, gx - hx) if v['hub_to_road_m'] > 1 else 0.0
    rr = v['hub_r'] + 10            # on the edge of the hub square, on the side that faces the road
    add(f"M-{v['id']}", 'hub', hx + math.cos(a) * rr, hz + math.sin(a) * rr, FULL, 'village hub', v['id'])
    zg = zones_at(gx, gz)
    if v['hub_to_road_m'] > GATE_M and not zg['landslide'] and not zg['wildfire']:
        add(f"M-{v['id']}g", 'gate', gx, gz, SMALL, f"where the village bike spine meets the plan road ({v['hub_to_road_m']} m from the hub)", v['id'])
ring = twin['airport']['ring']
ax = sum(ring[0:-2:2]) / (len(ring) // 2 - 1); az = sum(ring[1:-2:2]) / (len(ring) // 2 - 1)
k, dist = nearest_road(ax, az)
add('M-AIR', 'airport', X[k], Z[k], FULL, f"Sayak Airport, on the plan road nearest the terminal area ({round(dist)} m from the airport's centre)")
for p in twin['day_use']:
    k, dist = nearest_road(*p['xz'])
    if dist < 400:
        x, z = X[k], Z[k]
    else:                            # no plan road close by: beside the place's day-use refuge tower, on the side towards the road
        t = min(twin['day_use_towers'], key=lambda t: math.hypot(t['x'] - p['xz'][0], t['z'] - p['xz'][1]))
        k, _ = nearest_road(t['x'], t['z'])
        a = math.atan2(Z[k] - t['z'], X[k] - t['x'])
        x, z = t['x'] + math.cos(a) * 40, t['z'] + math.sin(a) * 40
    add('M-' + p['name'].upper().replace(' ', '')[:6], 'coast', x, z, FULL, f"{p['name']}, day use only (nobody sleeps on the coast)", None)

counts = {k: sum(1 for s in stations if s['kind'] == k) for k in ('hub', 'gate', 'airport', 'coast')}
in_zone = {z: [s['id'] for s in stations if (s['zones'].get(z) or 0) > 0] for z in ('coastal flood', 'landslide', 'wildfire')}
summary = {
    'built_by': 'analysis/twin/s08_mobility.py',
    'receipts': {'grid': 'export_grid 57c7b1a4a9f46a7e', 'roads': 'twin/data/roads.json (Overture 2026-11-18.0, same release as export_features a3e37f561ab2d820)'},
    'rules': {'join_road_m': JOIN_ROAD, 'join_lane_m': JOIN_LANE, 'gate_station_if_hub_farther_than_m': GATE_M},
    'bike_path_km': round(path_m / 1000, 1), 'bike_path_lifted_km': round(lifted_m / 1000, 1),
    'network_parts': nc, 'network_parts_km': sorted([round(m / 1000, 1) for m in comp_m.values()], reverse=True),
    'village_spine_km': round(sum(v['spine_km'] for v in VILL), 1), 'village_link_km': round(sum(v['link_km'] for v in VILL), 2),
    'stations': len(stations), 'stations_by_kind': counts, 'stations_in_zone': in_zone,
    'longest_ride_to_island_hub': max(((v['ride_to_island_hub_km'] or 0), v['id']) for v in VILL),
}
out = {'summary': summary, 'villages': [{k: v[k] for k in v if k != 'road_k'} for v in VILL], 'stations': stations}
json.dump(out, open(OUT + '/mobility.json', 'w'), separators=(',', ':'))
plan_out = {'summary': summary,
            'villages': [{k: v[k] for k in ('id', 'name', 'hub_to_road_m', 'spine_km', 'link_km', 'spine_reaches', 'spine_misses', 'nearest_village', 'ride_to_island_hub_km', 'ride_km')} for v in VILL],
            'stations': [{**{k: s[k] for k in s if k not in ('x', 'z')}, 'lon': to_ll(s['x'], s['z'])[0], 'lat': to_ll(s['x'], s['z'])[1]} for s in stations]}
json.dump(plan_out, open(PLAN + 'mobility_v1.json', 'w'), indent=1)

# GeoJSON: stations, village bike spines, and the bike path along the plan roads (every third 10 m sample)
feats = [{'type': 'Feature', 'properties': {'layer': 'station', **{k: s[k] for k in ('id', 'kind', 'village', 'why')}, 'offers': ', '.join(s['offers'])},
          'geometry': {'type': 'Point', 'coordinates': list(to_ll(s['x'], s['z']))}} for s in stations]
for v in VILL:
    feats.append({'type': 'Feature', 'properties': {'layer': 'village_bike_lane', 'village': v['id'], 'note': 'along the twin\'s drawn lanes (illustration)'},
                  'geometry': {'type': 'MultiLineString', 'coordinates': [[list(to_ll(l[i], l[i + 1])) for i in range(0, len(l), 2)] for l in v['spine'] + v['links']]}})
for r in roads:
    xz = r['xz']
    idx = list(range(0, len(xz) // 2, 3))
    if idx[-1] != len(xz) // 2 - 1:
        idx.append(len(xz) // 2 - 1)
    feats.append({'type': 'Feature', 'properties': {'layer': 'bike_path', 'road_role': r['role'], 'lifted_share': round(r['via'].count('1') / len(r['via']), 2) if r.get('via') else 0},
                  'geometry': {'type': 'LineString', 'coordinates': [list(to_ll(xz[2 * i], xz[2 * i + 1])) for i in idx]}})
json.dump({'type': 'FeatureCollection', 'features': feats}, open(PLAN + 'mobility_v1.geojson', 'w'), separators=(',', ':'))
print(json.dumps(summary, indent=1))
for v in VILL:
    print(v['id'], v['hub_to_road_m'], v['spine_km'], v['link_km'], v['nearest_village'], v['ride_to_island_hub_km'], 'misses', v['spine_misses'])
for s in stations:
    print(s['id'], s['why'], s['zones'])
