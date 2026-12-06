# Siargao 3D digital twin

An interactive model of Siargao Island as it is today and as the redesign proposes it. It runs in a browser from static
files: no build step, no server code, no network access once the page has loaded.

![Homes around a tsunami refuge tower in Village 01](../docs/twin/homes_and_refuge_tower.jpg)

## Open it

```
cd twin
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Any static file server works. Opening `index.html` straight from disk does not,
because browsers block module and data loading from `file://`. It needs a browser with WebGL 2 (current Chrome, Edge,
Firefox or Safari). The page loads about 11 MB.

## What you can do

| Do this | To get this |
|---|---|
| Drag, right-drag (or Ctrl-drag), scroll | Move, turn and tilt, zoom. Touch: one finger moves, two fingers zoom and turn |
| **Today / Redesign** switch, or key `T` | Today's 36,636 buildings and roads give way to the nine villages, the lifted roads and the replanted coast |
| Hazard switches, or key `H` for all | PangeAI's six worst-case layers on the 100 m grid. Coastal flood also raises the sea by the worst-case storm tide plus sea-level rise |
| The `i` next to a hazard | The zone rule and data source, quoted from PangeAI `list_layers`, and the buildings in the zone |
| **residents / buildings** above the hazard list | Count residents or building footprint in each zone, today against the redesign |
| Map layer **Dark-sky coast** | The 64 open sand beaches the plan treats as turtle nesting zones, and (in the redesign) the village points and spine roads a beach can see, which may only carry amber light. A click on a beach opens its card |
| Map layer **Warning system** | The island's own alarm: 38 sensors, 55 sirens, the warning centre and the walkway lights. Each pin opens a card |
| Map layer **Bike paths, e-bikes, charging** | The bike path beside every plan road (lifted with the road on the viaducts), bike lanes in the villages, and 17 stations with free e-bikes and chargers. Each station opens a card |
| Map layer **Water loop** | The cistern under each village hub, the wetland park below each village and the flow between them. Click either for the village's water card |
| **Tsunami alarm drill** (in the warning system's legend) | The alarm second by second: stations pick up the quake, sirens sound, walkway lights run to the nearest refuge |
| Click a village, shelter, tower, road, the coast belt, the airport or any ground | A card with what the plan says about it, each number with its receipt |
| **Receipts** | Every PangeAI call the plan and the twin made, searchable. A click on a call_id chip jumps to its row |
| **Sources** | Datasets, licences, and the list of what is illustration |
| **–** at the top of the details panel on the right | Puts the panel away for more room on the map. **Details** brings it back, and so does a click on anything on the map |
| **Fly-through, 3 min** | The guided flight described below, with a spoken commentary. **Pause** or the space bar holds the flight and the voice so a caption can be read; **Voice on / off** switches the commentary; **Stop the fly-through** or Esc ends it |

Address-bar options: `?s=plan` opens on the redesign, `?h=all` (or `?h=slide,fire`) switches hazards on,
`?l=vill,belt,reach,warn,move,boat,water,dark` switches map layers on, `?u=built` counts buildings instead of residents, `?drill=1` opens on
the alarm drill, `?tour=0` starts the fly-through (`?tour=90` starts it at second 90), `?q=low` draws less for slow
machines, `?move=1` plays the move scene described below, `?ex=2` exaggerates heights (default is true scale), `?view=x,y,z,tx,ty,tz` opens on a camera position.

## What is real and what is drawn

Every number on screen is read from the plan files in [`data/siargao`](../data/siargao) at build time and carries a chip:

| Chip | Meaning |
|---|---|
| `tool call_id` (blue) | A PangeAI tool call. It is in [call_log.csv](../data/siargao/call_log.csv) or [twin_call_log.csv](../data/siargao/twin_call_log.csv) and can be re-run |
| own estimate | Worked out by us from PangeAI or open data. The chip opens the method |
| outside source | A cited publication or agency (tsunami heights, rock types, deck space per person, PAGASA and PHIVOLCS warning levels). Not a PangeAI number |
| open data | A public dataset the twin reads directly |
| illustration | A choice made only for the drawing |

Real data:
- **Terrain**: Copernicus DEM GLO-30 at its full 30 m grain and true scale. It is the dataset behind PangeAI's
  elevation layer (`list_layers e247144ad1074cb9`). Checked against PangeAI's own 100 m elevation band: correlation
  0.999, mean absolute difference 1.25 m. It is a surface model, so forest heights include the canopy.
- **Image**: Sentinel-2 true colour of 10 August 2019, the scenes PangeAI `find_scenes` returned
  (`9ff371b1202970ca`, `0d8993bc7c2ebf17`).
- **Forest and mangroves**: ESA WorldCover 2021 at 10 m (PangeAI's land_cover layer). Every tree stands on a pixel
  of its class.
- **Today's roads and buildings**: Overture Maps 2026-11-18.0, the release PangeAI `export_features` serves.
- **Hazards, residents, buildings per cell**: PangeAI `export_grid 57c7b1a4a9f46a7e`, 100 m.
- **The plan**: village sites, residents, hubs, 25 shelters, 33 refuge towers and the deck area each village tower
  needs, roads to keep, the 300 m coast belt, and residents and building footprint in each hazard zone.
- **Farms**: the farm land next to each village and one raised farm mound per village (Village 02 has no room for a full-size one; its card says so), from
  [farms_v1.md](../data/siargao/farms_v1.md). Where they are, the mound heights and top sizes are the plan's; the mound
  points and farm land were checked with PangeAI `read_sites`. Click a mound for its card.
- **Building yards**: one bamboo and coconut workshop yard inside every village and bamboo groves on old settlement
  land nearby, from [building_yards_v1.md](../data/siargao/building_yards_v1.md). Yards and grove outlines were checked
  with PangeAI `read_sites`; click a yard for its card. Groves on grassland are an option, not decided: switch on
  "Bamboo groves on grassland (option)" to see them.
- **The early warning system**: the island's own design from
  [warning_system_v1.md](../data/siargao/warning_system_v1.md), not a PangeAI output. The twin reads its 96 points,
  placement rules, lead times, trigger levels and alarm timeline from the plan's files. The sensor points carry the
  PangeAI `read_sites` check the plan ran on them.

Illustration (also listed under **Sources** in the twin):
- Where each home and lane stands inside a village, and the look of homes, hubs, shelters and towers. The layout is
  generated by rule in [`analysis/twin/s04_villages.py`](../analysis/twin/s04_villages.py) so that it respects the
  plan: 25,000 homes shared by residents, and at least 70% of every site left as forest (72% to 78% as drawn).
- How a refuge tower's deck area is drawn: round decks of at most 650 m2 each, one above the other. The area itself
  and the people it is sized for are the plan's.
- The warning system's device shapes, the exact spot of a device on its host building, the rings of the alarm drill
  (siren rings travel at the speed of sound and fade at the 1 km reach the plan assumes), the walkway lights and the
  way along the drawn lanes that their pulses run, and the speed of the drill.
- The side of the road the bike path runs on, its width, and the shape of the mobility stations with the bikes and
  chargers drawn at them. Where paths run and stations stand follows the rules in
  [mobility_v1.md](../data/siargao/mobility_v1.md).
- In the building yards: sheds, tanks, beds and logs; in the bamboo groves, one drawn clump per 20 m square.
- Deck height, pier spacing and ramps of the canopy viaducts. Which stretches are lifted is not illustration: a road
  is lifted wherever its 100 m cell has any landslide share in the PangeAI grid.
- On the farm mounds: barn, solar roof, water tank, seed beds, ramp and animals, and the crop rows on the farm land.
- Today's buildings are one storey high, because the footprint data has no heights.
- The sea floor. There is no depth data in the toolkit, so it is a gentle drawn slope.
- Tree shapes and sizes.

## The fly-through

Three minutes, made for the live demo. It ends with all six worst-case layers on.

While it plays, a **Pause** button sits next to the stop button. Pause, or the space bar, holds the flight and its
clock, and the caption stays up for as long as needed. A click, drag or scroll on the map pauses too and frees the
view for a look around; **Resume**, or the space bar again, flies back to where the flight stopped and goes on.
**Stop the fly-through** or Esc ends it.

A voice speaks one short line per scene and starts with the scene's caption. It stops with Pause and carries on from
the same word on Resume. **Voice on** in the button bar switches it off and on, and `?voice=0` in the address bar starts
without it. The voice is synthetic: [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), an open-weight text-to-speech
model, voice `af_heart`, the same as in the film. The lines and their audio are built by
[`analysis/twin/s14_narration.py`](../analysis/twin/s14_narration.py); the three numbers they speak are read from the
same data as the captions and rounded to the nearest thousand. A browser that blocks sound until the first click stays
silent when the flight is started from the address bar with `?tour=0`.

| Second | Scene |
|---|---|
| 0 | The island today |
| 6 | Where people live in 2025, on the 100 m grid |
| 14 | General Luna and the 300 m coast belt |
| 22 | Landslide and wildfire zones inland |
| 30 | The nine village sites in the gaps between those zones |
| 39 | Switch to the redesign over Village 01 |
| 48 | The hub of Village 01 with its raised shelter |
| 56 | What the hub holds: the rain cistern, the sand heat stores and the building yard |
| 62 | An underground shelter in limestone |
| 70 | Homes |
| 77 | Between the homes: bike lanes and e-bikes, and the fire rule for homes beside kept forest |
| 83 | A tsunami refuge tower and the 400 m walk it covers |
| 90 | The alarm: sirens sound and the walkway lights run to the tower |
| 98 | Farm land and the raised farm mound |
| 104 | A road lifted over the landslide zone, with its bike path |
| 112 | Cloud 9 as a day-use place, with its refuge tower |
| 119 | The General Luna solar dock with electric bancas, and the beaches kept dark for turtles |
| 126 | General Luna in the redesign |
| 133 | Worst case 1: coastal flood, with the sea raised |
| 141 to 174 | Back over the island: landslide, wildfire, heat, liquefaction, earthquake, one by one |
| 174 | All six on |

### The move, in one shot

A 16 second scene made for the film, outside the 3-minute flight: `?move=1` in the address bar, or
`twin.moveScene.start()` in the browser console. One slow camera move over the whole island with no cut. It opens on
today's residents grid, cross-fades at second 4 to the same residents after the move, and switches the landslide and
wildfire zones on at second 10. A click on the map or Esc ends it.

The residents grid after the move is our own arithmetic, not a PangeAI layer: each village's residents are spread evenly
over its site, the same measure the plan's zone counts use, and each 100 m cell gets the share of the site that falls
inside it. It sums to the 108,183 residents of 2025. The map layer **Residents, 100 m grid** shows today's grid on
**Today** and this one on **Redesign**.

Stills from the fly-through:

| | |
|---|---|
| ![The island today](../docs/twin/island_today.jpg) | ![Hazard zones and the village sites](../docs/twin/hazard_zones_and_village_sites.jpg) |
| ![Village 01 layout](../docs/twin/village_01_layout.jpg) | ![The hub of Village 01](../docs/twin/village_hub.jpg) |
| ![An underground shelter](../docs/twin/underground_shelter.jpg) | ![A canopy viaduct over the landslide zone](../docs/twin/canopy_viaduct.jpg) |
| ![The tsunami alarm around a refuge tower](../docs/twin/tsunami_alarm.jpg) | ![The warning system on the whole island](../docs/twin/warning_system.jpg) |
| ![What the hub holds: cistern, sand heat stores, building yard](../docs/twin/hub_addons.jpg) | ![Farm land and a raised farm mound](../docs/twin/farm_scene.jpg) |
| ![Bike lanes between the homes](../docs/twin/bikes_between_homes.jpg) | ![The General Luna solar dock and the dark-sky beaches](../docs/twin/dock_and_dark_coast.jpg) |
| ![General Luna in the worst-case coastal flood](../docs/twin/coastal_flood_worst_case.jpg) | ![All six worst cases on](../docs/twin/all_worst_cases.jpg) |

## Files

| Path | What |
|---|---|
| `index.html`, `css/style.css` | Page and styling |
| `js/main.js`, `loader.js`, `geo.js` | Start-up, data loading, scene coordinates and heights |
| `js/terrain.js` | Terrain, sea, sky, and the hazard and map layers drawn on the ground |
| `js/forest.js` | Forest, mangroves, palms and young replanted trees, placed from the 10 m land cover |
| `js/today.js` | Today's buildings |
| `js/village.js`, `geom.js` | Homes, lanes, hubs, shelters, refuge towers |
| `js/roads.js` | Today's roads, the plan network and the canopy viaducts |
| `js/farm.js` | Farm land and the raised farm mounds (animal refuges with a solar roof), with their cards |
| `js/boats.js` | Electric bancas, the mainland e-ferry and the four solar docks (reads `data/bancas.json`) |
| `js/yards.js` | Building yards and bamboo groves, with their cards |
| `js/warn.js`, `alarmfx.js` | The early warning system: sensors, sirens, pins, walkway lights, the alarm drill and its rings |
| `js/waterloop.js` | The water loop: wetland parks, cistern outlines, pump houses, flow lines (from `data/water.json`) |
| `js/world.js` | Puts it together, and the today / redesign switch |
| `js/ui.js` | Panels, cards, receipts, sources, labels, picking |
| `js/tour.js` | The fly-through, its voice-over player and the move scene |
| `audio/` | The spoken lines of the fly-through, one mp3 per scene (listed in `data/narration.json`) |
| `data/` | Built by [`analysis/twin`](../analysis/twin/README.md) from open data, the PangeAI grid and the plan files |
| `vendor/` | three.js r170 (MIT licence, see `THREE_LICENSE`) |
