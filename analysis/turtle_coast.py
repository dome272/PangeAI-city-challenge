"""Dark-sky, turtle-safe coast: find the island's open sand beaches and check which planned lights a turtle on them could see.

Why: sea turtles avoid nesting on lit beaches, and hatchlings crawl toward artificial light instead of the sea. The
lighting guidance the plan follows says a light is likely to affect turtles if it can be seen from the nesting beach,
and that effects have been seen from lights up to 18 km away (Australian National Light Pollution Guidelines for
Wildlife, 2019, as adopted under the CMS IOSEA marine turtle MoU; Appendix F, pp. 48 and 51). So this script asks
one question: from which planned village land and which kept main roads is there a clear line to an open sand beach?

Steps (all own work on open data; no PangeAI layer covers turtles, sand beaches or light):
 1. Open sand beach = a bright, sand-coloured pixel in the Sentinel-2 true-colour scenes of 10 August 2019 (the
    scenes PangeAI find_scenes returned, 9ff371b1202970ca and 0d8993bc7c2ebf17) that lies within 50 m of open sea and
    within 40 m of land in ESA WorldCover 2021, is not WorldCover built-up, and belongs to a patch of 6 pixels or more.
 2. Patches closer than 150 m to each other are joined into beach stretches B01, B02, ... (numbered north to south).
    Length = skeleton length of the stretch. Stretches shorter than 50 m are dropped as noise, and so are stretches on
    other islands (more than 200 m outside the city boundary outline).
 3. Line of sight on the Copernicus GLO-30 surface model (trees and roofs included, so canopy blocks light), with
    earth curvature and normal refraction (k = 0.13): a turtle's eye 0.5 m above a beach point, a light 4 m above
    the surface at a planned point. Beach points every 150 m along the beaches; planned points every 100 m inside the
    nine village sites and every 100 m along the island spine (primary and secondary roads). Lights up to 18 km away count.
    The village test is cautious: inside today's forest the surface is the canopy top, so a lamp is placed 4 m above
    the treetops there.

Inputs (same raw folder as the twin build, TWIN_RAW, default ../work/raw, see analysis/twin/README.md):
  worldcover_2021.tif, s2_2019_north.tif, s2_2019_south.tif, dem_glo30.tif
  data/siargao/boundary_preview.geojson, data/siargao/villages_v1.geojson, data/siargao/roads_main_simplified.geojson, data/siargao/coastal_belt_300m.geojson
Outputs:
  data/siargao/turtle_beaches_v1.geojson   beach stretches (polygons) with length, area, nearest village
  data/siargao/dark_sky_coast_v1.json      totals, per-village and per-road line-of-sight shares
  data/siargao/dark_sky_in_sight_v1.geojson village points and spine road stretches a beach can see
  docs/siargao_dark_sky_coast_v1.png        map
Needs numpy, scipy, rasterio, shapely, scikit-image and matplotlib. Run from the repo root:  python3 analysis/turtle_coast.py
"""
import json, math, os
import numpy as np, rasterio
from rasterio.features import rasterize, shapes
from scipy import ndimage as nd
from shapely.geometry import shape, mapping, Point, LineString
from shapely.ops import unary_union
from skimage.morphology import skeletonize

RAW = os.environ.get('TWIN_RAW', '../work/raw')
PLAN = 'data/siargao/'
MAX_KM = 18.0          # Australian guidelines 2019, App. F p. 48: turtle behaviour affected by lights up to 18 km away
EYE, LAMP = 0.5, 4.0   # m above the surface model: turtle's eye on the beach, a street or house light
K_REFR, R_EARTH = 0.13, 6371000.0


def rd(name):
    return rasterio.open(os.path.join(RAW, name))


# ------------------------------------------------------------------ 1. open sand beaches
lc_r = rd('worldcover_2021.tif'); lc = lc_r.read(1); T = lc_r.transform
north = rd('s2_2019_north.tif').read().astype(np.int16); south = rd('s2_2019_south.tif').read().astype(np.int16)
img = np.where((north.sum(0) > 0)[None], north, south)
R, G, B = img; bright_mean = (R + G + B) / 3
sandy = (bright_mean > 150) & (R - B >= 18) & (G - B >= 12) & (np.abs(R - G) < 45)
water = lc == 80
lab, n = nd.label(water); size = nd.sum(water, lab, range(1, n + 1))
sea = np.isin(lab, np.where(size > 2e5)[0] + 1)       # the open sea, not rivers or ponds
open_water = sea & ~sandy                             # sand under WorldCover's water class still counts as sand
d_sea = nd.distance_transform_edt(~open_water)        # in 10 m pixels
d_land = nd.distance_transform_edt(water)
sand = sandy & (d_sea <= 5) & (d_land <= 4) & (lc != 50)
lab, n = nd.label(sand, structure=np.ones((3, 3)))
size = nd.sum(sand, lab, range(1, n + 1))
sand = np.isin(lab, np.where(size >= 6)[0] + 1)

