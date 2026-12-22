#!/usr/bin/env python3
"""Procedural dog-toy / feeding props (bone, food bowl, water bowl, ball, stick) -> static .glb with vertex colours.
Usage: python tools/gen_props.py models/        (needs numpy)
Units: metres, y up, each prop sits on y=0, centred on x/z."""
import json, struct, sys, os
import numpy as np

# ---------------------------------------------------------------- helpers
def catmull(pts, n):
    pts = np.asarray(pts, float); K = len(pts)
    if K == 2: return np.array([pts[0] + (pts[1] - pts[0]) * t for t in np.linspace(0, 1, n)])
    ext = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); out = []
    for t in np.linspace(0, K - 1, n):
        i = min(int(t), K - 2); u = t - i; p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        out.append(.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return np.array(out)

def sweep(path, r, rings=10, sides=14, up=(0, 1, 0), ncap=4):
    path = np.asarray(path, float); K = len(path); r = np.broadcast_to(np.asarray(r, float), (K,))
    C = catmull(path, rings); R = np.interp(np.linspace(0, K - 1, rings), np.arange(K), r)
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); up = np.asarray(up, float)
    def ring(c, t, a):
        u = up if abs(t @ up) < .97 else np.array([1, 0, 0.]); sd = np.cross(t, u); sd /= np.linalg.norm(sd); v = np.cross(sd, t)
        return [c + a * (np.cos(x) * sd + np.sin(x) * v) for x in np.linspace(0, 2 * np.pi, sides, endpoint=False)]
    rows = []
    for i in range(ncap, 0, -1): th = i / (ncap + 1) * np.pi / 2; rows.append(ring(C[0] - T[0] * np.sin(th) * R[0], T[0], R[0] * np.cos(th)))
    for i in range(rings): rows.append(ring(C[i], T[i], R[i]))
    for i in range(1, ncap + 1): th = i / (ncap + 1) * np.pi / 2; rows.append(ring(C[-1] + T[-1] * np.sin(th) * R[-1], T[-1], R[-1] * np.cos(th)))
    V = np.array([p for rw in rows for p in rw]); n = len(rows); F = []
    for i in range(n - 1):
        for j in range(sides):
            a = i * sides + j; b = i * sides + (j + 1) % sides; c = a + sides; d = b + sides; F += [[a, b, c], [b, d, c]]
    V = np.vstack([V, C[0] - T[0] * R[0], C[-1] + T[-1] * R[-1]]); p0, p1 = len(V) - 2, len(V) - 1
    F += [[p0, (j + 1) % sides, j] for j in range(sides)]; base = (n - 1) * sides; F += [[p1, base + j, base + (j + 1) % sides] for j in range(sides)]
    return V, np.array(F)

def sphere(c, r, sides=14, rings=9):
    c = np.asarray(c, float); r = np.broadcast_to(np.asarray(r, float), (3,))
    V, F = sweep([(0, -1, 0), (0, 1, 0)], [1, 1], rings=rings, sides=sides, up=(1, 0, 0), ncap=5)
    V = V.copy(); V[:, 1] = np.clip(V[:, 1], -1, 1)
    # sweep gives a capsule of length 2 + caps; squash to a unit-ish sphere by normalising the radius
    V = V / np.maximum(np.linalg.norm(V, axis=1, keepdims=True), 1e-9)
    return V * r + c, F

def lathe(profile, sides=28):
    """profile: list of (radius, y) from bottom-centre outward/upward; surface of revolution about y."""
    prof = np.asarray(profile, float); V = []; F = []; n = len(prof)
    for (rad, y) in prof:
        for a in np.linspace(0, 2 * np.pi, sides, endpoint=False): V.append((rad * np.cos(a), y, rad * np.sin(a)))
    for i in range(n - 1):
        for j in range(sides):
            a = i * sides + j; b = i * sides + (j + 1) % sides; c = a + sides; d = b + sides; F += [[a, c, b], [b, c, d]]
    return np.array(V), np.array(F)

class Mesh:
    def __init__(s): s.P = []; s.N = []; s.C = []; s.T = []; s.n = 0
    def add(s, V, F, col, flip=False, smooth=True):
        V = np.asarray(V); F = np.asarray(F)
        if flip: F = F[:, ::-1]
        N = np.zeros_like(V); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; fn = np.cross(b - a, c - a)
        for k in range(3): np.add.at(N, F[:, k], fn)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        C = np.array([col(V[i], N[i]) if callable(col) else col for i in range(len(V))], float)
        s.P.append(V); s.N.append(N); s.C.append(C); s.T.append(F + s.n); s.n += len(V)

def outward(V, F, centre):
    V = np.asarray(V); F = np.asarray(F); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    fn = np.cross(b - a, c - a); fc = (a + b + c) / 3
    return F if np.mean(np.einsum('ij,ij->i', fn, fc - centre)) >= 0 else F[:, ::-1]

