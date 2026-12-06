"""Step 2: today's base map, 10 m.

Land  = the Sentinel-2 true-colour pair of 2019-08-10 (find_scenes 9ff371b1202970ca north, 0d8993bc7c2ebf17 south),
        brightened. Nothing is painted on the land.
Sea   = redrawn, because the scenes carry sun glint and sensor stripes over water. Reef flats and shallows are taken
        from the image itself (green minus red is high over shallow sand and reef), the rest is a plain deep blue.
Output: twin/data/basemap_today.webp, cache/basemap.npz (land RGB, shallowness, sea RGB) for the plan base map.
"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from common import *

DEEP = np.array([14, 58, 92], 'float32')          # open water; the page's sea colour must match this
MID = np.array([24, 110, 138], 'float32')
TURQ = np.array([70, 196, 190], 'float32')
SAND = np.array([196, 226, 204], 'float32')


def mosaic():
    n, s = raw('s2_2019_north.tif').astype('float32'), raw('s2_2019_south.tif').astype('float32')
    vn, vs = n.sum(0) > 0, s.sum(0) > 0
    r1, r0 = np.where(vn.any(1))[0][-1], np.where(vs.any(1))[0][0]
    w = np.clip((r1 - 60 - np.arange(LC_H)) / (r1 - 60 - (r0 + 60)), 0, 1)[:, None]   # feather across the overlap
    w = np.where(vn, w, 0.0)
    w = np.where(vs, w, 1.0)
    return n * w + s * (1 - w)


def grade(rgb):
    """Lift the dark L2A true colour: levels, gamma, a little saturation."""
    x = np.clip((rgb - 14) / (168 - 14), 0, 1) ** 0.78
    lum = (0.299 * x[0] + 0.587 * x[1] + 0.114 * x[2])[None]
    x = np.clip(lum + (x - lum) * 1.18, 0, 1)
    return x * 255


if __name__ == '__main__':
    sat = mosaic()
    lc = raw('worldcover_2021.tif')[0]
    t = cache_load('terrain')
    d_land = t['d_land']
    water = lc == 80
    land_rgb = grade(sat)

    # shallowness 0..1 from the image, water pixels only; calm it and drop single-pixel noise
    gr = nd.gaussian_filter(sat[1] - sat[0], 1.2)
    shallow = np.clip((gr - 9) / 42, 0, 1) * water
    # sensor stripes leave thin straight lines far offshore: keep only shallows with some width, within 6 km of land
    shallow *= (nd.grey_opening(shallow, size=7) > 0.03) & (d_land < 6000)
    bright = nd.gaussian_filter(sat.mean(0), 0.8)
    foam = np.clip((bright - 150) / 60, 0, 1) * water * (shallow > 0.05)     # surf lines on the reef crest
    # mangrove creeks and river mouths: narrow water inside land reads muddy green-brown, keep it darker and greener
    near = np.clip(1 - d_land / 70, 0, 1) * water

    s = shallow[None]
    sea = DEEP[:, None, None] * (1 - np.clip(s * 2.2, 0, 1)) + MID[:, None, None] * np.clip(s * 2.2, 0, 1)
    k = np.clip((s - 0.25) / 0.45, 0, 1)
    sea = sea * (1 - k) + TURQ[:, None, None] * k
    k = np.clip((s - 0.7) / 0.3, 0, 1) ** 1.5
    sea = sea * (1 - k) + SAND[:, None, None] * k
    creek = np.array([40, 92, 96], 'float32')[:, None, None]
    kc = near[None] * (1 - np.clip(s * 3, 0, 1)) * 0.75
    sea = sea * (1 - kc) + creek * kc
    sea = sea * (1 - foam[None] * 0.85) + 255 * foam[None] * 0.85
    # fade to the plain deep colour towards the edge of the scene so the open sea continues seamlessly
    yy, xx = np.mgrid[0:LC_H, 0:LC_W]
    edge = np.minimum.reduce([xx, yy, LC_W - 1 - xx, LC_H - 1 - yy]).astype('float32')
    ke = np.clip(1 - edge / 160, 0, 1)[None] ** 1.5
    sea = sea * (1 - ke) + DEEP[:, None, None] * ke

    # soft one-pixel blend at the shoreline
    a = nd.gaussian_filter(water.astype('float32'), 0.7)[None]
    out = land_rgb * (1 - a) + sea * a
    out8 = np.clip(out, 0, 255).astype('uint8').transpose(1, 2, 0)
    Image.fromarray(out8).save(f'{OUT}/basemap_today.webp', quality=90, method=6)
    cache_save('basemap', land=np.clip(land_rgb, 0, 255).astype('uint8'), sea=np.clip(sea, 0, 255).astype('uint8'),
               shallow=(shallow * 255).astype('uint8'))
    import os, sys
    print('basemap_today.webp', os.path.getsize(f'{OUT}/basemap_today.webp') // 1024, 'KB')
    if len(sys.argv) > 1:   # previews for checking by eye
        im = Image.fromarray(out8)
        im.resize((825, 1140), Image.LANCZOS).save(sys.argv[1] + '/today_all.png')
        im.crop((2500, 3500, 3300, 4300)).save(sys.argv[1] + '/today_GL.png')
        im.crop((300, 2300, 1100, 3100)).save(sys.argv[1] + '/today_DC.png')
