"""Map: traced geology under the v1 villages and v2 shelters. Output docs/siargao_geology_v1.png and printed safe-rock numbers."""
import json, math, sys
import numpy as np, rasterio
from scipy import ndimage as nd
from shapely.geometry import shape
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap
from matplotlib.lines import Line2D
from matplotlib.patches import Patch
sys.argv = sys.argv[:1]
exec(open('analysis/geology_overlay.py').read().split("vill = json.load")[0])
safe = has & (z('landslide:in_zone') == 0) & (z('wildfire:in_zone') == 0) & (z('flood_coast') == 0)
belt = valid & ~nd.binary_erosion(valid, structure=np.ones((3, 3)), iterations=3)
for k, n in U.items():
    m = safe & (geo == k); print(n, 'outside landslide+wildfire+coastal flood km2', round(m.sum() * cell_km2, 1), 'and outside 300 m belt', round((m & ~belt).sum() * cell_km2, 1))
vill = json.load(open('data/siargao/villages_v1.geojson'))['features']
sh = [f for f in json.load(open('data/siargao/master_plan_v2.geojson'))['features'] if f['properties']['kind'].startswith('shelter')]
INK, MUTED = '#1f2328', '#57606a'
COL = ['#ead9a8', '#9cc3d5', '#c9a6c8', '#7d8590']   # alluvium, limestone, sapao, ophiolite
ext = [r.bounds.left, r.bounds.right, r.bounds.bottom, r.bounds.top]
fig, ax = plt.subplots(figsize=(9.5, 11.5), dpi=200, facecolor='white')
ax.imshow(np.where(valid, 1, np.nan), extent=ext, cmap=ListedColormap(['#eef0f2']), interpolation='nearest')
ax.imshow(np.where(has, geo, np.nan), extent=ext, cmap=ListedColormap(COL), vmin=0, vmax=3, interpolation='nearest')
hat = np.where(has & (z('landslide:in_zone') > 0), 1.0, np.nan)
ax.contourf(np.linspace(ext[0], ext[1], r.width), np.linspace(ext[3], ext[2], r.height), np.nan_to_num(hat), levels=[0.5, 1.5], colors='none', hatches=['////'])
plt.rcParams['hatch.linewidth'] = 0.3
for f in vill:
    x, y = shape(f['geometry']).exterior.xy; ax.plot(x, y, color='#c2410c', lw=1.8, zorder=5)
    p = f['properties']; ax.text(p['lon'] + 0.005, p['lat'] + 0.005, f['id'], fontsize=8, color=INK, zorder=9, bbox=dict(boxstyle='round,pad=0.12', fc='white', ec='none', alpha=0.85))
for f in sh:
    x, y = f['geometry']['coordinates']; k = f['properties']['kind']
    if k == 'shelter_underground_rock': ax.plot(x, y, marker='^', ms=10, mfc='#0b2a5b', mec='white', zorder=8)
    elif k == 'shelter_possible_rock': ax.plot(x, y, marker='^', ms=8, mfc='white', mec='#0b2a5b', mew=1.5, zorder=8)
    else: ax.plot(x, y, marker='s', ms=7, mfc='#b91c1c', mec='white', zorder=8)
ax.legend(handles=[Patch(facecolor=COL[0], label='Quaternary Alluvium: loose sand, silt, gravel'), Patch(facecolor=COL[1], label='Siargao Limestone: porous reef limestone, karst'),
                   Patch(facecolor=COL[3], label='Dinagat Ophiolite: basalt and diabase'), Patch(facecolor=COL[2], label='Sapao Formation: shale and sandstone'),
                   Patch(facecolor='#eef0f2', label='No traced geology'), Patch(facecolor='white', ec=INK, hatch='////', label='PangeAI landslide zone'),
                   Line2D([], [], color='#c2410c', lw=1.8, label='Village sites v1'),
                   Line2D([], [], marker='^', ls='', ms=9, mfc='#0b2a5b', mec='white', label='Underground shelter in rock'),
                   Line2D([], [], marker='^', ls='', ms=8, mfc='white', mec='#0b2a5b', mew=1.5, label='Possible rock shelter'),
                   Line2D([], [], marker='s', ls='', ms=7, mfc='#b91c1c', mec='white', label='Raised shelter at hub')],
          loc='upper left', frameon=False, fontsize=8.5, labelcolor=INK)
ax.set_aspect(1 / math.cos(math.radians(lat0))); ax.set_xlim(125.915, 126.225); ax.set_ylim(9.715, 10.075); ax.set_xticks([]); ax.set_yticks([])
for s in ax.spines.values(): s.set_visible(False)
ax.set_title('Siargao: rock under the villages and shelters', loc='left', fontsize=13, color=INK, fontweight='bold')
fig.text(0.02, 0.012, 'Geology traced by hand from Pacle et al. 2026 (ISPRS Annals X-5/W4-2025, Fig. 1, CC BY 4.0); positions good to about 300-500 m. Surface geology only.\n'
         'Landslide zone and villages: PangeAI (export_grid 57c7b1a4a9f46a7e, read_sites ec96b4cb49fe466a).', fontsize=6.8, color=MUTED)
fig.tight_layout(rect=[0, 0.02, 1, 1]); fig.savefig('docs/siargao_geology_v1.png')
