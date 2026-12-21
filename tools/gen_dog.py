#!/usr/bin/env python3
"""Stylised border-collie puppy, procedurally modelled + skinned to the game's existing dog rig.
Coordinates are glTF space: +x = dog's left, +y up, +z forward (nose).  Output: new .glb that keeps the
original skeleton / inverse-bind matrices / Idle-Walk-Run clips and only swaps the mesh."""
import json, struct, sys
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(7)

# ---------------------------------------------------------------- rig
J = dict(
 Hips=(0, .414, -.246), Spine=(0, .419, .007), Chest=(0, .433, .188), Neck=(0, .516, .219), Head=(0, .645, .34), Jaw=(0, .568, .431),
 LeftEar=(.063, .697, .359), RightEar=(-.063, .697, .359), Tail=(0, .458, -.305), TailTip=(.036, .499, -.514),
 LeftFrontUpLeg=(.086, .417, .191), LeftFrontElbow=(.089, .217, .205), LeftFrontLeg=(.088, .098, .218), LeftFrontFoot=(.088, .04, .217),
 RightFrontUpLeg=(-.086, .417, .191), RightFrontElbow=(-.089, .217, .205), RightFrontLeg=(-.088, .098, .218), RightFrontFoot=(-.088, .04, .217),
 LeftHindUpLeg=(.104, .414, -.246), LeftHindLeg=(.109, .225, -.181), LeftHindHock=(.106, .125, -.27), LeftHindFoot=(.106, .043, -.26),
 RightHindUpLeg=(-.104, .414, -.246), RightHindLeg=(-.109, .225, -.181), RightHindHock=(-.106, .125, -.27), RightHindFoot=(-.106, .043, -.26))
P3 = lambda *a: np.array(a, float)
# skinning segments (a, b) per bone: where that bone "owns" the surface
SEG = {
 'Hips': (P3(0, .43, -.40), P3(0, .43, -.16)), 'Spine': (P3(0, .43, -.10), P3(0, .435, .10)), 'Chest': (P3(0, .43, .15), P3(0, .45, .26)),
 'Neck': (P3(0, .52, .22), P3(0, .63, .33)), 'Head': (P3(0, .65, .34), P3(0, .60, .56)), 'Jaw': (P3(0, .56, .43), P3(0, .55, .52)),
 'LeftEar': (P3(.07, .70, .36), P3(.12, .60, .36)), 'RightEar': (P3(-.07, .70, .36), P3(-.12, .60, .36)),
 'Tail': (P3(0, .46, -.31), P3(.02, .48, -.45)), 'TailTip': (P3(.036, .50, -.51), P3(.07, .53, -.62)),
}
for s in ('Left', 'Right'):
    k = 1 if s == 'Left' else -1
    SEG[s + 'FrontUpLeg'] = (P3(k * .09, .45, .19), P3(k * .089, .26, .20)); SEG[s + 'FrontElbow'] = (P3(k * .089, .26, .205), P3(k * .088, .13, .215))
    SEG[s + 'FrontLeg'] = (P3(k * .088, .12, .218), P3(k * .088, .05, .218)); SEG[s + 'FrontFoot'] = (P3(k * .088, .045, .217), P3(k * .088, .02, .27))
    SEG[s + 'HindUpLeg'] = (P3(k * .105, .42, -.245), P3(k * .112, .30, -.235)); SEG[s + 'HindLeg'] = (P3(k * .11, .28, -.21), P3(k * .108, .15, -.25))
    SEG[s + 'HindHock'] = (P3(k * .106, .14, -.268), P3(k * .106, .07, -.262)); SEG[s + 'HindFoot'] = (P3(k * .106, .05, -.26), P3(k * .106, .02, -.20))

