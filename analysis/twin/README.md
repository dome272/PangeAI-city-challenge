# Building the 3D twin's data

The twin in [`twin/`](../../twin/README.md) is a static page. Everything it draws comes from the files in `twin/data`,
and these scripts build those files from three kinds of input:

1. **Open data**, fetched at native grain from the public buckets of the same datasets PangeAI serves.
   PangeAI's own download links could not be reached from the build machine, so the scripts read the originals.
2. **The PangeAI 100 m grid** that the plan already exported (`export_grid 57c7b1a4a9f46a7e`,
   `data/siargao/raw/grid_100m_baseline_57c7b1a4a9f46a7e.tif`).
3. **The plan files** in `data/siargao`. The scripts read them and never write to them, except `s08_mobility.py`, which writes the mobility plan files it owns.

The twin's own PangeAI calls are logged in [`data/siargao/twin_call_log.csv`](../../data/siargao/twin_call_log.csv).
The hazard zone rules shown in the twin are a copy of the `list_layers a453cb4bd9b84973` reply, kept in
[`data/siargao/twin_layer_rules.json`](../../data/siargao/twin_layer_rules.json).

## Rebuild

Needs Python 3 with `numpy`, `scipy`, `rasterio`, `shapely`, `pillow`, `pyarrow` and `requests`. Run from the repo root:

```
python3 analysis/twin/fetch_open_data.py ../work/raw      # elevation, land cover, satellite scenes
python3 analysis/twin/fetch_overture.py  ../work/raw      # today's roads and buildings
export TWIN_RAW=../work/raw TWIN_CACHE=../work/cache
for s in s01_terrain s02_basemap_today s03_roads s04_villages s05_plan_basemap s06_buildings_today s07_pack s08_mobility s09_farms s10_bancas s11_water s12_dark_sky s13_yards s14_narration s15_coast_belt; do
  python3 analysis/twin/$s.py
done
```

The fetched rasters and the caches stay outside the repo. Only the packed results in `twin/data` are committed.

| Step | Reads | Writes to `twin/data` |
|---|---|---|
| `fetch_open_data.py` | Copernicus DEM GLO-30, ESA WorldCover 2021, Sentinel-2 scenes | (raw folder) |
| `fetch_overture.py` | Overture Maps 2026-11-18.0 roads and buildings | (raw folder) |
| `s01_terrain.py` | elevation, land cover | `height.png`: 991 x 1369 height posts, 30 m |
| `s02_basemap_today.py` | satellite scenes, land cover | `basemap_today.webp`: 3300 x 4560, 10 m |
| `s03_roads.py` | Overture roads, the plan's road list, PangeAI landslide band | `roads.json`: every road sampled each 10 m, plan roles, lifted stretches |
| `s04_villages.py` | village sites, shelters, towers and tower sizes, hubs from the plan | `villages.json`: lanes, 25,000 homes, hubs, shelters, towers with their decks |
| `s05_plan_basemap.py` | land cover, coast belt, village layout, plan roads | `cover_today.png`, `cover_plan.png`, `zones.png`, `basemap_plan.webp` |
| `s06_buildings_today.py` | Overture buildings | `buildings_today.json`: 36,636 boxes |
| `s09_farms.py` | the plan's `farms_v1.json` / `.geojson`, `cover_today.png`, the call log | `farms.json`: farm land as 20 m squares, the 9 farm mounds, their call-log rows. Run after `analysis/farms_v1.py`; does not touch `twin.json` |
| `s13_yards.py` | the plan's `building_yards_v1.json` / `.geojson`, `building_yard_check_v1.csv`, the call log | `yards.json`: bamboo groves as 20 m squares, the 9 building yards, their call-log rows. Run after `analysis/building_yards_v1.py`; does not touch `twin.json` |
| `s07_pack.py` | PangeAI grid, plan files, both call logs | `twin.json`: hazard grid, plan features, every number and receipt the twin shows |
| `s08_mobility.py` | `roads.json`, `villages.json`, `twin.json`, PangeAI grid | `mobility.json`: bike paths, village bike lanes, stations and their hazard check. Also writes `data/siargao/mobility_v1.json` and `.geojson`, the only plan files a twin step writes ([mobility_v1.md](../../data/siargao/mobility_v1.md)) |
| `s10_bancas.py` | `electric_bancas_v1.json`, `twin.json`, `height.png`, both call logs | `bancas.json`: docks, boats and receipts for the boats layer; piers, lanes and the on-screen ferry route are checked to lie on water |
| `s11_water.py` | `data/siargao/water_loop_v1.*`, `water_loop_check_v1.csv`, `call_log.csv` | `water.json`: wetlands, cisterns, water balance and their receipts (stops if a call id is not logged) |
| `s12_dark_sky.py` | the files of `analysis/turtle_coast.py`, the lighting rules in `dark_sky_coast_v1.md`, both call logs | `darksky.json`: beaches, the lights a beach can see, rules and receipts. Kept apart from `twin.json`; the page loads it on its own |
| `s14_narration.py` | `twin.json`, `twin/js/tour.js`; Kokoro model files in `KOKORO_DIR`, ffmpeg | `narration.json` and `twin/audio/NN.mp3`: one spoken line per fly-through scene, voice Kokoro `af_heart` at speed 1.05 as in the film. Stops if the scene seconds differ from `tour.js` or a line is longer than its scene. `--text` only prints the lines |
| `s15_coast_belt.py` | ESA WorldCover, PangeAI's boundary cells, the plan's first belt outline | `data/siargao/coastal_belt_300m_v2.geojson`: the 300 m coast belt measured from the real shoreline, in 10 tiles for save_shapes (ref 420a221c37c499c5) |

