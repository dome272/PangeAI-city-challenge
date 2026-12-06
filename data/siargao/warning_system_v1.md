# Early warning system v1

Design by Dominic (document "Siargao early warning system", 2026-12-06), worked into the plan here and checked against
its sources. **Nothing in this note is a PangeAI output.** Each line is marked as an outside source or as own design.
Outside sources were read through an automated page reader on 2026-12-06 (quote level, see the last section).

Villages are named by their plan ids, V01 to V09.

## Why the island needs its own alarm

The fastest threat sets the design. PHIVOLCS said in July 2025 that people on the Pacific coast would have only 2 to 15
minutes to get away from a tsunami after a magnitude 8.7 Philippine Trench earthquake (GMA News, 30 Jul 2025). The
modelling study used in [tsunami_v1.md](tsunami_v1.md) gives about 10 minutes. A national bulletin cannot be counted on
inside that window, so the island sounds its own tsunami alarm from its own sensors. The system also has to survive a
typhoon: Odette made landfall on Siargao on 16 Dec 2021 under Signal No. 4 (ABS-CBN), and PAGASA describes Signal 4
as "near total loss of power supply and telecommunications".

## Hazards, lead times and where people go

| Hazard | First warning from | Lead time | People go to |
|---|---|---|---|
| Trench earthquake | Own seismic stations on the east side | 0 to about 10 s (own estimate) | Drop, cover, hold. Grid trips to island mode, shelter doors unlock |
| Local tsunami (Philippine Trench) | Own shaking trigger, then own tide gauges, then PHIVOLCS | 2 to 15 min (PHIVOLCS via GMA) | Up: refuge towers, refuge decks of raised shelters, high ground. Never underground |
| Distant tsunami (Pacific) | PHIVOLCS tsunami information | Hours | Same, calmer pace |
| Typhoon wind | PAGASA wind signals | 36 h (Signal 1) to 12 h (Signals 4 and 5) | Storm mode: underground and raised shelters |
| Storm surge | PAGASA surge warnings, own tide gauges | Hours to a day | Out of the coast belt and low ground |
| Landslide, flash flood | PAGASA rainfall warnings, own slope stations | About 1 to 6 h (own estimate) | Away from slopes and streams, to the hub |
| Extreme heat | PAGASA heat index, own weather stations | About 1 day | Cool rooms in the shelters |
| Wildfire | Own ridge cameras | Minutes to hours | Upwind, away from the fire line |

This matches the shelter rules already in the plan: underground limestone shelters are for wind, quakes and heat and are
closed in a tsunami alert ([shelters_v3.md](shelters_v3.md), [tsunami_v1.md](tsunami_v1.md)); water hazards send people up
to the refuge decks and the 33 refuge towers ([refuge_towers_v1.md](refuge_towers_v1.md)).

The earthquake lead time is an own estimate: for an assumed rupture about 80 km offshore, the first (P) wave reaches the
east-side stations about 13 s after rupture and the damaging (S) wave reaches the villages about 23 s after, which leaves
about 5 to 10 s once detection has taken 3 to 4 s. A quake under the island gives no warning at all.

## Sense: 38 sensors (own design)

| Sensor | Count | Placement rule | Measures |
|---|---|---|---|
| Seismic + GNSS station | 6 | Easternmost inland point outside the coast belt at five latitudes facing the trench, plus one reference at V01 | Ground acceleration and position |
| Tide gauge | 6 | Dapa (PHIVOLCS confirmed the Dec 2023 tsunami at a Dapa sea-level station), General Luna, Del Carmen, and three Pacific-facing points off V07, V04 and the north tip | Sea level every second |
| Slope station | 14 | Nearest ground steeper than 16 degrees within 1.5 km of each village, up to 2 per village (none near V02 and V04) | Rain, soil moisture at 0.5 and 1.5 m, tilt |
| Weather station | 7 | Hubs of V01, V02, V04, V05, V08, plus Dapa and General Luna | Wind, pressure, temperature, humidity, rain |
| Smoke camera | 5 | Five highest points at least 6 km apart | 360 degree video with smoke detection |

Each station has its own solar panel and a 72 h battery and reports by fibre along the road spine, with long-range radio as
a fallback.

**Positions and PangeAI check.** The 31 sensor points and the radio mast are in
[warning_sensors_v1.geojson](warning_sensors_v1.geojson) (positions by Dominic, read off the plan image, about 200 m
error; the seven weather stations sit at hubs and old towns already in the plan). Each point was read with PangeAI
read_sites (5ae5236b36a8a0f1, 1259033e4722ddee, 7f4a28b8fda0b4d7, and 2b3b10a6c6119be9 for four re-sited points); the per-point result is in
[warning_sensor_check_v1.csv](warning_sensor_check_v1.csv):