# ---------------------------------------------------------------- geometry helpers
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def catmull(pts, n):
    pts = np.asarray(pts, float); K = len(pts)
    if K == 2: return np.array([pts[0] + (pts[1] - pts[0]) * t for t in np.linspace(0, 1, n)])
    ext = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); out = []
    for t in np.linspace(0, K - 1, n):
        i = min(int(t), K - 2); u = t - i; p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        out.append(.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return np.array(out)

class Builder:
    def __init__(s): s.P = []; s.N = []; s.C = []; s.W = []; s.JI = []; s.T = []; s.n = 0
    def add(s, P, F, bones, colf, fixed=None, nrm_override=None):
        P = np.asarray(P); F = np.asarray(F)
        # smooth normals from faces
        N = np.zeros_like(P); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; fn = np.cross(b - a, c - a)
        for k in range(3): np.add.at(N, F[:, k], fn)
        # orient outward relative to part centroid
        cen = P.mean(0);
        if np.mean(np.einsum('ij,ij->i', N, P - cen)) < 0: N = -N; F = F[:, ::-1]
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        if nrm_override is not None: N = nrm_override
        C = np.array([colf(P[i], N[i]) for i in range(len(P))], float)
        # weights: nearest bone segments, inverse-distance
        if fixed: Wt = np.zeros((len(P), 4)); Wt[:, 0] = 1; Ji = np.zeros((len(P), 4), int) + BI[fixed]
        else:
            names = bones; D = np.zeros((len(P), len(names)))
            for j, nm in enumerate(names):
                A, B = SEG[nm]; AB = B - A; t = np.clip(((P - A) @ AB) / (AB @ AB), 0, 1); D[:, j] = np.linalg.norm(P - (A + t[:, None] * AB), axis=1)
            Wt = 1.0 / (D + .012) ** 3.2; idx = np.argsort(-Wt, axis=1)[:, :4]
            Ji = np.zeros((len(P), 4), int); W4 = np.zeros((len(P), 4))
            for r in range(len(P)):
                for k in range(min(4, len(names))): Ji[r, k] = BI[names[idx[r, k]]]; W4[r, k] = Wt[r, idx[r, k]]
            W4[W4 < 0.04 * W4.sum(1, keepdims=True)] = 0; Wt = W4 / W4.sum(1, keepdims=True)
        s.P.append(P); s.N.append(N); s.C.append(C); s.W.append(Wt); s.JI.append(Ji); s.T.append(F + s.n); s.n += len(P)

def sweep(path, rx, ry, rings=10, sides=16, up=(0, 1, 0), cap0=True, cap1=True, ncap=4, ang0=0.0):
    """Tube along a spline.  rx/ry may be scalars or per-control-point lists.  Elliptical cross-section, closed ends."""
    path = np.asarray(path, float); K = len(path)
    rx = np.broadcast_to(np.asarray(rx, float), (K,)); ry = np.broadcast_to(np.asarray(ry, float), (K,))
    C = catmull(path, rings); tt = np.linspace(0, K - 1, rings); RX = np.interp(tt, np.arange(K), rx); RY = np.interp(tt, np.arange(K), ry)
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    up = np.asarray(up, float); Pts = []; ring_idx = []
    def frame(t):
        u = up if abs(t @ up) < .97 else np.array([1, 0, 0.]); sd = np.cross(t, u); sd /= np.linalg.norm(sd); v = np.cross(sd, t); return sd, v
    def ring(c, t, a, b):
        sd, v = frame(t); return [c + np.cos(x + ang0) * a * sd + np.sin(x + ang0) * b * v for x in np.linspace(0, 2 * np.pi, sides, endpoint=False)]
    rows = []; poles = []
    # start cap
    if cap0:
        r0 = (RX[0] + RY[0]) / 2
        for i in range(ncap, 0, -1):
            th = (i / (ncap + 1)) * np.pi / 2; rows.append(ring(C[0] - T[0] * np.sin(th) * r0, T[0], RX[0] * np.cos(th), RY[0] * np.cos(th)))
        poles.append(('s', C[0] - T[0] * r0))
    for i in range(rings): rows.append(ring(C[i], T[i], RX[i], RY[i]))
    if cap1:
        r1 = (RX[-1] + RY[-1]) / 2
        for i in range(1, ncap + 1):
            th = (i / (ncap + 1)) * np.pi / 2; rows.append(ring(C[-1] + T[-1] * np.sin(th) * r1, T[-1], RX[-1] * np.cos(th), RY[-1] * np.cos(th)))
        poles.append(('e', C[-1] + T[-1] * r1))
    V = [];
    for r in rows: V += r
    V = np.array(V); R = len(rows); F = []
    for i in range(R - 1):
        for j in range(sides):
            a = i * sides + j; b = i * sides + (j + 1) % sides; c = (i + 1) * sides + j; d = (i + 1) * sides + (j + 1) % sides
            F += [[a, b, c], [b, d, c]]
    for kind, pp in poles:
        V = np.vstack([V, pp]); pi = len(V) - 1
        if kind == 's': F += [[pi, (j + 1) % sides, j] for j in range(sides)]
        else: base = (R - 1) * sides; F += [[pi, base + j, base + (j + 1) % sides] for j in range(sides)]
    return V, np.array(F)

def ellip(c, r, sides=12, rings=7, up=(0, 1, 0), fwd=(0, 0, 1)):
    c = np.asarray(c, float); f = np.asarray(fwd, float)
    return sweep([c - f * r[2] * .001, c + f * r[2] * .001], [r[0]] * 2, [r[1]] * 2, rings=rings, sides=sides, up=up, ncap=5)

# ---------------------------------------------------------------- bone index
BONE_ORDER = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Jaw', 'LeftEar', 'RightEar', 'Tail', 'TailTip', 'LeftFrontUpLeg', 'LeftFrontElbow', 'LeftFrontLeg', 'LeftFrontFoot',
              'RightFrontUpLeg', 'RightFrontElbow', 'RightFrontLeg', 'RightFrontFoot', 'LeftHindUpLeg', 'LeftHindLeg', 'LeftHindHock', 'LeftHindFoot', 'RightHindUpLeg', 'RightHindLeg', 'RightHindHock', 'RightHindFoot']
