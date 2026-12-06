# Farms v1: fields, pasture and a raised farm mound for every village

Team idea (2026-12-06): raised fields and raised, roofed places for animals in every village, ordinary fields with crops
that suit Siargao, solar on the roofs, and livestock kept on higher ground outside the landslide zone. This note checks
each part against PangeAI data and outside sources, and turns the parts that hold up into a plan.

Script [analysis/farms_v1.py](../../analysis/farms_v1.py), results [farms_v1.json](farms_v1.json) and
[farms_v1.geojson](farms_v1.geojson), PangeAI checks [farm_site_check_v1.csv](farm_site_check_v1.csv).

## Short answer

| Idea | Verdict | Why |
|---|---|---|
| Raised, roofed refuge for animals | **Yes**, as an earth mound | Bangladesh has done this for generations: the *killa*, a raised earthen platform where livestock is tethered in a cyclone or storm surge. A mound of earth has no tall frame to shake in a quake. |
| Raised fields, 5 to 10 m up | **Only on the mound top**, not as whole fields on platforms | Every village already sits outside PangeAI's river and coastal flood zones, so ordinary floods do not reach the fields. Lifting whole fields onto 5 to 10 m structures would mean holding up wet soil on ground that PangeAI marks as very high liquefaction risk everywhere. The top of each mound holds raised seed and seedling beds instead, so a village can replant its low fields after a tsunami or a typhoon. |
| Ordinary fields with crops that suit Siargao | **Yes** | 323 ha of open land (today grassland or cropland) near the villages is outside every PangeAI zone that siting can avoid. No forest is cleared. |
| Livestock on higher ground outside the landslide zone | **Only near Village 01** | Open land that is safe and at least 20 m high is rare: 33 ha near the villages, 30 ha of it next to Village 01. Higher ground elsewhere is either forest or in the landslide zone, and clearing forest for pasture would cost green land and carbon. Everywhere else the mound is the high ground. |
| Solar on the animal roofs | **Yes** | The roof shades the animals, and shade lowers heat stress in livestock (study below). The panels are not counted in the microgrid sizing. |

## The rules

- **Farm land**: open land today (ESA WorldCover 2021 grassland or cropland, 10 m), on 100 m PangeAI cells outside the
  landslide, wildfire and coastal flood zones (export_grid 57c7b1a4a9f46a7e; zone rules list_layers a453cb4bd9b84973),
  outside the 300 m coast belt and the village sites, within 3 km of the nearest village. Patches under 0.5 ha are dropped.
- **Upland**: farm land on cells at or above 20 m, the refuge line the plan uses for tsunami (tsunami_v1.md). Grass and
  crop land is open, so here the surface model is close to real ground (unlike the forested village sites).
- **Farm mound** (one per village): on the highest farm-land spot that leaves room for a full-size mound. Height is
  20 m minus the ground, kept between 5 m (the low end of the team's 5 to 10 m idea) and 15 m (Banglapedia: killas
  are "usually 10 to 15m high"). Top 100 m x 100 m where the land allows (Dialogue Earth describes large new killas of
  about 100 m x 100 m, about 4 m high, holding 300 to 400 livestock), never under 25 m (Banglapedia: tops of 9 to 25 m).
- Ground height at each mound is PangeAI read_sites at the point (a7fe0de554afd196, 44bf9cc4b1b72a4b).

## Results (own estimate from the PangeAI grid and WorldCover; mound points checked with PangeAI)

| Village | Farm land ha | of it cropland | grassland | upland (>= 20 m) | Ground at mound m | Mound height m | Mound top m above sea | Mound top | Km to the island edge (rough) |
|---|---|---|---|---|---|---|---|---|---|
| V01 | 74.4 | 29.8 | 44.6 | 29.8 | 32 | 5 | 37 | 100 m | 3.9 |
| V02 | 0.5 | 0.0 | 0.5 | 0.0 | 4 | 15 | 19 | 25 m (does not fit) | 0.7 |
| V03 | 12.3 | 8.2 | 4.2 | 0.0 | 1 | 15 | 16 | 81 m | 1.3 |
| V04 | 20.1 | 8.7 | 11.5 | 0.0 | 3 | 15 | 18 | 100 m | 0.7 |
| V05 | 72.9 | 59.1 | 13.8 | 1.2 | 12 | 8 | 20 | 100 m | 2.9 |
| V06 | 29.8 | 5.0 | 24.8 | 1.9 | 16 | 5 | 21 | 100 m | 1.6 |
| V07 | 6.1 | 1.9 | 4.2 | 0.1 | 3 | 15 | 18 | 60 m | 0.9 |
| V08 | 69.8 | 33.2 | 36.6 | 0.0 | 2 | 15 | 17 | 100 m | 2.6 |
| V09 | 37.2 | 26.0 | 11.2 | 0.0 | 11 | 9 | 20 | 100 m | 1.0 |
| **All** | **323.2** | **171.9** | **151.3** | **33.0** | | | | | |

