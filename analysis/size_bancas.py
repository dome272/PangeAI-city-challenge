"""Size the electric banca fleet and the four solar docks (v1).

Writes data/siargao/electric_bancas_v1.json and data/siargao/electric_bancas_v1.geojson.
Every input below is either a PangeAI value (call_id given), an outside source (URL given) or a design choice of ours
(marked DESIGN). The arithmetic is all here, so a reader can re-run it: python3 analysis/size_bancas.py
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'siargao')

SRC = {
    'dalaray': ('UP Diliman, "M/B Dalaray to set sail"', 'https://upd.edu.ph/m-b-dalaray-to-set-sail/'),
    'route': ('Ferryscanner, Dapa Port to Surigao City Port', 'https://www.ferryscanner.com/en/ferry-routes/ferry-dapa-port-siargao-island-surigao-city-port-mindanao-island'),
    'departures': ('12Go, Dapa to Surigao City Ferry Terminal', 'https://12go.asia/travel/Dapa/Surigao_City_Ferry_Terminal'),
    'torqeedo': ('Torqeedo, Cruise 6.0 RS (48V) product page', 'https://www.torqeedo.com/products/outboards/cruise/cruise-6.0-rs--48v-/1324-00.html'),
    'hours': ('Manila Bulletin, 3 Feb 2026 (Pamalakaya)', 'https://mb.com.ph/2026/02/03/successive-fuel-hikes-slash-fishing-hours-threaten-livelihood-of-small-fishers-fisherfolk-group'),
    'island_hop': ('Inquirer, "Siargao island-hopping: tourists deplete boat supply"', 'https://newsinfo.inquirer.net/?p=1753741'),
    'tsunami': ('data/siargao/tsunami_v1.md (Heidarzadeh et al. 2025)', 'https://doi.org/10.1016/j.oceaneng.2025.120985'),
}

# ---------------------------------------------------------------- outside figures (each quoted in electric_bancas_v1.md)
DALARAY_KWH = 160          # "runs on a 160-kilowatt-hour lithium-ion battery"
DALARAY_KM = 45            # "that can carry it over 45 kilometers"
DALARAY_KN = 8             # "a cruising speed of 8 knots"
DALARAY_SEATS = 40         # "can carry up to 40 passengers"
DALARAY_MOTORS_KW = 2 * 50  # "two 50-kilowatt electric motors"
ROUTE_KM = 60.34           # "60.34km / 32.56nm"
TODAY_FASTEST_H = 1.5      # "1h 30m - 2h 0m"
TODAY_SLOWEST_H = 2.0
DEPARTURES_PER_DAY = 11    # "Ferries depart from Dapa to Surigao 11 times a day."
TQ_KW = 6.0                # "6,000 W input power ... comparable with a 9.9-hp petrol outboard"
TQ_HP_EQ = 9.9
TQ_BATT_KWH = 5.0          # recommended battery 5,000 Wh
TQ_HALF_KMH, TQ_HALF_KM = 11, 18   # half throttle: 11 km/h, 18 km range on one 5 kWh battery
FISH_HOURS = '6 to 8'      # "From the usual six to eight hours at sea"

# ---------------------------------------------------------------- PangeAI: read_sites 910981f760523567 at the four docks
DOCKS = [
    # id, name, lon, lat at the town point of master_plan_v4 (approximate), bearing of the pier (deg, 0 = east, 90 = south)
    dict(id='K01', name='Dapa port', lon=126.05205, lat=9.75705, pier_bearing=60, pvout=3.879, elev_m=4, cover='built-up',
         wildfire=True, coastal_flood=False, liquefaction='in zone', role='mainland e-ferry terminal and fishing landing'),
    dict(id='K02', name='General Luna', lon=126.15625, lat=9.7831, pier_bearing=40, pvout=3.982, elev_m=7, cover='built-up',
         wildfire=True, coastal_flood=False, liquefaction='no data', role='fishing and island-hopping landing'),
    dict(id='K03', name='Cloud 9', lon=126.16837, lat=9.81057, pier_bearing=0, pvout=4.002, elev_m=15, cover='water',
         wildfire=False, coastal_flood=True, liquefaction='in zone', role='surf-boat landing at the boardwalk'),
    dict(id='K04', name='Del Carmen', lon=125.9712, lat=9.87024, pier_bearing=160, pvout=3.726, elev_m=15, cover='built-up',
         wildfire=True, coastal_flood=False, liquefaction='in zone', role='fishing landing and mangrove tours'),
]
DOCK_CALL = '910981f760523567'

# ---------------------------------------------------------------- DESIGN choices (ours)
RESERVE = 1.25             # e-ferry battery carries 25% more than the planned energy (weather, headwind, ageing)
FERRY_ROUND_TRIPS = 1      # each e-ferry does one round trip a day and charges at Dapa only (no charger needed in Surigao)
FISH_KM_PER_DAY = 30       # running distance of a fishing day; the rest of the 6 to 8 hours is spent fishing, not motoring
FISH_PACKS = 2             # two 5 kWh packs per fishing banca
BERTHS = {'K01': 60, 'K02': 80, 'K03': 20, 'K04': 60}   # banca berths per dock; not a count of today's boats
SOLAR_MARGIN = 1.2         # same 20% margin as the village microgrids (solar_microgrid_v1.md)
KWP_PER_M2 = 0.18          # same panel density as the village microgrids
STORAGE_DAYS = 1.0         # dock battery holds one full day of charging, so boats charge at night
BATTERY_FLOOR_M = 11.6     # battery room floor above the sea: the Mw 8.5 wave height in tsunami_v1.md


def r(x, d=1):
    return round(x, d)


ferry_kwh_per_km = DALARAY_KWH / DALARAY_KM                    # upper bound: Dalaray goes "over" 45 km
ferry_kmh = DALARAY_KN * 1.852
crossing_h = ROUTE_KM / ferry_kmh
crossing_kwh = ROUTE_KM * ferry_kwh_per_km
ferry_batt = 2 * FERRY_ROUND_TRIPS * crossing_kwh * RESERVE
ferries = DEPARTURES_PER_DAY                                    # one e-ferry per departure that runs today
ferry_day_kwh = ferries * 2 * FERRY_ROUND_TRIPS * crossing_kwh
seats_per_day = ferries * DALARAY_SEATS                         # one way, each direction

fish_kwh_per_km = TQ_BATT_KWH / TQ_HALF_KM
fish_day_kwh = FISH_KM_PER_DAY * fish_kwh_per_km
fish_batt = FISH_PACKS * TQ_BATT_KWH
fish_reserve_pct = (fish_batt - fish_day_kwh) / fish_batt * 100

docks = []
for d in DOCKS:
    boats = BERTHS[d['id']]
    day = boats * fish_day_kwh + (ferry_day_kwh if d['id'] == 'K01' else 0)
    kwp = day * SOLAR_MARGIN / d['pvout']
    docks.append({**d, 'bancas': boats, 'ferries': ferries if d['id'] == 'K01' else 0, 'charge_kwh_day': r(day, 0),
                  'solar_kwp': r(kwp, 0), 'canopy_m2': r(kwp / KWP_PER_M2, -1), 'battery_kwh': r(day * STORAGE_DAYS, 0)})

total_day = sum(d['charge_kwh_day'] for d in docks)
village_day_mwh = 420.9   # solar_microgrid_v1.md, "All" row
out = {
    'title': 'Electric bancas and solar docks, v1',
    'not_pangeai': 'The fleet, the docks and their sizes are our own design. PangeAI only checked the four dock sites.',
    'receipts': {'dock_sites': f'read_sites {DOCK_CALL}'},
    'sources': {k: {'label': v[0], 'url': v[1]} for k, v in SRC.items()},
    'inputs': {
        'dalaray': dict(battery_kwh=DALARAY_KWH, range_km=DALARAY_KM, cruise_kn=DALARAY_KN, seats=DALARAY_SEATS, motors_kw=DALARAY_MOTORS_KW),
        'route_km': ROUTE_KM, 'today_crossing_h': [TODAY_FASTEST_H, TODAY_SLOWEST_H], 'departures_per_day': DEPARTURES_PER_DAY,
        'outboard': dict(kw=TQ_KW, petrol_hp_equivalent=TQ_HP_EQ, battery_kwh=TQ_BATT_KWH, half_throttle_kmh=TQ_HALF_KMH, half_throttle_km=TQ_HALF_KM),
        'fishing_hours_at_sea': FISH_HOURS,
    },
    'design': dict(reserve=RESERVE, ferry_round_trips_per_day=FERRY_ROUND_TRIPS, fishing_km_per_day=FISH_KM_PER_DAY,
                   fishing_packs=FISH_PACKS, berths=BERTHS, solar_margin=SOLAR_MARGIN, kwp_per_m2=KWP_PER_M2, storage_days=STORAGE_DAYS,
                   battery_floor_m=BATTERY_FLOOR_M),
    'ferry': dict(count=ferries, seats=DALARAY_SEATS, seats_per_day_each_way=seats_per_day, kwh_per_km_upper=r(ferry_kwh_per_km, 2),
                  speed_kmh=r(ferry_kmh, 1), crossing_h=r(crossing_h, 1), crossing_kwh=r(crossing_kwh, 0), battery_kwh=r(ferry_batt, -1),
                  battery_vs_dalaray=r(r(ferry_batt, -1) / DALARAY_KWH, 1), fleet_kwh_day=r(ferry_day_kwh, 0)),
    'banca': dict(motor_kw=TQ_KW, petrol_hp_equivalent=TQ_HP_EQ, kwh_per_km=r(fish_kwh_per_km, 2), day_kwh=r(fish_day_kwh, 1),
                  battery_kwh=fish_batt, reserve_pct=r(fish_reserve_pct, 0), count=sum(BERTHS.values())),
    'docks': docks,
    'totals': dict(charge_kwh_day=r(total_day, 0), solar_kwp=r(sum(d['solar_kwp'] for d in docks), 0),
                   canopy_m2=r(sum(d['canopy_m2'] for d in docks), -1), battery_kwh=r(sum(d['battery_kwh'] for d in docks), 0),
                   share_of_village_demand_pct=r(total_day / (village_day_mwh * 1000) * 100, 1), village_demand_mwh_day=village_day_mwh),
}
json.dump(out, open(os.path.join(OUT, 'electric_bancas_v1.json'), 'w'), indent=1)

gj = {'type': 'FeatureCollection', 'features': [
    {'type': 'Feature', 'id': d['id'], 'geometry': {'type': 'Point', 'coordinates': [d['lon'], d['lat']]},
     'properties': {k: d[k] for k in ('id', 'name', 'role', 'bancas', 'ferries', 'charge_kwh_day', 'solar_kwp', 'battery_kwh')}}
    for d in docks]}
json.dump(gj, open(os.path.join(OUT, 'electric_bancas_v1.geojson'), 'w'), indent=1)

print(json.dumps({k: out[k] for k in ('ferry', 'banca', 'totals')}, indent=1))
for d in docks:
    print(d['id'], d['name'], d['bancas'], d['charge_kwh_day'], d['solar_kwp'], d['canopy_m2'], d['battery_kwh'])
