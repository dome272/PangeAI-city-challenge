"""Pack the early warning system (warning_system_v1.md) into one data file for the 3D twin.
Run from the repo root after analysis/warning_sirens.py and warning_sensors.py: python analysis/warning_system_pack.py
"""
import json
D = "data/siargao/"
U = {"gma_tsunami": "https://www.gmanetwork.com/news/topstories/nation/954321/phivolcs-only-2-to-15-minutes-to-evacuate-if-magnitude-8-7-quake-hits-ph-trench/story/",
     "pagasa_wind": "https://pagasa.dost.gov.ph/learning-tools/tropical-cyclone-wind-signal",
     "mb_surge": "https://mb.com.ph/2025/11/07/what-pagasas-storm-surge-warnings-mean-for-coastal-areas",
     "cdn_rain": "https://cebudailynews.inquirer.net/546122/explainer-what-do-color-coded-rainfall-warnings-mean",
     "gma_heat": "https://www.gmanetwork.com/news/weather/content/981464/explainer-how-hot-is-too-hot-understanding-the-heat-index/story",
     "nolasco": "https://doi.org/10.1007/s11069-017-3081-2"}
own = "own estimate"
sir = json.load(open(D + "warning_sirens_v1.geojson"))["features"]
pts = []
for f in json.load(open(D + "warning_sensors_v1.geojson"))["features"]:
    q = dict(f["properties"]); q["host"] = None; q["source"] = "position by Dominic, about 200 m error"
    pts.append(q)
for f in sir:
    p = f["properties"]; x, y = f["geometry"]["coordinates"][:2]
    pts.append({"id": p["id"], "kind": "siren", "lon": x, "lat": y, "host": p["on"], "mount": p["mount"],
                "status": "agreed by Dominic 2026-12-06",
                "rule": "siren with voice and 360 degree light on an existing plan structure"})
vil = {f["id"]: f["properties"] for f in json.load(open(D + "villages_v1.geojson"))["features"]}
shel = {f["properties"]["id"]: f["geometry"]["coordinates"] for f in json.load(open(D + "shelters_v3.geojson"))["features"]}
def hub(v):
    return vil[v]["lon"], vil[v]["lat"]
x, y = hub("V01")
pts.append({"id": "WC", "kind": "control_centre", "lon": x, "lat": y, "host": "hub V01", "rule": "in the island hub next to grid control and hospital"})
pts.append({"id": "WC-backup", "kind": "backup_centre", "lon": shel["R1"][0], "lat": shel["R1"][1], "host": "R1", "rule": "mirror copy in the V05 underground shelter"})
for v in ["V01", "V02", "V04", "V08"]:
    x, y = hub(v)
    pts.append({"id": "AWS-" + v, "kind": "weather_station", "lon": x, "lat": y, "host": "hub " + v, "rule": "weather station at the village hub"})
pts.append({"id": "AWS-V05", "kind": "weather_station", "lon": shel["R1"][0], "lat": shel["R1"][1], "host": "R1", "rule": "weather station at the V05 hub, which sits on shelter R1"})
for d, n in [("D03", "Dapa"), ("D02", "General Luna")]:
    c = [s for s in sir if s["properties"]["on"] == d][0]["geometry"]["coordinates"]
    pts.append({"id": "AWS-" + d, "kind": "weather_station", "lon": c[0], "lat": c[1], "host": d, "rule": "weather station at " + n + " old town (drawn at the day-use tower)"})
