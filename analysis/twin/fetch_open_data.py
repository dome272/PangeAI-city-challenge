"""Fetch the open source rasters behind the 3D twin's terrain and base map, clipped to the scene box.

These are the same datasets PangeAI serves (list_layers call_ids e247144ad1074cb9 and 775ba171e1f9c9c9), read at their
native grain straight from their public buckets, because the toolkit's own download links cannot be reached from the
build machine:

  elevation   Copernicus DEM GLO-30 (30 m surface model, EGM2008)      s3://copernicus-dem-30m
  land cover  ESA WorldCover 2021 v200 (10 m, CC BY 4.0)               s3://esa-worldcover
  imagery     Sentinel-2 L2A true colour (10 m), the scenes that PangeAI find_scenes returned (receipts below)

Output: GeoTIFFs in the folder given as argv[1] (default ../work/raw), all EPSG:4326 on the scene box.
Run from the repo root:  python3 analysis/twin/fetch_open_data.py [out_dir]
"""
import os, sys
import numpy as np, rasterio
from rasterio.merge import merge
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from rasterio.windows import from_bounds

os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR')
os.environ.setdefault('CPL_VSIL_CURL_ALLOWED_EXTENSIONS', '.tif')

OUT = sys.argv[1] if len(sys.argv) > 1 else '../work/raw'
os.makedirs(OUT, exist_ok=True)

# Scene box. Edges fall on whole arc-seconds (DEM posts) and on whole WorldCover pixels (1/12000 degree).
W, E, S, N = 125.93, 126.205, 9.7125, 10.0925
DEM_STEP = 1 / 3600
LC_STEP = 1 / 12000

# find_scenes receipts: same-day pair 2019-08-10 (clearest of 2017-2026) and the clearest recent scenes
SCENES = {
    's2_2019_north': ('9ff371b1202970ca', 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/51/P/ZM/2019/8/S2B_51PZM_20190810_0_L2A/TCI.tif'),
    's2_2019_south': ('0d8993bc7c2ebf17', 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/51/P/ZL/2019/8/S2B_51PZL_20190810_3_L2A/TCI.tif'),
    's2_2025_north': ('fcb12adcc95fbdb5', 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/51/P/ZM/2025/7/S2A_51PZM_20250726_1_L2A/TCI.tif'),
    's2_2026_south': ('dd3297c7060ec09b', 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/51/P/ZL/2026/6/S2C_51PZL_20260609_0_L2A/TCI.tif'),
}


def write(name, arr, transform, nodata=None, **kw):
    arr = np.atleast_3d(arr) if arr.ndim == 2 else arr
    if arr.ndim == 3 and arr.shape[2] == 1:
        arr = arr.transpose(2, 0, 1)
    prof = dict(driver='GTiff', height=arr.shape[1], width=arr.shape[2], count=arr.shape[0], dtype=arr.dtype,
                crs='EPSG:4326', transform=transform, compress='deflate', predictor=2, nodata=nodata, **kw)
    with rasterio.open(os.path.join(OUT, name), 'w', **prof) as d:
        d.write(arr)
    print('wrote', name, arr.shape, arr.dtype)


# 1. elevation: posts at whole arc-seconds, so the grid is (E-W)*3600+1 by (N-S)*3600+1 with half-pixel edges
dem_w, dem_h = round((E - W) * 3600) + 1, round((N - S) * 3600) + 1
dem_t = from_origin(W - DEM_STEP / 2, N + DEM_STEP / 2, DEM_STEP, DEM_STEP)
tiles = [f'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N{la:02d}_00_E{lo:03d}_00_DEM/'
         f'Copernicus_DSM_COG_10_N{la:02d}_00_E{lo:03d}_00_DEM.tif' for la in (9, 10) for lo in (125, 126)]
local = os.environ.get('DEM_DIR')
srcs = [rasterio.open(os.path.join(local, os.path.basename(t)) if local else t) for t in tiles]
dem, t = merge(srcs, bounds=(W - DEM_STEP / 2, S - DEM_STEP / 2, E + DEM_STEP / 2, N + DEM_STEP / 2), res=DEM_STEP)
assert dem.shape[1:] == (dem_h, dem_w), dem.shape
assert abs(t.c - dem_t.c) < 1e-9 and abs(t.f - dem_t.f) < 1e-9
write('dem_glo30.tif', dem[0].astype('float32'), dem_t)

# 2. land cover: two 3-degree tiles meet at 126 E
lc_w, lc_h = round((E - W) * 12000), round((N - S) * 12000)
lc_t = from_origin(W, N, LC_STEP, LC_STEP)
srcs = [rasterio.open(f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N09E{lo}_Map.tif')
        for lo in (123, 126)]
lc, t = merge(srcs, bounds=(W, S, E, N), res=LC_STEP)
assert lc.shape[1:] == (lc_h, lc_w), lc.shape
write('worldcover_2021.tif', lc[0], lc_t)

# 3. imagery: warp each UTM scene onto the land-cover grid
for name, (receipt, href) in SCENES.items():
    with rasterio.open(href) as r:
        out = np.zeros((3, lc_h, lc_w), 'uint8')
        reproject(rasterio.band(r, [1, 2, 3]), out, dst_transform=lc_t, dst_crs='EPSG:4326', resampling=Resampling.bilinear)
    write(name + '.tif', out, lc_t)
