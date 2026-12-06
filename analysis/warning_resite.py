"""Re-site four warning sensors that failed their own placement rule on PangeAI data.

- Tide gauges TG-V07, TG-V04, TG-North were drawn inland. New position: the nearest
  cell of the 100 m baseline grid that lies on the island's edge (a valid cell with a
  no-data neighbour) and is not west of the old point (Pacific-facing).
- Slope station LS-V01-2 read 8.8 degrees. New position: the steepest grid cell
  (slope band) within 600 m of the old point that is still within 1.5 km of village V01.

Own step on export_grid 57c7b1a4a9f46a7e; the result is then checked with read_sites.
Run from the repo root: python analysis/warning_resite.py
"""
import json, math
import numpy as np, rasterio
from scipy import ndimage
from shapely.geometry import shape, Point

D = "data/siargao/"
KX, KY = 111.32 * math.cos(math.radians(9.9)), 110.57
src = rasterio.open(D + "raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif")
names = list(src.descriptions)
def band(n):
    return src.read(names.index(n) + 1).astype(float)
pop = src.read(names.index("population") + 1, masked=True)
valid = ~np.ma.getmaskarray(pop)
edge = valid & ~ndimage.binary_erosion(valid)
rows, cols = np.indices(valid.shape)
xs, ys = rasterio.transform.xy(src.transform, rows, cols)
xs, ys = np.array(xs).reshape(valid.shape), np.array(ys).reshape(valid.shape)
slope = band("slope")
sens = {f["properties"]["id"]: f["properties"].get("moved_from", f["geometry"]["coordinates"]) for f in json.load(open(D + "warning_sensors_v1.geojson"))["features"]}
v01 = [shape(f["geometry"]) for f in json.load(open(D + "villages_v1.geojson"))["features"] if f["id"] == "V01"][0]
out = {}
for k in ["TG-V07", "TG-V04", "TG-North"]:
    x0, y0 = sens[k]
    d = np.hypot((xs - x0) * KX, (ys - y0) * KY)
    d[~edge | (xs < x0)] = 9e9
    i = np.unravel_index(d.argmin(), d.shape)
    out[k] = {"old": [x0, y0], "new": [round(float(xs[i]), 5), round(float(ys[i]), 5)], "moved_km": round(float(d[i]), 2), "rule": "nearest island-edge grid cell, not west of the old point"}
x0, y0 = sens["LS-V01-2"]
d = np.hypot((xs - x0) * KX, (ys - y0) * KY)
s = np.where(valid & (d <= 0.6), slope, -1)
for i in zip(*np.unravel_index(np.argsort(-s, axis=None), s.shape)):
    dv = v01.distance(Point(xs[i], ys[i])) * 111.0
    if dv <= 1.5:
        out["LS-V01-2"] = {"old": [x0, y0], "new": [round(float(xs[i]), 5), round(float(ys[i]), 5)], "moved_km": round(float(d[i]), 2),
                           "grid_slope_deg": round(float(s[i]), 1), "rule": "steepest 100 m grid cell within 600 m of the old point and within 1.5 km of V01"}
        break
json.dump(out, open(D + "warning_resite_v1.json", "w"), indent=1)
print(json.dumps(out, indent=1))
