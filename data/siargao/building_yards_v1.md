# Building yards v1: a bamboo nursery and timber workshop for every village

Team idea (2026-12-06): every village gets a nursery and workshop for the bamboo and coconut timber that the plan's
light, quake-robust homes use ([quake_liquefaction_design_v1.md](quake_liquefaction_design_v1.md): "timber, engineered
bamboo or light steel frame"). This note sites the yards and the bamboo groves, checks them with PangeAI, and works
out how much of the island's building wood they can supply.

Script [analysis/building_yards_v1.py](../../analysis/building_yards_v1.py), results
[building_yards_v1.json](building_yards_v1.json) and [building_yards_v1.geojson](building_yards_v1.geojson), PangeAI
checks [building_yard_check_v1.csv](building_yard_check_v1.csv).

## Short answer

- **One workshop yard per village, nine in all**, each a 70 m x 50 m clearing inside the village site next to its hub.
  PangeAI: all nine are outside the landslide, wildfire, coastal flood and river flood zones (read_sites
  a8338f3cdb586e73, 3ad2d3339f584bdf). Liquefaction is high or very high at every yard, as everywhere in the villages.
- **Bamboo groves, stage 1: 34.6 ha** on land the plan already gives back to nature: old settlement land outside the
  villages ([replanting_plan.md](replanting_plan.md) step 3 already names "bamboo for building" as one of the things to
  plant there). No forest is cleared for groves.
- **Stage 2, kept as an option (decided 2026-12-06), not in the plan: 155.9 ha more** on grassland near the villages that the farms do not use.
  93% of it is in PangeAI's wildfire zone, so it needs a firebreak plan before anyone says yes.
- **The honest limit.** At the yields we found sources for, stage 1 grows the bamboo for about **118 homes a year**,
  stage 1 and 2 together about **655 a year**. The plan has 25,000 homes. Local groves cannot supply the first
  rebuild; that bamboo is bought in (Base Bahay alone runs supply facilities in Nasugbu, Davao, Bukidnon and
  Maguindanao, see sources). What the yards do is give every village the place and the skills to treat, cut, repair
  and rebuild, and a growing local supply for repairs, extensions and the next typhoon.
- **Coconut wood is salvage only**: palms felled by typhoons and senile palms (60 years and older). No healthy palm is
  cut. One small chainsaw-and-table-saw kit per yard handles 15 palms a day (FAO), about 1,125 m³ of lumber a year per
  yard if it saws 250 days. How many palms the island can spare is not known: we found no coconut count for Siargao.

## What is in a yard

Laid out on one 0.35 ha clearing (layout is illustration):
1. **Nursery beds** for bamboo seedlings and offsets. Stage 1 needs about 7,070 clumps in total, stage 2 about 31,790
   more (204 clumps per ha, ACIAR).
2. **Borate soaking tanks.** Untreated bamboo lasts 1 to 5 years; chemical treatment adds 15 to 25 years (UN-Habitat).
   The plan uses boron salts (boric acid, as in the Bundi et al. CBF case study), not the copper-chrome-arsenate soak in
   FAO's coconut package, to keep arsenic and chromium out of the village.
3. **Drying sheds**, open-sided and roofed, for culms and boards.
4. **Saw shed** with one chainsaw-and-table-saw kit for coconut logs (FAO: 1,500 board feet from 15 trees a day).
5. **Store and training room.** The yard is where residents learn to build and repair the house standard.

Possible link, not counted: the sand heat stores at the hubs (sand battery thread) make heat for crop drying; the same
heat could kiln-dry boards. No numbers are claimed for it here.

## The rules

- **Workshop yard**: 70 m x 50 m inside the village site, so it stays outside the zones the villages were sited to
  avoid. Placed on the nearest spot to the hub that keeps 8 m clear of every drawn home, lane, path, shelter and tower
  in the twin's illustrative village layout (twin/data/villages.json). Each yard clears about 0.35 ha of the forest the
  village keeps (3.15 ha in all, under 0.1% of village land). Its sheds add building footprint inside the liquefaction
  and heat zones, like every other village building; that footprint is not sized yet.
- **Grove stage 1**: the plan's inland replant land (old built-up and bare land outside the villages, the "replanted
  forest" class of twin/data/cover_plan.png), within 3 km of a village, on 100 m PangeAI cells inside the city boundary
  and outside the landslide zone (so culms can be cut and carried safely) and the coastal flood zone (bamboo is not a
  salt-water plant) (export_grid 57c7b1a4a9f46a7e, zone rules list_layers a453cb4bd9b84973). Groves also stay out of the
  water loop's wetland parks (water_loop_v1.geojson). Each pixel goes to its nearest village; patches under 0.2 ha
  are dropped.
- **Grove stage 2 (option)**: grassland today (ESA WorldCover 2021) under the same rules, also outside the 300 m coast
  belt and outside the farm land of farms_v1.
- **Homes a year**: grove ha / 0.29 ha, because Bundi et al. 2024 found 0.29 ha supplies the bamboo for one CBF
  building a year. *Our assumption*: one home of the plan's standard needs as much bamboo as one of their CBF
  buildings (4,037 kg of culms). Our homes are larger than one CBF unit but also use a concrete raft and steel ties, so
  this is a rough equivalence, not a bill of materials.

## Results (own estimate from the PangeAI grid and WorldCover)

| Village | Homes in plan | Stage 1 grove ha | of it in wildfire zone | Clumps to plant | Culms a year (low to high) | Homes a year | Stage 2 option ha | Homes a year with stage 2 | Yard to hub m |
|---|---|---|---|---|---|---|---|---|---|
| V01 | 14,407 | 8.8 | 7.6 | 1,800 | 3,780 to 7,180 | 30 | 73.5 | +253 | 145 |
| V02 | 3,133 | 10.2 | 9.5 | 2,080 | 4,380 to 8,320 | 35 | 2.0 | +7 | 122 |
| V03 | 1,692 | 0.6 | 0.6 | 120 | 260 to 490 | 2 | 5.8 | +20 | 122 |
| V04 | 1,490 | 2.1 | 1.7 | 430 | 900 to 1,710 | 7 | 2.1 | +7 | 142 |
| V05 | 1,167 | 1.8 | 1.8 | 370 | 770 to 1,470 | 6 | 0.5 | +2 | 112 |
| V06 | 848 | 6.4 | 6.4 | 1,310 | 2,750 to 5,220 | 22 | 50.7 | +175 | 102 |
| V07 | 946 | 2.9 | 1.9 | 590 | 1,240 to 2,370 | 10 | 0.8 | +3 | 522 |
| V08 | 713 | 0.5 | 0.5 | 100 | 210 to 410 | 2 | 3.6 | +12 | 102 |
| V09 | 604 | 1.3 | 1.3 | 270 | 560 to 1,060 | 4 | 16.9 | +58 | 122 |
| **All** | **25,000** | **34.6** | **31.3** | **7,070** | **14,850 to 28,230** | **118** | **155.9** | **+537** | |

Culms a year: low = 429 harvestable culms per ha (Bundi et al. 2024), high = 204 clumps x 4 culms per clump (ACIAR,
B. blumeana). First harvest 4 years after planting (ACIAR). Homes a year rounds the Bundi land figure. Coconut, per
yard: 15 palms a day x 250 days = 3,750 palms, x 0.30 m³ = 1,125 m³ of lumber a year (FAO; the 250 days are ours);
nine yards together 33,750 palms and 10,125 m³ a year if the palms exist.

What it means:
- **Bamboo is a long game.** Even with stage 2, local groves supply under 3% of the homes a year. Over decades that is
  enough to keep the house stock repaired and to rebuild after a typhoon without waiting for shipments.
- **After a typhoon, coconut wood is the fast supply.** Typhoon Odette (December 2021) felled 5.7 million coconut trees
  in Caraga, the region Siargao is in (Rappler, from the Department of Agriculture), and the government planned to use
  the fallen trees to rebuild homes (Manila Bulletin). Each yard turns fallen palms into boards on the spot.
- **Most grove land sits in the wildfire zone** (31.3 of 34.6 ha in stage 1). PangeAI's wildfire zone is fixed (WUI
  2020 plus 2017-24 burns) and groves hold no residents or buildings, so the scored counts do not change. Groves still
  need cut firebreaks and cleared litter, and that is the main reason stage 2 is only an option.