PangeAI checks ([farm_site_check_v1.csv](farm_site_check_v1.csv)):
- All 9 mound points are outside the landslide, wildfire, coastal flood and river flood zones, on grassland or cropland,
  with liquefaction high or very high (read_sites a7fe0de554afd196, 44bf9cc4b1b72a4b).
- Simplified outlines of the farm land per village: river and coastal flood share 0 everywhere; landslide share 0 except
  0.13% of V05's outline; wildfire share 0 except 0.03% of V01's (edges of the simplified outline); mean ground 1.6 to
  15.7 m (read_sites 362f3d792cb2ee87, ab3e7284a75c8816).

What this means:
- **Mound tops reach 16 to 37 m.** Four reach the 20 m line (V01, V05, V06, V09) and three more come within 2 m of it
  (V02, V04, V07). V03 (16 m) and V08 (17 m) stay further below it, because their ground is only 1 to 2 m high and 15 m is the tallest killa height we found a source for.
- **Most farm land is low**: the mean ground of the outlines is 1.6 to 15.7 m. In the worst tsunami the plan considers
  (Heidarzadeh et al. 2025: 17.4 m highest on the modelled coast for Mw 9.0; under 250 m inland at Dapa) low fields near
  the coast could be flooded with salt water. That is why seed, seedlings and animals go on the mound top.
- **V02 has almost no open safe land** (0.5 ha), so its mound does not fit. V02 (13,559 residents) would farm with a
  neighbouring village or on cleared land inside its own site. Not solved in this version.
- Mound distances to the island edge are rough (100 m cells to the edge of the boundary grid).

## Crops and animals

Sources, read through automated page summaries on 2026-12-06:
- Department of Agriculture SAAD programme, Surigao del Norte (the province Siargao belongs to):
  "Major crops cultivated include rice, coconut, and various root crops"; other projects focus on "banana, abaca,
  vegetable, pineapple, and cacao production"; egg production is the most common SAAD project, and goat raising is
  listed in the province. General Luna (on Siargao) has a "Cacao + Banana Production Project" and Del Carmen (on Siargao)
  an "Egg + Vegetable Production and Marketing Project".
  <https://saad.da.gov.ph/phase-2/surigao-del-norte/>
- Root crops survive typhoons better than grain. After super-typhoon Ompong (2018, northern Luzon, 423 households
  surveyed) almost all rice farmers (97%) lost on average half their crop, while losses were 8% for sweet potato,
  15% for cassava, 12% for taro and 22% for yam. CGIAR news, 14 July 2021, on a study by Gatto, Naziri and others in
  the International Journal of Disaster Risk Reduction.
  <https://www.cgiar.org/news-events/news/roots-and-tubers-can-help-households-to-weather-storms>

So the fields grow what already grows here, weighted towards what survives a typhoon:
- **Low fields**: sweet potato, cassava, taro (gabi), banana, vegetables; cacao under the coconut and forest edge.
- **Coconut** stays where it stands (the replanting plan keeps cropland and adds coconut to the food forest).
- **Animals**: chickens for eggs and goats, the two kinds the DA programme supports in the province. They graze the
  grassland part of the farm land and go up the mound when the alarm sounds or a typhoon is forecast.
- **Not sized**: herd sizes, harvests and how much of the island's food this covers. We found no island-level farm
  census to size them from, so the plan claims none.

## The mound

- Earth, with one long gentle side for animals and carts and a steeper side to the sea (Banglapedia describes the same
  shape: a sloped side for cattle and old people, a straight face to the sea).
- On top: an open barn for the animals with a solar roof, a water tank, and raised beds for seed and seedlings.
- Shade from solar panels: in Faria et al. 2023, "Use of Solar Panels for Shade for Holstein Heifers",
  Animals 13(3):329, doi:10.3390/ani13030329, heifers used the shade more as sunlight rose, and in the shade their
  body surface temperature, skin temperature and breathing rate were lower than in the sun.
- The barn roof's solar output is not added to the plan's energy figures (solar_microgrid_v1.md): extra, not counted.
- Built on ground that PangeAI marks as high or very high liquefaction risk. A mound is a heavy, wide, low earthwork,
  not a frame, so it can settle and be topped up again. The barn stands on the same raft standard as the homes
  (quake_liquefaction_design_v1.md).

Other sources:
- Banglapedia, "Killa": <https://en.banglapedia.org/index.php/Killa>
- Dialogue Earth, "Noah's ark is made of earth in Bangladesh":
  <https://dialogue.earth/en/climate/noahs-ark-is-made-of-earth-in-bangladesh/>
- Faria et al. 2023: <https://pmc.ncbi.nlm.nih.gov/articles/PMC9913512>

## Open points

- V02 has no farm land and no full-size mound.
- The mounds and barns are not yet in the whole-plan PangeAI shapes ref (ea35cf00ccd78cbf). They hold no residents, so
  they do not change any hazard count.
- Mound earth volume, herd sizes and harvests are not worked out.
