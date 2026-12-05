"""Size rooftop solar and batteries for the 9 Siargao village sites (v1).

PangeAI inputs (read_sites e32fc3739effef99, dbbd32207c6b18b8, ec9576c8ba9e6172): mean solar_pvout per site,
residents and planned built_m2 per site (villages_v1.geojson, save_shapes 201072734ffd30c2).
Outside input: SIARELCO 2030 forecast, 153,624 MWh/yr and 24.42 MW peak (DOE, SIARELCO 2021-2030 PSPP).
Design assumptions: 20% margin on PV for battery losses and cloudy spells; 60% of roof area usable at 0.18 kWp/m2;
battery holds one full day of demand.
"""
import json
PVOUT = {'V01':3.8070569400335668,'V02':3.733422129812798,'V03':3.963920029027801,'V04':3.972796931845765,'V05':3.9942478086932054,
         'V06':3.7499245644917925,'V07':3.9740924369828066,'V08':3.9569784995730397,'V09':3.953887947903805}
MWH_YEAR, PEAK_MW = 153624, 24.42
MARGIN, ROOF_USABLE, KWP_PER_M2 = 1.2, 0.6, 0.18
f = json.load(open('data/siargao/villages_v1.geojson'))['features']
tot = sum(x['properties']['residents'] for x in f)
rows = []; T = dict(mwh=0, mwp=0, roof=0, batt=0, mw=0)
for x in f:
    p = x['properties']; s = p['residents'] / tot
    day = MWH_YEAR / 365 * s
    mwp = day / PVOUT[x['id']] * MARGIN
    roof = p['built_m2'] * ROOF_USABLE * KWP_PER_M2 / 1000
    rows.append((x['id'], p['residents'], PVOUT[x['id']], day, mwp, roof, day, PEAK_MW * s))
    T['mwh'] += day; T['mwp'] += mwp; T['roof'] += roof; T['batt'] += day; T['mw'] += PEAK_MW * s
print('| Site | Residents | PVOUT (kWh/kWp/day) | Demand (MWh/day) | Solar needed (MWp) | Rooftop room (MWp) | Battery (MWh) | Battery power (MW) |')
print('|---|---|---|---|---|---|---|---|')
for r in rows: print(f'| {r[0]} | {r[1]:,} | {r[2]:.2f} | {r[3]:.1f} | {r[4]:.1f} | {r[5]:.1f} | {r[6]:.0f} | {r[7]:.1f} |')
print(f"| **All** | **{tot:,}** | | **{T['mwh']:.1f}** | **{T['mwp']:.1f}** | **{T['roof']:.1f}** | **{T['batt']:.0f}** | **{T['mw']:.1f}** |")