`s07_pack.py` copies table numbers out of the plan's own markdown and JSON files and stops with an error if a number
it expects is no longer there, so the twin cannot drift from the plan documents without anyone noticing. It also stops
if a PangeAI call id that the twin can show, in its data or written in its code, is missing from both call logs.

What `s07_pack.py` takes from the plan for the newer parts of the twin:

| Shown in the twin | Plan file | Receipt shown |
|---|---|---|
| People and deck area per refuge tower, refuge decks of raised shelters | `refuge_tower_sizes_v1.json`, `refuge_towers_v1.md` | own estimate; 1 m2 a person from Japan's FDMA guidance as quoted by NOAA/NWS |
| Building footprint in each hazard zone, today and redesign | `exposure_today_vs_plan_v1.json`, `README.md` | `check_city a6a427881d498520`, `read_sites b46d36d41950ceda`, own arithmetic |
| Early warning system: 96 points, rules, lead times, trigger levels, siren tones, alarm timeline | `warning_system_v1.json`, `warning_system_v1.md` | own design; outside sources row by row; sensor points `read_sites 5ae5236b36a8a0f1`, `1259033e4722ddee`, `7f4a28b8fda0b4d7`, `2b3b10a6c6119be9` |
| Why a village without a refuge keeps steady walkway lights: its lowest cell, its nearest coast, and the plan's rule for a tsunami-exposed cell | `tsunami_check_v1.json`, `refuge_towers_v1.json` | own estimate, own rule |

## Sources

| Data | Source | PangeAI receipt | Terms |
|---|---|---|---|
| Elevation | Copernicus DEM GLO-30, 1 arc-second surface model | `list_layers e247144ad1074cb9` names it as the elevation layer | © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved |
| Land cover | ESA WorldCover 2021 v200, 10 m | same call, land_cover layer | © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021), CC BY 4.0 |
| Image | Sentinel-2 L2A true colour, 2019-08-10, tiles 51PZM and 51PZL | `find_scenes 9ff371b1202970ca`, `0d8993bc7c2ebf17` | Contains modified Copernicus Sentinel data 2019 |
| Roads, buildings | Overture Maps 2026-11-18.0 | `export_features a3e37f561ab2d820` names the release | Overture Maps Foundation; includes data © OpenStreetMap contributors, ODbL |
| Hazards, residents | PangeAI 100 m grid | `export_grid 57c7b1a4a9f46a7e` | as returned by `list_layers a453cb4bd9b84973` |
| Sea level for the flood view | PangeAI storm tide and sea-level layers at five points | `read_sites f9c97b6877613ad4` | |

Two more recent Sentinel-2 scenes were looked up and not used because cloud covers the south of the island
(`find_scenes fcb12adcc95fbdb5`, `dd3297c7060ec09b`).

