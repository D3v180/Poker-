"""Baut die neun Figuren und die Hände für Liar's Table: python tools/figuren/bauen.py [Nummern] -> models/figuren.bin"""
import sys, json, os, numpy as np
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(__file__)); from sdf import *
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'models')
CREAM, INK, GOLD, TERRA, PETROL = '#fff3d8', '#14262d', '#e8b04b', '#ca693f', '#1d4a55'
HEAD = np.array([0, 1.27, .02])

# ---------- Rumpf mit Beinen, sitzend ----------
def torso(jacket, legs, neck, shoe, fat=1., mat=CLOTH, nmat=FUR, long=True):
    S = Solid(); f = fat
    S.add(ell((0, .97, -.005), (.215 * f ** .5, .2, .155)), jacket, mat); S.add(ell((0, .78, .02 * f), (.225 * f, .22, .185 * f)), jacket, mat, .09); S.add(cap((.09, 1.085, -.01), (.225, 1.055, -.005), .078, .083, True), jacket, mat, .06)
    S.add(ell((0, .59, -.01), (.225 * f ** .5, .125, .185)), legs, mat, .05, .004)
    S.add(cap((.1, .58, .04), (.145, .585, .37), .1, .078, True), legs, mat, .05); S.add(cap((.145, .575, .385), (.15, .26, .345), .073, .058, True), legs, mat, .045)
    S.add(cap((.15, .2, .335), (.15, .17, .34), .062, .064, True), legs, mat, .02); S.add(ell((.155, .135, .4), (.064, .052, .125), (0, 6, 0), True), shoe, HARD, .012, .003); S.add(ell((.155, .098, .4), (.062, .02, .123), (0, 6, 0), True), INK, HARD, .003, .003)
    if long: S.add(cap((0, 1.08, -.005), (0, 1.2, .005), .088, .08), neck, nmat, .03, .004)
    return S
def V(y0=.8, slope=.36, x0=.012):  # Ausschnitt der Jacke
    return lambda P: (np.abs(P[:, 0]) - (x0 + clamp(P[:, 1] - y0, 0, 1) * slope)) * .92
def dress(S, shirt=CREAM, lapel='#16303a', y0=.8, slope=.36, button=GOLD, vest=None, pocket=None, lw=.062, smat=CLOTH):
    out = []; v = V(y0, slope); up = lambda P: np.maximum(np.maximum(y0 - P[:, 1], P[:, 1] - 1.135), .02 - P[:, 2])
    if shirt: out.append(Inlay(S, fn(lambda P: np.maximum(v(P), up(P))), .004, shirt, smat))
    if vest: out.append(Inlay(S, fn(lambda P: np.maximum(np.maximum(V(y0 - .02, slope)(P), np.maximum(y0 - .14 - P[:, 1], P[:, 1] - 1.0 - np.abs(P[:, 0]) * .5)), .02 - P[:, 2])), .007, vest))
    if lapel:
        def lp(P): a = v(P); w = lw * clamp((P[:, 1] - y0) / .14, .25, 1) + .03 * clamp(1 - np.abs(P[:, 1] - 1.0) / .035); return np.maximum(np.maximum(-a, a - w), up(P))
        out.append(Inlay(S, fn(lp), .013, lapel, CLOTH, .008))
    B = Solid()
    for y in ((y0 - .045, y0 - .12) if button else ()): B.add(ell((0, y, front(S, 0, y) + .004), (.014, .014, .007)), button, METAL, 0)
    if pocket: z = front(S, .125, .95); B.add(box((.125, .962, z), (.03, .02, .012), .004, (-14, 28, 8)), pocket, CLOTH, .004); B.add(box((.125, .938, z + .004), (.036, .007, .01), .003, (-14, 28, 0)), lapel or INK, CLOTH, 0)
    if B.ops: out.append(B)
    return out
def bow(S, col, y=1.125, w=1., mat=CLOTH):
    z = front(S, 0, y) + .012; B = Solid(); B.add(ell((.05 * w, y, z), (.05 * w, .034 * w, .02), (0, 14, 6), True), col, mat, 0); B.cut(ell((.112 * w, y, z), (.016, .02, .05), None, True), .012); B.cut(ell((.045 * w, y + .002, z + .022), (.03 * w, .006, .008), (0, 14, 12), True), .008); B.add(ell((0, y, z + .008), (.018 * w, .022 * w, .018)), col, mat, .006); return B
def tie(S, col, y0=.8, mat=CLOTH):
    B = Solid(); z = [front(S, 0, y) + .008 for y in (1.11, 1.0, .88, y0 + .02)]; fl = (1, 1, 2.6)
    B.add(ell((0, 1.115, z[0] + .006), (.026, .024, .018)), col, mat, 0); B.add(cap((0, 1.09, z[0] + .004), (0, 1.0, z[1] + .004), .017, .027, flat=fl), col, mat, .008); B.add(cap((0, 1.0, z[1] + .004), (0, .88, z[2] + .005), .027, .035, flat=fl), col, mat, .01); B.add(cap((0, .88, z[2] + .005), (0, y0 + .03, z[3] + .008), .035, .01, flat=fl), col, mat, .01)
    B.paint(fn(lambda P: np.abs((P[:, 1] + P[:, 0] * .8) % .055 - .0275) - .006), GOLD, .004); return B

# ---------- Köpfe ----------
class Slice:  # Unterkiefer: Stück des Kopfes unter der Mundlinie, oben Mundfarbe
    def __init__(s, base, reg, tongue=None): s.b = Solid(); s.b.ops = list(base.ops); s.reg = reg; s.t = tongue
    def d(s, P): d = np.maximum(s.b.d(P), s.reg(P) + .0015); return np.minimum(d, s.t(P)) if s.t else d
    def eval(s, P, color=True):
        _, C, M = s.b.eval(P); a, g = s.b.d(P), s.reg(P) + .0015; w = clamp((g - a) / .003 + .5)[:, None]; C = C * (1 - w) + hexc('#5a1d1a') * w; M = M * (1 - w) + SKIN * w
        if s.t: w = clamp((np.maximum(a, g) - s.t(P)) / .002 + .5)[:, None]; C = C * (1 - w) + hexc('#c65a4c') * w; M = M * (1 - w) + SKIN * w
        return s.d(P), C, M
