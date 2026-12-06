"""Size one sand heat store per Siargao village (v1). Run from the repo root: python3 analysis/size_sand_battery.py

Reads the microgrid table in data/siargao/solar_microgrid_v1.md (demand, solar needed, rooftop room, PVOUT per village),
so it follows that plan if it changes. Prints the markdown table for data/siargao/sand_battery_v1.md and writes
data/siargao/sand_battery_v1.json.

Outside facts (sources in sand_battery_v1.md):
  - Pornainen sand battery (Polar Night Energy, Finland): 100 MWh of heat, 1 MW, about 2,000 t of crushed rock.
  - Best published heat-to-power for sand storage: NREL ENDURING aims for >= 50% round trip, at 405 MWe scale.
Design assumptions (ours):
  - The store holds twice the village's daily demand as heat, so at that best-case 50% it could give up to one more
    day of power after the one-day lithium battery is empty. Village-scale turbines will do worse, so this is an upper bound.
  - It is charged only from rooftop solar the plan does not need (rooftop room minus solar needed), with electric heaters.
"""
import json, math, re

PLAN = 'data/siargao/'
PORNAINEN_MWH, PORNAINEN_T = 100, 2000   # heat, tonnes of crushed rock
BEST_HEAT_TO_POWER = 0.50                # NREL ENDURING target, 405 MWe plant
HEAT_DAYS = 2                            # store = 2 x daily demand as heat

rows = []
for line in open(PLAN + 'solar_microgrid_v1.md'):
    c = [x.strip().replace('**', '') for x in line.strip().strip('|').split('|')]
    if re.fullmatch(r'V\d\d', c[0]):
        rows.append(dict(site=c[0], pvout=float(c[2]), demand=float(c[3]), solar=float(c[4]), roof=float(c[5])))
assert len(rows) == 9, 'solar_microgrid_v1.md table changed'

out, T = [], dict(heat=0, spare=0, silos=0, tonnes=0)
print('| Site | Demand (MWh/day) | Sand heat store (MWh heat) | Up to this much power after the battery (MWh) | Spare rooftop solar (MWp) | Spare solar (MWh/day) | Days to fill on spare solar | Pornainen-size silos | Crushed rock or sand (t) |')
print('|---|---|---|---|---|---|---|---|---|')
for r in rows:
    heat = HEAT_DAYS * r['demand']
    spare_mwp = r['roof'] - r['solar']
    spare_mwh = spare_mwp * r['pvout']
    silos = math.ceil(heat / PORNAINEN_MWH)
    tonnes = heat / PORNAINEN_MWH * PORNAINEN_T
    d = dict(site=r['site'], demand_mwh_day=r['demand'], heat_mwh=round(heat, 1), power_after_battery_mwh_max=round(heat * BEST_HEAT_TO_POWER, 1),
             spare_mwp=round(spare_mwp, 1), spare_mwh_day=round(spare_mwh, 1), days_to_fill=round(heat / spare_mwh, 1), silos=silos, tonnes=round(tonnes, -1))
    out.append(d)
    T['heat'] += heat; T['spare'] += spare_mwh; T['silos'] += silos; T['tonnes'] += tonnes
    print(f"| {d['site']} | {d['demand_mwh_day']:.1f} | {d['heat_mwh']:.0f} | {d['power_after_battery_mwh_max']:.0f} | {d['spare_mwp']:.1f} | {d['spare_mwh_day']:.0f} | {d['days_to_fill']:.1f} | {silos} | {d['tonnes']:,.0f} |")
print(f"| **All** | **{sum(r['demand'] for r in rows):.1f}** | **{T['heat']:.0f}** | **{T['heat'] * BEST_HEAT_TO_POWER:.0f}** | | **{T['spare']:.0f}** | | **{T['silos']}** | **{round(T['tonnes'], -1):,.0f}** |")
json.dump(dict(villages=out, total=dict(heat_mwh=round(T['heat']), power_after_battery_mwh_max=round(T['heat'] * BEST_HEAT_TO_POWER), spare_mwh_day=round(T['spare']),
                                        silos=T['silos'], tonnes=round(T['tonnes'], -1)),
               assumptions=dict(heat_days=HEAT_DAYS, best_heat_to_power=BEST_HEAT_TO_POWER, silo_mwh=PORNAINEN_MWH, silo_tonnes=PORNAINEN_T)),
          open(PLAN + 'sand_battery_v1.json', 'w'), indent=1)
