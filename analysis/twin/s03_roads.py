"""Step 3: the road network at full detail.

Geometry: Overture Maps 2026-11-18.0 road segments (the release behind PangeAI export_features a3e37f561ab2d820).
Which roads are in the plan: the plan's own list in data/siargao/roads_main_simplified.geojson (all primary and
secondary roads, the cross-island road, the local roads that link villages) and its three new link roads.
A plan road drawn only roughly there is matched to the detailed segment that runs along it.

Viaducts: the plan puts every stretch that crosses PangeAI's landslide zone on a viaduct. A point is "in the zone" when
its 100 m cell has any landslide share (landslide:in_zone > 0 in export_grid 57c7b1a4a9f46a7e), the same rule
analysis/master_plan.py uses. Lengths printed here are our own measurements on this geometry.

Output: twin/data/roads.json
"""
import json, math, sys
import numpy as np
from shapely.geometry import LineString, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree
from common import *

STEP = 10.0     # metres between samples along a road
B, valid, r = pangeai_grid()
ls = np.nan_to_num(B['landslide:in_zone'])
co = np.nan_to_num(B['flood_coast'])
from scipy import ndimage as nd
city = nd.binary_dilation(valid, iterations=2)


def cell(lon, lat):
    c = np.floor((np.asarray(lon) - r.bounds.left) / r.res[0]).astype(int)
    rr = np.floor((r.bounds.top - np.asarray(lat)) / r.res[1]).astype(int)
    ok = (rr >= 0) & (rr < r.height) & (c >= 0) & (c < r.width)
    return np.clip(rr, 0, r.height - 1), np.clip(c, 0, r.width - 1), ok


def densify(coords):
    """Resample a lon/lat polyline every STEP metres (scene metres), keeping the end points."""
    xy = np.array([to_scene(x, y) for x, y in coords], 'float64')
    seg = np.hypot(*np.diff(xy, axis=0).T)
    s = np.concatenate([[0], np.cumsum(seg)])
    if s[-1] < 1e-6:
        return xy[:1], 0.0
    n = max(1, int(math.ceil(s[-1] / STEP)))
    t = np.linspace(0, s[-1], n + 1)
    return np.c_[np.interp(t, s, xy[:, 0]), np.interp(t, s, xy[:, 1])], float(s[-1])


def runs(flag, min_gap, min_len):
    """Close short gaps between flagged runs and drop very short runs (in samples)."""
    f = flag.copy()
    n = len(f)
    i = 0
    while i < n:                      # close gaps
        if not f[i]:
            j = i
            while j < n and not f[j]:
                j += 1
            if i > 0 and j < n and (j - i) <= min_gap:
                f[i:j] = True
            i = j
        else:
            i += 1
    i = 0
    while i < n:                      # drop short runs that do not touch an end of the segment
        if f[i]:
            j = i
            while j < n and f[j]:
                j += 1
            if (j - i) < min_len and i > 0 and j < n:
                f[i:j] = False
            i = j
        else:
            i += 1
    return f


ov = json.load(open(f'{RAW}/overture_roads.geojson'))['features']
ov = [f for f in ov if f['properties']['subtype'] == 'road']
plan = json.load(open(PLAN + 'roads_main_simplified.geojson'))['features']
M = 1 / 110000.0   # degrees per metre, good enough for buffers

groups = {}
for f in plan:
    p = f['properties']
    groups.setdefault((p['class'], p.get('name')), []).append(LineString(f['geometry']['coordinates']))
match = {k: (unary_union(v).buffer(140 * M), v) for k, v in groups.items() if k[0] in ('tertiary_cross_island', 'local_upgrade')}


def runs_along(g, parts):
    """True when segment g runs along one of the plan lines (not a side street that merely starts on it)."""
    from shapely.geometry import Point
    a, b, m = Point(g.coords[0]), Point(g.coords[-1]), g.interpolate(0.5, normalized=True)
    part = min(parts, key=lambda q: q.distance(m))
    return abs(part.project(b) - part.project(a)) >= 0.6 * g.length and max(part.distance(a), part.distance(b)) < 120 * M

