"""Verpackt das gerechnete Licht: glättet Restrauschen, speichert Wurzel der Helligkeit -> models/licht.webp"""
import numpy as np, sys, os
from PIL import Image
from scipy.ndimage import gaussian_filter, median_filter
p = np.load(sys.argv[1]).astype(np.float32); K = 6.; m = (p.sum(2) > 1e-6).astype(np.float32); s = p.shape[0] / 2048
q = np.stack([median_filter(p[..., i], 3) for i in range(3)], -1); w = gaussian_filter(m, 1.1 * s) + 1e-6; q = np.stack([gaussian_filter(q[..., i] * m, 1.1 * s) for i in range(3)], -1) / w[..., None]
for r in (3, 8, 20): f = gaussian_filter(m, r) + 1e-6; fill = np.stack([gaussian_filter(q[..., i] * m, r) for i in range(3)], -1) / f[..., None]; e = (m == 0) & (f > 1e-4); q[e] = fill[e]; m = np.maximum(m, e)
print('Mittel', p[p.sum(2) > 0].mean(), '99%', np.percentile(p, 99)); Image.fromarray((np.sqrt((q / K).clip(0, 1)) * 255 + .5).astype(np.uint8)).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models', 'licht.webp'), quality=90, method=6)
