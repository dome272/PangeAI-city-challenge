# Siargao solar and battery microgrids (v1)

One rooftop-solar and battery microgrid per village, because PangeAI finds no substation within about 40 km of any site and wind is too weak (3.7 to 4.7 m/s at 100 m).

## Sizing
| Site | Residents | PVOUT (kWh/kWp/day) | Demand (MWh/day) | Solar needed (MWp) | Rooftop room (MWp) | Battery (MWh) | Battery power (MW) |
|---|---|---|---|---|---|---|---|
| V01 | 62,345 | 3.81 | 242.6 | 76.5 | 104.2 | 243 | 14.1 |
| V02 | 13,559 | 3.73 | 52.8 | 17.0 | 22.7 | 53 | 3.1 |
| V03 | 7,321 | 3.96 | 28.5 | 8.6 | 12.2 | 28 | 1.7 |
| V04 | 6,448 | 3.97 | 25.1 | 7.6 | 10.8 | 25 | 1.5 |
| V05 | 5,049 | 3.99 | 19.6 | 5.9 | 8.4 | 20 | 1.1 |
| V06 | 3,670 | 3.75 | 14.3 | 4.6 | 6.1 | 14 | 0.8 |
| V07 | 4,094 | 3.97 | 15.9 | 4.8 | 6.8 | 16 | 0.9 |
| V08 | 3,085 | 3.96 | 12.0 | 3.6 | 5.2 | 12 | 0.7 |
| V09 | 2,612 | 3.95 | 10.2 | 3.1 | 4.4 | 10 | 0.6 |
| **All** | **108,183** | | **420.9** | **131.6** | **180.8** | **421** | **24.4** |

**Result:** about 132 MWp of solar and 421 MWh of batteries (24.4 MW) power the whole island, and the planned roofs have room for about 181 MWp. That leaves 37% headroom for extra cooling demand and means **no forest is cleared for solar**.

## Where each number comes from
- **PVOUT, residents, built_m2:** PangeAI read_sites e32fc3739effef99, dbbd32207c6b18b8, ec9576c8ba9e6172 and save_shapes 201072734ffd30c2.
- **Demand:** 153,624 MWh a year and 24.42 MW peak, the 2030 forecast in the SIARELCO 2021-2030 Power Supply Procurement Plan (Philippine DOE): https://legacy.doe.gov.ph/sites/default/files/pdf/du_csp/SIARELCO_2021-2030_PSPP.pdf . The yearly figures are sums of the plan's monthly forecasts and were re-read month by month and sum correctly, see [source_checks.md](source_checks.md). Demand is shared between villages by residents.
- **Cooling:** PangeAI projects about 4,350 cooling degree-days a year for 2041-2060 at the sites. The DOE forecast stops at 2030 and does not include that extra cooling, which is what the rooftop headroom is for. It is not yet turned into MWh.

## Design assumptions (ours, not PangeAI's)
- 20% extra solar for battery losses and cloudy spells.
- 60% of roof area usable, at 0.18 kWp per m2. Roof area is taken as the planned building footprint.
- Batteries hold one full day of demand, so a village runs through the night and through a day of typhoon cloud. Power rating equals the peak.

Heat storage alongside the batteries (crop drying, kitchens, typhoon backup): see [sand_battery_v1.md](sand_battery_v1.md).

Re-run: `python3 analysis/size_microgrid.py`