lat0 = (T.f + T.f + T.e * lc.shape[0]) / 2
MX = 111412.84 * math.cos(math.radians(lat0)); MY = 110574.0 + 1110 * math.sin(math.radians(lat0)) ** 2
px_m = math.sqrt(abs(T.a) * MX * abs(T.e) * MY)

# 2. stretches: join patches within 150 m
joined = nd.binary_dilation(sand, iterations=7)
slab, ns = nd.label(joined, structure=np.ones((3, 3)))
slab = np.where(sand, slab, 0)
skel = skeletonize(sand)
villages = json.load(open(PLAN + 'villages_v1.geojson'))['features']
vil_geo = [(f['properties']['name'].replace('Village ', 'V'), shape(f['geometry'])) for f in villages]
belt = unary_union([shape(f['geometry']) for f in json.load(open(PLAN + 'coastal_belt_300m.geojson'))['features']])

stretches = []
for k in range(1, ns + 1):
    m = slab == k
    if not m.any():
        continue
    polys = [shape(g) for g, v in shapes(m.astype(np.uint8), mask=m, transform=T) if v == 1]
    geom = unary_union(polys)
    rows, cols = np.nonzero(m)
    c = geom.centroid
    length = float(skel[m].sum() * px_m)
    near = min(((vid, g.distance(c) * MX) for vid, g in vil_geo), key=lambda t: t[1])
    stretches.append({'geom': geom, 'lat': c.y, 'lon': c.x, 'length_m': length, 'area_ha': float(m.sum() * px_m ** 2 / 1e4),
                      'nearest_village': near[0], 'nearest_village_km': near[1] / 1000, 'mask': m})
# keep stretches of at least 50 m (shorter specks are mostly bright roofs or boats) on Siargao itself: centroid within
# 200 m of the city boundary outline (find_place fadf453fe5ba136b preview, ref 5956b0917ff56ff2; the outline is simplified,
# so sand on its seaward side would otherwise drop out). Other islands in the scene box are left out.
city = shape(json.load(open(PLAN + 'boundary_preview.geojson'))['geometry']).buffer(0)
stretches = [s for s in stretches if s['length_m'] >= 50 and city.distance(Point(s['lon'], s['lat'])) * MX <= 200]
stretches.sort(key=lambda s: -s['lat'])
for i, s in enumerate(stretches):
    s['id'] = f'B{i + 1:02d}'

# ------------------------------------------------------------------ 3. line of sight
dem_r = rd('dem_glo30.tif'); dem = dem_r.read(1).astype(np.float32); DT = dem_r.transform
dem = np.where(dem < -50, 0, dem)


def dem_rc(lon, lat):
    return (np.asarray(lat) - DT.f) / DT.e, (np.asarray(lon) - DT.c) / DT.a


def surf(lon, lat):
    r, c = dem_rc(lon, lat)
    return nd.map_coordinates(dem, [r - 0.5, c - 0.5], order=1, mode='nearest')


def to_m(lon, lat):
    return (np.asarray(lon) - 126.0) * MX, (np.asarray(lat) - 9.9) * MY


def from_m(x, y):
    return np.asarray(x) / MX + 126.0, np.asarray(y) / MY + 9.9


