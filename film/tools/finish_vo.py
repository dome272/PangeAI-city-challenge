"""Finishes the film: cuts demoreel's fixed intro (3 s) and outro (5 s) off a silent build, lays the music under it,
puts each beat's voiceover (vo/<id>.wav) at the start of its beat (+ VO_LEAD s), ducks the music under the voice,
and fades out over the last second.
Usage: python3 finish_vo.py <work dir> <build.mp4> <out.mp4> <music> [music start s]"""
import json, os, subprocess, sys
d, build, out, music = sys.argv[1:5]; mstart = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
LEAD = float(os.environ.get("VO_LEAD", "0.15"))
probe = lambda p: float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout)
v = json.load(open(os.path.join(d, "video.json")))
t, starts = 0.0, {}
for b in v["beats"]:
    starts[b["id"]] = t
    t += probe(os.path.join(d, "seg", b["id"] + ".mp4"))
L = round(probe(build) - 3.0 - 5.0, 3); fo = L - 1.0
cmd = ["ffmpeg", "-y", "-v", "error", "-ss", "3.0", "-t", str(L), "-i", build, "-ss", str(mstart), "-t", str(L), "-i", music]
vos = []
for b in v["beats"]:
    if not b.get("vo"):
        continue
    parts = b["vo"] if isinstance(b["vo"], list) else [[0, b["vo"]]]
    for i, (at, _) in enumerate(parts):
        name = b["id"] + ("" if i == 0 else "_%d" % i)
        if os.path.exists(os.path.join(d, "vo", name + ".wav")):
            vos.append((name, starts[b["id"]] + at))
fc, labels = [], []
for i, (bid, st) in enumerate(vos):
    cmd += ["-i", os.path.join(d, "vo", bid + ".wav")]
    ms = int((st + LEAD) * 1000)
    fc.append("[%d:a]aresample=48000,aformat=channel_layouts=stereo,adelay=%d|%d[v%d]" % (i + 2, ms, ms, i)); labels.append("[v%d]" % i)
fc.append("%samix=inputs=%d:normalize=0:duration=longest,apad,atrim=duration=%s,loudnorm=I=-15:TP=-1.5,asplit=2[vo][vok]" % ("".join(labels), len(labels), L))
fc.append("[1:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-21:TP=-3[m0]")
fc.append("[m0][vok]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=450[md]")
fc.append("[md][vo]amix=inputs=2:normalize=0,afade=t=in:d=0.15,afade=t=out:st=%s:d=1,alimiter=limit=0.95[a]" % fo)
fc.append("[0:v]fade=t=out:st=%s:d=1[v]" % fo)
subprocess.run(cmd + ["-filter_complex", ";".join(fc), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "17", "-preset", "medium",
                      "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-t", str(L), out], check=True)
print(out, L, "s")
