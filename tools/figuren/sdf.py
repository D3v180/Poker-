"""Weiches Modellieren mit Abstandsfunktionen: Formen verschmelzen, ausschneiden, einfärben, dann als Netz ausgeben.
Koordinaten wie in three.js: x links, y oben, z nach vorn (Blickrichtung der Figur)."""
import numpy as np, fast_simplification
from skimage.measure import marching_cubes

def rot(rx=0, ry=0, rz=0):
    x, y, z = np.radians([rx, ry, rz]); cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
clamp = lambda v, a=0., b=1.: np.minimum(b, np.maximum(a, v))

class Prim:
    def __init__(s, f, sym=False): s.f, s.sym = f, sym
    def __call__(s, P):
        if s.sym: P = P.copy(); P[:, 0] = np.abs(P[:, 0])
        return s.f(P)
def loc(P, c, r): Q = P - np.array(c, float); return Q if r is None else Q @ rot(*r)
def ell(c, r, ro=None, sym=False):
    r = np.array(r if np.ndim(r) else [r] * 3, float)
    def f(P): Q = loc(P, c, ro); k0 = np.linalg.norm(Q / r, axis=1); k1 = np.linalg.norm(Q / r ** 2, axis=1); return np.where(k1 < 1e-9, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
    return Prim(f, sym)
def cap(a, b, ra, rb=None, sym=False, flat=None):
    a, b = np.array(a, float), np.array(b, float); rb = ra if rb is None else rb
    def f(P):
        pa, ba = P - a, b - a; h = clamp(pa @ ba / (ba @ ba)); q = pa - h[:, None] * ba
        if flat is not None: q = q * np.array(flat)
        return np.linalg.norm(q, axis=1) - (ra + (rb - ra) * h)
    return Prim(f, sym)
def box(c, h, r=.01, ro=None, sym=False):
    h = np.array(h, float) - r
    def f(P): q = np.abs(loc(P, c, ro)) - h; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return Prim(f, sym)
def tor(c, R, r, ro=None, sym=False, sq=1.):  # Achse y
    def f(P): Q = loc(P, c, ro); q = np.hypot(np.hypot(Q[:, 0], Q[:, 2]) - R, Q[:, 1] * sq); return q - r
    return Prim(f, sym)
def cyl(c, r, h, e=.006, ro=None, sym=False, r2=None):  # Achse y, r unten, r2 oben
    def f(P):
        Q = loc(P, c, ro); t = clamp((Q[:, 1] + h) / (2 * h)); R = r if r2 is None else r + (r2 - r) * t
        dx, dy = np.hypot(Q[:, 0], Q[:, 2]) - R + e, np.abs(Q[:, 1]) - h + e; return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - e
    return Prim(f, sym)
def fn(f, sym=False): return Prim(f, sym)

FUR, CLOTH, SKIN, HARD, METAL, GLOSS = [np.array(v, float) for v in ([.86, 0, 1, .0], [.9, 0, .55, .5], [.52, 0, .35, 1.], [.45, 0, 0, 1.], [.27, 1, 0, 1.], [.12, 0, 0, 1.])]  # Rauheit, Metall, Flaum, Struktur (0 Fell, .5 Stoff, 1 glatt)

class Solid:
    def __init__(s): s.ops = []
    def add(s, p, col, mat=FUR, k=.03, soft=.006): s.ops.append(('u', p, k, hexc(col), mat, soft)); return s
    def cut(s, p, k=.01, col=None, mat=FUR): s.ops.append(('s', p, k, None if col is None else hexc(col), mat, .003)); return s
    def paint(s, p, col, soft=.02, mat=None): s.ops.append(('p', p, 0, hexc(col), mat, soft)); return s
    def bump(s, f): s.ops.append(('b', f, 0, None, None, 0)); return s
    def d(s, P): return s.eval(P, False)[0]
    def eval(s, P, color=True):
        d = np.full(len(P), 9.); C = np.zeros((len(P), 3)); M = np.zeros((len(P), 4)); first = True
        for o, p, k, c, m, soft in s.ops:
            q = p(P)
            if o == 'u':
                if first: d = q; first = False; C[:] = c; M[:] = m; continue
                if color: w = clamp(.5 + .5 * (d - q) / soft)[:, None]; C = C * (1 - w) + c * w; M = M * (1 - w) + m * w
                if k > 0: h = clamp(.5 + .5 * (d - q) / k); d = d + (q - d) * h - k * h * (1 - h)
                else: d = np.minimum(d, q)
            elif o == 's':
                if color and c is not None: w = clamp(.5 + .5 * (-q - d) / soft)[:, None]; C = C * (1 - w) + c * w; M = M * (1 - w) + m * w
                if k > 0: h = clamp(.5 - .5 * (d + q) / k); d = d + (-q - d) * h + k * h * (1 - h)
                else: d = np.maximum(d, -q)
            elif o == 'b': d = d + q
            elif color:
                w = clamp(.5 - q / soft)[:, None]; C = C * (1 - w) + c * w
                if m is not None: M = M * (1 - w) + m * w
        return d, C, M

class Inlay:
    """Dünne, scharf begrenzte Auflage auf einer Form (Hemd, Revers, Fellzeichnung)."""
    def __init__(s, base, region, off, col, mat=CLOTH, r=.004): s.base, s.region, s.off, s.c, s.m, s.r = base, region, off, hexc(col), mat, r
    def d(s, P):
        a, b = s.base.d(P) - s.off, s.region(P); k = s.r; h = clamp(.5 - .5 * (a - b) / k); return a + (b - a) * h + k * h * (1 - h)
    def eval(s, P, color=True): n = len(P); return s.d(P), np.tile(s.c, (n, 1)), np.tile(s.m, (n, 1))

def grid_mesh(S, lo, hi, res):
    lo, hi = np.array(lo, float), np.array(hi, float); n = np.ceil((hi - lo) / res).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * res for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); D = np.concatenate([S.d(G[i:i + 400000]) for i in range(0, len(G), 400000)]).reshape(n)
    if D.min() > 0 or D.max() < 0: raise ValueError('leer')
    v, f, _, _ = marching_cubes(D, 0, spacing=(res,) * 3); return v + lo, f[:, ::-1]
