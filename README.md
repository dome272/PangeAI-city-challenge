# Siargao, rebuilt on honest ground

Entry for PangeAI's "Build Hard or Die Trying: Utopia vs the Earth". City: Siargao Island, Philippines (108,183 residents, 365 km2).

[![Watch the 1-minute film](docs/film_poster.jpg)](https://dome272.github.io/PangeAI-city-challenge/film/)

**[Watch the 1-minute film](https://dome272.github.io/PangeAI-city-challenge/film/)** (61 s, plays in the browser) · [MP4 file](film/siargao_film.mp4) · [zip](film/siargao_film.zip)

## The hard truth first
Siargao is a difficult place to make safe. PangeAI's data puts **the whole island** inside the earthquake shaking zone, and **every mapped cell** on high or very high liquefaction ground. No village site can escape either. The heat zone covers 93% of the island too.

So this design does not pretend. It does two things:
1. **Moves people out of every hazard that siting can avoid.** All 108,183 residents move inland to 9 village sites that are outside the landslide, wildfire, coastal flood and river flood zones (landslide 43,320 to 0, wildfire 77,927 to 0, coastal flood 5,352 to 0).
2. **Builds for the hazards that siting cannot avoid.** Light timber and bamboo homes on stiff raft foundations that float and can be re-levelled, with ground improvement and deep piles under critical buildings, for quakes and liquefaction, and shade, canopy and solar-powered cooling for heat. On PangeAI's zone counts, liquefaction and heat exposure go **up** (about 93k to 104k and 91k to 105k), because the only land outside those zones today is missing data. We report that openly. Buildings follow the same pattern: built surface in the wildfire, landslide and coastal flood zones goes from 1,565,493, 541,414 and 121,915 m2 to 0, while liquefaction and heat rise ([table](data/siargao/README.md#buildings-in-the-zone-today-vs-plan)).

Nobody sleeps within 300 m of the coast any more. The coast becomes mangrove and beach forest, and the surf stays.

![Siargao before and after](docs/siargao_plan_v1.png)

## For judges
Live 3D twin: https://dome272.github.io/PangeAI-city-challenge/twin/

Team: **miau** (Annabell Sawyer and Dominic Rampas). PangeAI organization: **Dome's Organization**, id `ubdi2Bz3M7p3m8RbeDxPizAvW02422iV` (from PangeAI get_organization). GitHub: `dome272`. Data version 2026-12-02b.

| What | PangeAI ref | GeoJSON in this repo |
|---|---|---|
| **Whole plan**: 9 home shapes (villages) with `residents` and `built_m2`, plus 25 shelters and 33 refuge towers as points | shapes ref `ea35cf00ccd78cbf` (save_shapes 617e51001738b8b1) | [data/siargao/plan_final_v1.geojson](data/siargao/plan_final_v1.geojson) |
| Home shapes only (the same 9 polygons and attributes) | shapes ref `c62915ad2b5f9ced` (save_shapes 201072734ffd30c2) | [data/siargao/villages_v1.geojson](data/siargao/villages_v1.geojson) |
| City boundary, Siargao Island | boundary ref `5956b0917ff56ff2` (find_place fadf453fe5ba136b) | [data/siargao/boundary_preview.geojson](data/siargao/boundary_preview.geojson) (simplified copy) |

All 108,183 residents of 2025 are placed on the 9 home shapes (`residents` sums to 108,183; `built_m2` sums to 1,674,311, today's built surface). Baseline: check_city a6a427881d498520. Plan zone shares: read_sites b46d36d41950ceda. Today-versus-plan tables for residents and buildings: [data/siargao/README.md](data/siargao/README.md). Every call: [data/siargao/call_log.csv](data/siargao/call_log.csv), and the twin's own calls in [data/siargao/twin_call_log.csv](data/siargao/twin_call_log.csv).

## Known limits (stated in the linked files)
- Siargao stays inside the quake, liquefaction and heat zones (see above); the plan builds for them rather than avoiding them.
- Farms: Village 02 has no room for a farm mound, the mounds are not in the whole-plan shapes ref (they hold no residents), and herds and harvests are not sized ([farms_v1.md](data/siargao/farms_v1.md)).
- Mobility: no bus service is sized for the eastern villages ([mobility_v1.md](data/siargao/mobility_v1.md)).
- Building yards: the island's bamboo groves cover about 118 homes a year, so the first rebuild needs bamboo brought in ([building_yards_v1.md](data/siargao/building_yards_v1.md)).
- Coast belt: re-measured from the real shoreline on the last day (8,533 ha, 53,334 residents today); the farm, yard, wetland and lighting layers and the twin's tint were drawn against the first, simplified outline ([replanting_plan.md](data/siargao/replanting_plan.md)).
- Water loop: the wetlands take 21.5 ha, about 12.7 ha of it tree cover today ([water_loop_v1.md](data/siargao/water_loop_v1.md)).

## Index
| What | Where |
|---|---|
| Safe-ground map, village sites, hazard numbers | [data/siargao/README.md](data/siargao/README.md) |
| Every PangeAI call_id | [data/siargao/call_log.csv](data/siargao/call_log.csv) |
| Energy and land readings per village | [data/siargao/energy_land_v1.md](data/siargao/energy_land_v1.md) |
| Solar and battery microgrid sizing | [data/siargao/solar_microgrid_v1.md](data/siargao/solar_microgrid_v1.md) |
| Sand heat stores (crop drying, kitchens, typhoon backup) | [data/siargao/sand_battery_v1.md](data/siargao/sand_battery_v1.md) |
| Master plan: streets, hubs, airport, coast | [data/siargao/master_plan_v1.md](data/siargao/master_plan_v1.md) |
| Emergency shelters: 25 sites, sized (master plan v3 map) | [data/siargao/shelters_v3.md](data/siargao/shelters_v3.md), first pass in [shelters_v2.md](data/siargao/shelters_v2.md) |
| Tsunami check (outside sources, design response) | [data/siargao/tsunami_v1.md](data/siargao/tsunami_v1.md) |
| Tsunami refuge towers (29 village, 4 day-use coast) | [data/siargao/refuge_towers_v1.md](data/siargao/refuge_towers_v1.md) |
| Early warning system (sensors, triggers, sirens; own design with outside sources) | [data/siargao/warning_system_v1.md](data/siargao/warning_system_v1.md) |
| Bike paths, free e-bikes and charging stations (own design, own measurements) | [data/siargao/mobility_v1.md](data/siargao/mobility_v1.md) |
| Rain-to-tap water loop: hub cisterns and wetland parks (PAGASA rainfall, PangeAI site check) | [data/siargao/water_loop_v1.md](data/siargao/water_loop_v1.md) |
| Bamboo and coconut building yards and bamboo groves (sourced yields, PangeAI-checked sites) | [data/siargao/building_yards_v1.md](data/siargao/building_yards_v1.md) |
| Shelter and tower hazard check (PangeAI receipts) | [data/siargao/shelter_hazard_check_v1.csv](data/siargao/shelter_hazard_check_v1.csv) |
| Electric bancas, mainland e-ferry and four solar docks (own design, dock sites checked in PangeAI) | [data/siargao/electric_bancas_v1.md](data/siargao/electric_bancas_v1.md) |
| Offshore solar check (rejected) | [data/siargao/offshore_solar_v1.md](data/siargao/offshore_solar_v1.md) |
| Check log for outside-source figures | [data/siargao/source_checks.md](data/siargao/source_checks.md) |
| Design brief for the 3D twin | [docs/design_brief_3d.md](docs/design_brief_3d.md) |
| Rock under villages and shelters (outside geology data) | [data/siargao/geology_v1.md](data/siargao/geology_v1.md) |
| Building for quakes and liquefaction | [data/siargao/quake_liquefaction_design_v1.md](data/siargao/quake_liquefaction_design_v1.md) |
| Fire design for villages that keep their forest (own design, outside sources) | [data/siargao/village_fire_design_v1.md](data/siargao/village_fire_design_v1.md) |
| Replanting plan and green/carbon balance | [data/siargao/replanting_plan.md](data/siargao/replanting_plan.md) |
| Farms: fields, pasture and a raised farm mound (animal refuge) for 8 of the 9 villages (Village 02 has no room for one) | [data/siargao/farms_v1.md](data/siargao/farms_v1.md) |
| Dark-sky, turtle-safe coast: open sand beaches as nesting zones, amber lighting rules | [data/siargao/dark_sky_coast_v1.md](data/siargao/dark_sky_coast_v1.md) |
| Analysis code | [analysis/](analysis/) |
| 3D digital twin: fly, click for receipts, switch worst cases on, 3-minute fly-through | **Open it in the browser: https://dome272.github.io/PangeAI-city-challenge/twin/** (GitHub Pages, from main). Guide: [twin/](twin/README.md). Or run it locally: `cd twin && python3 -m http.server 8000`, then open http://localhost:8000 |
| How the twin's data is built, its sources and our own measurements | [analysis/twin/README.md](analysis/twin/README.md) |
| The twin's own PangeAI call_ids | [data/siargao/twin_call_log.csv](data/siargao/twin_call_log.csv) |
| 1-minute film (61 s, made with demoreel) | [watch in the browser](https://dome272.github.io/PangeAI-city-challenge/film/), [film/siargao_film.mp4](film/siargao_film.mp4), [film/siargao_film.zip](film/siargao_film.zip), receipts and how it was made in [film/README.md](film/README.md) |