## PangeAI checks ([building_yard_check_v1.csv](building_yard_check_v1.csv))

- Saved for judges: save_shapes 0fe431ef053db2c1, **ref 8128eb03bd78e034** (9 yards, 9 stage-1 grove outlines G1-*,
  9 stage-2 option outlines G2-*, simplified, residents 0 and built_m2 0). The full outlines are in
  building_yards_v1.geojson. The saved outlines were drawn before groves were kept out of the water loop's wetland
  parks; that trim later removed about 0.3 ha (0.1 ha of G2-V06, 0.2 ha of G1-V07), so the saved outlines are slightly
  larger than the figures above.
- Yards (read_sites a8338f3cdb586e73, 3ad2d3339f584bdf): zone share 0 for landslide, wildfire, coastal and river flood
  at all nine; tree cover 100%; mean ground 13 to 29 m; mean slope 1.6 to 6.3 degrees.
- Stage 1 outlines (read_sites ebe3096407465c13, 97d4e8e650203193): landslide and river flood share 0 everywhere;
  coastal flood 0 except the simplified outline edges of G1-V02 (4%) and G1-V04 (2%); 49 to 92% built-up today, which
  confirms they are old settlement land; wildfire zone 60 to 100%.
- Stage 2 outlines (read_sites 97d4e8e650203193, 51e2652ed4a1a81b): landslide, coastal and river flood share 0;
  grassland 39 to 84%; wildfire zone 50 to 100%.