BI = {n: i for i, n in enumerate(BONE_ORDER)}   # = skin.joints order (verified against the file below)

# ---------------------------------------------------------------- colours (linear)
WHITE = np.array([.86, .85, .81]); BLACK = np.array([.05, .05, .055]); NOSE = np.array([.02, .02, .022]); EYE = np.array([.03, .016, .008]); GLINT = np.array([.9, .9, .9])
def mix(m): return BLACK + (WHITE - BLACK) * float(np.clip(m, 0, 1))
def fur(p, n): return 0.0

def torso_c(p, n):
    front = smooth(.10, .19, p[2]) * smooth(.3, .65, n[2]) * (1 - smooth(.3, .8, n[1]))
    belly = 1 - smooth(-.8, -.45, n[1])
    return mix(max(front, belly * .9))
def neck_c(p, n): return mix(smooth(.15, .55, n[2]) * (1 - smooth(.0, .5, n[1])))
def head_c(p, n):
    x, y, z = p; ax = abs(x)
    blaze = (1 - smooth(.014 + .05 * max(0, z - .32), .032 + .07 * max(0, z - .32), ax)) * smooth(.34, .40, z) * smooth(-.1, .3, n[1])
    muzzle = smooth(.46, .50, z) * (1 - smooth(.45, .9, n[1]) * (1 - smooth(.53, .57, z)))
    chin = smooth(.25, -.25, n[1]) * smooth(.36, .44, z)
    return mix(max(blaze, muzzle, chin * .9))
def foreleg_c(p, n): return mix(1 - smooth(.30, .40, p[1]))
def hindleg_c(p, n): return mix(1 - smooth(.15, .21, p[1]))
def tail_c(p, n): return mix(smooth(-.50, -.55, p[2]))
paw_c = lambda p, n: mix(1.0)
ear_c = lambda p, n: mix(0.0)
const = lambda c: (lambda p, n: c)

