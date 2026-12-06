# Getting around: bike paths, free e-bikes and charging (v1)

Own design. No PangeAI tool sizes transport, so nothing here is a PangeAI output except the hazard check of each
station, which reads the PangeAI grid (`export_grid 57c7b1a4a9f46a7e`). Lengths and ride distances are our own
measurements on the road lines the twin already uses (Overture Maps 2026-11-18.0, the release PangeAI
`export_features a3e37f561ab2d820` serves). Everything is built by
[`analysis/twin/s08_mobility.py`](../../analysis/twin/s08_mobility.py), which writes
[mobility_v1.json](mobility_v1.json) (numbers) and [mobility_v1.geojson](mobility_v1.geojson) (stations, village bike
lanes, bike path lines). The twin shows it under the map layer **Bike paths, e-bikes, charging**.

| ![Bike path lifted with the road on a canopy viaduct](../../docs/twin/bike_viaduct.jpg) | ![Mobility station at the Village 01 hub](../../docs/twin/bike_station.jpg) |
|---|---|
| Bike path lifted with the road over the landslide zone | Mobility station at the Village 01 hub (bikes and chargers drawn as an illustration) |

## The idea

Everyone moves inland to nine villages, and the coast becomes day-use only. That puts daily trips between villages, to
the airport and down to the beach. The plan makes the bike the easy way to do those trips, and runs every vehicle on
the island's own solar power.

1. **A bike path beside every plan road.** A two-way path, separated from the road by a verge, runs along the whole
   plan network, so every village is joined to every other village and to the airport. Where the road is lifted onto a
   canopy viaduct over the landslide zone, the bike path is lifted with it on its own deck with a parapet.
2. **Bike lanes inside every village.** A bike lane runs along the village lanes from the hub to every shelter and
   refuge tower, and out to the plan road. The same lanes are the walking routes to the refuges, so they are kept
   clear.
3. **Free e-bikes and charging at mobility stations.** Each station has free e-bikes under a solar canopy, chargers for
   e-bikes and e-scooters, and (at the bigger stations) car chargers. They draw on the village microgrid of rooftop
   solar and batteries ([solar_microgrid_v1.md](solar_microgrid_v1.md)).

## Rules

| Rule | Value |
|---|---|
| Bike path | Beside every road of the plan network (roads to keep, cross-island road, local upgrades, new links) |
| Lifted bike path | Wherever the road beside it is lifted (the landslide rule of the road network) |
| Village bike lane | Shortest way along the drawn lanes from the hub to each shelter, each refuge tower and the plan road |
| Full station (e-bikes, e-bike, e-scooter and car chargers) | At every village hub, at the airport, and at each of the four day-use places on the coast |
| Small station (e-bikes, e-bike and e-scooter chargers) | Where a village's bike lane meets the plan road, if the hub is more than 300 m from the road and the spot is outside the landslide and wildfire zones |
| Coast stations | Day use only, like the coast itself. Bikes and chargers are taken up to the villages before a storm warning |

## Measured

| What | Value | Source |
|---|---|---|
| Bike path along the plan roads | 185.1 km | own measurement on the twin's road lines |
| of which lifted with the road onto viaducts | 85.3 km | own measurement |
| Bike lanes inside the villages | 48.7 km | measured on the twin's drawn village layout (the layout is an illustration) |
| Straight links from the lanes to the hub square and to the road | 2.2 km | as above |
| Stations | 17: 9 at village hubs, 3 where a village lane meets the road, 1 at the airport, 4 at the day-use coast | rules above |

The road lines split into 18 connected pieces: one of 180.7 km that reaches every village and the airport, and 17 short
pieces (2.6 km and less) that do not join it within 12 m. All village and station routing uses the big piece.

Ride from each village hub along the bike paths. The part inside the village is counted as the straight line from the
hub to its road point, so these rides are slightly short.

| Village | Hub to the plan road | Nearest village by bike | To the island hub (Village 01) |
|---|---|---|---|
| Village 01 | 1,231 m | Village 06, 6.7 km | (is the island hub) |
| Village 02 | 513 m | Village 06, 9.3 km | 14.0 km |
| Village 03 | 1,171 m | Village 07, 2.7 km | 30.5 km |
| Village 04 | 67 m | Village 09, 4.1 km | 32.5 km |
| Village 05 | 641 m | Village 01, 14.1 km | 14.1 km |
| Village 06 | 560 m | Village 01, 6.7 km | 6.7 km |
| Village 07 | 148 m | Village 03, 2.7 km | 28.0 km |
| Village 08 | 234 m | Village 01, 8.4 km | 8.4 km |
| Village 09 | 252 m | Village 04, 4.1 km | 36.4 km |

Honest reading: the four eastern villages (03, 04, 07, 09) sit close to each other but 28 to 36 km from the island hub
by road, because today's road network goes round the hills. Daily trips within that group and to the western cluster
(01, 06, 08) are short e-bike rides; a trip from the east to the hospital in Village 01 is long and still needs a bus or
a car. We have not sized a bus service.

## Hazard check of the stations

Read from the PangeAI grid (`export_grid 57c7b1a4a9f46a7e`) at each station point; the file lists every value.

| Stations | Zones they stand in |
|---|---|
| 9 hub stations and 3 road stations | Earthquake, and liquefaction where the map has data (like every village). Outside coastal flood, landslide and wildfire |
| Airport and the 4 day-use coast stations | Wildfire (built-up land next to vegetation), earthquake, liquefaction where mapped. Outside landslide and coastal flood |

In the twin, a hub station is drawn at the first free spot round the edge of the hub square, so it can stand up to
about 140 m from the point in the file (Village 04). A road, airport or coast station is drawn 17 m beside its point,
clear of the bike path.

## Not decided yet

- How many e-bikes and chargers each station needs, and how much power charging takes from the microgrid. The twin
  draws 8 e-bikes, 4 small chargers and, at full stations, 2 car chargers per station as an illustration only.
- Who runs and pays for the free e-bikes.
- A bus or shuttle for long trips, such as from the eastern villages to the island hub.
