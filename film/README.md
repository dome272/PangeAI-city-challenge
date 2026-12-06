# The 1-minute film

**[siargao_film.zip](siargao_film.zip)** holds `siargao_film.mp4`: 61 s, 1920x1080, 60 fps (the twin recorded at 30 fps), with music.
Made with PangeAI's [demoreel](https://github.com/PangeAI-Inc/demoreel) plugin (v0.5.0): title cards, thirteen real recordings of
the [3D twin](../twin/README.md) and the credits. The plugin's fixed PangeAI intro and outro are cut off by
[tools/finish.sh](tools/finish.sh) at the team's request. Music: "Itsy Bitsy Teenie Weenie Honolulu Strandbikini"
(Caterina & Silvio), supplied by the team.

Order: title, the problem (no safe zones from earthquakes and liquefaction), the move inland, then hazard by hazard
(landslide and wildfire, landslide roads, coastal flood, tsunami, earthquake and liquefaction, heat and solar), a quick montage of extras (sand heat stores, cisterns, bamboo
yards, bike paths and e-bike stations, raised farms with animal refuges, electric bancas, dark-sky beaches), the receipts,
all six worst cases on, the result, credits.

## Every number in the film, with its receipt

| On screen | Number | Receipt |
|---|---|---|
| The move | nine villages | `save_shapes 201072734ffd30c2`, checked by `read_sites ec96b4cb49fe466a` |
| Landslide · Wildfire | villages sit outside both zones | zone_share 0 at all 9 sites: `read_sites ec96b4cb49fe466a`, `b46d36d41950ceda` |
| Coastal flood | no beds within 300 m of the sea | plan rule; belt read by `read_sites 4cc0f548470769ef` ([master_plan_v1.md](../data/siargao/master_plan_v1.md)) |
| Extras · our own design | no numbers; all are the team's own design or sizing, PangeAI only checked their sites for hazard zones | [sand_battery_v1.md](../data/siargao/sand_battery_v1.md), [water_loop_v1.md](../data/siargao/water_loop_v1.md), [building_yards_v1.md](../data/siargao/building_yards_v1.md), [mobility_v1.md](../data/siargao/mobility_v1.md), [farms_v1.md](../data/siargao/farms_v1.md), [electric_bancas_v1.md](../data/siargao/electric_bancas_v1.md), [dark_sky_coast_v1.md](../data/siargao/dark_sky_coast_v1.md) |
| Receipts | the receipts panel shown is the twin's own log of every PangeAI call | [call_log.csv](../data/siargao/call_log.csv), [twin_call_log.csv](../data/siargao/twin_call_log.csv) |
| Worst case | the six worst-case layers and their today → redesign counts in the twin's panel | `check_city a6a427881d498520`, `read_sites ec96b4cb49fe466a`, layers from `export_grid 57c7b1a4a9f46a7e` |
| The result | landslide, wildfire, coastal flood: 0 residents in the zone (from 43,320, 77,927, 5,352) | today: `check_city a6a427881d498520`; redesign: `read_sites ec96b4cb49fe466a`, `b46d36d41950ceda` ([table](../data/siargao/README.md#buildings-in-the-zone-today-vs-plan)) |

Claims without a number come from the plan files: sirens and walking up to refuge decks
([warning_system_v1.md](../data/siargao/warning_system_v1.md), [refuge_towers_v1.md](../data/siargao/refuge_towers_v1.md)),
raft foundations ([quake_liquefaction_design_v1.md](../data/siargao/quake_liquefaction_design_v1.md)), solar and batteries in every village ([solar_microgrid_v1.md](../data/siargao/solar_microgrid_v1.md)), lifted roads over the landslide zone ([analysis/twin/s03_roads.py](../analysis/twin/s03_roads.py)), mangrove and beach
forest on the coast ([replanting_plan.md](../data/siargao/replanting_plan.md)). Quake and liquefaction are not avoided,
and the film says so.

## How it was made (and how to rebuild it)

The film's plan is [pangeai-video/video.json](pangeai-video/video.json). The clips are recordings of the twin from `main`,
not renders made for the film.

1. Serve the twin: `cd twin && python3 -m http.server 8000`.
2. Record: `film/tools/record_all.sh` runs [tools/record_twin.cjs](tools/record_twin.cjs) for each shot in
   [shots/](shots/) (Playwright, headless Chromium with software WebGL). The page clock is virtual and moves exactly
   1/30 s per captured frame, so the fly-through plays at its true speed however slowly the software renderer draws.
   Seven clips are moments of the twin's own 3-minute fly-through (`twin.tour`); the receipts and worst-case clips are
   real clicks on the twin's interface (a `call_id` chip, then "All worst cases on").
3. Cut and build with demoreel: `python3 film/tools/hv_offline.py clip ...` and `... build film/pangeai-video`.
   [tools/hv_offline.py](tools/hv_offline.py) runs the plugin's `hv.py` unchanged except that GSAP is inlined from
   npm, because the CDN it normally loads from is unreachable in the cloud sandbox this was made in.
   The cuts used: `a_redesign --ss 0.2 --to 6.2`, `b_receipts --ss 0.1 --to 5.2 --crop 1500:844:420:0`,
   `c_tower --ss 0.1 --to 5.6`, `d_viaduct --ss 1.0 --to 5.2`, `e_coast --ss 1.4 --to 4.8`, `f_worst --ss 0.2 --to 6.5`, `g_zones --ss 0.2 --to 5.0`,
   `h_homes --ss 0.8 --to 5.2`, `i_hub --ss 1.4 --to 5.0 --crop 1440:810:240:200`, and the extras `j_hubaddons`, `k_bikes`,
   `l_farm`, `n_dock` at `--ss 0.1` (beat lengths are set by `dur` in video.json). Build with `--no-music`.
   The extras shots (`shots/j_*` to `n_*`) were recorded from the twin's fly-through with the add-ons (twin PR 21), served
   on port 8001; the other shots are from the earlier twin on `main`.
4. Finish: `film/tools/finish.sh <build.mp4> film/siargao_film.mp4 <song.mp3> 0` cuts the plugin's intro and outro and lays
   the song under the cut from its start (the song is not committed).
