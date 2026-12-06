"""Step 14: the voice-over of the fly-through.

One spoken line for each scene of twin/js/tour.js, written here in plain words. The few numbers a line speaks are read
from twin/data/twin.json and rounded to the nearest thousand, so the voice cannot drift from the captions. The step stops
if the scene seconds here no longer match tour.js, or if a line is longer than its scene.

Voice: Kokoro (open-weight TTS, Apache-2.0, runs offline), voice af_heart at speed 1.05, the same as the film
(film/tools/voiceover.py). Model files kokoro-v1.0.onnx and voices-v1.0.bin from github.com/thewh1teagle/kokoro-onnx
releases, saved as kokoro.onnx and voices.bin in KOKORO_DIR. Needs ffmpeg for the mp3 files.

Output: twin/audio/NN.mp3 (one per scene), twin/data/narration.json
Usage: python3 analysis/twin/s14_narration.py [--text]     (--text only checks and writes the lines, no audio)
"""
import json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'twin')
T = json.load(open(os.path.join(OUT, 'data', 'twin.json')))
END, VOICE, SPEED, GAP = 180, 'af_heart', 1.05, 0.25

ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split()
def words(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10 - 2] + ('-' + ONES[n % 10] if n % 10 else '')
    return ONES[n // 100] + ' hundred' + (' and ' + words(n % 100) if n % 100 else '')
num = lambda s: float(str(s).split(' ')[0].replace(',', ''))
thousand = lambda v: words(round(num(v) / 1000)) + ' thousand'

today = {r['hazard'].split(' (')[0]: r['residents'] for r in T['today_rows']}
plan = {r['hazard']: r['plan'] for r in T['exposure']}
for h in ('Landslide', 'Wildfire', 'Coastal flood'):
    assert plan[h] == '0', (h, plan[h])            # the lines below say zero
shelters = int(T['facts']['shelters_total'])
assert float(T['facts']['shelters_within_1km_pct']) > 99, 'the shelter line says almost everyone'

LINES = [
    (0, f"This is Siargao today. {thousand(T['stats']['residents_2025']).capitalize()} people live on this island."),
    (6, "Every bright square is a hundred metres wide, and shows where they live. Many live close to the sea."),
    (14, "General Luna. Today the town stands right at the water, in the path of storm tides."),
    (22, f"Inland is not safe either. {thousand(today['Landslide']).capitalize()} live in the landslide zone, {thousand(today['Wildfire'])} in the wildfire zone."),
    (30, "The whole island shakes. So the plan avoids what it can: nine village sites, outside the landslide, wildfire and flood zones."),
    (39, "The redesign. Everyone moves inland. Residents in the landslide, wildfire and coastal flood zones all drop to zero."),
    (48, "Village One is the island hub, built around a raised shelter that is also a school, a hospital and a market."),
    (56, "A cistern stores rain, sand silos store solar heat, and a yard builds bamboo homes."),
    (62, f"{words(shelters).capitalize()} shelters put almost everyone within one kilometre. This one is cut into limestone, for typhoons and heat."),
    (70, "Homes are light and low, on raft foundations that can be levelled again after a quake."),
    (77, "Bike lanes link the homes. Metal roofs and a bare strip keep fire away."),
    (83, "After a strong quake, go up, on foot. Refuge towers stand within a short walk."),
    (90, "The island sounds its own alarm: sensors, sirens, and walkway lights that run to the nearest refuge."),
    (98, "Each village farms its own land, with a raised mound as a refuge for animals."),
    (104, "Where roads cross the landslide zone, they are lifted above the forest, with a bike path alongside."),
    (112, "The surf stays. Cloud Nine becomes a place for the day, with its own refuge tower."),
    (119, "Boats go electric and charge at solar docks. At night the beaches stay dark, for nesting turtles."),
    (126, "General Luna, redesigned. Nobody sleeps within three hundred metres of the sea, and the land is replanted."),
    (133, "Now the worst cases. Coastal flood, a thousand-year storm tide. Nobody lives in the zone."),
    (141, f"Landslide. {thousand(today['Landslide']).capitalize()} residents in the zone today. In the redesign, zero."),
    (148, f"Wildfire. {thousand(today['Wildfire']).capitalize()} today. In the redesign, zero."),
    (154, "Heat covers the island. The answer is canopy, solar cooling and cool shelters."),
    (160, "Liquefaction cannot be avoided. So every home stands on a raft, and we say so openly."),
    (167, "Earthquake. The whole island shakes, so everything is built for it."),
    (174, "What siting can avoid is at zero. The rest is built for, and stated openly."),
]

# the scene seconds must be the ones the fly-through uses
tour = open(os.path.join(OUT, 'js', 'tour.js')).read()
block = tour[tour.index('  const C = ['):tour.index('  const ev = [')]
secs = [int(m) for m in re.findall(r'^    \[(\d+), `', block, re.M)]
assert secs == [t for t, _ in LINES], ('scene seconds differ from tour.js', secs)
assert f'const END = {END};' in tour

if '--text' in sys.argv:
    for t, line in LINES: print('%3d  %s' % (t, line))
    sys.exit(0)

import soundfile as sf
from kokoro_onnx import Kokoro
md = os.environ.get('KOKORO_DIR', os.path.expanduser('~/tts'))
k = Kokoro(os.path.join(md, 'kokoro.onnx'), os.path.join(md, 'voices.bin'))
os.makedirs(os.path.join(OUT, 'audio'), exist_ok=True)
out, late = [], []
for i, (t, line) in enumerate(LINES):
    s, sr = k.create(line, voice=VOICE, speed=SPEED, lang='en-us')
    dur, room = len(s) / sr, (LINES[i + 1][0] if i + 1 < len(LINES) else END) - t
    name = '%02d.mp3' % i
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        sf.write(f.name, s, sr)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-ac', '1', '-ar', '24000', '-b:a', '48k', '-map_metadata', '-1', '-fflags', '+bitexact',
                        os.path.join(OUT, 'audio', name)], check=True)
    print('%3d  %.2f of %d s  %s' % (t, dur, room, line))
    if dur > room - GAP: late.append((t, round(dur, 2), room))
    out.append({'t': t, 'file': name, 'secs': round(dur, 2), 'text': line})
assert not late, ('lines longer than their scene', late)
json.dump({'built_by': 'analysis/twin/s14_narration.py', 'voice': f'Kokoro {VOICE}, speed {SPEED} (open-weight TTS, Apache-2.0)', 'lines': out},
          open(os.path.join(OUT, 'data', 'narration.json'), 'w'), indent=1, ensure_ascii=False)
print('narration: %d lines, %.0f s of speech, %d KB' % (len(out), sum(o['secs'] for o in out), sum(os.path.getsize(os.path.join(OUT, 'audio', o['file'])) for o in out) / 1024))
