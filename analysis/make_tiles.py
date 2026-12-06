"""Cut the Siargao boundary (find_place preview, ref 5956b0917ff56ff2) into 0.01-degree (~1.1 km) tiles.
Tiles with under 0.15 km2 of land are dropped. Output: data/siargao/tiles_1km.geojson"""
import json, math, sys
import numpy as np
from shapely.geometry import shape, box, mapping
b = json.load(open('data/siargao/boundary_preview.geojson'))
p = shape(b['geometry']).buffer(0)
K = 111.32**2*math.cos(math.radians(9.9))
D = 0.01
feats = []
for i, x in enumerate(np.arange(125.96, 126.17, D)):
    for j, y in enumerate(np.arange(9.74, 10.065, D)):
        g = box(round(x,4), round(y,4), round(x+D,4), round(y+D,4)).intersection(p)
        if g.area*K <= 0.15: continue
        g = g.simplify(0.0003)
        feats.append({"type":"Feature","id":f"t{i:02d}_{j:02d}",
            "properties":{"col":i,"row":j,"area_km2_est":round(g.area*K,3)},
            "geometry":json.loads(json.dumps(mapping(g)))})
json.dump({"type":"FeatureCollection","features":feats}, open('data/siargao/tiles_1km.geojson','w'))
print(len(feats), sum(len(json.dumps(f['geometry'])) for f in feats))