- **Slope stations:** all 14 are inside PangeAI's landslide zone, which is where they should be, and all 14 are 16 degrees or steeper on PangeAI's slope layer. LS-V01-2 first read 8.8 degrees and was moved 0.57 km to the steepest nearby grid cell still within 1.5 km of V01; it now reads 27.0 degrees. One, LS-V05-2, is also in the wildfire zone.
- **Seismic stations:** all 6 are outside the landslide, coastal flood and river flood zones. SE-5 is in the wildfire zone. Four of the east-side stations stand at 4 to 9 m, below the tsunami heights in [tsunami_v1.md](tsunami_v1.md); they only have to work for the first seconds, and the reference station at V01 stays dry.
- **Smoke cameras:** all 5 are on ridge tops at 163 to 244 m, outside the wildfire zone but inside the landslide zone, so they need rock foundations.
- **Tide gauges:** three were drawn inland (16, 25 and 88 m) and were moved to the nearest island-edge grid cell on the Pacific side ([analysis/warning_resite.py](../../analysis/warning_resite.py), [warning_resite_v1.json](warning_resite_v1.json)). TG-V07 (moved 0.75 km) and TG-V04 (0.25 km) now read 0 m with water present, as a gauge should. TG-North (1.69 km) sits on the edge cell at 12 m with no water in the pixel, so that shore is high or tree-covered and the exact mounting point needs a site visit. TG-DelCarmen is in the water. TG-Dapa and TG-GenLuna are on the shore in the wildfire zone (TG-Dapa's cell is also in the landslide zone).
- **Radio mast:** outside the landslide, wildfire and flood zones at 32 m.

## Predict: one warning centre (own design)

The centre sits in the V01 island hub next to grid control and the hospital, with a mirror copy in the V05
underground shelter R1. It takes in PAGASA bulletins (wind signals, surge, rainfall, heat index), PHIVOLCS earthquake
and tsunami information, and the national Handa platform, which PHIVOLCS announced for launch on 30 March 2026 and which
combines PHIVOLCS, PAGASA and MGB advisories. It runs four rules:

1. **Earthquake alert.** Two or more east-side stations detect a P wave and the estimated village shaking is strong. Fully automatic: trips the grid to island mode, unlocks shelter doors, sounds the quake tone.
2. **Tsunami alarm.** Strong shaking for 20 s or more, or an offshore estimate of magnitude 6.5 or more, sounds the alarm at once. Tide gauges then confirm or cancel: a 0.5 m rise or fall at any Pacific-facing gauge keeps it on. A PHIVOLCS tsunami warning also triggers it.
3. **Landslide threshold.** Each slope station compares rain over the last 24 to 264 h with the curve I = 6.46 D^-0.28 (Nolasco-Javier and Kumar 2018, derived for typhoon rain in northern Luzon). Near-saturated soil or any tilt raises the level one step. The curve must be recalibrated locally: Abancó et al. 2021 found that storms with similar or higher rain intensity than Typhoon Mangkhut did not trigger widespread landslides.
4. **Surge lookup.** PAGASA's forecast surge height is matched against PangeAI's coastal flood zone to list the ground to clear, and the tide gauges track the real water level.

The 20 s and magnitude 6.5 rules are own choices, set to sound too often rather than too late. For the June 2026 offshore
Sarangani earthquake, the PHIVOLCS tsunami bulletin gave a first-wave window that began at the minute of the quake itself
(07:37 AM), which shows why a local trigger cannot wait for a bulletin.

## Trigger levels

One scheme for every hazard: yellow means prepare, orange means move the vulnerable and close the coast, red means
everyone goes now. Agency bands are used unchanged; own thresholds are marked.

| Hazard | Yellow | Orange | Red | Basis |
|---|---|---|---|---|
| Typhoon wind | Signal 1: 39 to 61 km/h within 36 h | Signal 2: 62 to 88 km/h within 24 h, storm mode starts | Signal 3 or higher: 89 km/h or more within 18 h; doors lock at Signal 4 | PAGASA wind signals; the mapping to colours is own |
| Storm surge | 0.5 to 1 m | 1.1 to 3 m, coast belt cleared | Over 3 m, low ground evacuated | PAGASA surge levels (Manila Bulletin, Nov 2025) |
| Rain, landslide, flash flood | 7.5 to 15 mm in 1 h, or a slope station at 70% of its curve (own) | 15 to 30 mm in 1 h, or curve crossed | 30 mm or more in 1 h, or curve crossed with saturated soil or tilt | PAGASA rainfall warnings; curve as above |
| Local tsunami | none, no time | none, no time | Tsunami alarm rule above | Own; PHIVOLCS bulletin as backup |
| Distant tsunami | PHIVOLCS information, no threat | PHIVOLCS advisory, beaches closed | PHIVOLCS warning | PHIVOLCS |
| Earthquake | none | none | Earthquake alert rule above | Own |
| Heat | Heat index 33 to 41 C | 42 to 51 C, cool rooms open | 52 C or more | PAGASA heat index bands |
| Wildfire | 14 dry days with under 5 mm rain | Smoke flagged by a camera | Fire confirmed within 2 km of a village | Own |

## Warn: five channels

- **Sirens with voice and a 360 degree light** on structures the plan already has: the 22 built shelters, the four
  day-use coast towers at Cloud 9, General Luna, Dapa and Del Carmen, and the 29 village refuge towers. That is 55 sirens.
  Dominic's first design had 3 street poles to fill gaps; on 2026-12-06 he decided to drop the poles and use the towers
  instead. Each siren runs 48 h on its own battery and has its own shake sensor and radio receiver, so it sounds even
  when the centre is cut off.
- **Cell broadcast** through the national Emergency Cell Broadcast System under the Free Mobile Disaster Alerts Act
  (RA 10639). Towers fail in a strong typhoon, so this is one channel, not the backbone.
- **Community FM radio and a VHF repeater** on a mast above V01 with battery and generator backup; every shelter keeps a hand-crank radio and a VHF handset.
- **Walkway lights** switch to the hazard colour and pulse towards the nearest shelter that is safe for that hazard (up for water, underground for wind).
- **Wardens:** one trained resident per neighbourhood shelter checks the street and reports by VHF.

**Siren reach (own estimate, [analysis/warning_sirens.py](../../analysis/warning_sirens.py), [warning_sirens_v1.json](warning_sirens_v1.json)).**
Assuming a 1 km audible reach, which is a planning assumption and not a measured sound range, the 55 sirens reach 99.4%
of village land, and the farthest village point is 1.34 km from a siren. Without the towers it would be 97.4%. The towers
also put the alarm exactly where tsunami evacuees must go. Siren points: [warning_sirens_v1.geojson](warning_sirens_v1.geojson).

PangeAI receipts for the siren mounts are the ones already logged for the structures they sit on: all 22 shelters and 29
village towers are outside the coastal flood, river flood, landslide and wildfire zones
([shelter_hazard_check_v1.csv](shelter_hazard_check_v1.csv)); the four day-use towers are outside the flood and landslide
zones but inside the wildfire zone (read_sites b9cda6697c1ddf39).

| Hazard | Siren tone | Light | Voice, first line |
|---|---|---|---|
| Earthquake | Three short rapid beeps | Flashing white | "Earthquake. Drop, cover, hold." |
| Tsunami | Long rising and falling wail, 3 min | Flashing red | "Tsunami. Leave the coast. Walk uphill now." |
| Typhoon and surge | Steady tone, 1 min, hourly | Amber, then red | "Storm mode. Go to your shelter by [time]." |
| Landslide and flood | Two-tone alternating | Blue | "Landslide risk. Move away from slopes and streams." |
| Heat | Single chime | Orange | "Heat danger. Cool rooms are open." |
| Wildfire | Pulsed horn | Purple | "Fire near [village]. Follow the lights upwind." |
| All clear | One long steady tone | Green | "All clear for [hazard]." |

Tones and colours are own design. The tsunami wail is drilled monthly.

## A local tsunami, second by second (own timings, assumed rupture about 80 km offshore)

1. 0 s: rupture on the Philippine Trench.
2. About 13 s: P wave reaches the east-side stations. About 16 s: quake tone, grid trips.
3. About 20 s: an offshore estimate of magnitude 6.5 or more switches every siren to the tsunami wail. If that estimate fails, 20 s of continuous shaking at any siren does the same, about 45 s after rupture.
4. 1 to 2 min: Pacific-facing tide gauges confirm or cancel; cell broadcast and radio repeat the order.
5. 2 to 15 min: the first wave can arrive (PHIVOLCS range). Residents walk to the nearest tower or refuge deck, following the red walkway lights. The towers are placed so that exposed residents are within about 400 m.

## For the 3D twin

- Everything in one file: [warning_system_v1.json](warning_system_v1.json) (all 96 points with their host structure or PangeAI flags, the sensor rules, the tables above with a source per row), built by [analysis/warning_system_pack.py](../../analysis/warning_system_pack.py).
- Sirens: `warning_sirens_v1.geojson` (`mount` says shelter, day-use coast tower or village refuge tower).
- Warning centre at the V01 hub, mirror at shelter R1.
- Sensors and radio mast: `warning_sensors_v1.geojson` (re-sited points carry `moved_from`). Suggested beat from his design: east-side sensors pulse, a red ring spreads from each siren, walkway lights stream towards the towers.

## Open

- TG-North needs a site visit to fix its mounting point on a high shore.
- Dominic's document placed the slope stations on SRTM-based terrain. PangeAI's slope layer (Copernicus GLO-30) confirmed 13 of 14, and the fourteenth was moved. The 16 degree rule is a slope rule of its own; it is not PangeAI's landslide zone, which the twin shows.
- Siren sound range, the quake-alert seconds and all own thresholds need an engineer's check.

## Sources and what was checked (automated page read, 2026-12-06)

| Claim | Source | Result |
|---|---|---|
| 2 to 15 minutes to evacuate, magnitude 8.7 Philippine Trench scenario | [GMA News, 30 Jul 2025](https://www.gmanetwork.com/news/topstories/nation/954321/phivolcs-only-2-to-15-minutes-to-evacuate-if-magnitude-8-7-quake-hits-ph-trench/story/) | matches |
| Wind signals 1 to 5: 39-61, 62-88, 89-117, 118-184, 185+ km/h; lead 36, 24, 18, 12, 12 h; Signal 4 power and telecom loss | [PAGASA](https://pagasa.dost.gov.ph/learning-tools/tropical-cyclone-wind-signal) | matches |
| Surge levels 0.5-1 m, 1.1-3 m, over 3 m | [Manila Bulletin, 7 Nov 2025](https://mb.com.ph/2025/11/07/what-pagasas-storm-surge-warnings-mean-for-coastal-areas) | matches (secondary source) |
| Rainfall warnings 7.5-15, 15-30, 30+ mm per hour | [Cebu Daily News](https://cebudailynews.inquirer.net/546122/explainer-what-do-color-coded-rainfall-warnings-mean) | matches (secondary source) |
| Heat index bands 33-41, 42-51, 52+ C | [GMA News](https://www.gmanetwork.com/news/weather/content/981464/explainer-how-hot-is-too-hot-understanding-the-heat-index/story) | matches (secondary source) |
| Dec 2023 Mw 7.4 offshore Surigao del Sur quake: tsunami confirmed at stations including Dapa | [PHIVOLCS primer](https://www.phivolcs.dost.gov.ph/primer-on-the-02-december-2023-magnitude-mw-7-4-offshore-surigao-del-sur-earthquake/) | matches; no wave height or Dapa arrival time given |
| June 2026 offshore Sarangani quake: first-wave window starts at the origin minute | [PHIVOLCS tsunami bulletin](https://tsunami.phivolcs.dost.gov.ph/Tsunami_Information/2026_Tsunami_Information/Jun/07/20260607_2337z_Advisory3_1.html) | matches (07:37:47 origin, window 07:37 to 09:37). The bulletin lists a preliminary magnitude of 7.0; the PHIVOLCS primer title says Mw 7.8, so no magnitude is quoted above |
| Handa platform combines PHIVOLCS, PAGASA and MGB advisories | [PHIVOLCS press release](https://www.phivolcs.dost.gov.ph/press-release-handa-empowering-disaster-preparedness-early-warning-and-response-in-the-philippines/) | matches; the release announces the launch for 30 Mar 2026, we did not confirm it took place |
| Cell broadcast under RA 10639 | [Wikipedia: Emergency Cell Broadcast System](https://en.wikipedia.org/wiki/Emergency_Cell_Broadcast_System) | matches (secondary source) |
| I = 6.46 D^-0.28, durations 24 to 264 h | Nolasco-Javier and Kumar 2018, Natural Hazards 90(2), 921-941, doi 10.1007/s11069-017-3081-2 | matches the abstract |
| Similar or stronger rain did not trigger widespread landslides | Abancó et al. 2021, NHESS 21, 1531-1550, doi 10.5194/nhess-21-1531-2021 | matches the abstract |
| Odette landfall on Siargao, 16 Dec 2021, Signal No. 4 | [ABS-CBN](https://www.abs-cbn.com/news/12/16/21/typhoon-odette-makes-landfall-over-siargao) | matches |