def write_glb(path, m, name, double_sided=False, rough=0.8):
    P = np.vstack(m.P).astype(np.float32); N = np.vstack(m.N).astype(np.float32); C = np.vstack(m.C).astype(np.float32)
    C4 = np.concatenate([C, np.ones((len(C), 1), np.float32)], 1); I = np.vstack(m.T).astype(np.uint16).reshape(-1)
    P[:, 0] -= (P[:, 0].min() + P[:, 0].max()) / 2; P[:, 2] -= (P[:, 2].min() + P[:, 2].max()) / 2; P[:, 1] -= P[:, 1].min()
    blob = bytearray(); bvs = []; accs = []
    def acc(arr, ct, typ, target, mm=False):
        while len(blob) % 4: blob.append(0)
        bvs.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': arr.nbytes, 'target': target}); blob.extend(arr.tobytes())
        a = {'bufferView': len(bvs) - 1, 'componentType': ct, 'count': int(arr.shape[0]), 'type': typ}
        if mm: a['min'] = [float(x) for x in arr.min(0)]; a['max'] = [float(x) for x in arr.max(0)]
        accs.append(a); return len(accs) - 1
    ap = acc(P, 5126, 'VEC3', 34962, True); an = acc(N, 5126, 'VEC3', 34962); ac = acc(C4, 5126, 'VEC4', 34962); ai = acc(I, 5123, 'SCALAR', 34963)
    j = {'asset': {'version': '2.0', 'generator': 'streetpaws tools/gen_props.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': name, 'mesh': 0}],
         'meshes': [{'primitives': [{'attributes': {'POSITION': ap, 'NORMAL': an, 'COLOR_0': ac}, 'indices': ai, 'material': 0, 'mode': 4}]}],
         'materials': [{'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': rough}, 'doubleSided': double_sided}],
         'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(blob) % 4: blob.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
    open(path, 'wb').write(out); print(path, len(P), 'verts', len(I) // 3, 'tris', len(out) // 1024, 'KB')

# ---------------------------------------------------------------- props (linear colours)
BONE = np.array([.80, .72, .55]); BONE_D = np.array([.62, .52, .36])
def bone():
    m = Mesh(); L = .115
    V, F = sweep([(-L, .028, 0), (0, .028, 0), (L, .028, 0)], [.017, .0135, .017], rings=8, sides=12, up=(0, 1, 0)); m.add(V, outward(V, F, V.mean(0)), lambda p, n: BONE)
    for sx in (-1, 1):
        for sz in (-1, 1):
            V, F = sphere((sx * (L + .008), .028, sz * .016), (.027, .026, .026)); m.add(V, outward(V, F, V.mean(0)), lambda p, n: BONE + (BONE_D - BONE) * max(0, abs(p[0]) - .12) * 14)
    return m
def bowl(water=False):
    m = Mesh(); body = np.array([.10, .22, .62]) if water else np.array([.62, .06, .05]); rim = np.array([.75, .75, .78])
    prof = [(.0, .0), (.062, .0), (.07, .004), (.092, .03), (.108, .058), (.112, .064), (.106, .068), (.098, .062)]  # outside to rim lip
    V, F = lathe(prof, 32); m.add(V, F, lambda p, n: rim if p[1] > .058 else body, flip=False)
    inner = [(.098, .062), (.084, .036), (.058, .012), (.0, .01)]
    V, F = lathe(inner, 32); m.add(V, F, lambda p, n: np.array([.55, .55, .58]), flip=False)
    if water:
        V, F = lathe([(.0, .043), (.093, .043)], 32); m.add(V, F, lambda p, n: np.array([.28, .52, .85]), flip=True)
    else:
        rng = np.random.default_rng(3)
        for _ in range(34):
            a = rng.uniform(0, 6.28); rr = np.sqrt(rng.uniform(0, 1)) * .075; h = .02 + .035 * (1 - rr / .085)
            V, F = sphere((rr * np.cos(a), h + rng.uniform(0, .01), rr * np.sin(a)), (.014, .0095, .011), sides=6, rings=3)
            c = np.array([.20, .09, .035]) * rng.uniform(.8, 1.4); m.add(V, outward(V, F, V.mean(0)), c)
    return m
def ball():
    m = Mesh(); R = .05
    V, F = sphere((0, R, 0), (R, R, R), sides=24, rings=16); F = outward(V, F, np.array([0, R, 0]))
    def col(p, n):
        y = (p[1] - R) / R; x, z = p[0] / R, p[2] / R
        seam = np.exp(-(((y * 1.0 - .55 * np.sin(np.arctan2(z, x) * 2)) / .09) ** 2))   # wavy tennis-style seam
        return np.array([.62, .62, .06]) * (1 - seam) + np.array([.85, .85, .8]) * seam
    m.add(V, F, col); return m
def stick():
    m = Mesh(); WOOD = np.array([.20, .105, .05]); WOOD_L = np.array([.30, .17, .09])
    V, F = sweep([(-.24, .014, 0), (-.08, .017, .012), (.08, .016, -.01), (.24, .012, .006)], [.011, .014, .013, .008], rings=12, sides=8, up=(0, 1, 0))
    m.add(V, outward(V, F, V.mean(0)), lambda p, n: WOOD + (WOOD_L - WOOD) * (.5 + .5 * np.sin(p[0] * 60)))
    V, F = sweep([(.02, .02, -.005), (.07, .05, -.05), (.1, .07, -.09)], [.007, .005, .003], rings=6, sides=6, up=(0, 1, 0)); m.add(V, outward(V, F, V.mean(0)), WOOD)
    return m

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'models'; os.makedirs(out, exist_ok=True)
    write_glb(os.path.join(out, 'prop-bone.glb'), bone(), 'bone')
    write_glb(os.path.join(out, 'prop-bowl.glb'), bowl(False), 'food-bowl', True)
    write_glb(os.path.join(out, 'prop-water-bowl.glb'), bowl(True), 'water-bowl', True)
    write_glb(os.path.join(out, 'prop-ball.glb'), ball(), 'ball')
    write_glb(os.path.join(out, 'prop-stick.glb'), stick(), 'stick')
