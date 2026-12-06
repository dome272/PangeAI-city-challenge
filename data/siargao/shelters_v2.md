# Emergency shelters (master plan v2)

![Master plan v2](../../docs/siargao_master_plan_v2.png)

Idea from Dominic: dig storm and quake shelters into solid rock and put them in central places.
This note merges his shelter sketch into the current master plan (roads, hubs, airport, coast).

## What is on the map

| Kind | Where | Count |
|---|---|---|
| Underground shelter in rock (R1 to R4) | V05, V01 north-west, V01 west arm, V06 | 4 |
| Possible rock shelter on a small patch (P1 to P4) | west of V01, near V03, V09 and V04 | 4 |
| Raised reinforced shelter at the hub | V01, V02, V03, V04, V07, V08, V09 | 7 |

Central placement:

- **V05**: rock shelter R1 is about 0.14 km from the planned hub. The hub moves onto it.
- **V06**: rock shelter R4 is about 0.58 km from the planned hub. The hub moves onto it.
- **V01**: two rock shelters (R2, R3) plus the raised shelter at the island hub. The hub stays (R2 is about 1.1 km away).
- **V02, V03, V04, V07, V08, V09**: no rock shelter nearby (3.7 to 10.1 km from the hub), so the central shelter is a raised
  reinforced building at the hub. P2, P3 and P4 could upgrade V03, V09 and V04 if a survey finds enough rock.

## What PangeAI says about the shelter spots

read_sites a9abf3541073640d and 65222308466c14b3, all eight points (R1 to R4, P1 to P4):

- Elevation 15 to 37 m, slope 1 to 7 degrees.
- Outside the coastal flood, landslide and wildfire zones.
- Inside the quake zone, like the whole island.
- **Liquefaction class is high or very high at every point.** The PangeAI liquefaction map has a 1 km grid and cannot see a
  small rock outcrop, but it does not confirm rock either.

## Honest limits

- **Rock type is not a PangeAI layer** (list_layers e247144ad1074cb9 has no geology layer). It comes from outside data:
  the geologic map (Figure 1) in Pacle, Arizala, Salisid and Cauba Jr. (2026), "Geologic Influences on Sinkhole
  Morphometry in Siargao Island, Surigao del Norte, Philippines", ISPRS Annals X-5/W4-2025, 353-359,
  [doi:10.5194/isprs-annals-X-5-W4-2025-353-2026](https://doi.org/10.5194/isprs-annals-X-5-W4-2025-353-2026), CC BY 4.0.
  Steps: Dominic traced the map from the paper by hand and lined it up with the PangeAI grid. The traced files and the
  overlay results are in [geology_v1.md](geology_v1.md): all eight rock spots fall on Siargao Limestone, with R1 and R3
  the most robust to the tracing error.
- Units in that paper: Siargao Limestone (porous reef limestone, over half the island, under R1 to R4), Quaternary
  Alluvium (sand, silt, gravel), Dinagat Ophiolite (basalt and diabase), Sapao Formation (shale and sandstone, south).
- **Sinkholes are the main risk for digging here.** The same paper counts 498 ground-checked sinkholes: 297 in Siargao
  Limestone, 196 in alluvium, 5 in ophiolite, 0 in the Sapao Formation. Most sit on low, gentle ground (up to about 16 m
  elevation, slopes up to about 8 degrees) and 200 to 400 m from lineaments. Our shelter spots are at 15 to 37 m on slopes
  of 1 to 7 degrees, so they are close to that profile. The paper says inventory data is missing for some municipalities (it lists them inconsistently; Dapa and Del Carmen appear
  in both lists). These figures were re-read at quote level, see [source_checks.md](source_checks.md).
- Until boreholes and a void survey are done, treat "in rock" as a hypothesis. Keep shelters and their entrances at least
  400 m from mapped lineaments, as the paper recommends buffers of 200 to 400 m.
- Positions were read off the sketch image and are good to about 300 to 500 m (the sketch says so itself).
- Coverage is not complete. Own measurement on the village polygons, assuming people are spread evenly inside each village:
  about 66% of residents are within 1 km of a shelter on this map, and about 26% within 1 km of a rock shelter.
  V01 is the gap: only about half of its area is within 1 km of a shelter. V01 needs more raised shelters
  (not placed yet). Details per village: [shelters_v2.json](shelters_v2.json).
- Shelter capacity is not sized yet.

## Design rules

Underground in rock:

- Only where boreholes prove sound rock. Never dig under soft ground with a high water table: it floods, and an empty
  box in liquefied soil floats upward.
- Limestone has caves and voids (karst). Survey first, grout voids, keep the roof thick.
- Entrances above flood and runoff level, facing away from slopes, at least two per shelter, with drainage and pumps.
- Own power, air and water: battery from the hub microgrid, filtered ventilation, stored water.
- Daily use so it is maintained: cool room on hot days, clinic store, data and grid control room.

Raised reinforced shelter at the hub (soft ground):

- On deep piles through the liquefiable layer, as in [quake_liquefaction_design_v1.md](quake_liquefaction_design_v1.md).
- Wind-rated concrete shell, floor above flood level, doubles as the school or sports hall.

Receipts: [call_log.csv](call_log.csv). Script: [analysis/master_plan_v2.py](../../analysis/master_plan_v2.py).