def jawcut(H, y0, curve, z0, w, tongue):  # schneidet den Kiefer aus und gibt ihn zurück
    reg = fn(lambda P: np.maximum(np.maximum(P[:, 1] - (y0 + curve * P[:, 0] ** 2), z0 - P[:, 2]), np.abs(P[:, 0]) - w)); J = Slice(H, reg, tongue); H.cut(reg, .003, '#3a1210', SKIN); return J
def ear_tri(c, ro, r, h, col, inner, sym=False):  # Fuchs, Katze
    m = rot(*ro); A = lambda p: np.array(c) + m @ np.array(p, float); E = Solid(); E.add(cap(A((0, -.02, 0)), A((0, h, -.01)), r, .012, flat=None), col, FUR, 0)
    E.cut(ell(A((0, h * .36, r * .95)), (r * .62, h * .62, r * .72), ro), .012, inner, FUR); return E

def fig(k):
    parts = {}; eyes = []; extra = {}
    def node(name, solids, tris, res=.006, piv=(0, 0, 0), lo=None, hi=None): parts[name] = (solids if isinstance(solids, list) else [solids], tris, res, np.array(piv, float), lo, hi)
    if k == 0:  # Astronaut
        W, G = '#eef1ec', '#c3cdcb'; B = torso(W, W, W, W, 1.04, long=False, mat=CLOTH)
        for y, r in ((.89, .232), (.69, .236)): B.cut(tor((0, y, .01), r, .008, sq=1.), .02)
        B.add(tor((0, 1.145, .005), .15, .03), G, HARD, .02, .004); B.add(tor((0, 1.165, .005), .165, .018), GOLD, METAL, .004, .003)
        B.add(box((0, .95, -.235), (.18, .24, .075), .045), '#d7deda', HARD, .02); B.add(cyl((.1, 1.12, -.25), .028, .06, .01, None, True), TERRA, HARD, .008, .003)
        for y in (.44,): B.add(tor((.148, y, .372), .068, .012, None, True), TERRA, CLOTH, .01, .003)
        B.paint(fn(lambda P: np.maximum(np.abs(P[:, 1] - .3) - .012, .1 - P[:, 2])), TERRA, .004)
        z = front(B, 0, .93); C = Solid(); C.add(box((0, .93, z), (.1, .066, .032), .016, (-6, 0, 0)), '#dfe5e1', HARD, 0); C.add(box((-.03, .945, z + .034), (.045, .028, .006), .005, (-6, 0, 0)), '#0e2932', GLOSS, 0, .002)
        for i, c in enumerate((TERRA, GOLD, '#5fb3a3')): C.add(ell((.045 + (i % 2) * .03, .952 - (i // 2) * .034, z + .034), (.0105, .0105, .009)), c, GLOSS, 0, .002)
        C.add(cyl((-.03, .893, z + .032), .012, .008, .003, (84, 0, 0)), GOLD, METAL, 0, .002); C.add(cap((.095, .9, z), (.17, .84, z - .05), .013), G, HARD, .004); C.add(cap((.17, .84, z - .05), (.225, .9, -.1), .013), G, HARD, .01)
        H = Solid(); hc = np.array([0, 1.41, .01]); H.add(ell(hc, (.268, .262, .262)), '#f5f7f2', HARD, 0); H.cut(ell(hc + (0, 0, .2), (.2, .165, .14)), .02, '#26343a', HARD); H.add(tor(hc + (0, 0, .165), .2, .021, (90, 0, 0)), '#f5f7f2', HARD, .014)
        H.add(cyl(hc + (.268, 0, 0), .07, .028, .012, (0, 0, 90), True), TERRA, HARD, .008, .003); H.add(cyl(hc + (.296, 0, 0), .036, .012, .006, (0, 0, 90), True), GOLD, METAL, .003, .003); H.add(cap(hc + (.285, .05, -.02), hc + (.3, .24, -.05), .008, .006), GOLD, METAL, .006, .003); H.add(ell(hc + (.301, .26, -.053), .021), TERRA, GLOSS, .003, .003)
        H.add(box(hc + (0, .262, .03), (.034, .012, .13), .01, (-10, 0, 0)), TERRA, HARD, .008, .003); H.add(box(hc + (-.24, .13, .12), (.026, .026, .045), .012, (0, -20, 25)), G, HARD, .006, .003); H.add(ell(hc + (-.262, .137, .165), (.02, .02, .008), (0, -20, 25)), '#fff0c0', GLOSS, 0, .002)
        G2 = Solid(); G2.add(ell(hc + (0, 0, .035), (.2, .185, .222)), '#c98a2c', np.array([.07, .92, 0, 1.]), 0); node('head', H, 7540, .0055, HEAD); node('glass', G2, 900, .008, HEAD); node('body', [B, C], 6200, .0065); extra = dict(sleeve=[W, .8], cuff=TERRA, hand='#d9e0dc', band=TERRA, led=dict(col='#fff2c8', eyes=[[-.075, 1.43, .262], [.075, 1.43, .262]], r=.03), shoulder=.1)
    elif k == 1:  # Roboter
        A, D, M = '#9db8b8', '#2f8291', HARD * np.array([.8, 1, 1, 1]) + np.array([0, .35, 0, 0]); B = Solid(); B.add(box((0, .88, 0), (.24, .235, .155), .06), D, M, 0); B.add(box((0, .585, 0), (.19, .075, .14), .04), A, M, .012, .003); B.cut(box((0, .672, 0), (.4, .006, .4), .003), .006)
        for i in range(4): B.add(tor((0, 1.125 + i * .027, 0), .07 - i * .003, .017), A if i % 2 else '#5e7678', M, .004, .003)
        B.add(ell((.25, 1.05, 0), .088, None, True), A, M, .01, .003); B.add(cap((.1, .57, .06), (.145, .58, .36), .062, .055, True), A, M, .02, .003); B.add(ell((.146, .58, .385), .077, None, True), GOLD, METAL, .008, .003); B.add(cap((.148, .55, .385), (.15, .22, .345), .05, .055, True), A, M, .012, .003); B.add(box((.155, .135, .4), (.075, .055, .135), .03, (0, 6, 0), True), D, M, .01, .003); B.add(box((.155, .095, .4), (.077, .016, .138), .01, (0, 6, 0), True), INK, HARD, .004, .003)
        for x in (.2,):
            for y in (1.06, .7): B.add(ell((x, y, .153), (.012, .012, .008), None, True), GOLD, METAL, 0, .002)
        C = Solid(); z = .155; C.add(box((0, .92, z), (.135, .11, .018), .014), A, M, 0); C.add(box((0, .955, z + .014), (.112, .05, .01), .008), '#0c1c22', GLOSS, 0, .002)
        for i in range(3): C.add(cyl((-.07 + i * .07, .955, z + .024), .026, .004, .002, (90, 0, 0)), CREAM, HARD, 0, .002); C.add(box((-.07 + i * .07 + (.006, -.005, .008)[i], .962, z + .029), (.0025, .014, .002), .001, (0, 0, (-35, 20, -60)[i])), TERRA, HARD, 0, .002)
        for i in range(4): C.add(cyl((-.075 + i * .05, .85, z + .02), .013, .008, .004, (90, 0, 0)), (TERRA, GOLD, '#5fb3a3', GOLD)[i], GLOSS, 0, .002)
        H = Solid(); H.add(box((0, 1.41, 0), (.222, .18, .175), .07), A, M, 0); H.cut(box((0, 1.415, .19), (.178, .13, .03), .045), .012, '#0c1c22', GLOSS); H.cut(box((0, 1.41, -.05), (.4, .4, .0035), .002), .006); H.add(cyl((.225, 1.41, .01), .068, .03, .012, (0, 0, 90), True), GOLD, METAL, .008, .003); H.add(cyl((.255, 1.41, .01), .04, .02, .008, (0, 0, 90), True), '#5e7678', M, .004, .003)
        H.add(cyl((0, 1.6, 0), .035, .018, .008), '#5e7678', M, .01, .003); H.add(cap((0, 1.6, 0), (0, 1.7, 0), .009, .007), GOLD, METAL, .008, .003)
        for x in (.185,):
            for y in (1.545, 1.275): H.add(ell((x, y, .15), (.011, .011, .01), None, True), GOLD, METAL, 0, .002)
        SCR = Solid(); SCR.add(box((0, 1.415, .152), (.17, .122, .02), .04), '#0a171c', np.array([.1, 0, 0, 1.]), 0); E = Solid(); E.add(ell((0, 1.725, 0), .034), '#ff8a50', GLOSS, 0); node('head', [H, SCR], 7540, .0055, HEAD); node('earA', E, 260, .006, (0, 1.6, 0)); node('body', [B, C], 6600, .0065); extra = dict(sleeve=['#8aa6a7', .35], metal=.35, cuff=GOLD, hand='#c9a24d', handm=1, band=None, led=dict(col='#ffc861', eyes=[[-.075, 1.44, .176], [.075, 1.44, .176]], r=.036, mouth=[0, 1.355, .176]), shoulder=.07)
    elif k == 2:  # Alien
        g, g2, P = '#7fc254', '#a5dd74', '#573a78'; B = torso(P, '#3b2852', g, '#2b1d3d', .86, nmat=SKIN); B.add(cap((0, .74, .15), (0, .66, .19), .02, .03), P, CLOTH, .05); out = dress(B, '#8a5bb0', GOLD, .78, .3, None, lw=.022)
        K = Solid(); K.add(tor((0, 1.13, -.02), .15, .02, (-14, 0, 0)), GOLD, METAL, 0); C = Inlay(K, fn(lambda P: P[:, 1] - 9), 0, GOLD, METAL)
        KR = Solid(); KR.add(fn(lambda P: np.maximum(np.maximum(np.abs(np.hypot(P[:, 0], P[:, 2] + .03) - (.13 + (P[:, 1] - 1.1) * .55)) - .009, np.abs(P[:, 1] - 1.2 + P[:, 2] * .55) - .11), P[:, 2] - .07) * .8), P, CLOTH, 0); KR.paint(fn(lambda P: 1.285 - P[:, 1] - np.clip(-P[:, 2], 0, 1) * .55), GOLD, .008)
        z = front(B, 0, .98); J = Solid(); J.add(ell((0, .985, z + .012), (.034, .042, .018)), '#5fe0c8', GLOSS, 0); J.add(tor((0, .985, z + .008), .04, .009, (90, 0, 0)), GOLD, METAL, .003, .002)
        H = Solid(); H.add(ell((0, 1.49, -.01), (.245, .215, .225)), g, SKIN, 0); H.add(ell((0, 1.34, .05), (.15, .12, .135)), g, SKIN, .1); H.add(ell((.1, 1.36, .1), (.055, .05, .05), None, True), g, SKIN, .05); H.cut(ell((.098, 1.475, .19), (.077, .092, .06), (6, 22, -28), True), .035, g2, SKIN); H.add(cap((.02, 1.375, .185), (.026, 1.386, .19), .006, .006, True), g, SKIN, .012); H.cut(ell((.015, 1.372, .2), (.006, .005, .012), None, True), .004, '#2f5a2a', SKIN)
        H.add(ell((0, 1.625, .03), (.1, .05, .11)), g, SKIN, .07); H.paint(ell((0, 1.7, -.05), (.22, .12, .2)), g2, .08); H.cut(ell((0, 1.312, .19), (.05, .009, .05), (0, 0, 0)), .006, '#234a21', SKIN)
        for a, x in (('earA', -1), ('earB', 1)):
            E = Solid(); E.add(cap((x * .1, 1.66, -.02), (x * .155, 1.78, -.02), .017, .011), g, SKIN, 0); E.add(cap((x * .155, 1.78, -.02), (x * .2, 1.83, .01), .011, .009), g, SKIN, .012); E.add(ell((x * .21, 1.845, .015), .032), GOLD, GLOSS, .008, .004); node(a, E, 420, .006, (x * .1, 1.66, -.02))
        for x in (-1, 1): eyes.append(dict(p=[x * .098, 1.478, .148], s=[.083, .1, .062], r=[8, x * 24, x * -28], kind='alien', lid=g))
        node('head', H, 6235, .0065, HEAD); node('body', [B, *out, K, KR, J], 7200, .0065); extra = dict(sleeve=[P, .9], cuff=GOLD, hand=g, band=GOLD, brow=None, mouth=dict(p=[0, 1.312, .176], w=.036, col='#1d3a1c'))
    elif k == 3:  # Fuchs
        o, o2 = '#dc6a2a', '#b84e1b'; B = torso('#1d3d49', '#182b33', o, '#5a2f1c'); out = dress(B, CREAM, '#122831', pocket=TERRA, vest='#a8452a'); BW = bow(B, GOLD)
        T = Solid(); T.add(cap((.12, .6, -.2), (.3, .72, -.36), .055, .095), o, FUR, 0); T.add(cap((.3, .72, -.36), (.36, .96, -.38), .095, .075), o, FUR, .06); T.add(cap((.36, .96, -.38), (.33, 1.1, -.35), .07, .012), CREAM, FUR, .05, .03)
        H = Solid(); H.add(ell((0, 1.41, -.01), (.215, .195, .195)), o, FUR, 0); H.add(cap((.13, 1.35, .03), (.235, 1.315, -.015), .09, .02, True), o, FUR, .06); H.add(cap((0, 1.37, .15), (0, 1.352, .285), .088, .042), o, FUR, .07); H.add(cap((.05, 1.505, .13), (.1, 1.52, .13), .035, .04, True), o, FUR, .05); H.add(cap((.0, 1.58, .06), (.02, 1.665, .1), .035, .006), o, FUR, .03); H.add(cap((-.02, 1.585, .04), (-.05, 1.655, .07), .03, .006), o, FUR, .03)
        H.paint(ell((0, 1.62, -.02), (.09, .17, .3)), o2, .08); H.paint(fn(lambda P: 1.352 + np.abs(P[:, 0]) * .12 - .02 * np.cos(P[:, 0] * 30) - P[:, 1] - 0 * P[:, 2]).__class__(lambda P: P[:, 1] - 1.345 - np.clip(.1 - np.abs(P[:, 0]), -.1, .1) * -.25), CREAM, .012); H.paint(ell((.105, 1.43, .17), (.058, .05, .06), None, True), CREAM, .02)
        H.cut(ell((.093, 1.452, .185), (.052, .054, .05), None, True), .02); J = jawcut(H, 1.336, 2.2, .1, .083, ell((0, 1.333, .2), (.028, .009, .055)))
        N = Solid(); N.add(ell((0, 1.375, .325), (.03, .023, .022)), '#17110f', GLOSS, 0); N.cut(ell((.013, 1.37, .343), (.006, .005, .01), None, True), .004)
        for a, x in (('earA', -1), ('earB', 1)): node(a, ear_tri((x * .135, 1.555, -.02), (0, x * 22, x * -17), .072, .16, o, '#2a1713'), 900, .006, (x * .125, 1.54, -.02))
        for x in (-1, 1): eyes.append(dict(p=[x * .092, 1.452, .138], s=[.056, .058, .05], r=[0, x * 14, 0], kind='round', iris='#d8961f', lid=o, brow='#4a2110'))
        node('head', [H, N], 8120, .0055, HEAD); node('jaw', J, 900, .005, (0, 1.33, .09)); node('body', [B, *out, BW, T], 8000, .0065); extra = dict(sleeve=['#1d3d49', .9], cuff=CREAM, hand='#5a2f1c', band=CREAM)
    elif k == 4:  # Bär
        b, b2 = '#7a4e2e', '#c89f70'; B = torso('#fbf2dc', '#2a3a44', b, '#2b1a12', 1.16); vest = Inlay(B, fn(lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - .155 - np.clip(1.0 - P[:, 1], 0, .3) * .5, np.maximum(.63 - P[:, 1], P[:, 1] - 1.12)), -(V(.86, .5)(P)))), .009, '#8f2f27'); st = Inlay(B, fn(lambda P: np.maximum(np.maximum(np.abs(np.abs(P[:, 0]) - .012 - np.clip(P[:, 1] - .86, 0, 1) * .5 - .006) - .007, .02 - P[:, 2]), np.maximum(.86 - P[:, 1], P[:, 1] - 1.11))), .013, GOLD, METAL)
        X = Solid(); [X.add(ell((0, y, front(B, 0, y) + .012), (.0135, .0135, .007)), GOLD, METAL, 0) for y in (.83, .765, .7)]; z = front(B, .1, .77); X.add(cap((.0, .765, front(B, 0, .765) + .014), (.07, .735, front(B, .07, .735) + .013), .0045), GOLD, METAL, 0); X.add(cap((.07, .735, front(B, .07, .735) + .013), (.125, .775, front(B, .125, .775) + .011), .0045), GOLD, METAL, 0); BW = bow(B, INK, 1.12, 1.05)
        H = Solid(); H.add(ell((0, 1.42, -.005), (.24, .212, .212)), b, FUR, 0); H.add(ell((.12, 1.345, .05), (.115, .095, .11), None, True), b, FUR, .06); H.add(cap((0, 1.375, .15), (0, 1.36, .225), .102, .08), b2, FUR, .035, .012); H.add(cap((.05, 1.52, .145), (.115, 1.515, .13), .036, .04, True), b, FUR, .05); H.cut(ell((.092, 1.458, .205), (.046, .047, .05), None, True), .022); H.cut(cap((0, 1.375, .325), (0, 1.33, .32), .004), .006); J = jawcut(H, 1.332, 2.6, .15, .125, ell((0, 1.33, .22), (.034, .009, .05))); H.paint(ell((0, 1.62, 0), (.14, .1, .2)), '#5f3a20', .08)
        N = Solid(); N.add(ell((0, 1.405, .305), (.043, .03, .024)), '#1b1210', GLOSS, 0)
        HT = Solid(); hm = (-6, 0, -9); c = np.array([.035, 1.615, -.01]); m = rot(*hm); a = lambda *p: c + m @ np.array(p, float); HT.add(cyl(a(0, 0, 0), .185, .011, .009, hm), '#1c2a31', CLOTH, 0); HT.add(cyl(a(0, .1, 0), .118, .1, .014, hm, r2=.136), '#1c2a31', CLOTH, .012); HT.add(cyl(a(0, .038, 0), .124, .026, .004, hm, r2=.129), TERRA, CLOTH, .002, .002); HT.add(tor(a(0, .038, .127), .021, .005, (84, 0, -9)), GOLD, METAL, 0)
        for q, x in (('earA', -1), ('earB', 1)):
            E = Solid(); E.add(ell((x * .195, 1.565, -.02), (.073, .073, .042), (0, x * 14, 0)), b, FUR, 0); E.cut(ell((x * .2, 1.565, .026), (.045, .045, .024), (0, x * 14, 0)), .012, b2, FUR); node(q, E, 620, .006, (x * .18, 1.53, -.02))
        for x in (-1, 1): eyes.append(dict(p=[x * .091, 1.458, .158], s=[.046, .047, .044], r=[0, x * 12, 0], kind='round', iris='#6b3b14', lid=b, brow='#3c2414'))
        node('head', [H, N, HT], 8990, .0055, HEAD); node('jaw', J, 900, .005, (0, 1.325, .12)); node('body', [B, vest, st, X, BW], 7600, .0065); extra = dict(sleeve=['#fbf2dc', .9], cuff='#fbf2dc', hand=b, band='#8f2f27')
    elif k == 5:  # Katze
        c1, c2 = '#4a5262', '#e9e3d6'; B = torso('#d59a2f', '#2a2f3a', c1, '#3a2016', .94); out = dress(B, CREAM, '#a8701a', pocket='#2a7180', slope=.32); R = Solid(); R.add(tor((0, 1.165, .008), .098, .017, (8, 0, 0)), TERRA, HARD, 0); z = .118; R.add(ell((0, 1.125, z), .027), GOLD, METAL, .003, .002); R.cut(box((0, 1.115, z + .02), (.018, .003, .02), .002), .002, INK)
        H = Solid(); H.add(ell((0, 1.4, 0), (.222, .188, .19)), c1, FUR, 0); H.add(ell((.115, 1.35, .07), (.09, .075, .09), None, True), c1, FUR, .05); H.add(ell((.04, 1.35, .175), (.055, .044, .05), None, True), c2, FUR, .02, .006); H.add(cap((0, 1.43, .165), (0, 1.385, .21), .03, .026), c1, FUR, .03); H.add(cap((.05, 1.5, .135), (.1, 1.51, .12), .03, .034, True), c1, FUR, .05); H.cut(ell((.095, 1.436, .185), (.056, .056, .05), None, True), .02)
        for i, x in enumerate((-.055, 0, .055)): H.paint(cap((x, 1.6, .08), (x * .7, 1.525, .17), .012, .004), '#2c323f', .012)
        H.paint(cap((.2, 1.43, .02), (.15, 1.42, .1), .01, .003, True), '#2c323f', .01); H.paint(cap((.2, 1.38, .02), (.15, 1.385, .11), .01, .003, True), '#2c323f', .01); H.cut(cap((0, 1.362, .235), (0, 1.335, .232), .0035), .005); J = jawcut(H, 1.324, 2.5, .1, .068, ell((0, 1.32, .16), (.026, .008, .04)))
        N = Solid(); N.add(ell((0, 1.375, .232), (.019, .013, .012)), '#e08a78', SKIN, 0)
        WS = Solid(); [WS.add(cap((.085, 1.352 + i * .012, .19), (.27, 1.36 + i * .042, .15), .0028, .0012, True), CREAM, HARD, 0) for i in (-1, 0, 1)]
        for a, x in (('earA', -1), ('earB', 1)): node(a, ear_tri((x * .135, 1.53, -.01), (0, x * 20, x * -15), .074, .125, c1, '#d98d7c'), 800, .006, (x * .125, 1.52, -.01))
        for x in (-1, 1): eyes.append(dict(p=[x * .094, 1.437, .138], s=[.06, .06, .052], r=[0, x * 14, 0], kind='slit', iris='#8fd05a', lid=c1, brow='#262b36'))
        node('head', [H, N], 7540, .0055, HEAD); node('whisk', WS, 700, .0022, HEAD); node('jaw', J, 700, .005, (0, 1.318, .09)); node('body', [B, *out, R], 7400, .0065); extra = dict(sleeve=['#d59a2f', .9], cuff=CREAM, hand=c1, band=CREAM)
    elif k == 6:  # Pinguin
        d, w = '#1b222b', '#fbf6e8'; B = torso(d, d, d, '#e58a2e', 1.12, long=True); out = [Inlay(B, fn(lambda P: np.maximum(np.maximum(np.hypot(P[:, 0] / .17, (P[:, 1] - .9) / .25) * .17 - .17, .03 - P[:, 2]), .69 - P[:, 1])), .004, w)]; def_l = dress(B, None, '#2d3a48', .72, .3, GOLD, lw=.05); BW = bow(B, TERRA, 1.12)
        H = Solid(); H.add(ell((0, 1.42, 0), (.222, .215, .205)), d, FUR, 0); H.add(ell((.09, 1.35, .05), (.12, .1, .12), None, True), d, FUR, .06); H.add(cap((-.01, 1.62, -.01), (-.03, 1.69, -.05), .03, .005), d, FUR, .03); H.add(cap((.01, 1.62, -.02), (.03, 1.675, -.07), .03, .005), d, FUR, .03); face = Inlay(H, fn(lambda P: np.maximum(np.minimum(np.hypot((np.abs(P[:, 0]) - .078) / .1, (P[:, 1] - 1.44) / .118) * .1 - .1, np.hypot(P[:, 0] / .13, (P[:, 1] - 1.34) / .085) * .1 - .1), .02 - P[:, 2])), .005, w, FUR, .008)
        BK = Solid(); BK.add(cap((0, 1.392, .17), (0, 1.372, .325), .05, .008, flat=(.85, 1.25, 1)), '#f0953a', SKIN, 0); BK.add(ell((0, 1.4, .185), (.055, .04, .04)), '#f0953a', SKIN, .02); BK.cut(ell((.018, 1.415, .235), (.005, .004, .01), None, True), .003, '#8a4a14'); J = Solid(); J.add(cap((0, 1.352, .165), (0, 1.35, .285), .04, .007, flat=(.9, 1.8, 1)), '#d97c25', SKIN, 0)
        for x in (-1, 1): eyes.append(dict(p=[x * .08, 1.462, .164], s=[.05, .054, .042], r=[0, x * 16, 0], kind='round', iris='#4a86ab', lid='#2d3a48', brow=d))
        M = Solid(); M.add(tor((.086, 1.462, .214), .061, .0065, (90, 0, 14)), GOLD, METAL, 0); M.add(cap((.146, 1.45, .2), (.19, 1.33, .14), .003), GOLD, METAL, .003); M.add(cap((.19, 1.33, .14), (.13, 1.13, .16), .003), GOLD, METAL, .003)
        node('head', [H, face, BK], 8120, .0055, HEAD); node('whisk', M, 900, .0035, HEAD); node('jaw', J, 260, .006, (0, 1.36, .12)); node('body', [B, *out, *def_l, BW], 7400, .0065); extra = dict(sleeve=[d, .9], cuff=w, hand=d, band=w)
    elif k == 7:  # Frosch
        g, g2, y = '#57a845', '#79c85a', '#e6efb4'; B = torso('#2a5394', '#23365c', g, '#6a3b20', 1.02, nmat=SKIN); out = dress(B, CREAM, '#1c3b6d', pocket=GOLD); TI = tie(B, TERRA)
        H = Solid(); H.add(ell((0, 1.38, 0), (.27, .15, .2)), g, SKIN, 0); H.add(ell((0, 1.34, .08), (.23, .1, .17)), g, SKIN, .05); H.add(ell((.135, 1.505, .035), (.092, .088, .088), None, True), g, SKIN, .05); H.cut(ell((.142, 1.515, .1), (.068, .068, .05), None, True), .02); H.cut(ell((.022, 1.412, .215), (.006, .005, .012), None, True), .005, '#2c5a26')
        rng = np.random.default_rng(4)
        for i in range(11): a = rng.uniform(-1, 1) * 1.2; q = np.array([np.sin(a) * .22, 1.44 + rng.uniform(-.02, .06), -.02 - np.cos(a) * .1]); H.add(ell(q, rng.uniform(.012, .022)), g2, SKIN, .02)
        H.paint(ell((0, 1.56, -.05), (.12, .12, .2)), g2, .08); H.add(ell((0, 1.5, -.05), (.12, .07, .12)), g, SKIN, .05)
        H.paint(fn(lambda P: P[:, 1] - 1.325 - P[:, 0] ** 2 * .8), y, .02); J = jawcut(H, 1.336, .8, -.03, .4, ell((0, 1.337, .1), (.13, .012, .11)))
        CR = Solid(); cc = np.array([0, 1.59, -.055]); CR.add(fn(lambda P: np.maximum(np.abs(np.hypot(P[:, 0] - cc[0], P[:, 2] - cc[2]) - .082 - (P[:, 1] - cc[1]) * .22) - .007, np.maximum(cc[1] - .03 - P[:, 1], P[:, 1] - cc[1] - .035 - .03 * np.cos(np.arctan2(P[:, 0] - cc[0], P[:, 2] - cc[2]) * 5))) * .8), GOLD, METAL, 0); CR.add(tor(cc + (0, -.022, 0), .08, .011), GOLD, METAL, .003)
        for i in range(5): a = i * 2 * np.pi / 5; CR.add(ell(cc + (np.sin(a) * .1, .073, np.cos(a) * .1), .012), TERRA if i % 2 else '#5fe0c8', GLOSS, 0, .002)
        for x in (-1, 1): eyes.append(dict(p=[x * .14, 1.515, .062], s=[.07, .07, .062], r=[0, x * 16, 0], kind='frog', iris='#e8b04b', lid=g, brow=None))
        node('head', [H, CR], 7830, .006, HEAD); node('jaw', J, 1500, .006, (0, 1.336, -.02)); node('body', [B, *out, TI], 7400, .0065); extra = dict(sleeve=['#2a5394', .9], cuff=CREAM, hand=g, band=CREAM)
    else:  # Hai
        s, s2 = '#54788c', '#f3efe2'; B = torso('#ece4cf', '#d9cfb6', s, '#5a3320', 1.05, nmat=SKIN); out = dress(B, '#1d4a55', '#d6caa9', pocket=TERRA, button=TERRA); BW = bow(B, TERRA)
        H = Solid(); H.add(ell((0, 1.42, -.03), (.205, .195, .205)), s, SKIN, 0); H.add(cap((0, 1.44, .05), (0, 1.452, .3), .15, .07, flat=(.82, 1.12, 1)), s, SKIN, .07); H.add(ell((.12, 1.36, .03), (.09, .09, .11), None, True), s, SKIN, .05); H.add(cap((0, 1.58, -.06), (0, 1.73, -.17), .055, .012, flat=(2.6, 1, 1)), s, SKIN, .035); H.add(cap((.055, 1.52, .12), (.125, 1.52, .085), .032, .03, True), s, SKIN, .04)
        H.paint(fn(lambda P: P[:, 1] - 1.365 - np.clip(P[:, 2] - .1, 0, 1) * .22), s2, .012, SKIN); H.cut(fn(lambda P: np.maximum(np.maximum(P[:, 1] - 1.358 - np.clip(P[:, 2], 0, 1) * .16, 1.22 - P[:, 1]), np.maximum(.02 - P[:, 2], np.abs(P[:, 0]) - .15))), .02, '#7a2620', SKIN); H.cut(ell((.132, 1.47, .165), (.044, .044, .05), (0, 30, 0), True), .02)
        for i in range(3): H.cut(cap((.2 - i * .004, 1.4, -.03 - i * .034), (.2 - i * .004, 1.31, -.02 - i * .034), .0055, None, True), .008, '#38596b')
        H.cut(ell((.034, 1.475, .355), (.006, .004, .01), None, True), .004, '#2a4350')
        TE = Solid(); n = 11
        for i in range(n): a = (i / (n - 1) - .5) * 2.35; x, z = np.sin(a) * .118, .045 + np.cos(a) * .165; y = 1.362 + z * .16; TE.add(cap((x, y + .006, z), (x * 1.0, y - .034, z), .0135, .002), '#fffdf2', GLOSS, 0)
        J = Solid(); J.add(ell((0, 1.29, .05), (.148, .05, .17)), s2, SKIN, 0); J.cut(ell((0, 1.335, .06), (.115, .035, .14)), .01, '#7a2620', SKIN); J.add(ell((0, 1.302, .07), (.06, .018, .09)), '#c4564a', SKIN, .01, .003); TJ = Solid()
        for i in range(9): a = (i / 8 - .5) * 2.2; x, z = np.sin(a) * .122, .045 + np.cos(a) * .148; TJ.add(cap((x, 1.312, z), (x, 1.345, z), .012, .002), '#fffdf2', GLOSS, 0)
        for x in (-1, 1): eyes.append(dict(p=[x * .128, 1.47, .148], s=[.046, .045, .042], r=[0, x * 26, 0], kind='round', iris='#d7b13a', lid=s, brow='#2e4757'))
        node('head', [H, TE], 8700, .0055, HEAD); node('jaw', [J, TJ], 1500, .0055, (0, 1.31, -.06)); node('body', [B, *out, BW], 7200, .0065); extra = dict(sleeve=['#ece4cf', .9], cuff='#1d4a55', hand=s, band='#1d4a55')
    allS = [s for p in parts.values() for s in p[0]]; res = {}
    for name, (sol, tris, r, piv, lo, hi) in parts.items():
        ms = []; size = []
        for s in sol:  # erst grob messen, dann im passenden Kasten fein
            L, U = np.array([-.55, .0, -.6]), np.array([.55, 2.0, .6]); g = np.stack(np.meshgrid(*[np.arange(L[i], U[i], .02) for i in range(3)], indexing='ij'), -1).reshape(-1, 3); q = g[s.d(g) < .02]; size.append((s, q.min(0) - .03, q.max(0) + .03, len(q)))
        area = np.array([a[3] ** .72 for a in size]); area = area / area.sum()
        for (s, a, b, _), w in zip(size, area):
            big = (b - a).max(); ms.append(bake(s, a, b, r if big > .25 else min(r, max(.0028, big / 60)), max(160, tris * w), allS))
        m = join(ms); m['v'] = m['v'] - piv; res[name] = (m, piv)
    return res, eyes, extra

# ---------- Hände: rechts, Handgelenk im Ursprung, Finger nach +z, Handfläche nach unten ----------
def hand(kind):
    S = Solid(); w = '#ffffff'; S.add(ell((0, .002, .05), (.05, .026, .056)), w, SKIN, 0); S.add(cap((0, 0, -.03), (0, 0, .02), .036, .036, flat=(1, 1.25, 1)), w, SKIN, .03)
    def finger(x, bends, L=(.036, .03, .024), r=.0165, yaw=0):
        p = np.array([x, .004, .085]); a = 0
        for l, b in zip(L, bends): a += b; q = p + l * np.array([np.sin(np.radians(yaw)) * np.cos(np.radians(a)), -np.sin(np.radians(a)), np.cos(np.radians(a))]); S.add(cap(p, q, r, r * .94), w, SKIN, .008); p = q; r *= .95
    B = dict(rest=[(12, 18, 16)] * 3, grip=[(48, 62, 30), (52, 66, 32), (58, 66, 34)], gun=[(10, 22, 20), (74, 84, 50), (78, 84, 50)], point=[(2, 3, 3), (80, 92, 50), (84, 92, 50)], fist=[(80, 90, 55)] * 3, open=[(-8, 6, 6), (-6, 6, 6), (-8, 6, 8)])[kind]
    sp = 1.6 if kind == 'open' else 1
    for x, b, y in zip((.033, .0, -.033), B, (7, 0, -7)): finger(x, b, yaw=y * sp)
    t = dict(rest=((.045, -.004, .03), (.075, -.014, .065), (.078, -.02, .095)), grip=((.04, -.01, .035), (.05, -.04, .07), (.03, -.05, .1)), gun=((.04, -.004, .035), (.052, -.012, .075), (.04, -.012, .108)), point=((.038, -.014, .035), (.036, -.046, .07), (.008, -.056, .09)), fist=((.038, -.014, .035), (.036, -.046, .075), (.006, -.054, .092)), open=((.045, 0, .025), (.09, .004, .05), (.112, .008, .075)))[kind]
    S.add(cap(t[0], t[1], .02, .0175), w, SKIN, .014); S.add(cap(t[1], t[2], .0175, .0155), w, SKIN, .006); return bake(S, (-.12, -.13, -.09), (.15, .08, .22), .0042, 1100)

# ---------- Requisiten ----------
def prop(k):
    S = Solid(); z = np.zeros(3)
    if k == 'chair':  # Clubsessel, Sitzfläche bei y=.46, offen nach +z
        L, D = '#a8472a', '#7c3019'; LE = np.array([.42, 0, .15, 1.])
        S.add(cyl((0, .44, 0), .3, .055, .03), L, LE, 0); ring = lambda P: np.hypot(P[:, 0], P[:, 2] + .02); an = lambda P: np.arctan2(P[:, 0], -(P[:, 2] + .02))
        S.add(fn(lambda P: np.maximum(np.hypot(np.maximum(np.abs(ring(P) - .345) - .012, 0), np.maximum(np.abs(P[:, 1] - .62 + .11 * np.clip(np.abs(an(P)) / 2.1, 0, 1) ** 2) - .2 + .09 * np.clip(np.abs(an(P)) / 2.1, 0, 1) ** 2, 0)) - .036, (np.abs(an(P)) - 2.05) * .34)), L, LE, .03)
        for i in range(-4, 5): a = i * .4; q = np.array([np.sin(a) * .298, .66 - .03 * abs(i) / 4, -.02 - np.cos(a) * .298]); S.cut(ell(q, .012), .03); S.add(ell(q, .0095), '#e0a640', METAL, 0, .002)
        for i in range(-9, 10): a = i * .215; S.cut(cap((np.sin(a) * .39, .38, -.02 - np.cos(a) * .39), (np.sin(a) * .39, .74, -.02 - np.cos(a) * .39), .0035), .016)
        S.paint(fn(lambda P: P[:, 1] - .405), D, .01); B = Solid(); B.add(tor((0, .385, 0), .3, .011), '#e0a640', METAL, 0); B.add(cyl((0, .21, 0), .035, .18, .01), '#c98f35', METAL, .01); B.add(cyl((0, .02, 0), .23, .016, .01), '#c98f35', METAL, .06); return join([bake(S, (-.45, .36, -.45), (.45, .9, .45), .0085, 4200, [S, B]), bake(B, (-.35, 0, -.35), (.35, .42, .35), .007, 900, [S, B])]), z
    if k == 'gun':  # Lauf nach +z, Griff nach unten
        ST, GD, WD = '#3a4a52', '#e0a640', '#7a3a1e'; SM = np.array([.3, .9, 0, 1.]); G = np.array([.24, 1, 0, 1.])
        S.add(box((0, .012, .02), (.016, .044, .078), .01), ST, SM, 0); S.cut(cyl((0, .03, .035), .052, .053, .004, (90, 0, 0)), .003); S.add(box((0, .079, .03), (.0105, .009, .085), .005), ST, SM, .006); S.add(cyl((0, .044, .21), .0205, .125, .003, (90, 0, 0)), ST, SM, .008); S.add(box((0, .069, .21), (.006, .009, .12), .003), ST, SM, .006); S.add(cap((0, .015, .1), (0, .015, .27), .0115), ST, SM, .008); S.add(tor((0, .044, .33), .018, .0065, (90, 0, 0)), GD, G, .002, .002); S.cut(cyl((0, .044, .33), .0125, .05, .001, (90, 0, 0)), .001, '#05080a', HARD); S.add(box((0, .087, .315), (.003, .011, .012), .002), GD, G, .003, .002); S.add(box((0, .092, -.045), (.009, .006, .008), .002), ST, SM, .003)
        for y in (.0, ): S.add(tor((0, -.025, .035), .027, .0048, (0, 0, 90)), GD, G, .004, .002); S.add(cap((0, -.005, .035), (0, -.032, .043), .0042), GD, G, .003, .002)
        S.add(cap((0, -.0, -.052), (0, -.052, -.074), .0205, .019, flat=(1.25, 1, 1)), WD, np.array([.34, 0, 0, 1.]), .008, .002); S.add(cap((0, -.052, -.074), (0, -.108, -.082), .019, .025, flat=(1.2, 1, 1)), WD, np.array([.34, 0, 0, 1.]), .012, .002); S.add(ell((0, -.122, -.084), (.02, .012, .026)), GD, G, .004, .002); [S.add(ell((x * .0175, -.045, -.071), .0055), GD, G, 0, .002) for x in (-1, 1)]; S.bump(lambda P: np.where(P[:, 1] < -.02, .0006 * np.sin(P[:, 1] * 900 + P[:, 2] * 500) * np.sin(P[:, 1] * 900 - P[:, 2] * 500), 0)); return bake(S, (-.06, -.15, -.13), (.06, .13, .36), .0029, 5200), z
    if k == 'drum':
        SM = np.array([.22, 1, 0, 1.]); S.add(cyl((0, 0, 0), .0475, .048, .006, (90, 0, 0)), '#e0a640', SM, 0)
        for i in range(6): a = i * np.pi / 3; S.cut(cyl((np.sin(a) * .03, np.cos(a) * .03, 0), .0105, .08, .001, (90, 0, 0)), .001, '#0a0f12', HARD); b = a + np.pi / 6; S.cut(cap((np.sin(b) * .052, np.cos(b) * .052, .006), (np.sin(b) * .052, np.cos(b) * .052, .08), .0105), .003)
        return bake(S, (-.06, -.06, -.06), (.06, .06, .06), .0021, 2200), z
    if k == 'hammer': S.add(cap((0, 0, 0), (0, .034, -.008), .0075, .006), '#3a4a52', METAL, 0); S.add(ell((0, .038, -.018), (.008, .005, .013)), '#e0a640', METAL, .006, .003); return bake(S, (-.02, -.02, -.05), (.02, .06, .02), .0018, 420), z
    if k == 'cup':  # Lederbecher, Öffnung unten
        LE = np.array([.5, 0, .1, 1.]); S.add(cyl((0, .1, 0), .132, .1, .01, None, False, .1), '#7a3a20', LE, 0); S.cut(cyl((0, .08, 0), .118, .095, .01, None, False, .09), .004, '#2f1510', CLOTH)
        for y, r, c in ((.022, .133, '#e0a640'), (.178, .104, '#e0a640')): S.add(tor((0, y, 0), r, .0068), c, METAL, .003, .002)
        S.cut(tor((0, .1, 0), .1175, .0035), .004); 
        for i in range(24): a = i * np.pi / 12; S.add(ell((np.sin(a) * .1245, .055, np.cos(a) * .1245), .0042), '#e8d9b8', HARD, .002, .002)
        S.add(ell((0, .2, 0), (.03, .008, .03)), '#e0a640', METAL, .004, .002); return bake(S, (-.16, -.02, -.16), (.16, .23, .16), .0042, 4600), z
    if k == 'glass':  # Whiskyglas
        S.add(cyl((0, .042, 0), .034, .042, .005, None, False, .037), '#7fa3a8', np.array([.06, .35, 0, 1.]), 0); S.cut(cyl((0, .064, 0), .031, .04, .003, None, False, .0335), .002, '#dfe9e4', np.array([.08, 0, 0, 1.])); S.add(cyl((0, .036, 0), .0315, .018, .001), '#c9781f', np.array([.06, 0, 0, 1.]), 0, .001); S.add(box((.006, .054, .004), (.0115, .0115, .0115), .003, (20, 30, 10)), '#f2f6f0', np.array([.08, 0, 0, 1.]), 0, .001); return bake(S, (-.05, -.01, -.05), (.05, .1, .05), .0026, 1100), z

def write(name, items, meta):
    blob = b''; idx = {}
    def put(b):
        nonlocal blob; o = len(blob); blob += b + b'\0' * (-len(b) % 4); return o
    for key, (m, piv) in items.items():
        v = m['v']; s = float(np.abs(v).max()); n = len(v); q = np.zeros((n, 4), np.int16); q[:, :3] = np.round(v / s * 32767); N = np.zeros((n, 4), np.int8); N[:, :3] = np.round(m['n'] * 127); C = np.zeros((n, 4), np.uint8); C[:, :3] = np.round(clamp(m['c']) * 255); C[:, 3] = np.round(m['ao'] * 255); M = np.round(clamp(m['m']) * 255).astype(np.uint8); f = m['f'].astype(np.uint16); assert n < 65536
        idx[key] = dict(s=s, n=n, t=f.size, p=put(q.tobytes()), nr=put(N.tobytes()), c=put(C.tobytes()), m=put(M.tobytes()), i=put(f.tobytes()), piv=[round(float(x), 4) for x in piv])
    meta['mesh'] = idx; h = json.dumps(meta, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(os.path.join(OUT, name), 'wb').write(np.uint32(len(h)).tobytes() + h + blob); print(name, len(blob) // 1024, 'KB', sum(v['t'] for v in idx.values()) // 3, 'Dreiecke')

if __name__ == '__main__':
    ks = [int(a) for a in sys.argv[1:]] or list(range(9)); items = {}; meta = dict(fig={}); kinds = ['rest', 'grip', 'gun', 'point', 'fist', 'open']
    with ProcessPoolExecutor(4) as ex:
        fs = {k: ex.submit(fig, k) for k in ks}; hs = {h: ex.submit(hand, h) for h in kinds}; ps = {h: ex.submit(prop, h) for h in ('chair', 'gun', 'drum', 'hammer', 'cup', 'glass')}
        for h in kinds: items['hand_' + h] = (hs[h].result(), np.zeros(3))
        for h in ps: items['prop_' + h] = ps[h].result()
        for k in ks:
            r, eyes, extra = fs[k].result(); meta['fig'][k] = dict(parts=list(r), eyes=eyes, **extra); print(k, {a: len(b[0]['f']) for a, b in r.items()})
            for a, b in r.items(): items[f'{k}_{a}'] = b
    write('figuren.bin' if len(ks) == 9 else 'probe.bin', items, meta)