B = Builder()
# torso (deep, chunky puppy barrel) ----------------------------------------
tp = [(0, .415, -.36), (0, .42, -.27), (0, .425, -.12), (0, .42, .02), (0, .405, .14), (0, .405, .24), (0, .42, .315)]
V, F = sweep(tp, [.092, .12, .10, .115, .128, .13, .10], [.118, .148, .125, .15, .165, .165, .13], rings=26, sides=22, ncap=5)
B.add(V, F, ['Hips', 'Spine', 'Chest', 'LeftHindUpLeg', 'RightHindUpLeg', 'LeftFrontUpLeg', 'RightFrontUpLeg', 'Neck'], torso_c)
# neck ----------------------------------------------------------------------
V, F = sweep([(0, .46, .17), (0, .54, .245), (0, .615, .32)], [.10, .088, .078], [.115, .097, .086], rings=8, sides=18, ncap=3)
B.add(V, F, ['Chest', 'Neck', 'Head', 'Spine'], neck_c)
# head: big round puppy skull + short blunt muzzle ------------------------------
hp = [(0, .652, .265), (0, .668, .33), (0, .664, .39), (0, .636, .44), (0, .612, .485), (0, .598, .52), (0, .592, .545)]
V, F = sweep(hp, [.078, .108, .106, .08, .062, .052, .044], [.08, .11, .104, .08, .062, .052, .044], rings=24, sides=20, ncap=4, up=(1, 0, 0))
B.add(V, F, ['Head', 'Neck', 'Jaw'], head_c)
# lower jaw
V, F = sweep([(0, .552, .385), (0, .547, .44), (0, .546, .50)], [.04, .036, .028], [.02, .018, .014], rings=8, sides=14, ncap=3)
B.add(V, F, None, const(mix(.85)), fixed='Jaw')
# nose
V, F = ellip((0, .602, .586), (.033, .027, .024), sides=14, rings=7)
B.add(V, F, None, const(NOSE), fixed='Head')
# eyes (+ glints)
for sx in (1, -1):
    V, F = ellip((sx * .079, .682, .425), (.027, .029, .023), sides=14, rings=7, fwd=(sx * .5, 0, .87)); B.add(V, F, None, const(EYE), fixed='Head')
    V, F = ellip((sx * .07, .696, .447), (.0085, .0085, .0085), sides=8, rings=4); B.add(V, F, None, const(GLINT), fixed='Head')
# ears: big, floppy, folded over
for nm, sx in (('LeftEar', 1), ('RightEar', -1)):
    ep = [(sx * .06, .73, .345), (sx * .108, .715, .348), (sx * .145, .672, .355), (sx * .158, .612, .362), (sx * .15, .565, .366)]
    V, F = sweep(ep, [.013, .012, .011, .010, .009], [.05, .066, .072, .064, .04], rings=16, sides=12, up=(0, 0, 1), ncap=3)
    B.add(V, F, ['Head', nm], ear_c)
# front legs ------------------------------------------------------------
for sx, S in ((1, 'Left'), (-1, 'Right')):
    lp = [(sx * .092, .43, .19), (sx * .090, .30, .198), (sx * .089, .217, .205), (sx * .088, .12, .216), (sx * .088, .062, .218)]
    V, F = sweep(lp, [.062, .05, .04, .031, .029], [.068, .054, .043, .033, .031], rings=14, sides=14, up=(0, 0, 1), cap0=True, cap1=False, ncap=3)
    B.add(V, F, [S + 'FrontUpLeg', S + 'FrontElbow', S + 'FrontLeg', S + 'FrontFoot', 'Chest'], foreleg_c)
    V, F = sweep([(sx * .088, .05, .205), (sx * .088, .03, .24), (sx * .088, .024, .288)], [.034, .038, .034], [.034, .034, .024], rings=8, sides=14, up=(0, 1, 0), ncap=3)
    B.add(V, F, [S + 'FrontLeg', S + 'FrontFoot'], paw_c)
# hind legs -------------------------------------------------------------
for sx, S in ((1, 'Left'), (-1, 'Right')):
    lp = [(sx * .108, .42, -.25), (sx * .118, .32, -.232), (sx * .109, .225, -.185), (sx * .107, .15, -.24), (sx * .106, .10, -.268), (sx * .106, .06, -.262)]
    V, F = sweep(lp, [.088, .074, .054, .037, .03, .028], [.098, .09, .06, .04, .032, .03], rings=18, sides=14, up=(0, 0, 1), cap0=True, cap1=False, ncap=3)
    B.add(V, F, [S + 'HindUpLeg', S + 'HindLeg', S + 'HindHock', S + 'HindFoot', 'Hips'], hindleg_c)
    V, F = sweep([(sx * .106, .05, -.272), (sx * .106, .03, -.24), (sx * .106, .024, -.19)], [.034, .038, .034], [.034, .034, .024], rings=8, sides=14, up=(0, 1, 0), ncap=3)
    B.add(V, F, [S + 'HindHock', S + 'HindFoot'], paw_c)
