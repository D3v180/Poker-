"""Kacheln für die flachen Ansichten: Dielenboden im Lampenlicht, Leder und Filz -> bilder/*.webp"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
st = np.asarray(Image.open(D + '/models/stoffe.webp').convert('RGB')).astype(float) / 255
L = [st[(i // 4) * 512:(i // 4) * 512 + 512, (i % 4) * 512:(i % 4) * 512 + 512] for i in range(8)]


def lit(h, k):
    """Licht von links oben auf ein Höhenbild"""
    gx, gy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0)
    return 1 + k * -(gx + gy)


def save(n, a, q=80):
    f = f'{D}/bilder/{n}.webp'
    Image.fromarray((a.clip(0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(f, quality=q, method=6)
    print(n, os.path.getsize(f) // 1024, 'KB')


os.makedirs(D + '/bilder', exist_ok=True)
W, H = 1800, 1200
p = np.tile(L[1], (3, 4, 1))[:H, :W]
yy, xx = np.mgrid[0:H, 0:W]
r = np.hypot((xx / W - .5) * 1.25, (yy / H - .5) * 1.05)
g = .05 + .62 * np.exp(-(r / .4) ** 2)
f = (p[..., 0] * 1.32) ** 1.5 * lit(gaussian_filter(p[..., 2], .6), 1.1)
save('boden', f[..., None] * g[..., None] * np.array([.42, .19, .075]) * .5, 74)

h = L[3]
m = lit(gaussian_filter(h[..., 2], 1.1, mode='wrap'), .75) * (.82 + .3 * h[..., 0])
im = m[..., None] * np.array([.135, .043, .02])
save('leder', im.reshape(256, 2, 256, 2, 3).mean((1, 3)), 84)


def faser(seed, s):
    return gaussian_filter(np.random.default_rng(seed).standard_normal((256, 256)), s, mode='wrap')


a, b, c = faser(2, (.5, 1.6)), faser(3, (1.6, .5)), faser(4, 9)
t = .5 + (a / a.std() + b / b.std()) * .045 + c / c.std() * .012
rgba = np.dstack([np.where(t > .5, 1, 0)] * 3 + [np.abs(t - .5) * .55]).clip(0, 1)
Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA').save(D + '/bilder/filz.webp', quality=70, alpha_quality=70, method=6)
print('filz', os.path.getsize(D + '/bilder/filz.webp') // 1024, 'KB')