- A first draft let groves run into the coastal flood zone (draft ref 5af8f106fb799cfa, read_sites 1d57db00f10b5da1:
  up to 36% of an outline). That is why the rule now keeps groves out of it.

## Sources (read through automated summaries; quotes checked on the page where noted)

- Bundi, Lopez, Habert, Zea Escamilla 2024, "Bridging Housing and Climate Needs: Bamboo Construction in the
  Philippines", Sustainability 16(2), 498, https://doi.org/10.3390/su16020498. Case study of 30 duplex houses in cement
  bamboo frame (CBF) technology by BASE Bahay; B. blumeana (kawayan tinik); "a total of 4037 kg of culms"; "0.29
  hectares ... to supply bamboo for one building"; 429 harvestable culms per ha; boric acid treatment; rotation about 4
  years.
- Malab et al. 2009, in Midmore (ed.), Silvicultural management of bamboo in the Philippines and Australia, ACIAR
  Proceedings 129, pp. 24-35,
  https://www.aciar.gov.au/sites/default/files/legacy/node/10532/pr129_pdf_58021.pdf. B. blumeana "planted at 204
  clumps/ha" (p. 27), four culms harvested per clump (p. 26), "can be harvested 4 years after planting" (p. 26);
  Virtucio in the same volume: supply of "c. 800 culms/ha" (p. 18).
- FAO, coconut wood document W7731E: ch. 2 Resource inventory, https://www.fao.org/4/w7731e/w7731e03.htm ("sawn lumber
  recovery of 0.30 cubic meter per tree"; senile palms "60 years old and over", about 30%); Annex 3,
  https://www.fao.org/4/w7731e/w7731e09.htm (chainsaw-table saw kit, 15 trees and 1,500 board feet a day; CCA soak,
  which we do not use).
- Rappler, December 2021, "Odette damages 10 million coconut trees", https://rappler.com/?p=1539206 ("a majority (5.7
  million) were in Region 13 (Caraga)").
- Manila Bulletin, 11 January 2022, "Govt to use fallen coconut trees to rebuild Odette-wrecked homes",
  https://mb.com.ph/2022/1/11/govt-to-use-fallen-coconut-trees-to-rebuild-odette-wrecked-homes.
- Manila Bulletin, 10 December 2022, on CBF houses,
  https://mb.com.ph/2022/12/10/cement-bamboo-frame-technology-promises-to-be-a-sturdy-and-low-cost-answer-to-weather-proof-housing
  (BASE Bahay "has already constructed over 1000 houses"; the article reports they "resist a wind speed of 240 kmph,
  and an earthquake magnitude of 6.5 and above": a reported claim, not a tested rating we checked).
- ABS-CBN, 19 June 2024, https://abs-cbn.com/lifestyle/2024/6/19/how-bamboo-reshapes-the-concept-of-resilient-housing-2153
  (BASE supply facilities in Nasugbu, Davao, Bukidnon and Maguindanao).
- UN-Habitat, Bamboo notes (from "Going Green", 2012),
  https://unhabitat.org/sites/default/files/download-manager-files/BambooNotes.pdf (untreated bamboo "may last for 1-5
  years"; treatment adds "15-25 years").

## Not solved in this version

- Island coconut stock: no count for Siargao found (PSA gives 18.3 million trees for all of Caraga in 2002).
- Shed footprints and their built m² are not added to the plan's buildings table.
- Stage 2 stays an option (decided 2026-12-06); it would need a firebreak plan before it is ever built.
- Bamboo carbon is not counted, and the replanting plan's carbon figures still assume forest on stage 1 land.
