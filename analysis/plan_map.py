"""Before/after map of the Siargao redesign. Output: docs/siargao_plan_v1.png
Data: PangeAI export_grid 57c7b1a4a9f46a7e (population), villages_v1.geojson (save_shapes 201072734ffd30c2),
coastal_belt_300m.geojson (read_sites 4cc0f548470769ef), solar sizes from analysis/size_microgrid.py."""
import json, math
import numpy as np, rasterio
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap, LogNorm
from matplotlib.patches import Patch
from shapely.geometry import shape
from scipy import ndimage as nd

r = rasterio.open('data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif')
a = r.read(masked=True); B = {r.descriptions[i]: a[i] for i in range(r.count)}
valid = ~np.ma.getmaskarray(B['population']); pop = B['population'].filled(0)
ext = [r.bounds.left, r.bounds.right, r.bounds.bottom, r.bounds.top]
lat0 = 9.9
belt_r = valid & ~nd.binary_erosion(valid, structure=np.ones((3, 3)), iterations=3)  # cells within ~300 m of the coast
vill = json.load(open('data/siargao/villages_v1.geojson'))['features']
belt = shape(json.load(open('data/siargao/coastal_belt_300m.geojson'))['features'][0]['geometry'])
MWP = {'V01':76.5,'V02':17.0,'V03':8.6,'V04':7.6,'V05':5.9,'V06':4.6,'V07':4.8,'V08':3.6,'V09':3.1}
INK, MUTED, LAND, SEA = '#1f2328', '#57606a', '#ece8df', '#ffffff'
FOREST, VILLAGE, BELT = '#cfe3c6', '#c2410c', '#2a7f62'

def draw_poly(ax, g, **kw):
    for p in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
        ax.add_patch(matplotlib.patches.PathPatch(matplotlib.path.Path.make_compound_path(
            matplotlib.path.Path(np.array(p.exterior.coords)[:, :2]),
            *[matplotlib.path.Path(np.array(i.coords)[:, :2]) for i in p.interiors]), **kw))

fig, axs = plt.subplots(1, 2, figsize=(13, 9.6), dpi=200, facecolor='white')
# --- today
ax = axs[0]
ax.imshow(np.where(valid, 1, np.nan), extent=ext, cmap=ListedColormap([LAND]), interpolation='nearest')
ax.imshow(np.where(belt_r, 1, np.nan), extent=ext, cmap=ListedColormap(['#bfe0d2']), interpolation='nearest')
im = ax.imshow(np.where(pop >= 1, pop, np.nan), extent=ext, cmap='Purples', norm=LogNorm(1, 400), interpolation='nearest')
ax.set_title('Today: 108,183 residents, strung along the coast', loc='left', fontsize=12, color=INK, fontweight='bold')
ax.text(0.0, 1.005, '', transform=ax.transAxes)
cb = fig.colorbar(im, ax=ax, orientation='horizontal', fraction=0.035, pad=0.02, shrink=0.6)
cb.set_label('Residents per hectare (2025)', fontsize=9, color=MUTED); cb.outline.set_visible(False); cb.ax.tick_params(labelsize=8, colors=MUTED)
ax.legend(handles=[Patch(facecolor='#bfe0d2', label='300 m coast belt: 36,164 residents today')],
          loc='upper left', bbox_to_anchor=(0.0, 0.99), frameon=False, fontsize=9, labelcolor=INK)
for name, x, y in [('General Luna', 126.160, 9.790), ('Dapa', 126.050, 9.752), ('Del Carmen', 125.955, 9.868), ('Burgos', 126.085, 10.045)]:
    pass
# --- redesign
ax = axs[1]
ax.imshow(np.where(valid, 1, np.nan), extent=ext, cmap=ListedColormap([FOREST]), interpolation='nearest')
ax.imshow(np.where(belt_r, 1, np.nan), extent=ext, cmap=ListedColormap([BELT]), interpolation='nearest')
OFF = {'V01': (-0.075, 0.045), 'V02': (-0.030, -0.075), 'V03': (0.060, 0.012), 'V04': (0.050, -0.030), 'V05': (-0.065, 0.012),
       'V06': (-0.040, -0.105), 'V07': (0.055, 0.040), 'V08': (0.055, 0.035), 'V09': (0.070, -0.065)}
for f in vill:
    g = shape(f['geometry']); p = f['properties']
    draw_poly(ax, g, facecolor=VILLAGE, edgecolor='white', lw=0.6)
    dx, dy = OFF[f['id']]
    ax.annotate(f"{f['id']}  {p['residents']:,} people\n{MWP[f['id']]:.1f} MWp rooftop solar", (p['lon'], p['lat']),
                (p['lon'] + dx, p['lat'] + dy), fontsize=8, color=INK, ha='center', va='center',
                arrowprops=dict(arrowstyle='-', color=MUTED, lw=0.6), bbox=dict(boxstyle='round,pad=0.25', fc='white', ec='none', alpha=0.85))
ax.set_title('Redesign: 9 inland villages, a living coast', loc='left', fontsize=12, color=INK, fontweight='bold')
ax.legend(handles=[Patch(facecolor=VILLAGE, label='Village sites: outside landslide, wildfire and flood zones'),
                   Patch(facecolor=BELT, label='Coast belt: no housing, replanted mangrove and beach forest'),
                   Patch(facecolor=FOREST, label='Forest, farms and replanted old settlements')],
          loc='lower center', bbox_to_anchor=(0.5, -0.02), frameon=False, fontsize=9, labelcolor=INK)
for ax in axs:
    ax.set_aspect(1 / math.cos(math.radians(lat0))); ax.set_xlim(125.915, 126.215); ax.set_ylim(9.70, 10.07)
    ax.set_xticks([]); ax.set_yticks([])
    for s in ax.spines.values(): s.set_visible(False)
fig.suptitle('Siargao: moving everyone to safer ground', x=0.02, ha='left', fontsize=15, color=INK, fontweight='bold')
fig.text(0.02, 0.012, 'Quake shaking and liquefaction cover the whole island and cannot be avoided by siting. Island total: 131.6 MWp solar, 421 MWh batteries. '
         'Source: PangeAI (export_grid 57c7b1a4a9f46a7e, read_sites ec96b4cb49fe466a, 4cc0f548470769ef).', fontsize=7.5, color=MUTED)
fig.tight_layout(rect=[0, 0.03, 1, 0.96])
fig.savefig('docs/siargao_plan_v1.png')
