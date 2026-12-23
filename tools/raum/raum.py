"""Baut die Bar für Liar's Table und rechnet ihr Licht vor (Blender/Cycles).
python tools/raum/raum.py [Kantenlänge] [Strahlen] -> models/raum.bin, models/licht.webp, models/stoffe.webp
Koordinaten wie in three.js: x rechts, y oben, z nach vorn. Der Tisch steht im Ursprung."""
import bpy, bmesh, sys, os, json, math, numpy as np
from mathutils import Matrix, Vector, Euler
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models'); SIZE = int(sys.argv[1]) if len(sys.argv) > 1 else 2048; SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 192
W, H, rnd = 5.2, 3.7, np.random.default_rng(5); pi = math.pi
# Name: Schicht, Farbe, Rauheit, Metall, Leuchten, Faserrichtung gedreht
PL, FLOOR, WOOD, LEATHER, BRUSH, MARBLE, CLOTH, FLAT = range(8)
def mat(layer, col, rough=.7, metal=0, glow=0, rot=0): return (layer, col, rough, metal, glow, rot)
WALL = mat(PL, '#235a72', .85); WAL2 = mat(PL, '#1b4860', .85); PAN = mat(WOOD, '#8a5432', .5, rot=1); PANH = mat(WOOD, '#8a5432', .5); DARK = mat(WOOD, '#54301d', .45); DARKV = mat(WOOD, '#54301d', .45, rot=1); PLK = mat(FLOOR, '#a87449', .42); GOLD = mat(FLAT, '#e0a640', .28, 1); BRASS = mat(BRUSH, '#c98f35', .35, 1); INK = mat(FLAT, '#122a32', .45); TERRA = mat(LEATHER, '#b4532d', .5); PETROL = mat(LEATHER, '#1d5a68', .5); VELVET = mat(CLOTH, '#9c3323', .95); CREAM = mat(FLAT, '#f3e6c8', .5); MARB = mat(MARBLE, '#f1e8d8', .2); MIRROR = mat(FLAT, '#24505c', .12, .9); CEIL = mat(WOOD, '#46291a', .7); LEAF = mat(FLAT, '#3f7d4a', .6); POT = mat(PL, '#c4683d', .8)
def glow(c, e): return mat(FLAT, c, .5, 0, e)
WARM = glow('#ffc873', 1.0); BULB = glow('#ffe3b0', 1.0); NEON = glow('#ff7a45', 1.0); TEAL = glow('#59d6e0', .85)
G = dict(N=0, E=1, S=2, W=3, floor=4, top=5); parts = []; lights = []; anchors = {}; grp = ['floor']
def hexl(h): v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [x ** 2.2 for x in v]
XF = [Matrix.Identity(4)]
def put(v, f, m, M=None, side=None):  # side: None = nach außen drehen, 'raum' = zur Raummitte, 'innen' = nach innen, 'so' = lassen
    M = XF[-1] @ (M or Matrix.Identity(4)); v = [tuple(M @ Vector(p)) for p in v]
    if side != 'so':
        A = np.array(v); c = A.mean(0); vol = 0; n = np.zeros(3)
        for q in f:
            for j in range(1, len(q) - 1): x = np.cross(A[q[j]] - A[q[0]], A[q[j + 1]] - A[q[0]]); vol += x @ (A[q[0]] - c); n += x
        if (n @ (np.array([0, 1.6, 0]) - c) < 0) if side == 'raum' else (vol > 0) if side == 'innen' else vol < 0: f = [q[::-1] for q in f]
    parts.append((v, f, m, G[grp[0]]))
def T(x, y, z, rx=0, ry=0, rz=0): return Matrix.Translation((x, y, z)) @ Euler([math.radians(a) for a in (rx, ry, rz)], 'XYZ').to_matrix().to_4x4()
def bm_out(bm, m, M): bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.verts.index_update(); put([v.co[:] for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], m, M); bm.free()
def box(w, h, d, x, y, z, m, b=.012, r=(0, 0, 0), seg=1):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    if b: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(b, w * .45, h * .45, d * .45), segments=seg, profile=.6, affect='EDGES')
    bm_out(bm, m, T(x, y, z, *r))
def lathe(prof, n, x, y, z, m, r=(0, 0, 0), s=1, a0=0, a1=2 * pi):
    full = abs(a1 - a0 - 2 * pi) < 1e-6; k = n if full else n + 1; v = [(p[0] * s * math.cos(a0 + (a1 - a0) * i / n), p[1] * s, p[0] * s * math.sin(a0 + (a1 - a0) * i / n)) for i in range(k) for p in prof]; L = len(prof); f = []
    for i in range(n):
        j = (i + 1) % k
        for q in range(L - 1):
            c = [i * L + q, i * L + q + 1, j * L + q + 1, j * L + q]; c = [c[t] for t in range(4) if v[c[t]] != v[c[t - 1]]]; 
            if len(c) > 2: f.append(c)
    put(v, f, m, T(x, y, z, *r))
