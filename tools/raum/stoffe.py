"""Acht nahtlose Oberflächen (512 px): rot = Helligkeit, grün = Rauheit, blau = Höhe -> models/stoffe.webp"""
import numpy as np, os
from PIL import Image
N = 512; g = np.random.default_rng(3); yy, xx = np.mgrid[0:N, 0:N] / N; fx = np.fft.fftfreq(N)[None] * N; fy = np.fft.fftfreq(N)[:, None] * N
def noise(p=1.6, lo=1, hi=256, sx=1, sy=1, s=None):  # Rauschen mit Richtung, nahtlos
    f = np.sqrt((fx * sx) ** 2 + (fy * sy) ** 2); a = np.where((f >= lo) & (f <= hi), np.maximum(f, 1) ** -p, 0); n = np.fft.ifft2(np.fft.fft2(g.standard_normal((N, N))) * a).real; return n / n.std()
def warp(im, dx, dy): i = np.arange(N); return im[(i[:, None] + dy.astype(int)) % N, (i[None] + dx.astype(int)) % N]
def wood(rep=7, streak=.09): # Maserung entlang y
    w = xx * rep + .42 * noise(1.8, 1, 6, 1.6, 5) ; ring = (np.sin(w * 2 * np.pi) * .5 + .5) ** 1.6; fine = noise(.7, 12, 250, .6, 14); return .74 + .13 * (ring - .5) + streak * fine * .55 + .05 * noise(1.6, 1, 8, 1, 4), fine
def out(t, r, h): return np.stack([t, r, h], -1).clip(0, 1)
L = []
n = noise(1.1, 3, 200); m = noise(2, 1, 7); L.append(out(.76 + .025 * n + .05 * m, .85 + .05 * n, .5 + .1 * n))                      # Putz
t, f = wood(10); n = 4; k = (xx * n).astype(int); e = np.abs(xx * n % 1 - .5) * 2; off = np.array([0, .47, .21, .73])[k]; ey = np.abs((yy + off) % 1 - .5) * 2; pl = k * 7 + ((yy + off) // 1).astype(int); var = np.array([.02, -.07, .06, -.02, .04, -.05, .09, .0, -.09, .03, .05, -.04, .07, -.03, .01, .06, -.06, .02, .08, -.08, .0, .03, -.05, .04, .06, -.02, .02, -.07, .05])[pl % 29]; gap = np.maximum(np.clip((e - .968) / .02, 0, 1), np.clip((ey - .994) / .004, 0, 1)); shift = np.take_along_axis(t, ((np.arange(N)[None] + pl * 91) % N), 1); L.append(out((shift + var) * (1 - .62 * gap), .55 + .1 * f * .5 + .3 * gap, .7 - .6 * gap + .06 * f)) # Dielen
t, f = wood(6, .1); L.append(out(t, .55 + .06 * f, .5 + .1 * f))                                                                        # Holz
P = np.random.default_rng(1).random((420, 2)); d1 = np.full((N, N), 9.); d2 = d1.copy()
for q in P: a = np.abs(xx - q[0]); b = np.abs(yy - q[1]); d = np.hypot(np.minimum(a, 1 - a), np.minimum(b, 1 - b)); d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
c = np.clip((d2 - d1) / .016, 0, 1); L.append(out(.62 + .16 * c + .05 * noise(1.8, 1, 9), .62 - .16 * c, c))                                     # Leder
f = noise(.35, 20, 256, .15, 9); L.append(out(.78 + .05 * f, .42 + .07 * f, .5 + .05 * f))                                               # gebürstetes Metall
a, b = noise(1.7, 1, 40) * 26, noise(1.7, 1, 40) * 26; v = np.abs(warp(noise(1.7, 1, 12), a, b)); w = np.abs(warp(noise(1.5, 2, 30), b, a)); L.append(out(.9 - .4 * np.exp(-v * 16) - .14 * np.exp(-w * 13) + .03 * noise(1.8, 1, 9), .25 + 0 * v, .5 + 0 * v)) # Marmor
q = np.sin(xx * N * np.pi / 4) * np.sin(yy * N * np.pi / 4); f = noise(.5, 20, 256, .5, 4); L.append(out(.74 + .06 * q + .06 * f + .05 * noise(1.8, 1, 8), .95 + 0 * q, .5 + .25 * q))          # Samt
n = noise(1.3, 2, 120); L.append(out(.84 + .018 * n, .6 + .05 * n, .5 + 0 * n))                                                              # glatt
im = np.zeros((N * 2, N * 4, 3)); [im.__setitem__((slice(i // 4 * N, i // 4 * N + N), slice(i % 4 * N, i % 4 * N + N)), l) for i, l in enumerate(L)]
Image.fromarray((im * 255).astype(np.uint8)).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models', 'stoffe.webp'), quality=82, method=6)