out = {
 "note": "Early warning system v1. Design by Dominic (2026-12-06), see warning_system_v1.md. Nothing here is a PangeAI output.",
 "village_names": {"V01": "Cookie", "V02": "Marshmallow", "V03": "Waffle", "V04": "Pudding", "V05": "Gummibär", "V06": "Donut", "V07": "Lollipop", "V08": "Cupcake", "V09": "Pretzel"},
 "points": pts,
 "sensor_rules": [
  {"kind": "seismic", "count": 6, "rule": "easternmost inland point outside the coast belt at five latitudes facing the trench, plus one reference at the V01 hub"},
  {"kind": "tide_gauge", "count": 6, "rule": "shore at Dapa, General Luna, Del Carmen, and three Pacific-facing points off V07, V04 and the north tip. TG-Lollipop, TG-Pudding and TG-North are drawn inland (16, 25 and 88 m on PangeAI elevation) and must move to the waterline"},
  {"kind": "slope_station", "count": 14, "rule": "nearest ground steeper than 16 degrees within 1.5 km of each village, up to 2 per village; none near V02 and V04. 13 of 14 points are 16 degrees or steeper on PangeAI's slope layer; all 14 are in PangeAI's landslide zone"},
  {"kind": "smoke_camera", "count": 5, "rule": "five highest points at least 6 km apart"},
  {"kind": "radio_mast", "count": 1, "rule": "above the V01 hub"}],
 "pangeai_receipts": {
  "siren hosts, shelters and village towers: outside coastal flood, river flood, landslide and wildfire zones": "shelter_hazard_check_v1.csv (read_sites 4e41c9a0d0f8d6bf, 24ff3e29285eac03, 4926457496d7c83c, f62846deab503b73, bfbed2e446e06c34)",
  "day-use towers D01-D04: outside flood and landslide zones, inside wildfire zone": "read_sites b9cda6697c1ddf39",
  "sensor sites (32 points, per-point flags in warning_sensor_check_v1.csv)": "read_sites 5ae5236b36a8a0f1, 1259033e4722ddee, 7f4a28b8fda0b4d7"},
 "siren_reach": json.load(open(D + "warning_sirens_v1.json")),
 "lead_times": [
  {"hazard": "Trench earthquake", "first_warning": "own seismic stations", "lead_time": "0 to about 10 s", "go_to": "drop, cover, hold", "source": own},
  {"hazard": "Local tsunami", "first_warning": "own shaking trigger, tide gauges, PHIVOLCS", "lead_time": "2 to 15 min", "go_to": "refuge towers, refuge decks, high ground; never underground", "source": "PHIVOLCS via GMA News", "url": U["gma_tsunami"]},
  {"hazard": "Distant tsunami", "first_warning": "PHIVOLCS", "lead_time": "hours", "go_to": "same as local tsunami", "source": own},
  {"hazard": "Typhoon wind", "first_warning": "PAGASA wind signals", "lead_time": "36 h (Signal 1) to 12 h (Signals 4 and 5)", "go_to": "underground and raised shelters", "source": "PAGASA", "url": U["pagasa_wind"]},
  {"hazard": "Storm surge", "first_warning": "PAGASA surge warnings, own tide gauges", "lead_time": "hours to a day", "go_to": "out of the coast belt and low ground", "source": own},
  {"hazard": "Landslide, flash flood", "first_warning": "PAGASA rainfall warnings, own slope stations", "lead_time": "about 1 to 6 h", "go_to": "away from slopes and streams, to the hub", "source": own},
  {"hazard": "Extreme heat", "first_warning": "PAGASA heat index, own weather stations", "lead_time": "about 1 day", "go_to": "cool rooms in the shelters", "source": own},
  {"hazard": "Wildfire", "first_warning": "own ridge cameras", "lead_time": "minutes to hours", "go_to": "upwind, away from the fire line", "source": own}],
 "thresholds": [
  {"hazard": "Typhoon wind", "yellow": "Signal 1: 39 to 61 km/h within 36 h", "orange": "Signal 2: 62 to 88 km/h within 24 h", "red": "Signal 3 or higher: 89 km/h or more within 18 h; doors lock at Signal 4", "source": "PAGASA wind signals; colour mapping own", "url": U["pagasa_wind"]},
  {"hazard": "Storm surge", "yellow": "0.5 to 1 m", "orange": "1.1 to 3 m", "red": "over 3 m", "source": "PAGASA via Manila Bulletin", "url": U["mb_surge"]},
  {"hazard": "Rain, landslide, flash flood", "yellow": "7.5 to 15 mm in 1 h, or slope station at 70% of its curve (own)", "orange": "15 to 30 mm in 1 h, or curve crossed", "red": "30 mm or more in 1 h, or curve crossed with saturated soil or tilt", "source": "PAGASA via Cebu Daily News; curve I = 6.46 D^-0.28 from Nolasco-Javier and Kumar 2018", "url": U["cdn_rain"], "url_curve": U["nolasco"]},
  {"hazard": "Local tsunami", "yellow": None, "orange": None, "red": "shaking 20 s or longer, offshore estimate M6.5 or more, 0.5 m sea-level change, or PHIVOLCS warning", "source": own},
  {"hazard": "Distant tsunami", "yellow": "PHIVOLCS information, no threat", "orange": "PHIVOLCS advisory, beaches closed", "red": "PHIVOLCS warning", "source": "own mapping of PHIVOLCS bulletin types"},
  {"hazard": "Earthquake", "yellow": None, "orange": None, "red": "two stations detect a P wave and estimated village shaking is strong", "source": own},
  {"hazard": "Heat", "yellow": "heat index 33 to 41 C", "orange": "42 to 51 C", "red": "52 C or more", "source": "PAGASA via GMA News", "url": U["gma_heat"]},
  {"hazard": "Wildfire", "yellow": "14 dry days with under 5 mm rain", "orange": "smoke flagged by a camera", "red": "fire confirmed within 2 km of a village", "source": own}],
 "siren_tones": [
  {"hazard": "Earthquake", "tone": "three short rapid beeps", "light": "flashing white", "voice": "Earthquake. Drop, cover, hold.", "source": own},
  {"hazard": "Tsunami", "tone": "long rising and falling wail, 3 min", "light": "flashing red", "voice": "Tsunami. Leave the coast. Walk uphill now.", "source": own},
  {"hazard": "Typhoon and surge", "tone": "steady tone, 1 min, hourly", "light": "amber, then red", "voice": "Storm mode. Go to your shelter by [time].", "source": own},
  {"hazard": "Landslide and flood", "tone": "two-tone alternating", "light": "blue", "voice": "Landslide risk. Move away from slopes and streams.", "source": own},
  {"hazard": "Heat", "tone": "single chime", "light": "orange", "voice": "Heat danger. Cool rooms are open.", "source": own},
  {"hazard": "Wildfire", "tone": "pulsed horn", "light": "purple", "voice": "Fire near [village]. Follow the lights upwind.", "source": own},
  {"hazard": "All clear", "tone": "one long steady tone", "light": "green", "voice": "All clear for [hazard].", "source": own}],
 "local_tsunami_timeline_s": [[0, "rupture, assumed about 80 km offshore"], [13, "P wave at east-side stations"], [16, "quake tone, grid trips"], [20, "tsunami wail if offshore estimate is M6.5 or more"], [45, "tsunami wail from 20 s of shaking at a siren (fallback)"], [120, "tide gauges confirm or cancel (1 to 2 min)"], [900, "first wave possible from 2 min, latest 15 min (PHIVOLCS range)"]],
 "timeline_source": own}
json.dump(out, open(D + "warning_system_v1.json", "w"), indent=1, ensure_ascii=False)
print(len(pts), "points")
