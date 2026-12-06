"""Sensor points of the early warning system, with their PangeAI check.

Positions: Dominic's siargao_early_warning.geojson (2026-12-06), read off the v3 plan
image (about 200 m error). Kept here: slope stations, smoke cameras, seismic stations,
tide gauges and the radio mast. Sirens, weather stations and control centres are taken
from the plan's own structures instead (analysis/warning_sirens.py, warning_system_pack.py).

CHECK holds what PangeAI read_sites returned for each point (elevation m, slope deg,
in-zone flags), typed from call ids 5ae5236b36a8a0f1, 1259033e4722ddee, 7f4a28b8fda0b4d7.

The source file labels points with working nicknames for the villages. The plan keeps the ids
V01 to V09 (Dominic, 2026-12-06), so labels are mapped to ids here (LABEL below). read_sites
was called with the original labels.

Run from the repo root: python analysis/warning_sensors.py <path to Dominic's geojson>
"""
import csv, json, sys

KIND = {"landslide_station": "slope_station", "wildfire_camera": "smoke_camera", "seismic_station": "seismic",
        "tide_gauge": "tide_gauge", "radio": "radio_mast"}
A, B, C = "5ae5236b36a8a0f1", "1259033e4722ddee", "7f4a28b8fda0b4d7"
# name: (elev_m, slope_deg, landslide, wildfire, flood_coast, outside_boundary, call_id); flood_river is 0 everywhere
CHECK = {
 "LS-V01-1": (70, 31.1, 1, 0, 0, 0, A), "LS-V01-2": (32, 8.8, 1, 0, 0, 0, A), "LS-V03-1": (75, 31.5, 1, 0, 0, 0, A),
 "LS-V03-2": (55, 21.2, 1, 0, 0, 0, A), "LS-V05-1": (96, 17.4, 1, 0, 0, 0, A), "LS-V05-2": (73, 21.4, 1, 1, 0, 0, A),
 "LS-V06-1": (45, 17.9, 1, 0, 0, 0, A), "LS-V06-2": (30, 25.9, 1, 0, 0, 0, A), "LS-V07-1": (35, 29.4, 1, 0, 0, 0, A),
 "LS-V07-2": (62, 31.3, 1, 0, 0, 0, A), "LS-V08-1": (22, 22.7, 1, 0, 0, 0, A),
 "LS-V08-2": (20, 20.9, 1, 0, 0, 0, B), "LS-V09-1": (43, 27.7, 1, 0, 0, 0, B), "LS-V09-2": (77, 26.3, 1, 0, 0, 0, B),
 "FC-1": (244, 32.1, 1, 0, 0, 0, B), "FC-2": (204, 15.2, 1, 0, 0, 0, B), "FC-3": (185, 5.2, 1, 0, 0, 0, B),
 "FC-4": (172, 18.4, 1, 0, 0, 0, B), "FC-5": (163, 12.3, 1, 0, 0, 0, B),
 "SE-1": (4, 1.0, 0, 0, 0, 0, B), "SE-2": (9, 2.2, 0, 0, 0, 0, B), "SE-3": (23, 4.0, 0, 0, 0, 0, B),
 "SE-4": (7, 1.0, 0, 0, 0, 0, C), "SE-5": (7, 2.9, 0, 1, 0, 0, C), "SE-V01": (16, 1.0, 0, 0, 0, 0, C),
 "TG-Dapa": (9, 3.5, 1, 1, 0, 0, C), "TG-GenLuna": (5, 1.0, 0, 1, 0, 0, C), "TG-DelCarmen": (0, 0.0, 0, 0, 1, 1, C),
 "TG-V07": (16, 9.6, 0, 0, 0, 0, C), "TG-V04": (25, 3.5, 0, 0, 0, 0, C), "TG-North": (88, 18.1, 1, 0, 0, 0, C),
 "Community radio mast": (32, 1.0, 0, 0, 0, 0, C),
}
LABEL = {'Cookie': 'V01', 'Marshmallow': 'V02', 'Waffle': 'V03', 'Pudding': 'V04', 'Gummibär': 'V05', 'Donut': 'V06', 'Lollipop': 'V07', 'Cupcake': 'V08', 'Pretzel': 'V09'}
def vid(t):
    for k, v in LABEL.items():
        t = t.replace(k, v)
    return t
# Re-sited on 2026-12-06 (analysis/warning_resite.py); new position and its read_sites 2b3b10a6c6119be9 result.
# name: (lon, lat, elev_m, slope_deg, landslide, wildfire, flood_coast, outside_boundary)
R = "2b3b10a6c6119be9"
RESITE = {
 "TG-V07": (126.11314, 9.90348, 0, 4.9, 0, 0, 1, 1),
 "TG-V04": (126.11673, 9.87114, 0, 0.0, 0, 0, 1, 1),
 "TG-North": (126.07002, 10.02385, 12, 12.8, 1, 0, 0, 0),
 "LS-V01-2": (126.07091, 9.91785, 97, 27.0, 1, 0, 0, 0),
}
src = json.load(open(sys.argv[1]))
feats, rows = [], []
for f in src["features"]:
    p = f["properties"]
    if p["kind"] not in KIND:
        continue
    name = vid(p["name"])
    e, s, ls, wf, fc, out, cid = CHECK[name]
    lon, lat = f["geometry"]["coordinates"]
    q = {"id": name, "kind": KIND[p["kind"]], "lon": lon, "lat": lat,
         "pangeai_elev_m": e, "pangeai_slope_deg": s, "landslide_zone": bool(ls), "wildfire_zone": bool(wf),
         "flood_coast_zone": bool(fc), "flood_river_zone": False, "outside_boundary": bool(out), "read_sites": cid}
    if name in RESITE:
        nx, ny, e, sl, ls, wf, fc, out = RESITE[name]
        q.update({"lon": nx, "lat": ny, "pangeai_elev_m": e, "pangeai_slope_deg": sl, "landslide_zone": bool(ls), "wildfire_zone": bool(wf),
                  "flood_coast_zone": bool(fc), "outside_boundary": bool(out), "read_sites": R,
                  "moved_from": [lon, lat], "first_read_sites": cid})
        f = {"geometry": {"type": "Point", "coordinates": [nx, ny]}}
    for k in ("village", "place", "instruments", "role"):
        if k in p:
            q[k] = vid(p[k])
    feats.append({"type": "Feature", "geometry": f["geometry"], "properties": q})
    rows.append(q)
assert len(feats) == 32
D = "data/siargao/"
json.dump({"type": "FeatureCollection", "source": "positions: Dominic, siargao_early_warning.geojson 2026-12-06 (about 200 m error); checks: PangeAI read_sites",
           "features": feats}, open(D + "warning_sensors_v1.geojson", "w"), ensure_ascii=False)
cols = ["id", "kind", "lon", "lat", "pangeai_elev_m", "pangeai_slope_deg", "landslide_zone", "wildfire_zone", "flood_coast_zone", "flood_river_zone", "outside_boundary", "read_sites"]
with open(D + "warning_sensor_check_v1.csv", "w", newline="") as fh:
    w = csv.DictWriter(fh, cols, extrasaction="ignore"); w.writeheader(); w.writerows(rows)
ls = [r for r in rows if r["kind"] == "slope_station"]
print("slope stations >= 16 deg on PangeAI slope:", sum(r["pangeai_slope_deg"] >= 16 for r in ls), "of", len(ls))
print("in landslide zone by kind:", {k: sum(r["landslide_zone"] for r in rows if r["kind"] == k) for k in set(KIND.values())})