# beach points every ~150 m along each stretch's skeleton
beach_pts = []
for s in stretches:
    rr, cc = np.nonzero(skel & s['mask'])
    if len(rr) == 0:
        rr, cc = np.nonzero(s['mask'])
    lon = T.c + (cc + 0.5) * T.a; lat = T.f + (rr + 0.5) * T.e
    x, y = to_m(lon, lat)
    keys = {}
    for xi, yi, lo, la in zip(x, y, lon, lat):
        keys.setdefault((int(xi // 150), int(yi // 150)), (lo, la))
    for lo, la in keys.values():
        beach_pts.append((s['id'], lo, la))
b_lon = np.array([p[1] for p in beach_pts]); b_lat = np.array([p[2] for p in beach_pts])
bx, by = to_m(b_lon, b_lat); bz = surf(b_lon, b_lat) + EYE


def visible_from_beach(lon, lat):
    """For each planned point: number of beach points that see a 4 m light there, and the nearest such distance."""
    px, py = to_m(lon, lat); pz = surf(lon, lat) + LAMP
    seen = np.zeros(len(px), int); nearest = np.full(len(px), np.inf)
    for i in range(len(px)):
        dx, dy = bx - px[i], by - py[i]; d = np.hypot(dx, dy)
        idx = np.nonzero(d <= MAX_KM * 1000)[0]
        if len(idx) == 0:
            continue
        steps = 160
        t = np.linspace(0, 1, steps)[None, :]
        sx = px[i] + dx[idx, None] * t; sy = py[i] + dy[idx, None] * t
        dd = d[idx, None] * t
        line = pz[i] + (bz[idx, None] - pz[i]) * t
        # earth curvature with refraction, measured from the chord between both ends
        bulge = dd * (d[idx, None] - dd) / (2 * R_EARTH) * (1 - K_REFR)
        lo, la = from_m(sx, sy)
        ground = surf(lo.ravel(), la.ravel()).reshape(lo.shape) + bulge
        inner = (dd > 60) & (d[idx, None] - dd > 60)
        blocked = ((ground > line) & inner).any(1)
        ok = idx[~blocked]
        seen[i] = len(ok)
        if len(ok):
            nearest[i] = d[ok].min()
    return seen, nearest


def grid_in(poly, step=100):
    x0, y0, x1, y1 = poly.bounds
    xs = np.arange(x0, x1, step / MX); ys = np.arange(y0, y1, step / MY)
    pts = [(x, y) for x in xs for y in ys if poly.contains(Point(x, y))]
    return np.array(pts)


per_village = []; seen_feats = []; plot_v = []
for vid, poly in vil_geo:
    pts = grid_in(poly)
    seen, nearest = visible_from_beach(pts[:, 0], pts[:, 1])
    vis = seen > 0
    plot_v.append((pts, vis))
    seen_feats += [{'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(a, 5), round(b, 5)]},
                    'properties': {'kind': 'village', 'village': vid, 'beach_points_in_sight': int(k)}}
                   for (a, b), k in zip(pts, seen) if k > 0]
    per_village.append({'village': vid, 'points': int(len(pts)), 'points_seen_from_a_beach': int(vis.sum()),
                        'share_seen_pct': round(float(100 * vis.mean()), 1),
                        'nearest_seen_km': round(float(nearest[vis].min()) / 1000, 2) if vis.any() else None,
                        'nearest_beach_km': round(min(poly.distance(s['geom']) * MX for s in stretches) / 1000, 2)})
    print(per_village[-1], flush=True)

roads = json.load(open(PLAN + 'roads_main_simplified.geojson'))['features']
total_km = seen_km = 0.0; plot_r = []
for f in roads:
    if f['properties'].get('class') not in ('primary', 'secondary'):   # the island spine (master_plan_v1.md)
        continue
    g = shape(f['geometry'])
    lines = list(g.geoms) if g.geom_type == 'MultiLineString' else [g]
    for ln in lines:
        x, y = to_m(*np.array(ln.coords).T)
        lm = LineString(np.c_[x, y]); n_s = max(2, int(lm.length // 100) + 1)
        pm = [lm.interpolate(t, normalized=True) for t in np.linspace(0, 1, n_s)]
        lo, la = from_m([p.x for p in pm], [p.y for p in pm])
        seen, _ = visible_from_beach(lo, la)
        seg = lm.length / 1000 / n_s
        plot_r.append((lo, la, seen > 0))
        run = []
        for a, b, k in list(zip(lo, la, seen > 0)) + [(None, None, False)]:
            if k:
                run.append([round(float(a), 5), round(float(b), 5)])
            elif run:
                if len(run) > 1:
                    seen_feats.append({'type': 'Feature', 'geometry': {'type': 'LineString', 'coordinates': run},
                                       'properties': {'kind': 'spine road', 'class': f['properties'].get('class')}})
                run = []
        total_km += lm.length / 1000; seen_km += (seen > 0).sum() * seg
print('roads', total_km, seen_km)

out_feats = []
for s in stretches:
    in_belt = s['geom'].intersection(belt).area / s['geom'].area if s['geom'].area else 0
    out_feats.append({'type': 'Feature', 'id': s['id'], 'geometry': mapping(s['geom'].simplify(0.00003)),
                      'properties': {'id': s['id'], 'length_m': round(s['length_m']), 'area_ha': round(s['area_ha'], 2),
                                     'lon': round(s['lon'], 5), 'lat': round(s['lat'], 5),
                                     'nearest_village': s['nearest_village'], 'nearest_village_km': round(s['nearest_village_km'], 2),
                                     'share_in_coast_belt_pct': round(100 * in_belt),
                                     'kind': 'open sand beach: precautionary nesting zone (not a recorded nest site)'}})
json.dump({'type': 'FeatureCollection',
           'source': 'Own estimate, analysis/turtle_coast.py: Sentinel-2 2019-08-10 (find_scenes 9ff371b1202970ca, 0d8993bc7c2ebf17), ESA WorldCover 2021',
           'features': out_feats}, open(PLAN + 'turtle_beaches_v1.geojson', 'w'))

summary = {
    'method': 'analysis/turtle_coast.py (own estimate on open data); see dark_sky_coast_v1.md',
    'beach_stretches': len(stretches),
    'beach_length_km': round(sum(s['length_m'] for s in stretches) / 1000, 1),
    'beach_area_ha': round(sum(s['area_ha'] for s in stretches), 1),
    'beach_points_tested': int(len(beach_pts)),
    'light_reach_km_counted': MAX_KM, 'turtle_eye_m': EYE, 'lamp_m': LAMP,
    'villages': per_village,
    'village_points_seen_pct': round(100 * sum(v['points_seen_from_a_beach'] for v in per_village) / sum(v['points'] for v in per_village), 1),
    'spine_roads_km': round(total_km, 1), 'spine_roads_seen_from_a_beach_km': round(seen_km, 1),
}
json.dump(summary, open(PLAN + 'dark_sky_coast_v1.json', 'w'), indent=1)
json.dump({'type': 'FeatureCollection',
           'source': 'Own estimate, analysis/turtle_coast.py: planned village points (100 m) and spine road stretches with a clear line to an open sand beach (turtle_beaches_v1.geojson) on the Copernicus GLO-30 surface model',
           'features': seen_feats}, open(PLAN + 'dark_sky_in_sight_v1.geojson', 'w'))

# ------------------------------------------------------------------ map: docs/siargao_dark_sky_coast_v1.png
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
fig, ax = plt.subplots(figsize=(9, 12), dpi=150)
step = 4
rgb = np.clip(img[:, ::step, ::step].transpose(1, 2, 0) / 255 * 0.55, 0, 1)
ext = [T.c, T.c + T.a * lc.shape[1], T.f + T.e * lc.shape[0], T.f]
ax.imshow(rgb, extent=ext, interpolation='bilinear')
belt_r = rasterize([(belt, 1)], out_shape=lc[::step, ::step].shape, transform=T * rasterio.Affine.scale(step))
ax.imshow(np.where(belt_r == 1, 1.0, np.nan), extent=ext, cmap=matplotlib.colors.ListedColormap(['#7dd3fc']), alpha=0.45, interpolation='nearest')
for vid, poly in vil_geo:
    for g in (poly.geoms if poly.geom_type == 'MultiPolygon' else [poly]):
        ax.fill(*g.exterior.xy, color='#a3e635', alpha=0.35, lw=0.8, ec='#d9f99d')
    c = poly.centroid
    ax.text(c.x, c.y, vid, color='white', fontsize=8, ha='center', va='center', weight='bold')
for pts, vis in plot_v:
    ax.scatter(pts[vis, 0], pts[vis, 1], s=3, color='#fbbf24', zorder=4)
for lo, la, k in plot_r:
    ax.plot(lo, la, color='#94a3b8', lw=0.8, zorder=3)
    lo, la = np.asarray(lo), np.asarray(la)
    ax.scatter(lo[k], la[k], s=2.5, color='#f59e0b', zorder=4)
for s in stretches:
    for g in (s['geom'].geoms if s['geom'].geom_type == 'MultiPolygon' else [s['geom']]):
        ax.fill(*g.exterior.xy, color='#f0abfc', lw=1.2, ec='#e879f9', zorder=5)
ax.set_xlim(125.955, 126.185); ax.set_ylim(9.735, 10.075); ax.set_aspect(1 / math.cos(math.radians(9.9)))
ax.set_xticks([]); ax.set_yticks([])
ax.set_title('Siargao: dark-sky, turtle-safe coast (v1)', fontsize=13, weight='bold')
ax.legend(handles=[Line2D([], [], color='#e879f9', lw=4, label=f"open sand beach, treated as nesting zone ({summary['beach_length_km']} km)"),
                   Line2D([], [], color='#7dd3fc', lw=6, alpha=0.4, label='300 m coast belt: no fixed lights'),
                   Line2D([], [], color='#a3e635', lw=6, alpha=0.6, label='village site'),
                   Line2D([], [], marker='o', ls='', color='#fbbf24', label='village point a beach can see: amber only'),
                   Line2D([], [], marker='o', ls='', color='#f59e0b', label='spine road a beach can see: amber only'),
                   Line2D([], [], color='#94a3b8', label='spine road out of sight of beaches')],
          loc='lower left', fontsize=7.5, framealpha=0.85)
fig.text(0.01, 0.005, 'Own estimate (analysis/turtle_coast.py): sand from Sentinel-2 2019-08-10 (find_scenes 9ff371b1202970ca, 0d8993bc7c2ebf17), '
         'sight lines on Copernicus GLO-30. Beaches checked with PangeAI read_sites cc3c14b690163246.', fontsize=6, color='#444')
fig.tight_layout(rect=[0, 0.015, 1, 1]); fig.savefig('docs/siargao_dark_sky_coast_v1.png')
print(json.dumps({k: v for k, v in summary.items() if k != 'villages'}, indent=1))
