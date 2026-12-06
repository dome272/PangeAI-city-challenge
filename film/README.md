# The 1-minute film

**[siargao_film.zip](siargao_film.zip)** holds `siargao_film.mp4`: 61 s, 1920x1080, 60 fps (the twin recorded at 30 fps),
with a female voiceover and music. Made with PangeAI's [demoreel](https://github.com/PangeAI-Inc/demoreel) plugin (v0.5.0):
title cards, real recordings of the [3D twin](../twin/README.md), a result list and the credits. Captions sit under each
clip in plain white. The plugin's fixed PangeAI intro and outro are cut off at the team's request.

- Voice: generated offline with [Kokoro](https://github.com/thewh1teagle/kokoro-onnx) (open-weight TTS, voice `af_heart`)
  from the `vo` lines in [video.json](pangeai-video/video.json), by [tools/voiceover.py](tools/voiceover.py).
- Music: "Itsy Bitsy Teenie Weenie Honolulu Strandbikini" (Caterina & Silvio), supplied by the team, ducked under the voice.

Order: title, the problem (no safe zones from earthquakes and liquefaction), the move in one shot (residents today, then
after the move, then the landslide and wildfire zones with nobody inside), then hazard by hazard (landslide roads, old
towns as day-use areas, tsunami, earthquake and liquefaction, heat and solar), a quick montage of our own extras, the
receipts, all six worst cases on, the result, credits.

## Every number in the film, with its receipt

| On screen | Number | Receipt |
|---|---|---|
| The move | nine villages; residents today (PangeAI population grid, `export_grid 57c7b1a4a9f46a7e`) and after the move (own arithmetic: each village's residents spread over its site, sum 108,183); nobody in the landslide or wildfire zones | `save_shapes 201072734ffd30c2`; zone_share 0 at all 9 sites: `read_sites ec96b4cb49fe466a`, `b46d36d41950ceda` |
| Old towns | day-use areas where nobody sleeps (no beds within 300 m of the sea) | plan rule; belt (300 m from the real shoreline) read by `read_sites 71e491c14a2ed9b0` and `919713829cafba08` ([twin_call_log.csv](../data/siargao/twin_call_log.csv)); first outline `read_sites 4cc0f548470769ef` ([master_plan_v1.md](../data/siargao/master_plan_v1.md)) |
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
   `h_homes --ss 0.8 --to 5.2`, and the extras `k_bikes`, `l_farm`, `n_dock` at `--ss 0.1` (beat lengths are set by
   `dur` in video.json). The solar beat and the first own-design beat are one continuous shot of the Village 01 hub,
   `shots/i_hub2.json`, cut `i_hub --ss 0.2 --to 3.2` and `j_hubaddons --ss 3.2 --to 7.5`, both `--crop 1600:900:160:110`.
   Its outlines on the sand heat stores, the cistern (under the square) and the bamboo yard are drawn over the recording
   by [shots/marks_hub.js](shots/marks_hub.js), placed from the twin's own scene data and following the camera.
   Build with `--no-music`.
   The move, coast, hub and extras shots (`m_move`, `e_coast2`, `i_hub2`, `k_*` to `n_*`) were recorded from the twin with
   the add-ons (twin PR 21, now on `main`), served on port 8001; the other shots are from the earlier twin on `main`.
4. Voice: `python3 film/tools/voiceover.py film/pangeai-video af_heart 1.05` (Kokoro model files in `KOKORO_DIR`).
5. Finish: `python3 film/tools/finish_vo.py film/pangeai-video <build.mp4> film/siargao_film.mp4 <song.mp3> 0` cuts the
   plugin's intro and outro, places each voice line at its beat and ducks the song under it (the song is not committed).
   The move shot is `twin.moveScene` from twin PR 21 (`shots/m_move.json`, cut `--ss 0.3 --to 15.5 --crop 1280:720:205:175 --speed 1.6`),
   the coast shot `shots/e_coast2.json` (belt layer off).
