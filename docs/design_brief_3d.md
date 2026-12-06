# Siargao 3D twin: design brief

For whoever builds the 3D model. It says what to show, where the data is, and how each thing should look.
Positions and counts come from the files listed. Looks and dimensions marked "proposal" are design intent, not measured.

## The story in one line

Siargao cannot escape its hazards, so it is rebuilt to live with them: everyone moves a short way inland into nine forest
villages, the coast is given back to mangrove and surf, and every home is a short walk from a shelter.

## Scene

- Whole island, lon 125.915 to 126.225, lat 9.715 to 10.075. Terrain from the elevation band of
  `data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif` (surface model, includes trees).
- Mood: lush, green, low-rise. Buildings sit under and between trees. Nothing taller than the canopy except refuge towers.

## What to build

| Element | Data file (in `data/siargao/`) | How it should look (proposal) |
|---|---|---|
| Nine villages, 108,183 residents | `villages_v1.geojson` | Clusters of light one or two storey timber and steel homes on raised, stiff raft foundations. Solar on every roof. 70% of each site stays tree canopy, so homes sit in clearings linked by shaded paths. |
| Village hubs | hub lon/lat in `villages_v1.geojson`; V05 and V06 hubs sit on shelters R1 and R4 | Small square with school, clinic, market hall and a battery building. V01 is the island hub: add a hospital, grid control and depot. |
| Underground shelters (4) and candidates (3) | `shelters_v3.geojson`, kind starts with "underground" | Portal cut into a limestone slope: two arched entrances with heavy doors, raised sills, a forecourt. Show a cutaway or glow to hint at chambers inside. Candidates slightly faded. |
| Raised shelters (7 at hubs, 11 neighbourhood) | `shelters_v3.geojson`, kind starts with "raised" | Strong rounded concrete hall on tall piles, floor well above ground, open underneath, broad ramps. The tallest building in its village. Flat refuge deck on the roof. Size by `usable_floor_m2`. |
| Tsunami refuge towers (29 village, 4 day-use coast) | `refuge_towers_v1.geojson` | Slim open frame tower with a wide spiral ramp and a roofed deck on top. Deck height above ground and deck area are in `refuge_towers_v1.md` (300 to 1,850 people each, so bigger towers have stacked decks). Bright colour so they read as landmarks. |
| Roads | `roads_main_simplified.geojson` (classes primary, secondary, tertiary_cross_island, local_upgrade) and new links in `master_plan_v4.geojson` | Narrow two-lane roads. Where a road crosses the landslide zone, lift it onto a canopy viaduct: slender steel piers above the treetops, forest left intact underneath. |
| Coast belt, 300 m | `coastal_belt_300m.geojson` | No buildings with beds. Mangrove on sheltered shores, beach forest on open shores. Old towns (General Luna, Dapa, Del Carmen) stay as low day-use places: boardwalks, cafes, boat landings. |
| Surf | Cloud 9 marker in `master_plan_v4.geojson` | Keep the break and a light boardwalk. Day use only. |
| Airport | airport polygon in `master_plan_v4.geojson` | Sayak Airport stays where it is, single runway. |
| Solar and batteries | `solar_microgrid_v1.md` | Rooftop solar everywhere, one battery building per hub. No ground-mounted solar fields, no wind turbines, no floating solar (checked and rejected, `offshore_solar_v1.md`). |

## Hazard layers to toggle

All from the baseline grid (band names in brackets). Each toggle should show the hazard over today's island and over the plan.

| Toggle | Band | What the viewer should see |
|---|---|---|
| Earthquake | `quake_pga` | The whole island shakes. Nothing escapes it, which is the honest starting point. |
| Liquefaction | `liquefaction:in_zone` | Nearly everything is in the zone, including the villages. Show the answer: raft foundations and piled shelters. |
| Landslide | `landslide:in_zone` | Steep ground lights up. Villages sit outside it, roads cross it on viaducts. |
| Wildfire | `wildfire:in_zone` | Villages sit outside it. |
| Coastal flood | `flood_coast` | Water over the coast belt. No homes there any more. |
| Heat | `hot_days` | Island-wide. Show shade canopy, cool rooms and underground shelters as refuges. |
| Tsunami (not a PangeAI layer) | none | Optional scene: people walk up refuge towers and raised shelters, underground shelters closed. Label it as outside data, see `tsunami_v1.md`. |

The judges require the twin to open and play the worst cases, and the fly-through must end with the worst cases switched on.

## Colours used on the 2D maps (reuse for consistency)

Villages `#c2410c`, coast belt `#2a7f62`, roads `#3b4252`, upgraded and new roads `#1d4ed8`, underground shelters
`#0b2a5b`, raised shelters `#b91c1c`, refuge towers `#f59e0b`, airport `#6d28d9`.

## Rules for numbers

- Any number shown on screen must come from a file in `data/siargao/` and keep its label (PangeAI receipt, own estimate
  or outside source). Do not invent figures for the twin.
- Do not change files in `data/siargao/`. If something is missing, ask in the plan thread.

## Not designed yet

Exact house layouts inside villages, and viaduct positions
(which road stretches are lifted) are not fixed. Show them as indicative or leave them out.
