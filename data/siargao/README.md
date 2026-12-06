# Siargao: safe ground and village sites (v1)

Everything here comes from PangeAI tools; every number has a `call_id` in [call_log.csv](call_log.csv).
Re-run with `python3 analysis/safe_ground.py` (needs rasterio, scipy, shapely, matplotlib).

![safe ground map](../../docs/siargao_safe_ground.png)

## Today (check_city a6a427881d498520)
| Hazard | Residents in zone |
|---|---|
| Quake shaking | 108,183 (whole island) |
| Liquefaction (nested in quake) | 93,143 (13.9% of residents sit where the map has no data) |
| Wildfire | 77,927 |
| Heat (hot_days >= 30) | 90,941 |
| Landslide | 43,320 |
| Coastal flood | 5,352 (below threshold) |

## What the 100 m grid shows (export_grid 57c7b1a4a9f46a7e)
- Liquefaction is high or very high on **every** cell that has data. The only liquefaction-free land (about 13.5 km2) is where the map has no data, mostly coastal edge cells.
- Heat-free cells (hot_days = 0, about 27 km2) are all on the northern tip, north of 10.00 N.
- About 119 km2 is outside landslide, wildfire and coastal flood. About 23 km2 of that is buildable (slope < 8 deg, > 5 m, 100 m from any zone edge, 300 m inside the boundary).

## Village sites v1 (save_shapes 201072734ffd30c2, ref c62915ad2b5f9ced; read_sites ec96b4cb49fe466a)
9 sites, 14.5 km2, 108,183 residents at about 75 per ha. Every site is inside the boundary and has zone_share 0 for landslide, wildfire, coastal flood and river flood.

| Hazard | Today | v1 (residents x zone_share) |
|---|---|---|
| Landslide | 43,320 | 0 |
| Wildfire | 77,927 | 0 |
| Coastal flood | 5,352 | 0 |
| Liquefaction | 93,143 | about 104,190 (worse) |
| Heat | 90,941 | about 105,315 (worse) |

v1 residents x zone_share assumes residents spread evenly over each site.
This is the same measure the organizers' re-run uses (their answer to Dominic on 2026-12-05): the `residents` attribute of each
site, scaled by the share of the site inside the zone. The sites carry `residents` (sum 108,183) and `built_m2` (sum 1,674,311)
in PangeAI shapes ref c62915ad2b5f9ced. The wildfire zone in the re-run is fixed (WUI 2020 plus 2017 to 2024 burns). Our
wildfire figure of 0 comes from where the villages sit, not from firebreaks, so it needs no separate case and no clearing.
### Buildings in the zone: today vs plan
Today is check_city a6a427881d498520 (`built_m2_in_zone`, GHSL built surface 2025). The plan is each village's `built_m2`
attribute times its zone_share from read_sites b46d36d41950ceda, summed over the 9 villages
([village_zone_shares_v1.json](village_zone_shares_v1.json), [analysis/exposure_today_vs_plan.py](../../analysis/exposure_today_vs_plan.py),
result in [exposure_today_vs_plan_v1.json](exposure_today_vs_plan_v1.json)). The same script reproduces the residents table above.

| Hazard | Built m2 in zone today | Built m2 in zone, plan | Residents today | Residents plan |
|---|---|---|---|---|
| Wildfire | 1,565,493 | 0 | 77,927 | 0 |
| Landslide | 541,414 | 0 | 43,320 | 0 |
| Coastal flood | 121,915 | 0 | 5,352 | 0 |
| River flood | 0 | 0 | 0 | 0 |
| Quake shaking | 1,674,312 | 1,674,311 (whole island, cannot be avoided) | 108,183 | 108,183 |
| Liquefaction | 1,402,206 | 1,612,513 (worse) | 93,143 | 104,190 (worse) |
| Heat | 1,446,724 | 1,629,919 (worse) | 90,941 | 105,315 (worse) |

Notes on this table:
- The plan rebuilds the same building footprint as today (1,674,311 m2), shared out over the villages in proportion to residents.
- The plan step (attribute x zone_share) is our own arithmetic on PangeAI's zone shares. It assumes buildings spread evenly over each site.
- read_sites also returns `residents_in_zone` and `built_m2_in_zone` per site, but those count what stands on the site today, not the planned village, so we do not use them.
- Not in the village footprint: the four day-use coast towers stand in the wildfire zone (read_sites b9cda6697c1ddf39), and Sayak Airport stays where it is, 94% in the wildfire zone (read_sites efdedfc3cbf67cab). Nobody sleeps in either.


Open issue: v1 raises the liquefaction and heat counts, because today some residents live on cells with no liquefaction data or hot_days = 0.

## Decision (2026-12-05)
Keep v1. Liquefaction and heat counts rise, and the redesign argues them with design: light timber or bamboo homes on piled or stilt foundations and ground improvement for liquefaction, and shaded streets, canopy kept inside villages and solar-powered cooling centres for heat. No residents are placed on data-gap land to lower counts.

## Energy and land
See [energy_land_v1.md](energy_land_v1.md).

## Replanting
See [replanting_plan.md](replanting_plan.md): villages keep 70% canopy, the 300 m coast belt becomes a no-sleep living buffer, and 447 ha of vacated land is replanted.
