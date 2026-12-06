# Electric bancas and solar docks (v1)

Siargao lives off boats: the mainland link runs from Dapa port to Surigao City, and fishing and island-hopping run on
small petrol pump boats (bancas). In the redesign nobody sleeps on the coast, but the coast keeps working by day.
This note puts the boats on electricity and charges them from four solar docks at the day-use coast towns.

**Result:** 11 electric ferries and 220 electric bancas need about **6,554 kWh of charging a day**. Four dock canopies
with about **2,027 kWp** of solar and **6,554 kWh** of batteries supply it, separate from the village microgrids.
That is about 1.6% of the island's daily village demand (420.9 MWh, [solar_microgrid_v1.md](solar_microgrid_v1.md)).

The honest catch: an electric ferry of the size that exists in the Philippines today is about **twice as slow** as
today's crossing (about 4.1 h against 1.5 to 2 h), and it needs a battery about 3.4 times bigger than that boat's.
The plan keeps one fast fuel craft for medical and emergency runs.

The fleet, the docks and their sizes are our own design, not PangeAI outputs. PangeAI checked the four dock sites
(read_sites 910981f760523567). Re-run: `python3 analysis/size_bancas.py` (writes
[electric_bancas_v1.json](electric_bancas_v1.json) and [electric_bancas_v1.geojson](electric_bancas_v1.geojson)).

## The two boats
| | Mainland e-ferry | Village e-banca |
|---|---|---|
| Model it is based on | M/B Dalaray, UP Diliman | Banca hull with a 6 kW electric outboard (Torqeedo Cruise 6.0 class) |
| Seats | 40 | crew of a fishing banca |
| Motor | 2 x 50 kW | 6 kW, "comparable with a 9.9-hp petrol outboard" |
| Speed | 8 knots (14.8 km/h) | 11 km/h at half throttle |
| Energy per km | at most 3.56 kWh (160 kWh / "over 45 km") | 0.28 kWh (5 kWh / 18 km) |
| Daily run | Dapa to Surigao and back, 2 x 60.34 km | 30 km of motoring (design) |
| Energy per day | 2 x 215 kWh | 8.3 kWh |
| Battery | 540 kWh (215 kWh x 2 x 1.25 reserve) | 10 kWh (two 5 kWh packs, 17% spare) |

## The four docks
Each dock is a solar canopy over a floating pontoon on the existing pier line of its town, with a battery room.
Boats charge overnight from the battery, which the canopy fills by day.

| Dock | Role | E-bancas (berths) | E-ferries | Charging (kWh/day) | PVOUT (kWh/kWp/day) | Solar (kWp) | Canopy (m2) | Battery (kWh) |
|---|---|---|---|---|---|---|---|---|
| K01 Dapa port | mainland e-ferry terminal and fishing landing | 60 | 11 | 5,220 | 3.879 | 1,615 | 8,970 | 5,220 |
| K02 General Luna | fishing and island-hopping landing | 80 | 0 | 667 | 3.982 | 201 | 1,120 | 667 |
| K03 Cloud 9 | surf-boat landing at the boardwalk | 20 | 0 | 167 | 4.002 | 50 | 280 | 167 |
| K04 Del Carmen | fishing landing and mangrove tours | 60 | 0 | 500 | 3.726 | 161 | 890 | 500 |
| **All** | | **220** | **11** | **6,554** | | **2,027** | **11,260** | **6,554** |

Solar = charging x 1.2 / PVOUT, canopy = solar / 0.18 kWp per m2, battery = one day of charging: the same rules as the
village microgrids. The Dapa canopy (about 0.9 ha) covers the pier, the pontoon and the terminal roof.

## What PangeAI says about the dock sites (read_sites 910981f760523567)
| Dock | Elevation | Land cover | Coastal flood zone | Wildfire zone | Liquefaction | Protected area |
|---|---|---|---|---|---|---|
| K01 Dapa port | 4 m | built-up | outside | inside (WUI) | in zone | inside (0 km) |
| K02 General Luna | 7 m | built-up | outside | inside (WUI) | no data | inside (0 km) |
| K03 Cloud 9 | 15 m | water | inside | outside | in zone | inside (0 km) |
| K04 Del Carmen | 15 m | built-up | outside | inside (WUI) | in zone | inside (0 km) |

