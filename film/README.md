# The 1-minute film

**[siargao_film.zip](siargao_film.zip)** holds `siargao_film.mp4`: 57 s, 1920x1080, 60 fps (the twin recorded at 30 fps), with music.
Made with PangeAI's [demoreel](https://github.com/PangeAI-Inc/demoreel) plugin (v0.5.0): PangeAI intro, titles,
six real recordings of the [3D twin](../twin/README.md), team card, "Created with PangeAI" outro.
Music: "Visionary Connection" by Kike Gutz, from the PangeAI demoreel music library.

## Every number in the film, with its receipt

| On screen | Number | Receipt |
|---|---|---|
| The problem | 108,183 residents, all in the earthquake zone | `check_city a6a427881d498520` ([call_log.csv](../data/siargao/call_log.csv)) |
| 01 Move | nine villages | `save_shapes 201072734ffd30c2`, checked by `read_sites ec96b4cb49fe466a` |
| 02 Prove | the receipts panel shown is the twin's own log of every PangeAI call | [call_log.csv](../data/siargao/call_log.csv), [twin_call_log.csv](../data/siargao/twin_call_log.csv) |
| 06 Worst case | the six worst-case layers and their today → redesign counts in the twin's panel | `check_city a6a427881d498520`, `read_sites ec96b4cb49fe466a`, layers from `export_grid 57c7b1a4a9f46a7e` |
| The result | landslide 43,320 → 0, wildfire 77,927 → 0, coastal flood 5,352 → 0 residents | today: `check_city a6a427881d498520`; redesign: zone_share 0 at all 9 sites, `read_sites ec96b4cb49fe466a` and `b46d36d41950ceda` ([table](../data/siargao/README.md#buildings-in-the-zone-today-vs-plan)) |

Claims without a number come from the plan files: sirens and walking up to refuge decks
([warning_system_v1.md](../data/siargao/warning_system_v1.md), [refuge_towers_v1.md](../data/siargao/refuge_towers_v1.md)),
lifted roads over the landslide zone ([analysis/twin/s03_roads.py](../analysis/twin/s03_roads.py)), mangrove and beach
forest on the coast ([replanting_plan.md](../data/siargao/replanting_plan.md)). Quake and liquefaction are not avoided,
and the film says so.

## How it was made (and how to rebuild it)

The film's plan is [pangeai-video/video.json](pangeai-video/video.json). The clips are recordings of the twin from `main`,
not renders made for the film.

1. Serve the twin: `cd twin && python3 -m http.server 8000`.
2. Record: `film/tools/record_all.sh` runs [tools/record_twin.cjs](tools/record_twin.cjs) for each shot in
   [shots/](shots/) (Playwright, headless Chromium with software WebGL). The page clock is virtual and moves exactly
   1/30 s per captured frame, so the fly-through plays at its true speed however slowly the software renderer draws.
   Clips 01, 03, 04, 05 are moments of the twin's own 3-minute fly-through (`twin.tour`); 02 and 06 are real clicks on
   the twin's interface (a `call_id` chip, then "All worst cases on").
3. Cut and build with demoreel: `python3 film/tools/hv_offline.py clip ...` and `... build film/pangeai-video`.
   [tools/hv_offline.py](tools/hv_offline.py) runs the plugin's `hv.py` unchanged except that GSAP is inlined from
   npm, because the CDN it normally loads from is unreachable in the cloud sandbox this was made in.
   The cuts used: `a_redesign --ss 0.2 --to 6.2`, `b_receipts --ss 0.1 --to 5.2 --crop 1500:844:420:0`,
   `c_tower --ss 0.1 --to 5.6`, `d_viaduct --ss 1.0 --to 5.2`, `e_coast --ss 1.4 --to 4.8`, `f_worst --ss 0.2 --to 6.5`.
4. Music: `hv.py music film/pangeai-video --track visionary-connection` (not committed; the build starts it at 24 s).
