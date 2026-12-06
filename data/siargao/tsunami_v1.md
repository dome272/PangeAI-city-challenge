# Tsunami check

Siargao faces the Philippine Trench. PangeAI has **no tsunami layer** (list_layers a453cb4bd9b84973: its coastal flood
layer is storm tide plus sea-level rise). So tsunami is not a scored number here. This note uses outside sources and own
measurements, and treats tsunami as a design problem.

## What published modelling says

Heidarzadeh, Gusman, Mulia, Chua and Suppasri (2025), "Tsunami hazards and risks from the Philippine Trench: The cases of
2012 and 2023 Mw 7.6 tsunamigenic earthquakes", Ocean Engineering 329, 120985,
[doi:10.1016/j.oceaneng.2025.120985](https://doi.org/10.1016/j.oceaneng.2025.120985). Hypothetical trench earthquakes:

| Scenario | Highest tsunami on the modelled coast | At Dapa, Siargao |
|---|---|---|
| Mw 8.0 | 4.5 m | run-up under 1 m, under 30 m inland |
| Mw 8.5 | 11.6 m | 218 buildings flooded, including the evacuation centre; under 250 m inland |
| Mw 9.0 | 17.4 m | 179 buildings flooded; under 250 m inland |

- Warning time is minutes. In the 2012 Mw 7.6 event the modelled tsunami reached the islands between Samar and Mindanao
  (9 to 11 N, which includes Siargao) within 10 minutes. PHIVOLCS said in July 2025 that people on the east coast would
  have about 2 to 15 minutes after a magnitude 8.7 trench earthquake
  ([GMA News, 30 July 2025](https://www.gmanetwork.com/news/topstories/nation/954321/phivolcs-only-2-to-15-minutes-to-evacuate-if-magnitude-8-7-quake-hits-ph-trench/story/)).
- Dapa is the only Siargao town modelled in detail, and it sits on the sheltered south coast. The east coast faces the
  trench directly and has no published site-level number that I found. No official PHIVOLCS tsunami hazard map for Siargao
  was found in this search either.
- These figures were re-read at quote level, see [source_checks.md](source_checks.md).

## How the plan compares (own measurements)

Script [analysis/tsunami_check.py](../../analysis/tsunami_check.py), results [tsunami_check_v1.json](tsunami_check_v1.json).
Elevation is the Copernicus surface model in the PangeAI grid (export_grid 57c7b1a4a9f46a7e). **It includes trees**, and the
village sites are mostly forest, so real ground is lower than these values, possibly by many metres.

| | Today | Plan (v1 villages) |
|---|---|---|
| Residents below 5 m | 19,452 | about 300 |
| Residents below 10 m | 54,683 | about 13,500 |
| Residents below 20 m | 83,189 | about 75,800 |
| Residents within 300 m of the coast | 53,334 | 0 |

- Moving inland takes everyone out of the first 300 m, which is beyond the 250 m flooding distance modelled at Dapa.
  It cuts the number of people below 10 m by about three quarters.
- It does **not** put the island above a 17 m worst case. About 70% of residents would still live below 20 m.
- Closest to the open east coast: V04, V07 and V09 (nearest edge 0.3 to 0.4 km from the coast, median elevation 15 to 22 m).
  Lowest: V08 (median 10 m, but 2.3 km inland), V02 (median 12 m) and V06 (median 14 m), both on the sheltered west side.
- Shelters at or below about 12 m within 1 km of the coast: H-V02 (6.6 m), N03 (9.1 m), H-V07 (10.6 m), N10 (11.1 m).

## Design response

1. **The quake is the warning.** Strong or long shaking means go up at once, on foot. No waiting for a siren.
2. **Up, never down.** Underground shelters close for tsunami alerts. They are for typhoons and heat.
3. **Raised shelters double as vertical refuges.** Each raised shelter gets a refuge deck above 20 m elevation
   (ground level plus enough storeys), with open or breakaway ground floors facing the coast, on deep piles that survive
   the quake first. Priority: the four low shelters above and everything in V04, V07 and V09.
4. **Ten-minute walk rule.** Every shelter is within about 1 km of its residents (99.3% within 1 km, mean 0.5 km), which
   fits the warning time for most people but is tight at the edges. V04, V07 and V09 should get extra small refuge towers.
5. **Coast belt as a brake.** The 300 m replanted belt (mangrove and beach forest) slows smaller waves and debris. It is
   not a barrier against a large tsunami.
6. **Day visitors on the coast** (surf spots, old towns, port) need marked routes and refuge towers inside the belt.
   Not placed yet.

## Update: refuge towers placed

29 village refuge towers are placed and checked, see [refuge_towers_v1.md](refuge_towers_v1.md). Four day-use coast towers are placed too.

## Open

- A site-level tsunami model for the east coast, or the official PHIVOLCS hazard map, would replace the single Dapa result.
- Ground elevation without trees would tighten the numbers.

## Warning
How people are told to move (sensors, trigger rules, sirens on the shelters and towers) is in [warning_system_v1.md](warning_system_v1.md).