MINOR = {'tertiary', 'unclassified', 'residential', 'service', 'track', 'unknown'}
PATHS = {'footway', 'path', 'steps'}
out, stats = [], {}
for f in ov:
    g = shape(f['geometry'])
    cls = f['properties']['class'] or 'unknown'
    xy, length = densify(list(g.coords))
    if length < 2:
        continue
    lon, lat = xy[:, 0] / MX + LON0, LAT0 - xy[:, 1] / MY
    rr, cc, ok = cell(lon, lat)
    in_city = bool((city[rr, cc] & ok).mean() >= 0.5)
    role, name = None, None
    if in_city and cls in ('primary', 'secondary'):
        role = cls
    elif in_city and cls not in PATHS:
        for (k, nm), (buf, parts) in match.items():
            if g.intersection(buf).length >= 0.8 * g.length and runs_along(g, parts):
                role, name = ('cross_island' if k == 'tertiary_cross_island' else 'local_upgrade'), nm
                break
    rec = {'cls': cls, 'city': in_city, 'km': round(length / 1000, 4)}
    if role:
        inz = (ls[rr, cc] > 0) & ok
        via = runs(inz, min_gap=6, min_len=6)        # close gaps under 60 m, ignore crossings under 60 m
        rec.update(role=role, name=name, via=''.join('1' if v else '0' for v in via),
                   km_landslide=round(float(inz[:-1].mean() * length / 1000), 4), km_viaduct=round(float(via[:-1].mean() * length / 1000), 4),
                   km_coast_zone=round(float(((co[rr, cc] > 0) & ok)[:-1].mean() * length / 1000), 4))
        s = stats.setdefault(role, dict(km=0, km_landslide=0, km_viaduct=0, km_coast_zone=0, segments=0))
        for k in ('km', 'km_landslide', 'km_viaduct', 'km_coast_zone'):
            s[k] += rec[k]
        s['segments'] += 1
    rec['xz'] = [round(float(v), 1) for v in xy.reshape(-1)]
    out.append(rec)

# the plan's three new link roads
mp = json.load(open(PLAN + 'master_plan_v4.geojson'))['features']
for f in mp:
    if f['properties']['kind'] == 'new_link_road':
        xy, length = densify(f['geometry']['coordinates'])
        lon, lat = xy[:, 0] / MX + LON0, LAT0 - xy[:, 1] / MY
        rr, cc, ok = cell(lon, lat)
        inz = (ls[rr, cc] > 0) & ok
        out.append({'cls': 'new', 'city': True, 'role': 'new_link', 'name': 'new link road ' + f['properties']['id'],
                    'plan_km': f['properties']['gap_km'], 'km': round(length / 1000, 4), 'via': ''.join('1' if v else '0' for v in inz),
                    'km_landslide': round(float(inz[:-1].mean() * length / 1000), 4), 'km_viaduct': round(float(inz[:-1].mean() * length / 1000), 4),
                    'xz': [round(float(v), 1) for v in xy.reshape(-1)]})
        s = stats.setdefault('new_link', dict(km=0, km_landslide=0, km_viaduct=0, km_coast_zone=0, segments=0))
        s['km'] += length / 1000; s['km_landslide'] += out[-1]['km_landslide']; s['km_viaduct'] += out[-1]['km_viaduct']; s['segments'] += 1

stats = {k: {kk: round(vv, 2) for kk, vv in v.items()} for k, v in stats.items()}
plan_km = {}
for (k, nm), v in groups.items():
    plan_km[k] = plan_km.get(k, 0) + sum(g.length for g in v) * 110
tot = {k: round(sum(v[k] for v in stats.values()), 2) for k in ('km', 'km_landslide', 'km_viaduct')}
json.dump({'source': 'Overture Maps 2026-11-18.0 transportation segments (same release as PangeAI export_features a3e37f561ab2d820); '
                     'plan roles from data/siargao/roads_main_simplified.geojson and master_plan_v4.geojson',
           'step_m': STEP, 'stats': stats, 'total_plan_network': tot,
           'today_km_by_class': {c: round(sum(o['km'] for o in out if o['cls'] == c and o['city']), 1) for c in sorted({o['cls'] for o in out})},
           'roads': out}, open(f'{OUT}/roads.json', 'w'), separators=(',', ':'))
print('roads', len(out), 'plan roles', stats)
print('total plan network', tot, '| plan file (simplified) km by class', {k: round(v, 1) for k, v in plan_km.items()})

if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    im = Image.open(f'{OUT}/basemap_today.webp').convert('RGB')
    d = ImageDraw.Draw(im)
    col = {'primary': (255, 255, 255), 'secondary': (255, 230, 120), 'cross_island': (120, 220, 255), 'local_upgrade': (255, 150, 220), 'new_link': (255, 60, 60)}
    for o in out:
        if 'role' not in o:
            continue
        p = np.array(o['xz']).reshape(-1, 2)
        px, py = scene_to_px(p[:, 0], p[:, 1])
        pts = list(zip(px.tolist(), py.tolist()))
        d.line(pts, fill=col[o['role']], width=5)
        v = o['via']
        for i in range(len(v) - 1):
            if v[i] == '1':
                d.line([pts[i], pts[i + 1]], fill=(255, 90, 0), width=9)
    for k, v in groups.items():
        for g in v:
            px, py = to_px(*np.array(g.coords).T)
            d.line(list(zip(px.tolist(), py.tolist())), fill=(0, 0, 0), width=1)
    im.resize((990, 1368), Image.LANCZOS).save(sys.argv[1] + '/roads.png')
