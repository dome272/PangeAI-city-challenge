# Siargao master plan v1 (draft)

![master plan](../../docs/siargao_master_plan_v1.png)

Features are in [master_plan_v1.geojson](master_plan_v1.geojson). Re-run: `python3 analysis/master_plan.py`.

## Streets
- Today's primary and secondary roads stay as the island spine (export_features a3e37f561ab2d820). Seven of the nine villages already touch it.
- Two short new link roads are needed: V05 (about 1.2 km) and V08 (about 1.6 km), straight-line gaps.
- Weak point: of about 147 km of main road (simplified extract), about 72 km crosses the landslide zone, about 14 km the coastal flood zone and about 62 km runs inside the 300 m coast belt. These are our own measurements on PangeAI's 100 m grid, not tool outputs. Road hardening or inland re-routing is the next design question.

## Hubs (critical infrastructure in the middle of each village)
- Every village has one hub at its centre: a wind-rated shelter that is also the school, plus clinic, battery and market. Hubs sit inside sites that read_sites ec96b4cb49fe466a shows outside landslide, wildfire and flood zones.
- V01 (62,345 residents) is the island hub: hospital, microgrid control and depot.

## Airport
- Sayak Airport stays where it is (find_place c5d3407aa4a98903). read_sites efdedfc3cbf67cab: outside coastal flood and landslide zones; 94% inside the wildfire zone and fully on liquefaction ground; mean elevation 4.9 m.
- It needs a cleared firebreak and a runway built for soft ground. Nobody sleeps there.

## Coast and surf
- The 300 m belt is day use only: boardwalks, surf schools, cafes and boat landings, no beds.
- Old towns (General Luna, Dapa port, Del Carmen) stay as day-use gateways. Cloud 9 keeps its break and boardwalk. Positions of these four are approximate and still to be confirmed.

## Offshore solar: not sited yet
Two test boxes in sheltered water (read_sites 429f44d67d62e89f) were rejected: both are mostly land or mangrove, and both lie inside a protected area. Rooftop solar already covers demand (solar_microgrid_v1.md), so offshore solar stays in the backlog until a reef-flat site is checked.
