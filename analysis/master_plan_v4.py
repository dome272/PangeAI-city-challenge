"""Siargao master plan v2: v1 (streets, hubs, airport, day-use coast) plus emergency shelters.
Output: docs/siargao_master_plan_v2.png, data/siargao/master_plan_v2.geojson, data/siargao/shelters_v2.json, printed numbers.
Shelter positions were read off Dominic's shelter sketch (pixel centres, linear fit on 8 known points, residual < 25 m;
the sketch itself states an overlay error of 300-500 m). Rock type is NOT a PangeAI layer and has no cited source yet.
Inputs: export_grid 57c7b1a4a9f46a7e, villages_v1.geojson, roads_main_simplified.geojson (export_features a3e37f561ab2d820),
Sayak Airport outline (find_place c5d3407aa4a98903)."""
import json, math
import numpy as np, rasterio
from scipy import ndimage as nd
from shapely.geometry import shape, LineString, Point, mapping, Polygon
from shapely.ops import unary_union, nearest_points
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap
from matplotlib.lines import Line2D
from matplotlib.patches import Patch

r = rasterio.open('data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif')
a = r.read(masked=True); B = {r.descriptions[i]: a[i] for i in range(r.count)}
valid = ~np.ma.getmaskarray(B['population']); z = lambda k: B[k].filled(0)
ext = [r.bounds.left, r.bounds.right, r.bounds.bottom, r.bounds.top]
lat0 = 9.9; KX = 111.32 * math.cos(math.radians(lat0)); KY = 110.57
km = lambda g: sum(math.hypot((x2 - x1) * KX, (y2 - y1) * KY) for (x1, y1), (x2, y2) in zip(g.coords[:-1], g.coords[1:]))
belt_r = valid & ~nd.binary_erosion(valid, structure=np.ones((3, 3)), iterations=3)

vill = json.load(open('data/siargao/villages_v1.geojson'))['features']
roads = json.load(open('data/siargao/roads_main_simplified.geojson'))['features']
lines = [(f['properties']['class'], LineString(f['geometry']['coordinates'])) for f in roads if f['properties']['class'] in ('primary', 'secondary')]
cross = [LineString(f['geometry']['coordinates']) for f in roads if f['properties']['class'] == 'tertiary_cross_island']
local = [LineString(f['geometry']['coordinates']) for f in roads if f['properties']['class'] == 'local_upgrade']
net = unary_union([l for _, l in lines] + cross + local)
airport = Polygon([[126.0136563,9.8520363],[126.0143805,9.8519068],[126.0152439,9.8562348],[126.015914,9.8561095],[126.0162231,9.8579229],[126.0155556,9.85804],[126.016894,9.8651591],[126.0159848,9.865323],[126.0136563,9.8520363]])

# how much of today's main road network sits in a hazard zone (sampled at the simplified vertices' segments)
def zone_km(band):
    tot = inz = 0.0
    for _, l in lines:
        for (x1, y1), (x2, y2) in zip(l.coords[:-1], l.coords[1:]):
            d = math.hypot((x2 - x1) * KX, (y2 - y1) * KY); tot += d
            row, col = r.index((x1 + x2) / 2, (y1 + y2) / 2)
            if 0 <= row < r.height and 0 <= col < r.width and band[row, col] > 0: inz += d
    return tot, inz
tot, ls_km = zone_km(z('landslide:in_zone')); _, co_km = zone_km(z('flood_coast')); _, belt_km = zone_km(belt_r.astype(float))
print(f'main roads (simplified) {tot:.1f} km; in landslide zone {ls_km:.1f} km; in coastal flood zone {co_km:.1f} km; in 300 m coast belt {belt_km:.1f} km')

feats = []; links = []
for f in vill:
    g = shape(f['geometry']); p = f['properties']
    hub = Point(p['lon'], p['lat'])
    a_, b_ = nearest_points(g, net)
    link = LineString([a_, b_]) if g.distance(net) > 0 else None
    d = km(LineString([a_, b_])) if g.distance(net) > 0 else 0.0
    print(f"{f['id']} hub {p['lon']},{p['lat']}  gap to main road {d:.2f} km")
    feats.append({'type': 'Feature', 'properties': {'kind': 'village_hub', 'id': f['id'], 'residents': p['residents'],
                  'role': 'island hub: hospital, grid control, depot' if f['id'] == 'V01' else 'village hub: shelter-school, clinic, battery, market'}, 'geometry': mapping(hub)})
    if link is not None:
        links.append((f['id'], link, d))
        feats.append({'type': 'Feature', 'properties': {'kind': 'new_link_road', 'id': f['id'], 'gap_km': round(d, 2)}, 'geometry': mapping(link)})