The dock points are the approximate town points of the master plan (master_plan_v4.geojson); the exact pier spots are
still to be confirmed. What this means for the design:
- **Protected area at all four.** The docks reuse existing pier lines: floating pontoons on piles, no dredging,
  no sea wall, no mangrove cut. Dock lights are shielded and low, in line with the dark-sky coast.
- **Wildfire zone at three.** Canopies and battery rooms are steel and aluminium, like the day-use refuge towers.
- **Quake and liquefaction.** Pier and canopy piles go down to firm ground with seismic bearings
  ([quake_liquefaction_design_v1.md](quake_liquefaction_design_v1.md)). A floating pontoon rides out shaking better
  than a fixed deck.
- **Tsunami and typhoon.** The battery room stands on piles with its floor above 11.6 m, the Mw 8.5 wave height in
  [tsunami_v1.md](tsunami_v1.md). On a typhoon warning the e-bancas are lifted out onto racks inland of the pier, and
  the ferries leave for sheltered water or the mainland, as fuel boats do today. Nobody stays at a dock: people go to
  the day-use refuge tower or inland.

## Where each outside number comes from
Read through an automated page reader on 2026-12-06; a person should open each source once.
| Figure | Source | Exact wording read |
|---|---|---|
| 160 kWh, 2 x 50 kW, 40 passengers, over 45 km, 8 knots | [UP Diliman, M/B Dalaray](https://upd.edu.ph/m-b-dalaray-to-set-sail/) | "runs on a 160-kilowatt-hour lithium-ion battery"; "equipped with two 50-kilowatt electric motors"; "can carry up to 40 passengers"; "that can carry it over 45 kilometers"; "a cruising speed of 8 knots" |
| Dapa to Surigao 60.34 km; 1 h 30 to 2 h | [Ferryscanner](https://www.ferryscanner.com/en/ferry-routes/ferry-dapa-port-siargao-island-surigao-city-port-mindanao-island) | "60.34km / 32.56nm"; "1h 30m - 2h 0m" |
| 11 departures a day | [12Go](https://12go.asia/travel/Dapa/Surigao_City_Ferry_Terminal) | "Ferries depart from Dapa to Surigao 11 times a day." |
| 6 kW outboard like a 9.9 hp petrol one; 5 kWh battery; 18 km at 11 km/h | [Torqeedo Cruise 6.0 RS](https://www.torqeedo.com/products/outboards/cruise/cruise-6.0-rs--48v-/1324-00.html) | "6,000 W input power, in terms of propulsion is comparable with a 9.9-hp petrol outboard"; range table, half throttle: 11 km/h, 18 km, on the maker's test boat |
| Fishers usually spend 6 to 8 hours at sea | [Manila Bulletin, 3 Feb 2026](https://mb.com.ph/2026/02/03/successive-fuel-hikes-slash-fishing-hours-threaten-livelihood-of-small-fishers-fisherfolk-group) | "From the usual six to eight hours at sea" |
| Island-hopping relies on fishers' boats | [Inquirer](https://newsinfo.inquirer.net/?p=1753741) | "We are trying to invite fisherfolks to offer their boats." |

## Design choices (ours) and limits
- **One e-ferry per departure that runs today** (11), each doing one round trip a day and charging only at Dapa, so
  nothing has to be built in Surigao City. That gives 440 seats a day in each direction. How many seats today's boats
  carry was not found, so we do not claim the same capacity.
- **Energy per km is an upper bound.** Dalaray goes "over" 45 km on 160 kWh. A 540 kWh battery adds weight, which costs
  energy, so the real figure needs a naval architect. The sizing is a planning estimate.
- **220 banca berths is a design number, not a count of today's boats.** We did not find Siargao's registered boat
  numbers (BFAR BoatR) online. Berths should be set with the fisherfolk associations.
- **30 km of motoring a day** is our assumption for a fishing day; the outboard's range figure comes from the maker's
  own test boat, and a banca hull with outriggers will differ.
- **Fuel saved is not quantified.** We found no sourced figure for how much petrol a Siargao banca burns a day.
- Typhoon: PangeAI has no typhoon layer, so the haul-out rule is design, not a scored number.