# tail ------------------------------------------------------------------
tl = [(0, .45, -.32), (0, .47, -.40), (.02, .495, -.48), (.045, .515, -.55), (.07, .53, -.605)]
V, F = sweep(tl, [.036, .05, .056, .046, .014], [.036, .05, .056, .046, .014], rings=14, sides=14, ncap=3)
B.add(V, F, ['Hips', 'Tail', 'TailTip'], tail_c)

# ---------------------------------------------------------------- stitch the GLB
data = open(SRC, 'rb').read(); jl = struct.unpack('<I', data[12:16])[0]; j = json.loads(data[20:20 + jl]); bl = struct.unpack('<I', data[20 + jl:24 + jl])[0]
bin0 = data[28 + jl:28 + jl + bl]
sk = j['skins'][0]; names = [j['nodes'][i]['name'] for i in sk['joints']]; assert names == BONE_ORDER, names

P = np.vstack(B.P).astype(np.float32); N = np.vstack(B.N).astype(np.float32); C = np.vstack(B.C).astype(np.float32)
W = np.vstack(B.W).astype(np.float32); JI = np.vstack(B.JI).astype(np.uint16); I = np.vstack(B.T).astype(np.uint16).reshape(-1)
C4 = np.concatenate([C, np.ones((len(C), 1), np.float32)], 1)
print('verts', len(P), 'tris', len(I) // 3, 'bbox', P.min(0).round(3), P.max(0).round(3))

keep_acc = [i for i in range(len(j['accessors'])) if i not in (0, 1, 2, 3, 4)]
newacc = []; newbv = []; blob = bytearray()
def add_bv(raw, target=None):
    while len(blob) % 4: blob.append(0)
    off = len(blob); blob.extend(raw); bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(raw)}
    if target: bv['target'] = target
    newbv.append(bv); return len(newbv) - 1
# carry over referenced bufferViews of kept accessors
bvmap = {}; accmap = {}
for ai in keep_acc:
    a = dict(j['accessors'][ai]); ob = j['bufferViews'][a['bufferView']]
    if a['bufferView'] not in bvmap:
        raw = bin0[ob.get('byteOffset', 0):ob.get('byteOffset', 0) + ob['byteLength']]; bvmap[a['bufferView']] = add_bv(raw)
        if 'byteStride' in ob: newbv[-1]['byteStride'] = ob['byteStride']
    a['bufferView'] = bvmap[a['bufferView']]; accmap[ai] = len(newacc); newacc.append(a)
def add_acc(arr, ctype, typ, target=None, mm=False):
    bv = add_bv(arr.tobytes(), target); a = {'bufferView': bv, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
    if mm: a['min'] = [float(x) for x in arr.min(0)]; a['max'] = [float(x) for x in arr.max(0)]
    newacc.append(a); return len(newacc) - 1
aP = add_acc(P, 5126, 'VEC3', 34962, True); aN = add_acc(N, 5126, 'VEC3', 34962); aC = add_acc(C4, 5126, 'VEC4', 34962)
aJ = add_acc(JI, 5123, 'VEC4', 34962); aW = add_acc(W, 5126, 'VEC4', 34962); aI = add_acc(I.astype(np.uint16), 5123, 'SCALAR', 34963)
prim = j['meshes'][0]['primitives'][0]
prim['attributes'] = {'POSITION': aP, 'NORMAL': aN, 'COLOR_0': aC, 'JOINTS_0': aJ, 'WEIGHTS_0': aW}; prim['indices'] = aI
sk['inverseBindMatrices'] = accmap[sk['inverseBindMatrices']]
for an in j['animations']:
    for s in an['samplers']: s['input'] = accmap[s['input']]; s['output'] = accmap[s['output']]
j['accessors'] = newacc; j['bufferViews'] = newbv; j['buffers'] = [{'byteLength': len(blob)}]
j['materials'][0]['doubleSided'] = False; j['materials'][0]['pbrMetallicRoughness']['roughnessFactor'] = 0.9
j['nodes'][0].setdefault('extras', {})['plan'] = 'dog-collie-pup'
js = json.dumps(j, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
while len(blob) % 4: blob.append(0)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
open(OUT, 'wb').write(out); print('wrote', OUT, len(out) // 1024, 'KB')