def cyl(r, h, x, y, z, m, n=24, ro=(0, 0, 0), r2=None, b=.006): r2 = r if r2 is None else r2; lathe([(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (0, h / 2)], n, x, y, z, m, ro)
def sph(r, x, y, z, m, n=18, s=(1, 1, 1)): lathe([(math.sin(a) * r * s[0], -math.cos(a) * r * s[1]) for a in np.linspace(0, pi, n // 2 + 1)], n, x, y, z, m)
def tube(path, r, m, n=8, closed=False):
    P = [Vector(p) for p in path]; k = len(P); v = []; f = []; N = None
    for i in range(k):
        d = ((P[(i + 1) % k] if closed or i < k - 1 else P[i]) - (P[i - 1] if closed or i else P[i])).normalized(); N = (d.orthogonal() if N is None else (N - d * N.dot(d))).normalized(); B = d.cross(N); v += [tuple(P[i] + (N * math.cos(a) + B * math.sin(a)) * r) for a in np.linspace(0, 2 * pi, n, endpoint=False)]
    for i in range(k if closed else k - 1): f += [[i * n + j, i * n + (j + 1) % n, ((i + 1) % k) * n + (j + 1) % n, ((i + 1) % k) * n + j] for j in range(n)]
    if not closed: f += [list(range(n))[::-1], [(k - 1) * n + j for j in range(n)]]
    put(v, f, m)
def torus(R, r, x, y, z, m, n=48, k=10, ro=(0, 0, 0)): lathe([(R + r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, 2 * pi, k + 1)], n, x, y, z, m, ro)
def ngon(pts, m, flip=False): put(pts, [list(range(len(pts)))], m, side='raum')
def hole_wall(w0, w1, h0, h1, cx, cy, rx, ry, pw, m, frame, depth=.32, n=72):
    """Wand in der xy-Ebene (schaut nach +z) mit rundem Fenster samt Laibung und Rahmen."""
    c = []; o = []
    for i in range(n):
        a = 2 * pi * i / n; ca, sa = math.cos(a), math.sin(a); c.append((cx + rx * abs(ca) ** (2 / pw) * (1 if ca > 0 else -1), cy + ry * abs(sa) ** (2 / pw) * (1 if sa > 0 else -1), 0)); t = min((w1 - cx if ca > 0 else cx - w0) / max(abs(ca), 1e-6), (h1 - cy if sa > 0 else cy - h0) / max(abs(sa), 1e-6)); o.append((cx + ca * t, cy + sa * t, 0))
    for (X, Y) in ((w0, h0), (w1, h0), (w1, h1), (w0, h1)): i = min(range(n), key=lambda q: (o[q][0] - X) ** 2 + (o[q][1] - Y) ** 2); o[i] = (X, Y, 0)
    put(c + o, [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)], m, side='raum'); b = [(p[0], p[1], -depth) for p in c]; put(c + b, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], DARK, side='innen'); tube([(p[0], p[1], .02) for p in c], .05, frame, 8, True); tube([(cx + (p[0] - cx) * .985, cy + (p[1] - cy) * .985, -depth + .04) for p in c], .035, INK, 6, True); return c
class at:  # Wandkoordinaten: x nach rechts, z in den Raum, Wand bei z=0
    def __init__(s, g, x, z, ry): s.g, s.M = g, T(x, 0, z, 0, ry, 0)
    def __enter__(s): grp.insert(0, s.g); XF.append(XF[-1] @ s.M)
    def __exit__(s, *a): grp.pop(0); XF.pop()
def world(x, y, z): return tuple(XF[-1] @ Vector((x, y, z)))
def light(kind, x, y, z, col, e, size=.2, to=None, sy=None): lights.append((kind, world(x, y, z), col, e, size, world(*to) if to else None, sy))
def anchor(name, x, y, z, w, h, tilt=0): M = XF[-1] @ T(x, y, z, tilt); anchors.setdefault(name, []).append([round(a, 4) for r in range(3) for a in M[r]] + [w, h])
def wainscot(x0, x1, y1=1.12, gap=.86):
    box(x1 - x0, y1, .05, (x0 + x1) / 2, y1 / 2, .025, PAN, 0); box(x1 - x0, .16, .05, (x0 + x1) / 2, .08, .065, DARK, .012); box(x1 - x0, .07, .09, (x0 + x1) / 2, y1 + .02, .05, DARK, .014); tube([(x0, y1 - .05, .06), (x1, y1 - .05, .06)], .009, GOLD, 6); n = max(1, round((x1 - x0) / gap)); w = (x1 - x0) / n
    for i in range(n): X = x0 + w * (i + .5); box(w - .16, y1 - .44, .03, X, .62, .062, PAN, .022); box(w - .3, y1 - .58, .03, X, .62, .076, PAN, .02)
def sconce(x, y=2.05):
    box(.09, .24, .03, x, y, .02, BRASS, .01); tube([(x, y - .04, .03), (x, y - .06, .11), (x, y, .15)], .012, BRASS, 6); lathe([(.03, 0), (.055, .03), (.085, .1), (.1, .17), (.094, .17), (.05, .035), (0, .01)], 20, x, y, .15, WARM); light('p', x, y + .22, .17, '#ffbe78', 24, .07)
def pendant(x, z, y=2.35, r=.2, m=TERRA, e=42):
    tube([(x, H, z), (x, y + .2, z)], .008, INK, 5); lathe([(.03, .22), (.045, .16), (r * .55, .13), (r, 0), (r - .012, 0), (r * .52, .115), (.02, .13)], 28, x, y, z, m); torus(r, .007, x, y, z, GOLD, 28, 6); sph(.055, x, y + .035, z, BULB, 12); light('p', x, y - .03, z, '#ffc684', e, .06)
def bottle(x, y, z, k=None, s=1):
    k = int(rnd.integers(0, 6)) if k is None else k; P = [[(0, 0), (.042, 0), (.045, .006), (.045, .17), (.017, .235), (.016, .3), (0, .3)], [(0, 0), (.05, 0), (.053, .006), (.053, .12), (.045, .16), (.015, .185), (.015, .25), (0, .25)], [(0, 0), (.034, 0), (.036, .006), (.036, .22), (.014, .27), (.014, .34), (0, .34)], [(0, 0), (.055, 0), (.06, .04), (.05, .1), (.018, .14), (.016, .22), (0, .22)], [(0, 0), (.04, 0), (.048, .1), (.043, .17), (.016, .2), (.015, .27), (0, .27)], [(0, 0), (.038, 0), (.04, .19), (.02, .215), (.02, .26), (0, .26)]][k]
    c = ['#d0692f', '#e2a63a', '#2f8a96', '#7a9a4a', '#9c3a2e', '#d8c79a', '#3d5f8f', '#5a3a72'][int(rnd.integers(0, 8))]; lathe(P, 10, x, y, z, mat(FLAT, c, .12, 0, .16), s=s); t = P[-1][1] * s; cyl(.018 * s, .03 * s, x, y + t + .008, z, GOLD if k % 2 else INK, 8, b=.003); lathe([(P[2][0] * s + .0015, P[2][1] * s + .035 * s), (P[2][0] * s + .0015, P[2][1] * s + .1 * s)], 10, x, y, z, CREAM)
def glass(x, y, z, fill='#d98a2b', s=1): lathe([(0, 0), (.028, 0), (.034, .085), (.031, .085), (.026, .01), (0, .01)], 12, x, y, z, mat(FLAT, '#cfe3e2', .08, 0, .05), s=s); lathe([(0, .012), (.0265, .012), (.0295, .05), (0, .05)], 12, x, y, z, mat(FLAT, fill, .15, 0, .25), s=s)
def stool(x, z, h=.74): lathe([(0, 0), (.2, 0), (.2, .015), (.04, .04), (.03, .07), (.03, h - .06), (0, h - .06)], 20, x, 0, z, BRASS); torus(.15, .011, x, h * .4, z, BRASS, 24, 6); lathe([(0, h - .07), (.17, h - .07), (.19, h - .04), (.185, h), (.15, h + .02), (0, h + .025)], 24, x, 0, z, TERRA); torus(.186, .008, x, h - .045, z, GOLD, 24, 6)
def plant(x, z, s=1):
    lathe([(0, 0), (.15, 0), (.2, .32), (.215, .33), (.215, .37), (.185, .37), (.18, .31), (0, .31)], 22, x, 0, z, POT, s=s); torus(.196 * s, .008, x, .22 * s, z, GOLD, 24, 6)
    for i in range(17):
        a = i * 2.4; L = (.55 + .4 * rnd.random()) * s; up = (.35 + .85 * rnd.random()) * s; w = .055 * s; Q = [(x + math.cos(a) * L * t ** 1.4, .33 * s + up * math.sin(t * 1.9) * 1.0, z + math.sin(a) * L * t ** 1.4) for t in np.linspace(0, 1, 7)]; v = []; n = (-math.sin(a), 0, math.cos(a))
        for t, p in zip(np.linspace(0, 1, 7), Q): e = w * math.sin(min(1, t * 1.15 + .1) * pi) + .003; v += [(p[0] - n[0] * e, p[1] + e * .25, p[2] - n[2] * e), p, (p[0] + n[0] * e, p[1] + e * .25, p[2] + n[2] * e)]
        f = [[j * 3 + q, j * 3 + q + 1, j * 3 + q + 4, j * 3 + q + 3] for j in range(6) for q in (0, 1)]; put(v, f + [c[::-1] for c in f], side='so', m=mat(FLAT, ['#3f7d4a', '#2f6b45', '#5b8f4b'][i % 3], .55))

# ---------- Boden und Decke ----------
put([(-W, 0, -W), (-W, 0, W), (W, 0, W), (W, 0, -W)], [[0, 1, 2, 3]], PLK, side='raum')
grp[0] = 'top'; XF.append(T(0, H, 0, 90, 0, 0)); R = 1.75; hole_wall(-W, W, -W, W, 0, 0, R, R, 2, CEIL, GOLD, .5, 72); XF.pop()
for a in (R + .18, R + .42): torus(a, .035, 0, H - .01, 0, BRASS if a < 2 else DARK, 72, 8)
for i in range(8): a = i * pi / 4 + pi / 8; tube([(math.cos(a) * R, H + .42, math.sin(a) * R), (0, H + .95, 0)], .022, INK, 6); torus(.0, .0, 0, H, 0, INK, 3, 3) if 0 else None
torus(R * .52, .018, 0, H + .68, 0, INK, 48, 6)
for x in (-3.9, -2.6, 2.6, 3.9): box(.2, .2, 2 * W, x, H - .1, 0, DARKV, .015)
for z in (-3.9, 3.9): box(2 * W, .16, .18, 0, H - .08, z, DARK, .015)
for x in (-3.25, 3.25):
    for z in (-2.2, 2.2): cyl(.09, .05, x, H - .02, z, BRASS, 20); cyl(.06, .012, x, H - .05, z, BULB, 16); light('s', x, H - .08, z, '#ffc684', 190, .12, (x, 0, z))
box(.12, .12, 2 * W, -W + .06, H - .06, 0, DARKV, .02); box(.12, .12, 2 * W, W - .06, H - .06, 0, DARKV, .02); box(2 * W, .12, .12, 0, H - .06, -W + .06, DARK, .02); box(2 * W, .12, .12, 0, H - .06, W - .06, DARK, .02)

# ---------- Nord: die Theke ----------
with at('N', 0, -W, 0):
    put([(-W, 0, 0), (W, 0, 0), (W, H, 0), (-W, H, 0)], [[0, 1, 2, 3]], WAL2, side='raum'); wainscot(-W, -3.35); wainscot(3.35, W)
    for c in (-2.1, 0, 2.1):  # drei beleuchtete Bögen
        w, y0, y1 = .92, 1.05, 2.25; arc = [(c + w * math.cos(a), y1 + .62 * math.sin(a)) for a in np.linspace(0, pi, 25)]; ol = [(c + w, y0)] + arc + [(c - w, y0)]
        ngon([(x, y, .03) for x, y in ol], mat(FLAT, '#ffa850', .6, 0, .27)); tube([(x, y, .3) for x, y in ol], .045, BRASS, 8)
        n = len(ol); put([(x, y, .02) for x, y in ol] + [(x, y, .32) for x, y in ol], [[i, i + 1, n + i + 1, n + i] for i in range(n - 1)], DARK, side='innen')
        for j, y in enumerate((1.05, 1.5, 1.95, 2.38)):
            q = w - .04 if j < 3 else .74; box(q * 2, .035, .27, c, y, .17, DARK, .008); tube([(c - q, y - .005, .305), (c + q, y - .005, .305)], .007, GOLD, 5); box(q * 2 - .1, .008, .02, c, y - .022, .28, WARM, 0); k = int(q * 2 / .118)
            for i in range(k):
                if rnd.random() < .9: bottle(c - q + .08 + i * (q * 2 - .16) / (k - 1), y + .018, .15 + .05 * (i % 2) * rnd.random(), s=1 if j < 3 else .92)
        light('a', c, 1.75, .42, '#ffb052', 27, 1.5, (c, 1.6, 3), 1.1)
    for x in (-3.2, -1.05, 1.05, 3.2): box(.2, 2.05, .3, x, 2.0, .16, PAN, .02); box(.26, .1, .36, x, 3.02, .18, BRASS, .015); box(.26, .08, .36, x, 1.02, .18, BRASS, .015)
    box(6.7, .3, .4, 0, 3.22, .2, DARK, .03); box(6.6, .02, .03, 0, 3.05, .4, WARM, 0); box(6.6, .92, .4, 0, .5, .2, DARK, .02); box(6.7, .06, .5, 0, .98, .25, MARB, .012); anchor('sign', 0, 3.23, .42, 2.6, .26)
    z = 1.42; box(6.2, 1.02, .5, 0, .51, z, PANH, .02); box(6.5, .07, .78, 0, 1.065, z + .02, MARB, .02, seg=2); box(6.3, .05, .6, 0, 1.01, z + .02, DARK, .012); box(6.3, .14, .56, 0, .07, z + .01, DARK, .01); box(6.0, .012, .02, 0, .975, z + .3, WARM, 0); light('a', 0, .95, z + .33, '#ffad55', 16, 6, (0, 0, z + .55), .05)
    for i in range(7): X = -2.64 + i * .88; box(.74, .62, .03, X, .52, z + .26, PAN, .02); box(.58, .46, .03, X, .52, z + .275, DARKV, .02); lathe([(.0, 0), (.05, 0), (.055, .012), (0, .02)], 16, X, .52, z + .29, GOLD, (90, 0, 0))
    tube([(-3.05, .2, z + .42), (3.05, .2, z + .42)], .024, BRASS, 10); [tube([(x, .2, z + .42), (x, .2, z + .25)], .014, BRASS, 6) for x in (-2.9, -1.45, 0, 1.45, 2.9)]
    for x in (-2.5, -1.5, 1.5, 2.5): stool(x, z + .82)
    for x in (-2.6, -1.52, 1.52, 2.6): pendant(x, z + .05, 2.3, .19, TERRA, 30)
    box(.5, .34, .16, -1.85, 1.27, z - .05, BRASS, .05, seg=2); [(cyl(.012, .13, -2.02 + i * .17, 1.48, z - .02, [INK, TERRA, CREAM][i], 10), tube([(-2.02 + i * .17, 1.33, z + .03), (-2.02 + i * .17, 1.33, z + .12), (-2.02 + i * .17, 1.27, z + .14)], .012, GOLD, 6)) for i in range(3)]
    [glass(.35 + i * .1, 1.1, z + .12 + (i % 2) * .06) for i in range(3)]; bottle(.05, 1.1, z + .1, 1); lathe([(0, 0), (.05, 0), (.012, .02), (.01, .09), (.06, .16), (.055, .16), (0, .1)], 14, 2.0, 1.1, z + .12, mat(FLAT, '#cfe3e2', .08, 0, .05)); lathe([(0, 0), (.13, 0), (.19, .07), (.18, .07), (.12, .012), (0, .012)], 20, 2.35, 1.1, z, GOLD); [sph(.035, 2.3 + .05 * i, 1.15 + .02 * (i % 2), z + .03 * (i % 2), mat(FLAT, '#d9a13a', .5), 10) for i in range(3)]
    box(.34, .5, .3, 1.35, 1.34, .28, BRASS, .03); cyl(.05, .02, 1.35, 1.46, .44, CREAM, 14, (90, 0, 0))
    for x in (-4.3, 4.3): sconce(x, 2.0); anchor('poster', x, 1.62 if 0 else 2.72, .03, .5, .5) if 0 else None
    plant(-4.55, .55, 1.05)

# ---------- Ost: Panoramafenster ins All mit Sitzecke ----------
with at('E', W, 0, -90):
    c = hole_wall(-W, W, 0, H, 0, 2.02, 3.1, 1.02, 3.4, WALL, BRASS); [tube([(x, 1.0 + .02, -.2), (x, 3.03, -.2)], .03, INK, 6) for x in (-1.05, 1.05)]; light('a', 0, 2.0, -.5, '#6fc3e6', 420, 5.6, (0, 1.2, 3), 1.9)
    wainscot(-W, W, .92); box(6.6, .06, .4, 0, .965, .16, DARK, .015)
    for i in range(6): X = -2.75 + i * 1.1; box(1.06, .5, .17, X, .72, .22, TERRA, .06, (-6, 0, 0), 2); [sph(.016, X - .26 + .26 * j, .74, .31, GOLD, 8) for j in range(3)]
    box(6.7, .36, .72, 0, .19, .46, DARK, .02); [box(1.08, .16, .74, -2.75 + i * 1.1, .44, .48, TERRA, .055, (0, 0, 0), 2) for i in range(6)]
    for s in (-1, 1): box(.2, .72, .84, s * 3.42, .37, .46, DARK, .03); box(.24, .08, .88, s * 3.42, .75, .46, TERRA, .035, seg=2)
    for x in (-1.75, 1.75):
        lathe([(0, 0), (.26, 0), (.26, .02), (.05, .05), (.04, .09), (.04, .66), (.1, .68), (0, .68)], 24, x, 0, 1.12, BRASS); cyl(.42, .045, x, .705, 1.12, DARK, 40); torus(.42, .012, x, .705, 1.12, GOLD, 40, 6); lathe([(0, 0), (.055, 0), (.06, .1), (.052, .1), (.05, .012), (0, .012)], 16, x, .728, 1.1, mat(FLAT, '#c0502c', .3, 0, .5)); sph(.013, x, .815, 1.1, BULB, 8, (1, 1.7, 1)); light('p', x, .92, 1.1, '#ff9d4d', 5, .04); glass(x + .2, .728, 1.2); glass(x - .16, .728, 1.26, '#c4562c')
        for s in (-1, 1): lathe([(0, .0), (.17, 0), (.17, .012), (.03, .03), (.025, .4), (0, .4)], 16, x + s * .5, 0, 1.6, INK); lathe([(0, .4), (.2, .4), (.22, .43), (.21, .47), (0, .49)], 22, x + s * .5, 0, 1.6, PETROL)
    for x in (-4.1, 4.1): sconce(x, 2.0)
    plant(4.6, .55, 1.1)

# ---------- Süd: Spielautomaten, rundes Fenster, Bilder ----------
with at('S', 0, W, 180):
    hole_wall(-W, W, 0, H, 0, 2.05, .95, .95, 2, WALL, BRASS); wainscot(-W, W); light('a', 0, 2.05, -.4, '#6fc3e6', 120, 1.7, (0, 1.3, 3), 1.7)
    for i, x in enumerate((-3.55, -2.65)):
        m = [mat(FLAT, '#b8401c', .35), mat(FLAT, '#1f6473', .35)][i]; box(.7, 1.0, .55, x, .5, .36, m, .05, seg=2); box(.7, .8, .46, x, 1.4, .3, m, .06, seg=2); box(.76, .07, .6, x, 1.0, .38, BRASS, .02); box(.54, .3, .03, x, 1.46, .53, INK, .015); anchor('reel', x, 1.46, .55, .48, .25); box(.62, .2, .14, x, 1.74, .46, NEON if i else WARM, .05, seg=2); anchor('slot', x, 1.745, .535, .5, .13); cyl(.018, .3, x + .4, 1.35, .3, BRASS, 8); sph(.045, x + .4, 1.52, .3, mat(FLAT, '#d8542a', .2), 12); box(.4, .1, .14, x, .3, .64, BRASS, .02); box(.5, .3, .02, x, .66, .64, DARK, .02); [cyl(.03, .02, x - .18 + .12 * j, 1.05, .6, [WARM, NEON, TEAL, WARM][j], 12) for j in range(4)]; light('a', x, 1.72, .62, '#ff9a4d', 7, .5, (x, 1, 3), .2)
    for i, x in enumerate((2.3, 3.2, 4.1)): box(.66, .9, .04, x, 1.95 + (.08 if i == 1 else 0), .03, GOLD, .02); anchor('bild', x, 1.95 + (.08 if i == 1 else 0), .056, .56, .8); tube([(x, 2.5 + (.08 if i == 1 else 0), .02), (x, 2.53 + (.08 if i == 1 else 0), .14)], .008, BRASS, 5); cyl(.018, .22, x, 2.52 + (.08 if i == 1 else 0), .15, BRASS, 10, (0, 0, 90)); light('a', x, 2.49 + (.08 if i == 1 else 0), .17, '#ffcf90', 9, .3, (x, 1.7, -.1), .05)
    box(2.5, .1, .42, 3.2, .78, .3, DARK, .015); [box(.06, .74, .36, 3.2 + s * 1.1, .37, .3, DARKV, .01) for s in (-1, 1)]; box(2.3, .04, .36, 3.2, .35, .3, DARK, .008)
    x = 2.15
    for i in range(17): w = .035 + .03 * rnd.random(); h = .2 + .1 * rnd.random(); box(w, h, .2, x + w / 2, .37 + h / 2, .3, mat(LEATHER, ['#7a2f2a', '#1f5866', '#a8762f', '#3b5a3c', '#5a3a28'][i % 5], .6), .006); x += w + .004
    lathe([(0, 0), (.14, 0), (.15, .02), (.05, .05), (.03, .1), (.02, .1), (0, .1)], 20, 3.0, .83, .3, BRASS); torus(.17, .012, 3.0, 1.1, .3, GOLD, 36, 8, (90, 0, 0)); torus(.17, .012, 3.0, 1.1, .3, GOLD, 36, 8, (90, 60, 0)); sph(.1, 3.0, 1.1, .3, mat(PL, '#2f7a88', .5), 20); lathe([(0, 0), (.09, 0), (.02, .03), (.015, .22), (0, .22)], 14, 3.95, .83, .3, BRASS); lathe([(.06, .32), (.13, .17), (.125, .17), (.055, .315)], 22, 3.95, .83, .3, mat(FLAT, '#f2c77a', .8, 0, .75)); light('p', 3.95, 1.0, .3, '#ffb765', 9, .06)
    plant(-4.6, .55); box(.9, .42, .42, 0, .23, .42, PETROL, .07, seg=2); box(1.5, .1, .5, 0, .46, .42, PETROL, .045, seg=2); [sconce(x, 2.05) for x in (-1.65, 1.5)]

# ---------- West: kleine Bühne mit Vorhang, Klavier, Jukebox, Tür ----------
with at('W', -W, 0, 90):
    put([(-W, 0, 0), (W, 0, 0), (W, H, 0), (-W, H, 0)], [[0, 1, 2, 3]], WALL, side='raum'); wainscot(-W, -1.75); wainscot(3.0, W)
    cx, sw = .65, 2.25; box(sw * 2, .24, 1.5, cx, .12, .75, PANH, .02); box(sw * 2 + .06, .05, 1.56, cx, .245, .76, DARK, .015); [(sph(.035, cx - sw + .25 + i * .4, .15, 1.51, BULB, 10)) for i in range(11)]; light('a', cx, .16, 1.62, '#ffb765', 9, 4.2, (cx, 0, 2.6), .06)
    def curtain(x0, x1, y0, y1, z, amp=.055, f=11, gather=0):
        n = int(abs(x1 - x0) * 34); v = []
        for i in range(n + 1):
            for j in range(9): t = j / 8; X = x0 + (x1 - x0) * i / n; X = X + gather * math.sin(t * pi) * (i / n); v.append((X, y1 + (y0 - y1) * t, z + amp * math.sin(i / n * abs(x1 - x0) * f * 2.2) * (.55 + .45 * t)))
        f_ = [[i * 9 + j, i * 9 + j + 1, (i + 1) * 9 + j + 1, (i + 1) * 9 + j] for i in range(n) for j in range(8)]; f_ = [q[::-1] for q in f_] if x1 < x0 else f_; put([(a, b, c + .004) for a, b, c in v], f_, VELVET, side='so'); put(v, [q[::-1] for q in f_], VELVET, side='so')
    curtain(cx - 2.2, cx + 2.2, .27, 3.1, .12); curtain(cx - 2.25, cx - 1.5, .27, 3.1, .42, .07, 13, -.25); curtain(cx + 2.25, cx + 1.5, .27, 3.1, .42, .07, 13, .25)
    for i in range(5): a = cx - 1.8 + i * .9; q = [(a + .45 * math.cos(t), 3.12 - .3 * math.sin(t) * 1.0, .5) for t in np.linspace(0, pi, 13)]; ngon(q, VELVET, True); tube(q, .016, GOLD, 5)
    box(sw * 2 + .2, .2, .2, cx, 3.2, .45, DARK, .03); tube([(cx - sw, 3.09, .56), (cx + sw, 3.09, .56)], .012, GOLD, 6); [light('s', cx + x, 3.05, 1.7, c, 170, .1, (cx + x * .5, .4, .55)) for x, c in ((-1.2, '#ff9a5a'), (1.2, '#ffd08a'))]; anchor('stern', cx + .95, 2.1, .23, .95, .95)
    kx = cx - .75; y0 = .27; box(1.36, .72, .3, kx, y0 + .36, .5, mat(FLAT, '#12232a', .18), .02); box(1.4, .5, .26, kx, y0 + .97, .46, mat(FLAT, '#12232a', .18), .03); box(1.46, .04, .36, kx, y0 + 1.24, .47, mat(FLAT, '#12232a', .15), .012); box(1.36, .07, .3, kx, y0 + .68, .72, mat(FLAT, '#12232a', .18), .012); box(1.22, .018, .15, kx, y0 + .72, .79, CREAM, .002)
    for i in range(24):
        if i % 7 not in (2, 6): box(.022, .02, .09, kx - .58 + i * .05, y0 + .735, .765, INK, .003)
    [box(.07, .66, .07, kx + s * .62, y0 + .33, .8, mat(FLAT, '#12232a', .2), .015) for s in (-1, 1)]; box(.5, .26, .012, kx, y0 + 1.02, .605, GOLD, .01); box(.3, .2, .01, kx - .03, y0 + 1.37, .55, CREAM, .002, (-14, 0, 0)); lathe([(0, 0), (.17, 0), (.03, .03), (.025, .42), (0, .42)], 16, kx, y0, 1.15, INK); lathe([(0, .42), (.17, .42), (.18, .46), (0, .49)], 20, kx, y0, 1.15, TERRA); [(cyl(.022, .15, kx + s * .56, y0 + 1.33, .47, CREAM, 10), sph(.013, kx + s * .56, y0 + 1.425, .47, BULB, 8, (1, 1.8, 1)), light('p', kx + s * .56, y0 + 1.5, .5, '#ff9d4d', 5, .03)) for s in (-1, 1)]
    mx = cx + 1.15; lathe([(0, 0), (.16, 0), (.16, .02), (.02, .04), (.012, .06), (.012, 1.25), (0, 1.25)], 18, mx, y0, .95, BRASS); sph(.045, mx, y0 + 1.33, .97, mat(BRUSH, '#cfd6d2', .3, 1), 14, (1, 1.35, 1)); torus(.045, .008, mx, y0 + 1.31, .97, GOLD, 18, 6)
    jx = 3.75; o = [(jx - .42, .0), (jx + .42, 0), (jx + .42, 1.15)] + [(jx + .42 * math.cos(a), 1.15 + .42 * math.sin(a)) for a in np.linspace(.1, pi - .1, 17)] + [(jx - .42, 1.15)]; n = len(o); put([(x, y, .06) for x, y in o] + [(x, y, .55) for x, y in o], [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [[n + i for i in range(n)]], mat(WOOD, '#7a3a20', .3)); 
    for r, m in ((.4, WARM), (.345, NEON), (.29, TEAL)): tube([(jx - r, .12, .56), (jx - r, 1.15, .56)] + [(jx + r * math.cos(a), 1.15 + r * math.sin(a), .56) for a in np.linspace(pi, 0, 17)][1:-1] + [(jx + r, 1.15, .56), (jx + r, .12, .56)], .02, m, 8)
    box(.46, .24, .03, jx, 1.13, .56, INK, .02); cyl(.17, .012, jx, 1.13, .582, mat(FLAT, '#0d1a1f', .2), 32, (90, 0, 0)); cyl(.05, .016, jx, 1.13, .584, mat(FLAT, '#d8542a', .4), 20, (90, 0, 0)); box(.44, .34, .03, jx, .5, .56, BRASS, .02); [box(.4, .014, .02, jx, .38 + i * .06, .58, INK, .003) for i in range(5)]; [cyl(.018, .02, jx - .15 + i * .06, .82, .58, CREAM, 8, (90, 0, 0)) for i in range(6)]; light('a', jx, 1.0, .72, '#ff8a4a', 22, .8, (jx, .8, 3), 1)
    dx = -3.6; box(1.24, 2.5, .1, dx, 1.25, .05, DARKV, .03); box(1.0, 2.3, .08, dx, 1.16, .1, mat(LEATHER, '#7d2f22', .55), .03); torus(.24, .03, dx, 1.72, .145, BRASS, 40, 8, (90, 0, 0)); cyl(.225, .02, dx, 1.72, .145, mat(FLAT, '#7fd0dc', .1, 0, .5), 36, (90, 0, 0)); [sph(.014, dx + a * .4, .3 + j * .36, .142, GOLD, 8) for a in (-1, 1) for j in range(6)]; tube([(dx + .36, .95, .15), (dx + .36, .95, .2), (dx + .36, 1.25, .2), (dx + .36, 1.25, .15)], .016, BRASS, 8); box(.8, .2, .05, dx, 2.66, .05, INK, .03); anchor('exit', dx, 2.66, .078, .7, .16); light('a', dx, 2.6, .2, '#ff8a4a', 6, .6, (dx, 1, 2), .1)
    [sconce(x, 2.0) for x in (-2.55, -4.55)]
light('p', 0, 1.7, 0, '#ffd9a0', 26, .5); light('a', 0, H + .6, 0, '#5fb0d6', 170, 3, (0, 0, 0), 3)

# ---------- Netz in Blender, zweite Abwicklung, Licht rechnen ----------
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; mats = sorted({p[2] for p in parts}); mi = {m: i for i, m in enumerate(mats)}
V, F, MI, GI = [], [], [], []
for v, f, m, g in parts:
    o = len(V); V += [(x, -z, y) for x, y, z in v]; F += [[o + i for i in q] for q in f]; MI += [mi[m]] * len(f); GI += [g] * len(f)
me = bpy.data.meshes.new('raum'); me.from_pydata(V, [], F); me.polygons.foreach_set('material_index', MI); at_ = me.attributes.new('grp', 'INT', 'FACE'); at_.data.foreach_set('value', GI); ob = bpy.data.objects.new('raum', me); sc.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
img = bpy.data.images.new('licht', SIZE, SIZE, float_buffer=True, alpha=False)
for m in mats:
    b = bpy.data.materials.new('m'); b.use_nodes = True; nt = b.node_tree; p = nt.nodes['Principled BSDF']; c = hexl(m[1]); p.inputs['Base Color'].default_value = (*[x * .82 for x in c], 1); p.inputs['Roughness'].default_value = .9; p.inputs['Metallic'].default_value = 0
    if m[4]: p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = m[4] * 2.2
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t; me.materials.append(b)
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6) if 0 else None; bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); print('Dreiecke', len(me.polygons), 'Stoffe', len(mats), 'Lichter', len(lights), flush=True)
me.uv_layers.new(name='lm'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0012, area_weight=.3, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT')
for k, p, col, e, size, to, sy in lights:
    d = bpy.data.lights.new('l', dict(p='POINT', a='AREA', s='SPOT')[k]); d.color = hexl(col); d.energy = e
    if k == 'a': d.shape = 'RECTANGLE'; d.size = size; d.size_y = sy
    else: d.shadow_soft_size = size
    if k == 's': d.spot_size = 1.7; d.spot_blend = .8
    l = bpy.data.objects.new('l', d); l.location = (p[0], -p[2], p[1]); sc.collection.objects.link(l)
    if to: l.rotation_euler = (Vector((to[0], -to[2], to[1])) - l.location).to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.02, .07, .1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.4
if '--bild' in sys.argv:  # Kontrollbild mit Cycles
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 18; sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.render.resolution_x = 960; sc.render.resolution_y = 600
    for n, a in enumerate((0, 90, 180, 270)): cam.location = (math.sin(math.radians(a)) * -1.6, -math.cos(math.radians(a)) * 1.6, 1.6); cam.rotation_euler = (math.radians(88), 0, -math.radians(a)); sc.render.filepath = os.environ.get('BILD', '/tmp') + f'/raum{n}.png'; bpy.ops.render.render(write_still=True)
    sys.exit()
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP; sc.cycles.max_bounces = 5; sc.cycles.sample_clamp_indirect = 4; sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False; sc.render.bake.margin = 6
bpy.ops.object.bake(type='DIFFUSE'); px = np.array(img.pixels[:], np.float32).reshape(SIZE, SIZE, 4)[::-1, :, :3]; np.save(os.path.join(os.environ.get('BILD', '/tmp'), 'licht.npy'), px)

# ---------- Ausgabe ----------
lo = me.loops; n = len(lo); vi = np.empty(n, int); lo.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); nr = np.empty(n * 3, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); uv = np.empty(n * 2, np.float32); me.uv_layers['lm'].uv.foreach_get('vector', uv); uv = uv.reshape(-1, 2)
pm = np.empty(n // 3, int); me.polygons.foreach_get('material_index', pm); pg = np.empty(n // 3, int); me.attributes['grp'].data.foreach_get('value', pg); P = co[vi]; P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); N = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1); M = np.repeat(pm, 3); S = float(np.abs(P).max())
rec = np.zeros(n, dtype=[('p', '<i2', 4), ('n', 'i1', 4), ('u', '<u2', 2), ('c', 'u1', 4), ('m', 'u1', 4)]); rec['p'][:, :3] = np.round(P / S * 32767); rec['n'][:, :3] = np.round(N * 127); rec['u'] = np.round(np.stack([uv[:, 0], 1 - uv[:, 1]], 1).clip(0, 1) * 65535)
mt = np.array([[*[int(m[1][i:i + 2], 16) for i in (1, 3, 5)], m[0], round(m[2] * 255), round(m[3] * 255), round(m[4] * 255), m[5] * 255] for m in mats], np.uint8); rec['c'] = mt[M][:, :4]; rec['m'] = mt[M][:, 4:]
blob = b''; meta = dict(s=S, groups={}, anchors=anchors)
for g, k in G.items():
    r = rec[np.repeat(pg, 3) == k]; u, inv = np.unique(r, return_inverse=True); inv = inv.reshape(-1).astype(np.uint32); meta['groups'][g] = dict(v=len(u), t=len(inv), o=len(blob), i=len(blob) + u.nbytes); blob += u.tobytes() + inv.tobytes()
h = json.dumps(meta, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(os.path.join(OUT, 'raum.bin'), 'wb').write(np.uint32(len(h)).tobytes() + h + blob); print('raum.bin', len(blob) // 1024, 'KB', {k: v['t'] // 3 for k, v in meta['groups'].items()})
