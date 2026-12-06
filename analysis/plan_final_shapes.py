"""Build the one GeoJSON of the whole plan, exactly as saved to PangeAI (shapes ref ea35cf00ccd78cbf).

Saved by appending to the village ref c62915ad2b5f9ced: save_shapes 295ec99c264f00eb (25 shelters,
ref 1e56bcc0eb2a0826), then 617e51001738b8b1 (33 towers, ref ea35cf00ccd78cbf, 67 features).

Home shapes = the 9 villages, each with residents and built_m2 (sums 108,183 and 1,674,311).
Also included, without residents: 25 shelters, 29 village refuge towers, 4 day-use coast towers.
Run from the repo root: python analysis/plan_final_shapes.py
"""
import json
D = "data/siargao/"
out = []
for f in json.load(open(D + "villages_v1.geojson"))["features"]:
    p = f["properties"]
    out.append({"type": "Feature", "id": f["id"], "geometry": f["geometry"],
                "properties": {"name": p["name"], "residents": p["residents"], "built_m2": p["built_m2"]}})
for f in json.load(open(D + "shelters_v3.geojson"))["features"]:
    p = f["properties"]
    out.append({"type": "Feature", "id": p["id"], "geometry": f["geometry"],
                "properties": {"kind": "shelter: " + p["kind"], "usable_floor_m2": p["usable_floor_m2"]}})
for f in json.load(open(D + "refuge_towers_v1.geojson"))["features"]:
    p = f["properties"]
    out.append({"type": "Feature", "id": p["id"], "geometry": f["geometry"], "properties": {"kind": p["kind"]}})
assert len(out) == 67
assert sum(f["properties"].get("residents", 0) for f in out) == 108183
json.dump({"type": "FeatureCollection", "features": out}, open(D + "plan_final_v1.geojson", "w"))
print(len(out), sum(f["properties"].get("built_m2", 0) for f in out))