Finer national height data (5 m IfSAR, LiDAR) exists for the Philippines but is not offered as an open download, so
the twin uses the global 30 m model, which is the one behind PangeAI's elevation layer.

## Our own measurements

These are measured on the twin's detailed geometry. They are our numbers, not PangeAI's, and the twin labels them so.

- **Elevation check** (`s01_terrain.py`): the 30 m heights, averaged over about 100 m around each cell centre, against
  PangeAI's own 100 m elevation band on the 36,153 cells wholly inside the boundary: correlation 0.999, mean absolute
  difference 1.25 m.
- **Road lengths** (`s03_roads.py`): on the full Overture lines the plan network is 185.2 km, of which 85.7 km is
  lifted because it crosses the landslide zone. Primary and secondary roads alone are 138.8 km with 67.4 km lifted.
  The plan document measured its simplified lines and says about 147 km of main road with about 72 km in the zone.
  The twin shows each figure with its own source.
- **Replanted land as drawn** (`s05_plan_basemap.py`): 205.5 ha back to forest inland and 282.0 ha to mangrove and
  beach forest in the coast belt, counted on the 10 m land cover. The coast figure includes the belt's grassland.
  The plan's 447 ha counts built-up and bare land only, from PangeAI's land-cover shares.
- **Coast belt tint** (`s05_plan_basemap.py`): the plan's belt outline (`coastal_belt_300m.geojson`) is simplified and cuts
  straight across some headlands, General Luna among them. For the tint and the click target the twin also counts the
  land on the seaward side of that outline: 4,695 ha of land inside the outline plus 1,409 ha seaward of it, on the 10 m
  land cover. The plan's belt numbers now come from a belt measured again from the real
  shoreline (`s15_coast_belt.py`, `coastal_belt_300m_v2.geojson`, shapes ref 420a221c37c499c5: 8,533 ha and 53,334
  residents, read_sites 71e491c14a2ed9b0 and 919713829cafba08). It counts tidal mangrove as sea, so it is wider than
  the tint in mangrove country. The tint and the replanting drawn in the twin still use the first outline.
- **Canopy kept in the villages as drawn** (`s04_villages.py`): 72% to 78% per village. The plan's rule is at least 70%.
  (It was 71% to 78% before the refuge towers were drawn at their planned sizes, which moved some homes.)

## What is illustration

The plan fixes the village sites, the residents per village, the positions of hubs, shelters and towers, shelter
floor areas, tower deck heights, which roads stay, and the rule for lifting them. The rest is drawn by rule and
labelled as illustration in the twin: the position of each home and lane, the look of every building, viaduct deck
height and pier spacing, today's building heights (one storey, the data has none), tree shapes, and the sea floor.

Two newer drawing rules:

- **Refuge tower decks.** The plan gives each village tower a deck area (1 m2 a person). `s04_villages.py` draws it as
  round decks of at most 650 m2 each, one above the other, so the largest tower (1,860 m2) gets three decks. The
  clearing around a tower grows with its deck.
- **Early warning system.** The plan fixes which devices exist, where they stand and what triggers them. The twin
  draws their shapes, puts each siren on top of its host tower or shelter, and plays the plan's own alarm timeline
  faster than real time. Siren rings spread at the speed of sound and fade at the 1 km reach the plan assumes; every
  spot shows the rings of its nearest siren, so the rings of two neighbours meet halfway. The walkway lights pulse
  along the drawn lanes towards the nearest refuge tower or raised shelter deck of the village; lanes that touch or
  are a step apart (lane points within 6 m; lanes are 4.5 m wide) count as joined. Village 05 has neither kind of
  refuge, so its lights stay steady: the plan's tsunami check puts its lowest cell at 22.7 m and its nearest coast at
  1.5 km, so none of it is tsunami-exposed under the plan's rule. Each of the 32 free-standing devices (31 sensors and
  the radio mast) stands on the plan's own coordinates; a device that would fall inside a drawn home moves a few
  metres aside and its card says so (none does at present). The other devices sit on or beside the building the plan
  names as their host.
  None of this is a PangeAI output, and the twin says so wherever it shows it.
