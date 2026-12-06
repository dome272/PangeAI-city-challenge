"""Fetch today's roads and building footprints for the scene box straight from the Overture Maps release that PangeAI
serves (2026-11-18.0; PangeAI export_features call_id a3e37f561ab2d820 names it), because the toolkit's download links
cannot be reached from the build machine.

The release is a set of big GeoParquet files on a public bucket. This script reads only each file's footer, keeps the
row groups whose bbox statistics touch the scene box, and reads just those.

Output: overture_roads.geojson and overture_buildings.geojson in the folder given as argv[1] (default ../work/raw).
Run from the repo root:  python3 analysis/twin/fetch_overture.py [out_dir]
Needs: requests, pyarrow, shapely.
"""
import io, json, os, re, struct, sys, threading
from concurrent.futures import ThreadPoolExecutor
import pyarrow as pa, pyarrow.parquet as pq, pyarrow.compute as pc
import requests
from shapely import wkb
from shapely.geometry import mapping

OUT = sys.argv[1] if len(sys.argv) > 1 else '../work/raw'
RELEASE = '2026-11-18.0'
BASE = 'https://overturemaps-us-west-2.s3.amazonaws.com/'
W, E, S, N = 125.93, 126.205, 9.7125, 10.0925
local = threading.local()


def session():
    if not hasattr(local, 's'):
        local.s = requests.Session()
    return local.s


def get(url, a, b):
    for attempt in range(5):
        try:
            r = session().get(url, headers={'Range': f'bytes={a}-{b - 1}'}, timeout=120)
            r.raise_for_status()
            if len(r.content) == b - a:
                return r.content
        except Exception as e:  # network hiccup: retry
            err = e
    raise RuntimeError(f'range read failed {url} {a}-{b}: {err}')


class HttpFile(io.RawIOBase):
    """Seekable read-only file over HTTP range requests, with the tail (footer) pre-loaded."""

    def __init__(self, url, size, tail):
        self.url, self.size, self.pos = url, size, 0
        self.tail, self.tail_start = tail, size - len(tail)

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos

    def read(self, n=-1):
        if n < 0:
            n = self.size - self.pos
        a, b = self.pos, min(self.pos + n, self.size)
        self.pos = b
        if a >= self.tail_start:
            return self.tail[a - self.tail_start:b - self.tail_start]
        return get(self.url, a, b)

    def readinto(self, buf):
        d = self.read(len(buf))
        buf[:len(d)] = d
        return len(d)


def list_keys(prefix):
    out, token = [], None
    while True:
        url = BASE + '?list-type=2&prefix=' + prefix + (f'&continuation-token={requests.utils.quote(token)}' if token else '')
        x = session().get(url, timeout=60).text
        out += [(k, int(z)) for k, z in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>', x)]
        m = re.search(r'<NextContinuationToken>([^<]+)<', x)
        if not m:
            return out
        token = m.group(1)


def read_file(args):
    key, size, columns = args
    url = BASE + key
    n = struct.unpack('<I', get(url, size - 8, size)[:4])[0]
    tail = get(url, size - 8 - n, size)
    f = pq.ParquetFile(pa.PythonFile(HttpFile(url, size, tail), mode='r'))
    md, names = f.metadata, f.schema.names
    paths = [md.row_group(0).column(i).path_in_schema for i in range(md.num_columns)] if md.num_row_groups else []
    ix = {k: paths.index(f'bbox.{k}') for k in ('xmin', 'xmax', 'ymin', 'ymax')}
    groups = []
    for g in range(md.num_row_groups):
        rg = md.row_group(g)
        st = {k: rg.column(i).statistics for k, i in ix.items()}
        if any(v is None or not v.has_min_max for v in st.values()):
            groups.append(g)
            continue
        if st['xmin'].min <= E and st['xmax'].max >= W and st['ymin'].min <= N and st['ymax'].max >= S:
            groups.append(g)
    if not groups:
        return None
    t = f.read_row_groups(groups, columns=[c for c in columns if c in names] + ['bbox'])
    bb = t['bbox'].combine_chunks()
    keep = pc.and_(pc.and_(pc.less_equal(pc.struct_field(bb, 'xmin'), E), pc.greater_equal(pc.struct_field(bb, 'xmax'), W)),
                   pc.and_(pc.less_equal(pc.struct_field(bb, 'ymin'), N), pc.greater_equal(pc.struct_field(bb, 'ymax'), S)))
    t = t.filter(keep).drop_columns(['bbox'])
    print(f'  {key[-58:-13]}: {len(groups)} of {md.num_row_groups} row groups, {t.num_rows} rows', flush=True)
    return t if t.num_rows else None


def fetch(theme_type, columns, out_name, props):
    keys = list_keys(f'release/{RELEASE}/{theme_type}/')
    print(theme_type, len(keys), 'files', flush=True)
    with ThreadPoolExecutor(6) as ex:
        tables = [t for t in ex.map(read_file, [(k, z, columns) for k, z in keys]) if t is not None]
    feats = []
    for t in tables:
        for row in t.to_pylist():
            g = wkb.loads(row.pop('geometry'))
            feats.append({'type': 'Feature', 'properties': props(row), 'geometry': mapping(g)})
    json.dump({'type': 'FeatureCollection', 'source': f'Overture Maps {RELEASE}, {theme_type}, clipped to bbox {W},{S},{E},{N}',
               'features': feats}, open(os.path.join(OUT, out_name), 'w'))
    print('wrote', out_name, len(feats), flush=True)


def road_props(r):
    names = r.get('names') or {}
    flags = [f for x in (r.get('road_flags') or []) for f in (x.get('values') or [])]
    surf = [x.get('value') for x in (r.get('road_surface') or [])]
    return {'id': r['id'], 'subtype': r.get('subtype'), 'class': r.get('class'), 'subclass': r.get('subclass'),
            'name': names.get('primary'), 'flags': sorted(set(flags)), 'surface': surf[0] if surf else None}


def building_props(r):
    src = sorted({x.get('dataset') for x in (r.get('sources') or []) if x.get('dataset')})
    return {'id': r['id'], 'height': r.get('height'), 'num_floors': r.get('num_floors'), 'class': r.get('class'),
            'subtype': r.get('subtype'), 'sources': src}


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    which = sys.argv[2] if len(sys.argv) > 2 else 'all'
    if which in ('all', 'roads'):
        fetch('theme=transportation/type=segment', ['id', 'geometry', 'subtype', 'class', 'subclass', 'names', 'road_flags', 'road_surface'],
              'overture_roads.geojson', road_props)
    if which in ('all', 'buildings'):
        fetch('theme=buildings/type=building', ['id', 'geometry', 'height', 'num_floors', 'class', 'subtype', 'sources'],
              'overture_buildings.geojson', building_props)
