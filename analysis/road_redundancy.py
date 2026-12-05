"""Rough check: does every village have two independent road routes to the island hub (V01)?
Network: data/siargao/roads_main_simplified.geojson (simplified extract of export_features a3e37f561ab2d820).
A village is attached to every road point within 500 m of its polygon (else to the nearest one, flagged).
'Independent' = edge-disjoint paths in this simplified graph, so the result is indicative, not surveyed."""
import json, math, itertools
import networkx as nx, numpy as np, rasterio
from shapely.geometry import shape, LineString, Point
from shapely.ops import unary_union
KX = 111.32 * math.cos(math.radians(9.9)); KY = 110.57
dk = lambda a, b: math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY)
roads = json.load(open('data/siargao/roads_main_simplified.geojson'))['features']
net = unary_union([LineString(f['geometry']['coordinates']) for f in roads])
G = nx.Graph()
for l in net.geoms:
    c = [(round(x, 4), round(y, 4)) for x, y in l.coords]
    for a, b in zip(c[:-1], c[1:]):
        if a != b: G.add_edge(a, b, km=dk(a, b))
# join road points within 150 m of each other: vertex thinning leaves small gaps at junctions
nodes = list(G.nodes)
for a, b in itertools.combinations(nodes, 2):
    if dk(a, b) <= 0.15 and not G.has_edge(a, b): G.add_edge(a, b, km=dk(a, b))
big = max(nx.connected_components(G), key=len)
print('road graph: nodes', G.number_of_nodes(), 'components', nx.number_connected_components(G), 'largest share', round(len(big) / G.number_of_nodes(), 2))
vill = json.load(open('data/siargao/villages_v1.geojson'))['features']
att = {}
for f in vill:
    g = shape(f['geometry']); vid = f['id']
    rn = [n for n in G.nodes if not isinstance(n, str)]
    near = [n for n in rn if g.distance(Point(n)) * 110.9 <= 0.5]
    flag = ''
    if not near:
        n = min(rn, key=lambda n: g.distance(Point(n))); near = [n]; flag = f' (nearest road {g.distance(Point(n))*110.9:.2f} km away: new link)'
    att[vid] = flag
    for n in near: G.add_edge(vid, n, km=0.0)
# planned new link (master plan): V08 west edge to the existing north-east road, about 0.5 km
v08 = shape([f for f in vill if f['id'] == 'V08'][0]['geometry'])
ne = [n for n in G.nodes if not isinstance(n, str) and n[0] < 126.069 and 9.95 <= n[1] <= 9.96]
tgt = min(ne, key=lambda n: v08.distance(Point(n))); print('V08 planned west link to', tgt, round(v08.distance(Point(tgt)) * 110.9, 2), 'km')
G.add_edge('V08', tgt, km=v08.distance(Point(tgt)) * 110.9)
out = {}
for f in vill:
    vid = f['id']
    if vid == 'V01': continue
    k = nx.edge_connectivity(G, vid, 'V01') if nx.has_path(G, vid, 'V01') else 0
    d = nx.shortest_path_length(G, vid, 'V01', weight='km') if k else float('nan')
    out[vid] = dict(independent_routes=int(k), km_to_island_hub=round(d, 1))
    print(vid, 'independent routes to V01:', k, ' shortest km:', round(d, 1), att[vid])
json.dump(out, open('data/siargao/road_redundancy_v1.json', 'w'), indent=1)
for vid in out:
    if out[vid]['independent_routes'] < 2:
        cut = nx.minimum_edge_cut(G, vid, 'V01')
        print(vid, 'attached at', G.degree(vid), 'points; single cut edge:', cut)