v08 = shape([f for f in vill if f['id'] == 'V08'][0]['geometry']); ne = LineString([(126.067, 9.954), (126.067, 9.955), (126.066, 9.957)])
a_, b_ = nearest_points(v08, ne); d = km(LineString([a_, b_])); links.append(('V08w', LineString([a_, b_]), d)); print(f'V08 west link {d:.2f} km')
feats.append({'type': 'Feature', 'properties': {'kind': 'new_link_road', 'id': 'V08 west', 'gap_km': round(d, 2)}, 'geometry': mapping(LineString([a_, b_]))})
print('new link roads total gap km', round(sum(d for _, _, d in links), 2))
feats.append({'type': 'Feature', 'properties': {'kind': 'airport', 'name': 'Sayak Airport (kept)', 'receipt': 'find_place c5d3407aa4a98903, read_sites efdedfc3cbf67cab'}, 'geometry': mapping(airport)})
SURF = [('Cloud 9', 126.16837, 9.81057)]  # wannasurf.com, marked approximate there
TOWNS = [('General Luna', 126.15625, 9.7831), ('Dapa port', 126.05205, 9.75705), ('Del Carmen', 125.9712, 9.87024)]  # densest built-up 500 m window in the grid
for n, x, y in SURF + TOWNS:
    feats.append({'type': 'Feature', 'properties': {'kind': 'day_use_coast', 'name': n, 'note': 'towns: densest built-up area in the PangeAI grid; Cloud 9: wannasurf.com'}, 'geometry': mapping(Point(x, y))})
# ---- shelters (v3, from analysis/shelters_v3.py) ----
SHEL = json.load(open('data/siargao/shelters_v3.json'))['shelters']
ROCK_HUB = {'V05': 'R1', 'V06': 'R4'}
for d in SHEL:
    feats.append({'type': 'Feature', 'properties': dict(d, kind='shelter: ' + d['kind']), 'geometry': mapping(Point(d['lon'], d['lat']))})
json.dump({'type': 'FeatureCollection', 'features': feats}, open('data/siargao/master_plan_v4.geojson', 'w'))

INK, MUTED = '#1f2328', '#57606a'
FOREST, VILLAGE, BELT, ROAD, LINK, AIR = '#dbe9d3', '#c2410c', '#2a7f62', '#3b4252', '#1d4ed8', '#6d28d9'
fig, ax = plt.subplots(figsize=(9.5, 11.5), dpi=200, facecolor='white')
ax.imshow(np.where(valid, 1, np.nan), extent=ext, cmap=ListedColormap([FOREST]), interpolation='nearest')
ax.imshow(np.where(belt_r, 1, np.nan), extent=ext, cmap=ListedColormap([BELT]), interpolation='nearest', alpha=0.75)
for c, l in lines:
    x, y = l.xy; ax.plot(x, y, color=ROAD, lw=1.6 if c == 'primary' else 1.0, solid_capstyle='round', zorder=3)
for l in cross:
    x, y = l.xy; ax.plot(x, y, color=LINK, lw=2.2, solid_capstyle='round', zorder=4)
for l in local:
    x, y = l.xy; ax.plot(x, y, color=LINK, lw=1.2, solid_capstyle='round', zorder=4)
for _, l, _ in links:
    x, y = l.xy; ax.plot(x, y, color=LINK, lw=1.6, ls=(0, (3, 2)), zorder=4)
for f in vill:
    g = shape(f['geometry']); x, y = g.exterior.xy
    ax.fill(x, y, color=VILLAGE, ec='white', lw=0.6, zorder=5)
    p = f['properties']
    if f['id'] not in ROCK_HUB: ax.plot(p['lon'], p['lat'], marker='o', ms=9 if f['id'] == 'V01' else 6, mfc='white', mec=INK, mew=1.4, zorder=7)
x, y = airport.exterior.xy; ax.fill(x, y, color=AIR, ec='white', lw=0.5, zorder=6)
SH, SH2, RAISED = '#0b2a5b', '#3b82c4', '#b91c1c'
for d in SHEL:
    k = d['kind']; x, y = d['lon'], d['lat']
    if k == 'underground in limestone': ax.plot(x, y, marker='^', ms=10, mfc=SH, mec='white', mew=1.0, zorder=10)
    elif k.startswith('underground'): ax.plot(x, y, marker='^', ms=8.5, mfc='white', mec=SH, mew=1.6, zorder=10)
    elif k == 'raised at hub': ax.plot(x, y, marker='s', ms=8, mfc=RAISED, mec='white', mew=1.0, zorder=9)
    else: ax.plot(x, y, marker='s', ms=6, mfc='white', mec=RAISED, mew=1.6, zorder=9)
