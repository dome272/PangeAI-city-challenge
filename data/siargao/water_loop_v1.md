# Rain-to-tap water loop (v1)

Every village drinks its own rain. Roofs feed one large cistern under each village hub. Used water runs downhill to a
constructed wetland next to the village, which cleans it and doubles as a park. Nothing depends on a river, a well field
or a pipe from outside, so the taps keep running after a typhoon.

**Why this matters on Siargao.** After Typhoon Odette in December 2021, DOH Caraga counted 9 deaths from diarrhoea and
895 cases in Dinagat and Siargao, with water supply still irregular more than three weeks after the storm
([GMA News, 10 January 2022](https://www.gmanetwork.com/news/topstories/regions/817588/nine-dead-hundreds-ill-with-diarrhea-in-dinagat-siargao-after-odette-doh-caraga/story)).
The new villages should not need outside water at all in the weeks after a storm.

Files: [water_loop_v1.json](water_loop_v1.json) (all numbers), [water_loop_v1.geojson](water_loop_v1.geojson) (9 wetlands W-V01 to W-V09 and
9 hub cisterns C-V01 to C-V09), [water_loop_check_v1.csv](water_loop_check_v1.csv) (PangeAI check of every wetland),
[analysis/water_loop.py](../../analysis/water_loop.py) (sizing, siting and the daily water balance).

## How the loop works

1. **Roof.** Light metal roofs on every home (the house standard in [quake_liquefaction_design_v1.md](quake_liquefaction_design_v1.md))
   drain through first-flush diverters into buried village mains.
2. **Hub cistern.** One cistern under each hub square, on the same stone-column and deep-pile ground improvement as
   the other hub buildings, with flexible joints on every pipe. Kept at least partly full, so liquefied soil cannot float it.
3. **Tap.** Filtered and disinfected at the hub; solar pumps from the village microgrid fill a small header tank, with a
   hand pump as backup.
4. **Wetland.** About 80% of what is used returns as wastewater ([UN-Habitat 2008](https://unhabitat.org/sites/default/files/download-manager-files/Constructed%20Wetlands%20Manual.pdf), worked example) and runs by gravity to a
   planted horizontal-flow wetland below the village. The banks get paths, shade trees and benches: it is the village park.
5. **Reuse.** Cleaned water irrigates gardens and the replanted belt, and soaks back into the ground.

## Inputs

| Input | Value | Source |
|---|---|---|
| Rainfall | 3,757.3 mm a year; driest month May 120.0 mm; driest three months May to July | PAGASA climatological normals 1991-2020, [Surigao station](https://pubfiles.pagasa.dost.gov.ph/pagasaweb/files/cad/CLIMATOLOGICAL%20NORMALS%20%281991-2020%29/SURIGAO.pdf) (about 60 km west of Siargao). PangeAI has no rainfall layer (list_layers 6b6488e9ac30e65e) |
| Drought | three months more than 60% below average | [PAGASA climate advisories](https://www.pagasa.dost.gov.ph/climate/climate-advisories) |
| Roof area | each village's planned building footprint (1,674,311 m2 in all) | villages_v1.geojson, PangeAI shapes ref c62915ad2b5f9ced |
| Runoff coefficient | 0.8 (corrugated metal sheet: 0.7 to 0.9) | [Biswas & Mandal 2014, Table 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC4897113/) |
| Normal supply | 50 L per person a day (WHO "intermediate access") | [WHO 2020](https://www.who.int/docs/default-source/wash-documents/wash/infographic-domestic-water-quantity.pdf) |
| Rationed supply | 20 L (WHO "basic access"), then 15 L (Sphere minimum) | WHO 2020; [Sphere standard 1](https://sphereprototype.conted.ox.ac.uk/standards/watersupply/accessAndWaterQuantity.html) |
| Wetland area | 2 m2 per person, the top of the 1 to 2 m2 range for horizontal-flow wetlands | [UN-Habitat 2008](https://unhabitat.org/sites/default/files/download-manager-files/Constructed%20Wetlands%20Manual.pdf), section 5.3.2 |

Own rules: each cistern holds 30 days of full supply with no rain at all; below half full the taps drop to 20 L, below
10% to 15 L; the cistern covers 70% of the hub square. Source checks: [source_checks.md](source_checks.md).

## Sizing per village

| Village | Residents | Roof m2 | Rain caught (m3/yr) | Per person (L/day, year avg) | Driest month (L/day) | Cistern (m3) | Cistern depth (m) | Wetland (m2) | Wetland vs village (m) |
|---|---|---|---|---|---|---|---|---|---|
| V01 | 62,345 | 964,825 | 2,900,110 | 127.4 | 47.9 | 93,518 | 4.7 | 125,050 | 4.4 vs 17.0 |
| V02 | 13,559 | 209,848 | 630,770 | 127.5 | 47.9 | 20,338 | 2.4 | 26,582 | 5.9 vs 11.9 |
| V03 | 7,321 | 113,319 | 340,619 | 127.5 | 47.9 | 10,982 | 1.3 | 14,530 | 3.3 vs 19.0 |
| V04 | 6,448 | 99,803 | 299,992 | 127.5 | 47.9 | 9,672 | 1.1 | 12,673 | 4.5 vs 19.5 |
| V05 | 5,049 | 78,156 | 234,924 | 127.5 | 47.9 | 7,574 | 0.9 | 9,808 | 17.9 vs 36.7 |
| V06 | 3,670 | 56,801 | 170,735 | 127.5 | 47.9 | 5,505 | 0.7 | 7,106 | 4.4 vs 13.3 |
| V07 | 4,094 | 63,373 | 190,489 | 127.5 | 47.9 | 6,141 | 0.7 | 7,936 | 19.3 vs 22.1 |
| V08 | 3,085 | 47,760 | 143,559 | 127.5 | 47.9 | 4,628 | 0.5 | 5,869 | 5.2 vs 10.4 |
| V09 | 2,612 | 40,426 | 121,514 | 127.5 | 47.9 | 3,918 | 0.5 | 5,174 | 8.3 vs 14.9 |
| All | 108,183 | 1,674,311 | 5,032,712 | 127.5 | | 162,276 | | 214,728 | |

"Wetland vs village" compares the wetland's mean height with the village's median height on the PangeAI 100 m grid
(export_grid 57c7b1a4a9f46a7e), so wastewater can flow there by gravity. Every village has the same roof area per person,
so the per-person columns are the same everywhere.

## Does the water last? (daily balance, two years, second year reported)

All nine villages give the same result to within 2 points, because roof area per person is the same everywhere.
The lowest levels below are the range over the villages.

| Case | Lowest cistern level | Days at 50 L | Days at 20 L | Days at 15 L | Days empty |
|---|---|---|---|---|---|
| Normal year | 96% | 365 | 0 | 0 | 0 |
| PAGASA drought: May to July at 40% of normal | 48% | 308 | 57 | 0 | 0 |
| 30 days with no usable rain from 1 May (e.g. gutters wrecked by a typhoon) | 28 to 30% | 342 to 343 | 22 to 23 | 0 | 0 |
| Both: the drought starts with 30 days of nothing | 28 to 30% | 289 | 76 | 0 | 0 |

**Result:** roofs catch about 127 L per person a day over the year, two and a half times the 50 L design supply, and the
162,276 m3 of hub cisterns carry every village through a PAGASA-defined drought and a month with no usable rain without
ever dropping below the WHO basic 20 L a day.

## Wetland sites (PangeAI check)

Siting rule (own): 100 m grid cells outside every village and outside the 300 m coast belt, outside the landslide, wildfire
and coastal flood zones, slope under 8 degrees, within 800 m of the village, never on mangrove, open water or natural
wetland. Cells below the village's median height come first, then open land, then the lowest.

read_sites 3f26c33667c17730 and 4afd90a7ba5e82e9 ([water_loop_check_v1.csv](water_loop_check_v1.csv)): all 9 wetlands are inside the boundary and have
zone share 0 for landslide, wildfire, coastal flood and river flood. Like everything on the island they are in the
liquefaction zone; an open planted basin has little to lose there and can be re-graded after a quake.
A first siting (read_sites dca1ea9d07a876af) put the V02 wetland on mangroves; the rule was changed and that site dropped.

**Honest cost:** the wetlands take 21.5 ha, of which about 12.7 ha is tree cover today and 8.7 ha grassland, cropland or
old built-up land (land cover from the same read_sites, ESA WorldCover 2021). That is under 3% of the 447 ha the
[replanting plan](replanting_plan.md) gives back, and the wetland banks are planted.

![Village 03, its cistern and wetland park in the twin](../../docs/twin/water_loop.jpg)

## Limits

- Rainfall is from Surigao on the mainland, about 60 km away; Siargao's own rainfall can differ. Monthly normals spread
  evenly over each month hide dry weeks inside a month; the 30-day no-rain case is there to cover that.
- PAGASA's drought threshold is "more than 60% below"; a deeper drought than 40% of normal is possible.
- The cistern volume is own sizing; structural design for liquefaction is not done.
- Wetland area uses a rule of thumb from the UN-Habitat manual, not a design for Siargao's wastewater strength.