def grad(S, P, e=.0012):
    g = np.stack([S.d(P + np.eye(3)[i] * e) - S.d(P - np.eye(3)[i] * e) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

def bake(S, lo, hi, res=.006, tris=3000, occ=None):
    """Netz mit Farbe, Material und Umgebungsabschattung je Punkt."""
    v, f = grid_mesh(S, lo, hi, res)
    if len(f) > tris: v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=int(tris), agg=3); v = v.astype(float)
    for _ in range(3): g = grad(S, v); v = v - g * clamp(S.d(v), -res, res)[:, None] * .8
    n = grad(S, v); fn_ = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); keep = np.linalg.norm(fn_, axis=1) > 1e-10; f = f[keep]; fn_ = fn_[keep]
    if (fn_ * n[f].mean(1)).sum() < 0: f = f[:, ::-1]
    used = np.unique(f); m = np.zeros(len(v), int); m[used] = np.arange(len(used)); v, n, f = v[used], n[used], m[f]
    _, c, mt = S.eval(v - n * .0006); ao = np.zeros(len(v)); w = 1.
    for h in (.012, .03, .06, .11): q = v + n * h; d = np.min([o.d(q) for o in (occ or [S])], 0); ao += w * clamp(h - d, 0, h) / h; w *= .72
    return dict(v=v, n=n, f=f, c=c, m=mt, ao=clamp(1 - ao * .42, .25, 1))
def join(ms):
    o = {k: np.concatenate([m[k] for m in ms]) for k in ('v', 'n', 'c', 'm', 'ao')}; k = 0; F = []
    for m in ms: F.append(m['f'] + k); k += len(m['v'])
    o['f'] = np.concatenate(F); return o
def front(S, x, y, z0=.6, z1=-.1):  # vorderste Stelle der Oberfläche
    z = np.linspace(z0, z1, 700); d = S.d(np.stack([np.full(700, x), np.full(700, y), z], 1)); i = np.argmax(d < 0); return z[i]
