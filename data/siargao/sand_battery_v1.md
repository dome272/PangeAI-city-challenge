# Siargao sand heat stores (v1)

Each village hub gets a sand battery: an insulated steel silo of sand or crushed rock that electric heaters warm with rooftop solar the plan doesn't otherwise need. **It works alongside the lithium batteries and doesn't replace them.** The lithium batteries still carry every normal night (see [solar_microgrid_v1.md](solar_microgrid_v1.md)).

## Why sand doesn't replace the night batteries
- **Turning heat back into electricity loses a lot.** NREL's sand storage design (ENDURING) aims for at least 50% of the electricity put in coming back out, and that's for a 405 MWe plant with a Brayton plus steam turbine. Lithium-ion batteries return 85% (NREL Annual Technology Baseline 2024). A village plant is far smaller, and small turbines do worse. We found no solid figure for them, so 50% is used below as an upper bound.
- **Cooling from heat is weak.** Single-effect absorption chillers give 0.70 to 0.79 units of cooling per unit of heat (US DOE). On Siargao, where cooling is the main need, power from the lithium battery running electric air conditioning is the better route.

## What sand is good at, and what it does here
- **Cheap, simple storage.** NREL estimates sand storage at $4 to $10 per kWh, against about $300 per kWh for lithium-ion. The store itself is sand, steel and insulation, with no lithium or cobalt. The turbine is the expensive part, and it isn't costed here.
- **Holds heat for days.** NREL models more than 95% of the heat kept after five days. Finland's Pornainen sand battery loses about 10 to 15% between storing heat and taking it back out.
- **Job 1, everyday heat.** Outside typhoon season the stored heat goes to things that need heat rather than electricity: drying coconut (copra), fish and crops, the hub's community kitchen, and hot water for clinics and the hospital. Coconut farming is a traditional livelihood on Siargao (ILO). We haven't estimated these heat needs in MWh yet.
- **Job 2, typhoon backup.** Before a storm the store is filled. Once the one-day lithium battery is empty, a small turbine at the hub turns heat back into electricity for essential loads such as shelters, clinics, water pumps and the warning system. Its size and real efficiency aren't worked out yet.

## Sizing
| Site | Demand (MWh/day) | Sand heat store (MWh heat) | Up to this much power after the battery (MWh) | Spare rooftop solar (MWp) | Spare solar (MWh/day) | Days to fill on spare solar | Pornainen-size silos | Crushed rock or sand (t) |
|---|---|---|---|---|---|---|---|---|
| V01 | 242.6 | 485 | 243 | 27.7 | 106 | 4.6 | 5 | 9,700 |
| V02 | 52.8 | 106 | 53 | 5.7 | 21 | 5.0 | 2 | 2,110 |
| V03 | 28.5 | 57 | 28 | 3.6 | 14 | 4.0 | 1 | 1,140 |
| V04 | 25.1 | 50 | 25 | 3.2 | 13 | 4.0 | 1 | 1,000 |
| V05 | 19.6 | 39 | 20 | 2.5 | 10 | 3.9 | 1 | 780 |
| V06 | 14.3 | 29 | 14 | 1.5 | 6 | 5.1 | 1 | 570 |
| V07 | 15.9 | 32 | 16 | 2.0 | 8 | 4.0 | 1 | 640 |
| V08 | 12.0 | 24 | 12 | 1.6 | 6 | 3.8 | 1 | 480 |
| V09 | 10.2 | 20 | 10 | 1.3 | 5 | 4.0 | 1 | 410 |
| **All** | **421.0** | **842** | **421** | | **189** | | **14** | **16,840** |

**Result:** 14 silos the size of Finland's Pornainen sand battery, one or more at every village hub, store 842 MWh of heat. In the best case that's up to one extra day of island power after the lithium batteries run out (421 MWh, if heat-to-power reached NREL's 50%). Spare rooftop solar fills them in about 4 to 5 days.

## Where each number comes from
- **Demand, solar needed, rooftop room, PVOUT:** read from [solar_microgrid_v1.md](solar_microgrid_v1.md) (PangeAI read_sites and save_shapes receipts are listed there).
- **Pornainen sand battery:** 100 MWh of heat, 1 MW, 13 m high and 15 m wide, crushed soapstone (Euronews, 15 June 2025: https://www.euronews.com/2025/06/15/sand-batteries-could-be-key-breakthrough-in-storing-solar-and-wind-energy-year-round); about 2,000 t of crushed rock and about 10 to 15% heat loss (TechCrunch, 16 June 2025: https://techcrunch.com/2025/06/16/finland-warms-up-the-worlds-largest-sand-battery-and-the-economics-look-appealing).
- **Heat-to-power at least 50% (target), 405 MWe base case, Brayton plus steam cycle over 54%:** NREL, ENDURING final report: https://www.nrel.gov/docs/fy23osti/84728.pdf
- **Sand storage $4 to $10 per kWh, lithium-ion about $300 per kWh, more than 95% of heat kept after five days:** NREL, 2024: https://nrel.gov/news/features/2024/solution-to-energy-storage-may-be-beneath-your-feet.html
- **Lithium-ion round trip 85%:** NREL ATB 2024: https://atb.nrel.gov/electricity/2024/utility-scale_battery_storage
- **Absorption chiller COP 0.70 to 0.79 (single effect):** US DOE: https://www.energy.gov/sites/prod/files/2017/06/f35/CHP-Absorption%20Chiller-compliant.pdf
- **Coconut and copra on Siargao:** ILO: https://www.ilo.org/resource/article/tradition-innovation-journey-rebuild-siargaos-coconut-farms

## Design assumptions (ours, not PangeAI's)
- Each store holds **twice the village's daily demand as heat**, so at the best published 50% heat-to-power it could give up to one more day of power. Real village-scale turbines will give less.
- Silos are counted in Pornainen-size units (100 MWh heat, 2,000 t each), rounded up. Tonnes scale with heat stored.
- Stores are charged only from **spare rooftop solar** (rooftop room minus solar needed). That spare is also the plan's reserve for extra cooling in 2041-2060, so as cooling demand grows the fill times get longer. The table shows the best case.
- Electric heaters turn nearly all the electricity they use into heat. Heat losses while charging and storing are not modelled.

Re-run: `python3 analysis/size_sand_battery.py` (also writes [sand_battery_v1.json](sand_battery_v1.json)).
