# Siargao master plan v1 (draft)

![master plan](../../docs/siargao_master_plan_v1.png)

Features are in [master_plan_v1.geojson](master_plan_v1.geojson). Re-run: `python3 analysis/master_plan.py`.

## Streets
All roads below already exist today (export_features a3e37f561ab2d820, simplified extract in roads_main_simplified.geojson). Lengths and shares are our own measurements on PangeAI's 100 m grid, not tool outputs.

- **Island spine:** today's primary and secondary roads, about 147 km. About 72 km crosses the landslide zone, about 14 km the coastal flood zone and about 62 km runs inside the 300 m coast belt.
- **Second spine:** an existing smaller road crosses the island from the east coast through the central village V01 and joins the western main road near V06. About 15 km, of which about 4 km is on landslide ground. The centre reaches the east without driving round the island.
- **North road:** an existing smaller road runs from the north tip of V01 up to V05, where existing side roads branch to the west and east coasts.
- **New roads:** only short access links, about 1.5 km in total: V05 (about 0.4 km) and V08 (about 0.5 km south and 0.6 km west).

### Two independent routes to every village
`analysis/road_redundancy.py` checks the simplified network: with the links above, every village has at least two routes to the island hub V01 that share no road segment (result in road_redundancy_v1.json). It is a rough check on thinned geometry, not a survey.

### Hardening: decided
- **All roads are hardened where they are, not moved inland.** The landslide zone covers 22% of land within 300 m of the coast, 40% at 0.3 to 1 km, 64% at 1 to 2 km and 68% beyond 2 km, so inland routes would cross more landslide ground and cost forest.
- **Landslide stretches go onto canopy viaducts:** road decks on tall piers above the slope, so slides and water pass underneath and the forest stays. Piers stand on deep piles down to firm ground, are shielded on the uphill side against debris, and carry seismic bearings, because the whole island is in the shaking zone and on liquefiable soil. Construction is done from the deck forward, so only the pier footprints are cleared.
- Elsewhere: drainage, anchored and replanted slopes.

## Hubs (critical infrastructure in the middle of each village)
- Every village has one hub at its centre: a wind-rated shelter that is also the school, plus clinic, battery and market. Hubs sit inside sites that read_sites ec96b4cb49fe466a shows outside landslide, wildfire and flood zones.
- V01 (62,345 residents) is the island hub: hospital, microgrid control and depot.

## Airport
- Sayak Airport stays where it is (find_place c5d3407aa4a98903). read_sites efdedfc3cbf67cab: outside coastal flood and landslide zones; 94% inside the wildfire zone and fully on liquefaction ground; mean elevation 4.9 m.
- It needs a cleared firebreak and a runway built for soft ground. Nobody sleeps there.

## Coast and surf
- The 300 m belt is day use only: boardwalks, surf schools, cafes and boat landings, no beds.
- Old towns (General Luna, Dapa port, Del Carmen) stay as day-use gateways. Cloud 9 keeps its break and boardwalk. Positions of these four are approximate and still to be confirmed.

## Offshore solar: not sited yet
Two test boxes in sheltered water (read_sites 429f44d67d62e89f) were rejected: both are mostly land or mangrove, and both lie inside a protected area. Rooftop solar already covers demand (solar_microgrid_v1.md), so offshore solar stays in the backlog until a reef-flat site is checked.

## Typhoons (design, not a PangeAI number)
PangeAI has no typhoon wind layer, so nothing here is a scored figure. What its data does show: all 9 village sites are outside the worst-case storm-tide flood zone and off landslide ground (read_sites ec96b4cb49fe466a), and nobody sleeps in the 300 m coast belt, so there is no coastal evacuation before landfall.
- Each village hub is a wind-rated shelter that doubles as the school and cooling centre.
- Homes are low, hip-roofed and tied down to their piles.
- Microgrid cables are buried, and batteries hold one full day of demand (solar_microgrid_v1.md).
- Offshore or floating solar stays in the backlog partly for this reason: it would need typhoon-rated anchoring.

## Cross-check against the full road lines (added 2026-12-06)
The lengths above were measured on simplified lines. The 3D twin re-measured them on the full Overture road lines
([analysis/twin/s03_roads.py](../../analysis/twin/s03_roads.py), results in [twin/data/roads.json](../../twin/data/roads.json)):
primary and secondary roads are 138.8 km with 67.4 km in the landslide zone, and the whole plan network including the
cross-island and village roads is 185.2 km with 85.7 km in the landslide zone and lifted onto canopy viaducts.
Where the two differ, use the full-line figures. Both are our own measurements on PangeAI's landslide zone, not PangeAI outputs.
