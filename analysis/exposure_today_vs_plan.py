"""Residents and buildings in each hazard zone: today versus the v1 village plan.

Today  = PangeAI check_city a6a427881d498520 (residents_in_zone, built_m2_in_zone).
Plan   = sum over the 9 villages of attribute x zone_share, where zone_share is
         from PangeAI read_sites b46d36d41950ceda and the attributes (residents,
         built_m2) are those saved on shapes ref c62915ad2b5f9ced.
This is the organizers' stated re-run measure (attribute scaled by the share of
each site inside the zone). It assumes people and buildings are spread evenly
over each site.

Run from the repo root: python analysis/exposure_today_vs_plan.py
"""
import json

d = json.load(open("data/siargao/village_zone_shares_v1.json"))
order = ["quake_pga", "liquefaction", "hot_days", "wildfire", "landslide", "flood_coast", "flood_river"]
out = {}
print("| Hazard | Residents today | Residents plan | Built m2 today | Built m2 plan |")
print("|---|---|---|---|---|")
for h in order:
    r = sum(s["residents"] * s["zone_share"][h] for s in d["sites"].values())
    b = sum(s["built_m2"] * s["zone_share"][h] for s in d["sites"].values())
    t = d["today"][h]
    out[h] = {"residents_today": round(t["residents"]), "residents_plan": round(r),
              "built_m2_today": round(t["built_m2"]), "built_m2_plan": round(b)}
    print(f"| {h} | {t['residents']:,.0f} | {r:,.0f} | {t['built_m2']:,.0f} | {b:,.0f} |")
json.dump(out, open("data/siargao/exposure_today_vs_plan_v1.json", "w"), indent=1)
