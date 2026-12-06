"""Shared constants and helpers for the twin's asset build (see analysis/twin/README.md)."""
import math, os
import numpy as np, rasterio

RAW = os.environ.get('TWIN_RAW', '../work/raw')      # output folder of the two fetch scripts
CACHE = os.environ.get('TWIN_CACHE', '../work/cache')  # intermediate arrays shared between build steps
OUT = 'twin/data'
PLAN = 'data/siargao/'
os.makedirs(CACHE, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

# Scene box (edges on whole arc-seconds and whole WorldCover pixels)
W, E, S, N = 125.93, 126.205, 9.7125, 10.0925
LON0, LAT0 = (W + E) / 2, (S + N) / 2
_p = math.radians(LAT0)
MY = 111132.92 - 559.82 * math.cos(2 * _p) + 1.175 * math.cos(4 * _p) - 0.0023 * math.cos(6 * _p)  # m per degree latitude
MX = 111412.84 * math.cos(_p) - 93.5 * math.cos(3 * _p) + 0.118 * math.cos(5 * _p)                   # m per degree longitude
SX, SZ = (E - W) * MX, (N - S) * MY          # scene size in metres (x east, z south)
DEM_W, DEM_H = round((E - W) * 3600) + 1, round((N - S) * 3600) + 1   # elevation posts
LC_W, LC_H = round((E - W) * 12000), round((N - S) * 12000)           # 10 m pixels
PX, PY = MX / 12000, MY / 12000              # metres per 10 m pixel

# ESA WorldCover codes
WC = {10: 'tree cover', 20: 'shrubland', 30: 'grassland', 40: 'cropland', 50: 'built-up', 60: 'bare', 70: 'snow',
      80: 'water', 90: 'herbaceous wetland', 95: 'mangroves', 100: 'moss'}


def to_scene(lon, lat):
    """lon/lat -> scene metres (x east, z south), origin at the centre of the scene box."""
    return (np.asarray(lon) - LON0) * MX, (LAT0 - np.asarray(lat)) * MY


def to_px(lon, lat):
    """lon/lat -> 10 m pixel coordinates (col, row) on the land-cover / base-map grid."""
    return (np.asarray(lon) - W) * 12000, (N - np.asarray(lat)) * 12000


def scene_to_px(x, z):
    return (np.asarray(x) + SX / 2) / PX, (np.asarray(z) + SZ / 2) / PY


def raw(name):
    with rasterio.open(os.path.join(RAW, name)) as r:
        return r.read()


def cache_save(name, **arrays):
    np.savez_compressed(os.path.join(CACHE, name + '.npz'), **arrays)


def cache_load(name):
    return np.load(os.path.join(CACHE, name + '.npz'))


def pangeai_grid():
    """The PangeAI 100 m export (export_grid 57c7b1a4a9f46a7e): bands by name, valid mask, rasterio handle."""
    r = rasterio.open(PLAN + 'raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif')
    a = r.read()
    return {d: a[i] for i, d in enumerate(r.descriptions)}, np.isfinite(a[0]), r
