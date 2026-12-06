"""Step 1: terrain heights for the twin, from the Copernicus DEM GLO-30 window (30 m posts).

Land heights are the DEM's own values, untouched except that land is kept at least 0.25 m above the sea plane.
The sea floor is NOT data: there is no bathymetry in the toolkit, so it is a gentle slope away from the shore,
there only so that the water surface meets the land along the 10 m land-cover coastline.

Output: twin/data/height.png (16-bit height packed in the red and green channels), cache/terrain.npz
"""
import json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from common import *

dem = raw('dem_glo30.tif')[0].astype('float64')
lc = raw('worldcover_2021.tif')[0]
assert dem.shape == (DEM_H, DEM_W) and lc.shape == (LC_H, LC_W)

water10 = lc == 80
d_land = nd.distance_transform_edt(water10, sampling=(PY, PX)).astype('float32')    # water pixel -> nearest land, m
d_water = nd.distance_transform_edt(~water10, sampling=(PY, PX)).astype('float32')  # land pixel -> nearest water, m

# water share around each elevation post (posts are 3.33 pixels apart)
wf = nd.uniform_filter(water10.astype('float32'), size=3, mode='nearest')
jj = np.clip(np.round(np.arange(DEM_W) * 10 / 3).astype(int), 0, LC_W - 1)
ii = np.clip(np.round(np.arange(DEM_H) * 10 / 3).astype(int), 0, LC_H - 1)
sea = (wf[np.ix_(ii, jj)] > 0.5) & (dem < 2.5)
dl = d_land[np.ix_(ii, jj)]

dw = d_water[np.ix_(ii, jj)]
land_h = np.where(sea, 0.0, np.maximum(dem, 0.25))
# Sea posts next to land: deep enough that the water line between the two posts falls where the 10 m coastline is
# (height over distance-to-shore is kept the same on both sides of the shore).
ratio = np.where(sea, 0.0, land_h / np.maximum(dw, 4.0))
ring = nd.maximum_filter(ratio, size=3) * np.maximum(dl, 4.0)
depth = np.clip(np.maximum(0.4 + 0.012 * dl, np.where(sea, ring, 0)), 0.4, 14.0)
for _ in range(2):                       # let the deep edge ease out over the next posts
    depth = np.maximum(depth, 0.5 * nd.maximum_filter(depth, size=3))
depth = np.clip(np.where(dl > 600, np.minimum(depth, 9.0), depth), 0.4, 14.0)
h = np.where(sea, -depth, land_h)
far = sea & (dl > 150)
h = np.where(far, np.minimum(nd.gaussian_filter(np.where(sea, h, -0.4), 1.0), -0.3), h)   # soften the open sea floor only

enc = np.round((h + 50) * 50).astype('uint16')            # 2 cm steps, -50 m .. 1260 m
rgb = np.zeros((DEM_H, DEM_W, 3), 'uint8')
rgb[..., 0], rgb[..., 1] = enc >> 8, enc & 255
Image.fromarray(rgb).save(f'{OUT}/height.png', optimize=True)

# cross-check against PangeAI's own elevation band (100 m means of the same model), on cells wholly inside the boundary
B, valid, r = pangeai_grid()
inner = nd.binary_erosion(valid, structure=np.ones((3, 3)))
rows, cols = np.nonzero(inner)
lon = r.bounds.left + (cols + 0.5) * r.res[0]
lat = r.bounds.top - (rows + 0.5) * r.res[1]
pj, pi = (lon - W) * 3600, (N - lat) * 3600
mine = nd.map_coordinates(nd.uniform_filter(dem, 3), [pi, pj], order=1)   # ~100 m mean around the cell centre
theirs = B['elevation'][rows, cols]
check = {'cells': int(len(rows)), 'correlation': float(np.corrcoef(mine, theirs)[0, 1]),
         'mean_abs_diff_m': float(np.abs(mine - theirs).mean()), 'mean_diff_m': float((mine - theirs).mean()),
         'dem_max_m': float(dem.max()), 'pangeai_100m_max_m': float(np.nanmax(B['elevation']))}
json.dump(check, open(f'{CACHE}/elevation_check.json', 'w'), indent=1)
print('elevation check vs PangeAI 100 m band:', check)

cache_save('terrain', h=h.astype('float32'), sea=sea, d_land=d_land, d_water=d_water)
print('height.png written; land posts', int((~sea).sum()), 'of', sea.size, '; max', dem.max())