TOW = json.load(open('data/siargao/refuge_towers_v1.json'))['towers']
for t in TOW: ax.plot(t['lon'], t['lat'], marker='D', ms=4.5, mfc='#f59e0b', mec=INK, mew=0.6, zorder=11)
lab = dict(fontsize=8.5, color=INK, ha='center', va='center', zorder=9, bbox=dict(boxstyle='round,pad=0.25', fc='white', ec='none', alpha=0.9))
arr = dict(arrowstyle='-', color=MUTED, lw=0.6)
ax.annotate('Sayak Airport stays\noutside flood and landslide zones', (126.0152, 9.858), (125.955, 9.815), arrowprops=arr, **lab)
ax.annotate('V01 island hub\nhospital, grid control, depot', (126.03283, 9.91803), (125.975, 9.965), arrowprops=arr, **lab)
ax.annotate('V05 hub moves onto\nits underground shelter', (126.0531, 10.00082), (126.11, 10.03), arrowprops=arr, **lab)
ax.annotate('V06 hub moves onto\nits underground shelter', (126.02189, 9.88716), (126.045, 9.845), arrowprops=arr, **lab)
for n, x, y in SURF:
    ax.plot(x, y, marker='*', ms=13, mfc='#f59e0b', mec=INK, mew=0.8, zorder=8)
    ax.annotate(n + '\nsurf stays, day use only', (x, y), (x + 0.012, y + 0.04), arrowprops=arr, **lab)
OFFT = {'General Luna': (0.03, -0.03), 'Dapa port': (0.0, -0.028), 'Del Carmen': (-0.03, 0.022)}
for n, x, y in TOWNS:
    ax.plot(x, y, marker='s', ms=6, mfc='white', mec=BELT, mew=1.6, zorder=8)
    dx, dy = OFFT[n]; ax.annotate(n + '\nold town: day use, no beds', (x, y), (x + dx, y + dy), arrowprops=arr, **lab)
for f in vill:
    p = f['properties']
    if f['id'] != 'V01': ax.text(p['lon'] + 0.004, p['lat'] + 0.004, f['id'], fontsize=7.5, color=INK, zorder=9, bbox=dict(boxstyle='round,pad=0.12', fc='white', ec='none', alpha=0.8))
ax.legend(handles=[Patch(facecolor=VILLAGE, label='Village sites (all 108,183 residents)'),
                   Line2D([], [], marker='o', ls='', mfc='white', mec=INK, mew=1.4, label='Hub: school, clinic, battery, market'),
                   Line2D([], [], marker='^', ls='', ms=9, mfc=SH, mec='white', label='Underground shelter (4)'),
                   Line2D([], [], marker='^', ls='', ms=8, mfc='white', mec=SH, mew=1.6, label='Underground shelter, candidate site (3)'),
                   Line2D([], [], marker='s', ls='', ms=8, mfc=RAISED, mec='white', label='Raised reinforced shelter at the hub (7)'),
                   Line2D([], [], marker='s', ls='', ms=6, mfc='white', mec=RAISED, mew=1.6, label='Raised neighbourhood shelter (11)'),
                   Line2D([], [], marker='D', ls='', ms=5, mfc='#f59e0b', mec=INK, mew=0.6, label='Tsunami refuge tower (29 village, 4 coast)'),
                   Line2D([], [], color=ROAD, lw=1.6, label="Today's main roads, kept as the island spine"),
                   Line2D([], [], color=LINK, lw=2.2, label='Existing cross-island road, upgraded to a second spine'),
                   Line2D([], [], color=LINK, lw=1.2, label='Existing smaller roads, upgraded as second routes'),
                   Line2D([], [], color=LINK, lw=1.6, ls=(0, (3, 2)), label='New link roads'),
                   Patch(facecolor=AIR, label='Airport'),
                   Patch(facecolor=BELT, alpha=0.75, label='Coast belt: replanted, day use only'),
                   Line2D([], [], marker='*', ls='', ms=11, mfc='#f59e0b', mec=INK, label='Surf spot')],
          loc='upper left', bbox_to_anchor=(0.0, 1.0), frameon=False, fontsize=8.5, labelcolor=INK)
ax.set_aspect(1 / math.cos(math.radians(lat0))); ax.set_xlim(125.915, 126.225); ax.set_ylim(9.715, 10.075)
ax.set_xticks([]); ax.set_yticks([])
for s in ax.spines.values(): s.set_visible(False)
ax.set_title('Siargao master plan v4: shelters, refuge towers, streets, hubs, airport and coast', loc='left', fontsize=13, color=INK, fontweight='bold')
fig.text(0.02, 0.012, 'Draft. Every shelter and tower point is outside the PangeAI coastal flood, river flood, landslide and wildfire zones (shelter_hazard_check_v1.csv).\n'
         'Source: PangeAI (export_features a3e37f561ab2d820, find_place c5d3407aa4a98903, read_sites efdedfc3cbf67cab, ec96b4cb49fe466a, 4e41c9a0d0f8d6bf to bfbed2e446e06c34).', fontsize=6.8, color=MUTED)
fig.tight_layout(rect=[0, 0.02, 1, 1]); fig.savefig('docs/siargao_master_plan_v4.png')
