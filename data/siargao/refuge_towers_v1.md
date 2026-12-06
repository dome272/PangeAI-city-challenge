# Tsunami refuge towers

Decided by Dominic on 2026-12-05: equip the risky spots with refuge towers. Background: [tsunami_v1.md](tsunami_v1.md).
Map: [siargao_master_plan_v4.png](../../docs/siargao_master_plan_v4.png).

## Rule

A 100 m village cell counts as tsunami-exposed if it is in an east-coast village (V04, V07, V09), or below 10 m surface
elevation, or within 1 km of the coast. Every exposed cell must be within 400 m (about a 5 minute walk) of a raised
shelter or a refuge tower. Underground shelters do not count, because they close during tsunami alerts.
Script: [analysis/refuge_towers.py](../../analysis/refuge_towers.py). Data: [refuge_towers_v1.json](refuge_towers_v1.json),
[.geojson](refuge_towers_v1.geojson).

## Result (own estimate, residents spread evenly inside each village)

- About 34,949 residents live on exposed cells. Before towers, about 11,600 of them were within 400 m
  of a raised shelter. With **29 towers**, about 34,357 are (98%).
- PangeAI check of all 29 tower points (read_sites 24ff3e29285eac03, 4926457496d7c83c, f62846deab503b73, bfbed2e446e06c34):
  every one is inside the boundary and outside the coastal flood, river flood, landslide and wildfire zones.
  Table: [shelter_hazard_check_v1.csv](shelter_hazard_check_v1.csv).
- **Day-use coast towers: 4 sited** (D01 Cloud 9, D02 General Luna, D03 Dapa, D04 Del Carmen).
  Town centres are the densest built-up 500 m window in the PangeAI grid (export_grid 57c7b1a4a9f46a7e, band built_surface).
  The Cloud 9 break position is from wannasurf.com (9 48.634 N, 126 10.102 E, marked approximate there); the tower sits
  0.16 km inland of it. PangeAI check (read_sites b9cda6697c1ddf39): all four are outside the coastal flood, river flood
  and landslide zones, but **inside the wildfire zone** (built-up land next to vegetation). The nearest ground outside
  every zone is 0.4 to 1.4 km away, which is too far to walk in a 10 minute warning, so the towers stay close to where
  visitors are. Nobody sleeps there. Towers are non-combustible with a cleared ring around them.

## Tower design (proposal)

- Open steel or concrete frame on deep piles, built to stand through the earthquake that comes first.
- Refuge deck at least 22 m above sea level and never less than 8 m above the ground (own design assumption, set above
  the 17.4 m worst case in the cited study). Deck height above ground per tower is in the table.
