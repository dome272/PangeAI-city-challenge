"""Siren mounts for the early warning system and how much village land they reach.

Sirens sit on structures the plan already has: the 22 built shelters (shelters_v3,
without the 3 underground candidates), the 4 day-use coast towers (D01-D04) and the
29 village refuge towers (T01-T29). Decided by Dominic on 2026-12-06: no street
poles; the towers carry the sirens instead. 55 sirens in total.

Coverage = share of village land (villages_v1.geojson, sampled on a 50 m grid)
within REACH_KM of a siren. REACH_KM = 1.0 is a planning assumption, not a
measured sound range. Own estimate, no PangeAI call.

Run from the repo root: python analysis/warning_sirens.py
"""
import json, math
import numpy as np
from shapely.geometry import shape, Point
from shapely.prepared import prep

D = "data/siargao/"
KX, KY = 111.32 * math.cos(math.radians(9.9)), 110.57
REACH_KM = 1.0

sh = [f for f in json.load(open(D + "shelters_v3.geojson"))["features"] if "candidate" not in f["properties"]["kind"]]
tw = json.load(open(D + "refuge_towers_v1.geojson"))["features"]
day = [f for f in tw if f["properties"]["id"].startswith("D")]
vil_t = [f for f in tw if f["properties"]["id"].startswith("T")]

def mk(f, mount):
    p = f["properties"]
    return {"type": "Feature", "geometry": f["geometry"],
            "properties": {"id": "S-" + p["id"], "mount": mount, "on": p["id"], "kind": "siren with voice and light"}}

base = [mk(f, "shelter") for f in sh] + [mk(f, "day-use coast tower") for f in day]
extra = [mk(f, "village refuge tower") for f in vil_t]

pts = []
for f in json.load(open(D + "villages_v1.geojson"))["features"]:
    g = shape(f["geometry"]); pg = prep(g); x0, y0, x1, y1 = g.bounds
    for x in np.arange(x0, x1, 0.05 / KX):
        for y in np.arange(y0, y1, 0.05 / KY):
            if pg.contains(Point(x, y)):
                pts.append((x, y))
pts = np.array(pts)

def cover(sirens):
    c = np.array([s["geometry"]["coordinates"][:2] for s in sirens])
    d = np.hypot((pts[:, None, 0] - c[None, :, 0]) * KX, (pts[:, None, 1] - c[None, :, 1]) * KY).min(axis=1)
    return round(float((d <= REACH_KM).mean()) * 100, 1), round(float(d.max()), 2)

res = {"reach_km_assumed": REACH_KM, "village_sample_points": len(pts),
       "sirens_on_shelters": len(sh), "sirens_on_day_use_towers": len(day),
       "sirens_on_village_towers": len(vil_t), "sirens_total": len(base) + len(extra)}
res["without_towers_26_sirens"] = dict(zip(["village_land_within_reach_pct", "farthest_village_point_km"], cover(base)))
res["all_55_sirens"] = dict(zip(["village_land_within_reach_pct", "farthest_village_point_km"], cover(base + extra)))
json.dump(res, open(D + "warning_sirens_v1.json", "w"), indent=1)
json.dump({"type": "FeatureCollection", "features": base + extra}, open(D + "warning_sirens_v1.geojson", "w"))
print(json.dumps(res, indent=1))
