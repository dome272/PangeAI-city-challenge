"""Runs demoreel's hv.py unchanged, except that GSAP is inlined from the npm package instead of loaded from
cdn.jsdelivr.net (that CDN is unreachable from some cloud sandboxes, and HyperFrames then refuses to render).
Usage: python3 hv_offline.py <any hv.py arguments>.  HV_PY can point at hv.py; default is the installed plugin."""
import glob, importlib.util, os, subprocess, sys

HV = os.environ.get("HV_PY") or sorted(glob.glob(os.path.expanduser("~/.claude/plugins/cache/demoreel/demoreel/*/skills/demoreel/scripts/hv.py")))[-1]
cache = os.path.expanduser("~/.cache/demoreel/gsap-3.15.0")
js = os.path.join(cache, "package", "dist", "gsap.min.js")
if not os.path.isfile(js):
    os.makedirs(cache, exist_ok=True)
    subprocess.run(["npm", "pack", "gsap@3.15.0", "-q"], cwd=cache, check=True)
    subprocess.run(["tar", "xzf", "gsap-3.15.0.tgz"], cwd=cache, check=True)
GSAP = open(js, encoding="utf-8").read()
TAG = '<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>'

spec = importlib.util.spec_from_file_location("hv", HV)
hv = importlib.util.module_from_spec(spec)
sys.modules["hv"] = hv
spec.loader.exec_module(hv)
_page = hv.page
hv.page = lambda *a, **k: _page(*a, **k).replace(TAG, "<script>" + GSAP + "</script>")
if os.environ.get("HV_NO_EMPH", "1") == "1":   # all text plain white: drop the gradient emphasis everywhere
    _words = hv.words
    hv.words = lambda t, *a, **k: _words(t.replace("*", ""), *a, **k)
sys.argv[0] = HV
hv.main()