- Open ground level so water and debris pass through. Wide ramp plus stairs, usable by wheelchairs and at night.
- Deck space at least 1 m2 per person, the minimum in Japan's FDMA guidance for tsunami evacuation buildings (March 2013),
  as quoted on the [NOAA/NWS vertical evacuation guidance page](https://www.weather.gov/itic-car/vertical_evacucation_guidance).
  Roof with solar, light, siren, water and first aid.
- Everyday use: lookout, shaded meeting deck, water tank, market roof underneath.

## Towers

Surface elevation is the PangeAI value at the point. It includes trees, so real ground can be lower.

| Tower | Village | Lon, lat | Exposed residents within 400 m | Surface elevation m | Coast km | Deck above ground m |
|---|---|---|---|---|---|---|
| T01 | V07 | 126.10864, 9.91785 | 1,721 | 21 | 0.7 | 8 |
| T02 | V04 | 126.11044, 9.88102 | 2,004 | 17 | 0.9 | 8 |
| T03 | V02 | 125.97929, 9.8936 | 2,269 | 14 | 0.7 | 8 |
| T04 | V02 | 125.9721, 9.89 | 2,448 | 19 | 0.5 | 8 |
| T05 | V01 | 126.00354, 9.8891 | 1,381 | 10 | 1.2 | 12 |
| T06 | V02 | 125.9712, 9.88282 | 1,433 | 15 | 0.6 | 8 |
| T07 | V01 | 126.01522, 9.89719 | 1,261 | 6 | 2.5 | 16 |
| T08 | V09 | 126.08619, 9.87832 | 1,015 | 13 | 0.7 | 9 |
| T09 | V04 | 126.11134, 9.87024 | 1,408 | 21 | 0.6 | 8 |
| T10 | V06 | 126.01432, 9.88102 | 834 | 14 | 1.0 | 8 |
| T11 | V01 | 125.99905, 9.90438 | 1,081 | 8 | 0.9 | 14 |
| T12 | V01 | 126.06373, 9.93222 | 961 | 7 | 3.6 | 15 |
| T13 | V01 | 125.99725, 9.91156 | 780 | 20 | 0.5 | 8 |
| T14 | V04 | 126.11493, 9.88012 | 1,679 | 26 | 0.6 | 8 |
| T15 | V07 | 126.10954, 9.92324 | 837 | 21 | 0.5 | 8 |
| T16 | V02 | 125.98198, 9.88012 | 955 | 9 | 0.7 | 13 |
| T17 | V08 | 126.07541, 9.95468 | 708 | 14 | 2.6 | 8 |
| T18 | V01 | 126.00893, 9.8927 | 600 | 20 | 1.7 | 8 |
| T19 | V04 | 126.10595, 9.88282 | 975 | 16 | 0.9 | 8 |
| T20 | V02 | 125.98108, 9.89809 | 776 | 26 | 0.4 | 8 |
| T21 | V02 | 125.98018, 9.88731 | 1,075 | 5 | 1.4 | 17 |
| T22 | V08 | 126.07541, 9.94839 | 809 | 8 | 2.6 | 14 |
| T23 | V01 | 126.01881, 9.90348 | 300 | 10 | 3.0 | 12 |
| T24 | V02 | 125.9739, 9.89449 | 2,508 | 4 | 0.6 | 18 |
| T25 | V07 | 126.10864, 9.91605 | 1,488 | 23 | 0.6 | 8 |
| T26 | V09 | 126.09068, 9.87832 | 1,112 | 14 | 0.7 | 8 |
| T27 | V06 | 126.01702, 9.88012 | 542 | 10 | 1.2 | 12 |
| T28 | V07 | 126.11044, 9.90797 | 651 | 19 | 0.5 | 8 |
| T29 | V09 | 126.08619, 9.88192 | 628 | 8 | 0.9 | 14 |
| D01 | Cloud 9 (day use) | 126.16703, 9.81005 | visitors, not counted | 11 | 0.2 | 11 |
| D02 | General Luna (day use) | 126.15625, 9.7831 | visitors, not counted | 7 | 0.3 | 15 |
| D03 | Dapa (day use) | 126.05205, 9.75705 | visitors, not counted | 4 | 0.4 | 18 |
| D04 | Del Carmen (day use) | 125.9712, 9.87024 | visitors, not counted | 15 | 0.4 | 8 |

## Tower sizes

Script [analysis/size_towers.py](../../analysis/size_towers.py), data [refuge_tower_sizes_v1.json](refuge_tower_sizes_v1.json).
Each exposed resident goes to the nearest raised shelter deck or tower (own estimate, residents spread evenly, visitors not
counted). This differs from the "within 400 m" column above, which counts everyone near a tower even if another refuge is closer.

- 34,950 exposed residents: 26,924 go to the 29 towers, the rest to raised shelter decks.
- Towers hold 300 to 1,852 people each, so decks are 310 to 1,860 m2. The bigger ones need two or three stacked decks.
- All tower decks together: 27,090 m2.
- Mean walk 0.21 km, farthest 0.5 km, 98% within 400 m.
- The four day-use coast towers are not sized: there is no visitor count in the data.

| Tower | Residents assigned | Deck m2 | Farthest resident km |
|---|---|---|---|
| T01 | 977 | 980 | 0.36 |
| T02 | 1,300 | 1,310 | 0.36 |
| T03 | 1,792 | 1,800 | 0.36 |
| T04 | 1,852 | 1,860 | 0.4 |
| T05 | 1,442 | 1,450 | 0.5 |
| T06 | 1,613 | 1,620 | 0.42 |
| T07 | 1,261 | 1,270 | 0.36 |
| T08 | 726 | 730 | 0.41 |
| T09 | 1,246 | 1,250 | 0.36 |
| T10 | 626 | 630 | 0.42 |
| T11 | 1,141 | 1,150 | 0.41 |
| T12 | 901 | 910 | 0.4 |
| T13 | 781 | 790 | 0.36 |
| T14 | 1,192 | 1,200 | 0.36 |
| T15 | 698 | 700 | 0.36 |
| T16 | 717 | 720 | 0.36 |
| T17 | 708 | 710 | 0.36 |
| T18 | 601 | 610 | 0.36 |
| T19 | 759 | 760 | 0.36 |
| T20 | 597 | 600 | 0.28 |
| T21 | 896 | 900 | 0.36 |
| T22 | 607 | 610 | 0.4 |
| T23 | 300 | 310 | 0.3 |
| T24 | 1,493 | 1,500 | 0.36 |
| T25 | 791 | 800 | 0.36 |
| T26 | 629 | 630 | 0.36 |
| T27 | 375 | 380 | 0.31 |
| T28 | 419 | 420 | 0.4 |
| T29 | 484 | 490 | 0.31 |

## Warning
How people are told to move (sensors, trigger rules, sirens on the shelters and towers) is in [warning_system_v1.md](warning_system_v1.md).
