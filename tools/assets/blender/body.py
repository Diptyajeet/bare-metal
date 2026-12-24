"""Exterior: panels, glass, lamps, wheels. Everything is cut from surface.py."""
import math
import sys
from pathlib import Path
import bpy
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
import lib
import surface as s
from lib import M, R, S, T

LOW = s.Cyl(s.lower, 0.52)
TOP = s.Cyl(s.green, 0.78)
FRONT = s.Ball(s.lower, (0.25, 0, 0.46), -1)
REAR = s.Ball(s.lower, (2.75, 0, 0.55), 1)
GAP = 0.0036


def dense(p, step=0.012, closed=True):
    q = np.vstack([p, p[:1]]) if closed else p
    out = []
    for a, b in zip(q[:-1], q[1:]):
        n = max(1, int(math.ceil(np.linalg.norm(b - a) / step)))
        out += [a + (b - a) * t for t in np.linspace(0, 1, n, endpoint=False)]
    return np.array(out if closed else out + [q[-1]])


def resample(p, step):
    q = np.vstack([p, p[:1]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    n = max(12, int(d[-1] / step))
    t = np.linspace(0, d[-1], n, endpoint=False)
    # keep true corners: snap the nearest sample to each sharp vertex
    e1, e2 = p - np.roll(p, 1, 0), np.roll(p, -1, 0) - p
    c = np.sum(e1 * e2, 1) / (np.linalg.norm(e1, axis=1) * np.linalg.norm(e2, axis=1) + 1e-12)
    for i in np.where(c < 0.80)[0]:
        t[np.argmin(np.abs(t - d[i]))] = d[i]
    return np.column_stack([np.interp(t, d, q[:, k]) for k in range(q.shape[1])])


def shrink(p, g):
    """Move a closed outline inwards by g (outwards when g < 0)."""
    if lib.area2(p) < 0:
        p = p[::-1]
    a, b = p - np.roll(p, 1, 0), np.roll(p, -1, 0) - p
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-12
    b /= np.linalg.norm(b, axis=1, keepdims=True) + 1e-12
    na, nb = np.column_stack([-a[:, 1], a[:, 0]]), np.column_stack([-b[:, 1], b[:, 0]])
    m = na + nb
    k = np.sum(m * na, 1, keepdims=True)
    return p + g * m / np.maximum(k, 0.35)


def panel(name, dom, outline, holes=(), mat="paint", thick=0.010, gap=GAP, step=0.024, origin=None, lift=0.0, cls="plastic"):
    F = dom.F
    out = shrink(resample(np.asarray(outline, float), 0.013), gap / 2)
    hs = [shrink(resample(np.asarray(h, float), 0.010), -gap / 2) for h in holes]
    lo, hi = out.min(0), out.max(0)
    gx, gy = np.meshgrid(np.arange(lo[0], hi[0], step), np.arange(lo[1], hi[1], step * 0.87), indexing="ij")
    gx = gx + (np.arange(gx.shape[1]) % 2) * step / 2
    q = np.column_stack([gx.ravel(), gy.ravel()])
    ok = lib.inside(q, out)
    for h in hs:
        ok &= ~lib.inside(q, h)
    q = q[ok]
    edge = np.vstack([out] + hs)
    if len(q):
        d = np.min(np.linalg.norm(q[:, None] - edge[None], axis=2), 1)
        q = q[d > step * 0.42]
    v2, f, orig = lib.cdt(out, hs, q)
    p = dom.to3(v2)
    n = s.grad(F, p)
    p = p + n * lift
    c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    fl = np.sum(c * n[f].sum(1), 1) < 0
    f[fl] = f[fl][:, ::-1]
    V, N, Q = [p], [n], [tuple(t) for t in f]
    base = len(p)
    V.append(p - n * thick)
    N.append(-n)
    Q += [tuple(i + base for i in t[::-1]) for t in f]
    k = 2 * base
    # boundary edges appear in exactly one triangle
    seen = {}
    for t in f:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            seen[(a, b)] = 1
    be = [(a, b) for a, b in seen if (b, a) not in seen]
    tan = {}
    for a, b in be:
        e = p[b] - p[a]
        o = np.cross(e, n[a] + n[b])
        o /= np.linalg.norm(o) + 1e-12
        for i in (a, b):
            tan[i] = tan.get(i, 0) + o
    ids = sorted(tan)
    row = {j: i for i, j in enumerate(ids)}
    t = np.array([tan[i] / (np.linalg.norm(tan[i]) + 1e-12) for i in ids])
    pb, nb = p[ids], n[ids]
    r = min(0.0014, thick / 3)
    rings = [(pb, nb), (pb + t * r * 0.7 - nb * r * 0.3, (nb + t) * 0.7071), (pb + t * r - nb * r, t), (pb + t * r - nb * thick, t)]
    m = len(ids)
    for a, b in rings:
        V.append(a)
        N.append(b)
    for a, b in be:
        for i in range(3):
            u, w = k + i * m, k + (i + 1) * m
            Q.append((u + row[b], u + row[a], w + row[a], w + row[b]))
    V, N = np.vstack(V), np.vstack(N)
    if origin is None:
        origin = (p.min(0) + p.max(0)) / 2
    me = bpy.data.meshes.new(name)
    me.from_pydata((V - origin).tolist(), [], Q)
    ob = lib.finish(name, me, origin, mat)
    lib.paint_faces(me, [cls] * len(me.polygons))
    me.shade_smooth()
    me.normals_split_custom_set_from_vertices(N.tolist())
    return ob


def flip(p):
    q = np.array(p, float)
    q[:, 1] *= -1
    return q


def arch(xc, r, a0, a1, n=26):
    a = np.radians(np.linspace(a0, a1, n))
    return [(xc + r * math.cos(t), s.WHEEL_Z + r * math.sin(t)) for t in a]


SIDE = lambda q: s.side_pts(s.lower, q)
TP = lambda q: s.top_pts(s.lower, q)
RAF, RAR = 0.374, 0.379


def curve3(fn, pts, n=6, step=0.02):
    return fn(dense(lib.catmull(pts, n) if n else np.asarray(pts, float), step, False))


# ----------------------------------------------------------- shared seams (right side, 3D)
bonnet_side = curve3(TP, [(-0.565, 0.640), (-0.25, 0.672), (0.10, 0.690), (0.45, 0.704), (0.70, 0.712)])
bonnet_front = curve3(TP, [(-0.772, 0.0), (-0.762, 0.20), (-0.728, 0.40), (-0.660, 0.555), (-0.565, 0.640)])
bonnet_rear = curve3(TP, [(0.70, 0.712), (0.655, 0.52), (0.610, 0.28), (0.595, 0.0)])
cowl_out = curve3(TP, [(0.70, 0.712), (0.84, 0.742)])
bump_f = np.vstack([TP([(-0.565, 0.640), (-0.545, 0.70), (-0.52, 0.76)]), SIDE([(-0.475, 0.735), (-0.435, 0.66), (-0.392, 0.575), (-0.337, 0.4995)])])
bump_f = lib.catmull(bump_f, 6)
mix = lambda *q: lib.catmull(np.vstack([(TP if k == "t" else SIDE)([p]) for k, *ps in q for p in ps]), 8)
door_front = mix(("t", (0.640, 0.782)), ("s", (0.612, 0.835), (0.598, 0.76), (0.590, 0.62), (0.600, 0.42), (0.622, 0.272)))
door_rear = mix(("t", (1.990, 0.790)), ("s", (2.002, 0.845), (2.000, 0.76), (1.985, 0.62), (1.915, 0.44), (1.835, 0.272)))
door_top = curve3(TP, [(0.640, 0.782), (1.0, 0.800), (1.5, 0.803), (1.990, 0.790)])
door_bot = curve3(SIDE, [(0.622, 0.272), (1.835, 0.272)], 0)
bump_r = lib.catmull(np.vstack([SIDE([(3.193, 0.512), (3.255, 0.585), (3.345, 0.70), (3.430, 0.82), (3.462, 0.875)]), TP([(3.485, 0.79), (3.50, 0.74), (3.515, 0.66), (3.52, 0.575)])]), 6)
boot_side = curve3(TP, [(3.52, 0.575), (3.40, 0.590), (3.27, 0.600)])
boot_front = curve3(TP, [(3.27, 0.600), (3.235, 0.45), (3.205, 0.22), (3.20, 0.0)])


def loop(*parts):
    out = []
    for p in parts:
        p = np.asarray(p, float)
        if out and np.linalg.norm(out[-1][-1] - p[0]) < 0.004:
            p = p[1:]
        out.append(p)
    v = np.vstack(out)
    return v[:-1] if np.linalg.norm(v[0] - v[-1]) < 0.004 else v


def both(half):
    """Close a right-hand half outline (starting and ending on y = 0) with its mirror."""
    h = np.asarray(half)
    return np.vstack([h, flip(h[::-1])[1:-1]])


def pair(name, dom, pts3, holes3=(), **k):
    panel(name + "_r", dom, dom.to2(pts3), [dom.to2(h) for h in holes3], **k)
    panel(name + "_l", dom, dom.to2(flip(pts3)), [dom.to2(flip(h)) for h in holes3], **k)


def end(poly, sx, r=0.02):
    return s.end_pts(s.lower, dense(lib.round_poly(poly, r), 0.012), sx)


def panels():
    cx = np.array([0.62, 0.0, 0.93])
    panel("bonnet", LOW, LOW.to2(both(loop(bonnet_front, bonnet_side, bonnet_rear))), thick=0.012, origin=cx)
    wing = loop(bonnet_side[::-1], bump_f, SIDE(arch(0, RAF, 154, -4)), SIDE([(0.395, 0.272), (0.622, 0.272)]), door_front[::-1],
                cowl_out[::-1])
    gill = [(0.440, 0.700), (0.560, 0.712), (0.556, 0.560), (0.470, 0.545)]
    gill3 = SIDE(dense(lib.round_poly(gill, 0.012), 0.01))
    pair("wing", LOW, wing, [gill3], thick=0.010)
    pair("wing_vent", LOW, gill3, mat="black_gloss", lift=-0.012, thick=0.004)
    door = loop(door_front[::-1], door_top, door_rear, door_bot[::-1])
    handle = SIDE(dense(lib.round_poly([(1.66, 0.803), (1.885, 0.812), (1.885, 0.842), (1.66, 0.833)], 0.014), 0.01))
    for sd, nm in ((1, "r"), (-1, "l")):
        o = np.array([0.60, 0.86 * sd, 0.6])
        f = (lambda p: p) if sd > 0 else flip
        panel("door_" + nm, LOW, LOW.to2(f(door)), [LOW.to2(f(handle))], thick=0.012, origin=o)
        panel("door_handle_" + nm, LOW, LOW.to2(f(handle)), mat="black_gloss", lift=0.004, origin=o)
    sill = loop(SIDE([(0.378, 0.268), (0.62, 0.268), (1.84, 0.268), (2.478, 0.268)]), SIDE([(2.49, 0.215), (2.46, 0.158), (0.42, 0.158), (0.385, 0.20)]))
    pair("sill", LOW, sill, mat="black_gloss")
    quarter = loop(door_rear[::-1], curve3(TP, [(1.990, 0.790), (2.4, 0.778), (2.75, 0.745), (3.0, 0.69), (3.16, 0.635), (3.27, 0.600)]),
                   boot_side[::-1], bump_r[::-1], SIDE(arch(s.WB, RAR, 27, 189)), SIDE([(2.478, 0.272), (1.835, 0.272)]))
    pair("quarter", LOW, quarter)
    # -- bumpers
    lamp = np.vstack([s.end_pts(s.lower, dense(np.array([(0.500, 0.668), (0.60, 0.684), (0.715, 0.700)]), 0.02, False), -1),
                      SIDE([(-0.505, 0.728), (-0.470, 0.700), (-0.500, 0.672)]),
                      s.end_pts(s.lower, dense(np.array([(0.735, 0.640), (0.62, 0.626), (0.525, 0.628)]), 0.02, False), -1)])
    main = [(-0.52, 0.505), (0.52, 0.505), (0.60, 0.40), (0.545, 0.232), (-0.545, 0.232), (-0.60, 0.40)]
    slot = [(-0.40, 0.632), (0.40, 0.632), (0.425, 0.590), (0.40, 0.568), (-0.40, 0.568), (-0.425, 0.590)]
    side_in = [(0.690, 0.530), (0.790, 0.545), (0.800, 0.300), (0.655, 0.245)]
    low_f = [SIDE([(-0.392, 0.23), (-0.42, 0.185)]), s.end_pts(s.lower, dense(np.array([(0.80, 0.182), (0.4, 0.178), (0.0, 0.178)]), 0.03, False), -1)]
    fb = loop(bonnet_front, bump_f, SIDE(arch(0, RAF, 154, 196, 12)), *low_f)
    lamps = [lamp, flip(lamp)]
    ends = [end(main, -1, 0.045), end(slot, -1, 0.02), end(side_in, -1, 0.025), flip(end(side_in, -1, 0.025))]
    panel("bumper_front", FRONT, FRONT.to2(both(fb)), [FRONT.to2(h) for h in lamps + ends], thick=0.010, step=0.02)
    rl = np.vstack([s.end_pts(s.lower, dense(np.array([(0.500, 0.880), (0.62, 0.888), (0.73, 0.896)]), 0.02, False), 1),
                    SIDE([(3.545, 0.880), (3.520, 0.858), (3.575, 0.822)]),
                    s.end_pts(s.lower, dense(np.array([(0.74, 0.806), (0.62, 0.800), (0.500, 0.804)]), 0.02, False), 1)])
    dif = [(-0.60, 0.440), (0.60, 0.440), (0.68, 0.40), (0.645, 0.262), (-0.645, 0.262), (-0.68, 0.40)]
    boot_low = [np.vstack([boot_side[:1], TP([(3.60, 0.560), (3.68, 0.540)])]),
                s.end_pts(s.lower, dense(np.array([(0.475, 0.965), (0.470, 0.80), (0.455, 0.735), (0.42, 0.715), (0.2, 0.708), (0, 0.708)]), 0.02, False), 1)]
    boot = loop(boot_front[::-1], boot_side[::-1], *boot_low)
    panel("boot_lid", REAR, REAR.to2(both(boot)), origin=np.array([3.22, 0, 1.0]), step=0.02)
    low_r = [SIDE([(3.236, 0.29), (3.29, 0.262)]), s.end_pts(s.lower, dense(np.array([(0.80, 0.262), (0.4, 0.262), (0.0, 0.262)]), 0.03, False), 1)]
    rb = loop(loop(*boot_low)[::-1], bump_r[::-1], SIDE(arch(s.WB, RAR, 27, -8, 12)), *low_r)
    d3 = s.end_pts(s.lower, dense(lib.round_poly([(-0.60, 0.440), (0.60, 0.440), (0.68, 0.40), (0.645, 0.275), (-0.645, 0.275), (-0.68, 0.40)], 0.03), 0.012), 1)
    refl = [(0.745, 0.60), (0.805, 0.60), (0.80, 0.44), (0.755, 0.44)]
    r3 = end(refl, 1, 0.015)
    panel("bumper_rear", REAR, REAR.to2(both(rb)), [REAR.to2(h) for h in (rl, flip(rl), d3, r3, flip(r3))], step=0.02)
    panel("diffuser", REAR, REAR.to2(d3), mat="black_gloss", lift=-0.018, thick=0.005)
    pair("rear_vent", REAR, r3, mat="black_gloss", lift=-0.02, thick=0.004)
    # recesses behind the front openings
    panel("grille_main", FRONT, FRONT.to2(ends[0]), mat="tech", lift=-0.070, thick=0.004, gap=-0.05, cls="plastic")
    panel("grille_upper", FRONT, FRONT.to2(ends[1]), mat="tech", lift=-0.050, thick=0.004, gap=-0.04, cls="plastic")
    pair("grille_side", FRONT, ends[2], mat="tech", lift=-0.060, thick=0.004, gap=-0.04, cls="plastic")
    # lamps: smoked cover, dark bowl, light guides
    for f, nm in ((lambda p: p, "r"), (flip, "l")):
        panel("headlamp_cover_" + nm, FRONT, FRONT.to2(f(lamp)), mat="lens", lift=-0.0015, thick=0.003, step=0.016)
        panel("headlamp_bowl_" + nm, FRONT, FRONT.to2(f(lamp)), mat="tech", lift=-0.045, thick=0.003, gap=-0.012, step=0.016, cls="plastic")
        panel("taillamp_cover_" + nm, REAR, REAR.to2(f(rl)), mat="lens_red", lift=-0.0015, thick=0.003, step=0.016)
        panel("taillamp_bowl_" + nm, REAR, REAR.to2(f(rl)), mat="tech", lift=-0.040, thick=0.003, gap=-0.012, step=0.016, cls="plastic")
    return ends


def on_end(yz, sx, inset):
    p = s.end_pts(s.lower, np.asarray(yz, float), sx)
    return p - s.grad(s.lower, p) * inset


def lights():
    for sd, nm in ((1, "r"), (-1, "l")):
        mir = S(1, sd, 1)
        drl = M()
        top = on_end([(0.525, 0.6385), (0.60, 0.646), (0.68, 0.656), (0.735, 0.662)], -1, 0.013)
        drl.add(lib.sweep(top, lib.rrect(0.009, 0.007, 0.003, 3)), "white")
        up = on_end([(0.555, 0.668), (0.62, 0.676), (0.70, 0.688)], -1, 0.013)
        drl.add(lib.sweep(up, lib.rrect(0.006, 0.006, 0.0025, 3)), "white")
        o = M().merge(drl, mir)
        o.build("headlamp_drl_" + nm, mat="lamp_white")
        pr = M()
        for y, z in ((0.575, 0.658), (0.655, 0.668)):
            c = on_end([(y, z)], -1, 0.034)[0]
            pr.add(lib.revolve([(0.0, 0.016), (0.008, 0.0145), (0.014, 0.010), (0.0165, 0.002), (0.0165, -0.02), (0.0, -0.02)], 28), "screen", T(*c) @ R("Y", -90))
            pr.add(lib.ring(0.0205, 0.0168, 0.014, 32), "alu", T(*(c + [0.002, 0, 0])) @ R("Y", 90))
        M().merge(pr, mir).build("headlamp_projector_" + nm)
        tl = M()
        a = on_end([(0.52, 0.862), (0.62, 0.868), (0.74, 0.874), (0.80, 0.873)], 1, 0.012)
        b = on_end([(0.52, 0.823), (0.62, 0.823), (0.74, 0.830)], 1, 0.012)
        tl.add(lib.sweep(a, lib.rrect(0.011, 0.008, 0.003, 3)), "red")
        tl.add(lib.sweep(b, lib.rrect(0.006, 0.006, 0.002, 3)), "red")
        M().merge(tl, mir).build("taillamp_guide_" + nm, mat="lamp_red")


def grilles():
    def mesh(name, poly, sx, inset, nz, vert=False):
        m = M()
        p = np.asarray(poly, float)
        (y0, z0), (y1, z1) = p.min(0), p.max(0)
        rows = np.linspace(z0, z1, nz + 2)[1:-1] if not vert else np.linspace(y0, y1, nz + 2)[1:-1]
        for r in rows:
            line = np.column_stack([np.linspace(y0, y1, 160), np.full(160, r)]) if not vert else np.column_stack([np.full(80, r), np.linspace(z0, z1, 80)])
            line = line[lib.inside(line, p)]
            if len(line) < 6:
                continue
            q = on_end(line[:: max(1, len(line) // 16)], sx, inset)
            m.add(lib.sweep(q, lib.rrect(0.006, 0.022, 0.0025, 3) if not vert else lib.rrect(0.022, 0.006, 0.0025, 3), 3), "plastic")
        return m
    main = [(-0.53, 0.505), (0.53, 0.505), (0.61, 0.40), (0.555, 0.232), (-0.555, 0.232), (-0.61, 0.40)]
    g = mesh("g", main, -1, 0.030, 6)
    g.merge(mesh("g", [(-0.42, 0.632), (0.42, 0.632), (0.43, 0.59), (0.41, 0.568), (-0.41, 0.568), (-0.43, 0.59)], -1, 0.024, 1))
    g.build("grille_bars", mat="tech")
    side = [(0.685, 0.532), (0.795, 0.547), (0.805, 0.300), (0.650, 0.242)]
    m = mesh("g", side, -1, 0.026, 2, True)
    m.merge(m.mirrored())
    m.build("air_curtain_vanes")
    # splitter
    y = np.linspace(-0.80, 0.80, 33)
    p = s.end_pts(s.lower, np.column_stack([y, np.full(33, 0.19)]), -1)
    p[:, 2] = 0.140
    p[:, 0] += 0.018
    sec = np.array([(-0.045, 0.006), (0.036, 0.004), (0.040, 0.0), (0.036, -0.005), (-0.045, -0.006)])
    v, f = lib.sweep(p, sec[:, ::1], 0)
    M().add((v, f), "plastic").build("splitter", mat="black_gloss")
    # diffuser fins and tail pipes
    d = M()
    for yy in (-0.33, -0.11, 0.11, 0.33):
        poly = lib.round_poly([(3.55, 0.215), (3.86, 0.255), (3.885, 0.40), (3.80, 0.42), (3.50, 0.27)], 0.02)
        d.add(lib.extrude(poly, 0.010, 0.003), "plastic", T(0, yy, 0) @ R("X", 90))
    d.build("diffuser_fins", mat="black_gloss")
    e = M()
    for sd in (-1, 1):
        for yy in (0.455, 0.572):
            c = s.end_pts(s.lower, [(yy, 0.345)], 1)[0]
            pr = [(0.0405, -0.16), (0.0405, 0.010), (0.0425, 0.0165), (0.0475, 0.018), (0.050, 0.013), (0.050, -0.16)]
            e.add(lib.revolve(pr[::-1], 56, closed=True), "steel_dark", T(c[0] - 0.004, yy * sd, 0.345) @ R("Y", 84))
    e.build("tail_pipes")
    # boot-lip spoiler
    y = np.linspace(-0.56, 0.56, 41)
    p = s.top_pts(s.lower, np.column_stack([np.full(41, 3.80) - 0.09 * (np.abs(y) / 0.56) ** 2.6, y]))
    sec = np.array([(-0.050, -0.002), (0.0, 0.010), (0.044, 0.024), (0.050, 0.023), (0.046, 0.012), (0.030, -0.012), (-0.04, -0.012)])
    M().add(lib.sweep(p, sec * [-1, 1], 0), "carbon").build("spoiler", mat="carbon")


def glasshouse():
    c = np.array([1.95, 0.0])
    ang = np.radians(np.arange(0, 360, 2.0))
    d = np.column_stack([np.cos(ang), np.sin(ang)])
    # walk outwards from the roof and stop where the glasshouse first dips below the body
    lo, hi = np.full(len(d), 0.3), np.full(len(d), np.nan)
    for r in np.arange(0.32, 1.75, 0.02):
        p = TOP.to3(c + d * r)
        under = s.lower(p[:, 0], p[:, 1], p[:, 2]) < -0.010
        hi = np.where(np.isnan(hi) & under, r, hi)
        lo = np.where(np.isnan(hi), r, lo)
    for _ in range(14):
        m = (lo + hi) / 2
        p = TOP.to3(c + d * m[:, None])
        out = s.lower(p[:, 0], p[:, 1], p[:, 2]) > -0.010
        lo, hi = np.where(out, m, lo), np.where(out, hi, m)
    base = c + d * lo[:, None]
    on = lambda q: s.top_pts(s.green, q)
    sd = lambda q: s.side_pts(s.green, q)
    ws = both(loop(curve3(on, [(0.640, 0.0), (0.665, 0.28), (0.745, 0.54), (0.835, 0.675)]), curve3(on, [(0.835, 0.675), (1.05, 0.625), (1.25, 0.573), (1.395, 0.530)]),
                   curve3(on, [(1.395, 0.530), (1.350, 0.30), (1.335, 0.0)])))
    rf = both(loop(curve3(on, [(1.350, 0.0), (1.365, 0.30), (1.410, 0.530)]), curve3(on, [(1.410, 0.530), (1.80, 0.525), (2.20, 0.515), (2.545, 0.492)]),
                   curve3(on, [(2.545, 0.492), (2.590, 0.28), (2.605, 0.0)])))
    rg = both(loop(curve3(on, [(2.622, 0.0), (2.606, 0.28), (2.562, 0.490)]), curve3(on, [(2.562, 0.490), (2.80, 0.492), (3.02, 0.492), (3.125, 0.478)]),
                   curve3(on, [(3.125, 0.478), (3.185, 0.30), (3.205, 0.0)])))
    dg = lib.catmull(np.array([(0.905, 0.930), (1.06, 1.055), (1.25, 1.180), (1.42, 1.262), (1.60, 1.304), (1.80, 1.318), (2.005, 1.310)]), 5)
    dg = sd(dense(np.vstack([dg, [(2.030, 0.930)]]), 0.014))
    qg = lib.catmull(np.array([(2.045, 1.307), (2.25, 1.272), (2.45, 1.210), (2.62, 1.128), (2.735, 1.045), (2.70, 0.975), (2.60, 0.935)]), 5)
    qg = sd(dense(np.vstack([qg, [(2.070, 0.930)]]), 0.014))
    t2 = TOP.to2
    holes = [t2(ws), t2(rf), t2(rg), t2(dg), t2(flip(dg)), t2(qg), t2(flip(qg))]
    panel("pillars", TOP, base, holes, gap=0.003, step=0.02, thick=0.012)
    k = dict(mat="glass", thick=0.004, gap=0.004)
    panel("windscreen", TOP, holes[0], lift=-0.0015, **k)
    panel("roof", TOP, holes[1], mat="carbon", thick=0.004)
    panel("rear_glass", TOP, holes[2], lift=-0.0015, **k)
    for i, nm, sg in ((3, "r", 1), (4, "l", -1)):
        panel("door_glass_" + nm, TOP, holes[i], lift=-0.002, origin=np.array([0.60, 0.86 * sg, 0.6]), **k)
    bp = sd(dense(np.array([(2.004, 0.926), (1.982, 1.312), (2.066, 1.305), (2.092, 0.926)]), 0.014))
    panel("b_pillar_r", TOP, t2(bp), mat="black_gloss", lift=0.0012, thick=0.002)
    panel("b_pillar_l", TOP, t2(flip(bp)), mat="black_gloss", lift=0.0012, thick=0.002)
    panel("quarter_glass_r", TOP, holes[5], lift=-0.002, **k)
    panel("quarter_glass_l", TOP, holes[6], lift=-0.002, **k)
    # cowl between bonnet and screen
    cw = both(loop(bonnet_rear[::-1], cowl_out, curve3(TP, [(0.84, 0.742), (0.80, 0.62), (0.725, 0.32), (0.70, 0.0)])))
    panel("cowl", LOW, LOW.to2(cw), mat="tech", lift=-0.012, thick=0.004, cls="plastic")
    w = M()
    for a, b in (((0.70, -0.60), (0.80, 0.02)), ((0.665, 0.02), (0.78, 0.60))):
        q = s.top_pts(s.body, np.linspace(a, b, 9)) + [-0.012, 0, 0.012]
        w.add(lib.sweep(q, lib.rrect(0.010, 0.012, 0.003, 3), 3), "plastic")
        w.add(lib.cyl(0.014, 0.03, 20), "plastic", T(*(q[0] - [0, 0, 0.004])))
    w.build("wipers")
    # roof fins
    f = M()
    for sg in (-1, 1):
        q = s.top_pts(s.green, np.column_stack([np.linspace(1.52, 2.50, 24), np.linspace(0.40, 0.375, 24) * sg]))
        h = np.sin(np.linspace(0.02, math.pi - 0.02, 24)) ** 0.5
        f.add(lib.sweep(q, np.array([(-0.016, 0), (-0.004, 0.0085), (0.004, 0.0085), (0.016, 0)]), 0, scale=h), "carbon")
    f.build("roof_fins", mat="carbon")


def mirrors():
    for sg, nm in ((1, "r"), (-1, "l")):
        m = M()
        n, k = 22, 20
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        v = []
        for t in np.linspace(0, 1, k):
            r = (1 - (1 - t) ** 2.6) ** 0.5 if t < 1 else 1
            sec = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.62 * 0.098, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.62 * 0.060
            v.append(np.column_stack([np.full(n, -0.115 + 0.13 * t), sec[0] * r + 0.02 * t, sec[1] * r + 0.012 * (1 - t)]))
        v = np.vstack(v)
        f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]
        f.append(tuple((k - 1) * n + j for j in range(n)))
        v, f = lib.clean(v, f, 1e-5, True)
        c = np.array([1.03, 0.985, 1.005])
        O = np.array([0.60, 0.86 * sg, 0.6])
        M().merge(M().add((v, f), "plastic", T(*c)), S(1, sg, 1)).build("mirror_cap_" + nm, mat="black_gloss", origin=O, angle=50)
        arm = M().add(lib.sweep([(1.02, 0.845, 0.915), (1.015, 0.89, 0.935), (1.01, 0.935, 0.965)], lib.rrect(0.075, 0.018, 0.008)), "plastic")
        arm.add(lib.box(0.004, 0.165, 0.092, 0.0015), "screen", T(1.0475, 1.005, 1.005))
        M().merge(arm, S(1, sg, 1)).build("mirror_arm_" + nm, origin=O)


# ------------------------------------------------------------------- wheels
def wheel(rim_r, width, tyre_r, front):
    """Wheel and tyre about local Z, outer face at +Z."""
    w = width / 2
    rim = M()
    barrel = [(rim_r - 0.004, w), (rim_r + 0.007, w - 0.002), (rim_r + 0.008, w - 0.012), (rim_r - 0.008, w - 0.020), (rim_r - 0.012, w - 0.05),
              (rim_r - 0.026, w - 0.085), (rim_r - 0.024, -w + 0.04), (rim_r - 0.010, -w + 0.02), (rim_r + 0.007, -w + 0.010), (rim_r + 0.006, -w),
              (rim_r - 0.012, -w), (rim_r - 0.030, -w + 0.03), (rim_r - 0.032, w - 0.085), (rim_r - 0.020, w - 0.045), (rim_r - 0.017, w - 0.014)]
    rim.add(lib.revolve(barrel[::-1], 96, closed=True), "alu_dark")
    face = w - 0.030
    hub = [(0.0, face - 0.030), (0.034, face - 0.030), (0.037, face - 0.034), (0.052, face - 0.036), (0.078, face - 0.040), (0.084, face - 0.052), (0.084, face - 0.085), (0.0, face - 0.085)]
    rim.add(lib.revolve(hub[::-1], 60), "alu_dark")
    for i in range(5):
        for sg in (-1, 1):
            # paired spokes spread towards the rim
            a0, a1 = math.radians(72 * i + sg * 9), math.radians(72 * i + sg * 14.5)
            pts, hs = [], []
            for t in np.linspace(0, 1, 9):
                r = 0.058 + (rim_r - 0.022 - 0.058) * t
                a = a0 + (a1 - a0) * t
                pts.append((r * math.cos(a), r * math.sin(a), face - 0.046 + 0.030 * t ** 1.5 + 0.004 * math.sin(math.pi * t)))
            pts = np.array(pts)
            n, sec = 8, np.array([(-0.5, -0.5), (-0.5, 0.30), (-0.34, 0.5), (0.34, 0.5), (0.5, 0.30), (0.5, -0.5), (0.2, -0.62), (-0.2, -0.62)])
            v = []
            for j, p in enumerate(pts):
                t = j / 8
                d = pts[min(j + 1, 8)] - pts[max(j - 1, 0)]
                d /= np.linalg.norm(d)
                u = np.cross((0, 0, 1), d)
                u /= np.linalg.norm(u)
                wd, th = 0.030 - 0.011 * math.sin(math.pi * min(1, t * 1.15)) + 0.006 * t ** 6, 0.036 - 0.012 * t
                v.append(p + sec[:, :1] * wd * u + sec[:, 1:] * th * np.array([0, 0, 1]))
            v = np.vstack(v)
            f = [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for j in range(8) for k in range(n)]
            rim.add(lib.clean(v, f, recalc=True), "alu_dark")
        a = math.radians(72 * i + 36)
        rim.add(lib.bolt(0.0095, 0.012), "steel", T(0.056 * math.cos(a), 0.056 * math.sin(a), face - 0.038))
    tw = w + 0.012
    tr = tyre_r
    pr = [(rim_r + 0.002, w - 0.006), (rim_r + 0.018, w + 0.008), (rim_r + 0.045, tw + 0.006), (tr - 0.040, tw + 0.003), (tr - 0.016, tw - 0.008), (tr - 0.005, tw - 0.022), (tr - 0.001, tw - 0.05)]
    grooves = [w * 0.62, w * 0.22, -w * 0.22, -w * 0.62]
    tread = []
    for g in grooves:
        tread += [(tr, g + 0.0055), (tr - 0.0065, g + 0.0042), (tr - 0.0065, g - 0.0042), (tr, g - 0.0055)]
    prof = pr + tread + [(r, -z) for r, z in reversed(pr)]
    inner = [(rim_r + 0.010, -w + 0.02), (rim_r + 0.04, -tw + 0.022), (tr - 0.026, -tw + 0.03), (tr - 0.022, 0), (tr - 0.026, tw - 0.03), (rim_r + 0.04, tw - 0.022), (rim_r + 0.010, w - 0.02)]
    tyre = M().add(lib.revolve((prof + inner)[::-1], 112, closed=True), "rubber")
    # shoulder sipes
    for i in range(72):
        for sg in (-1, 1):
            tyre.add(lib.box(0.0022, 0.0030, 0.030, 0), "rubber", R("Z", i * 5 + (2.5 if sg > 0 else 0)) @ T(tr - 0.002, 0, sg * (tw - 0.036)))
    return rim, tyre


def wheels():
    spec = {"f": (0.0, 0.8085, 0.2413, 0.2286, s.RF, True), "r": (s.WB, 0.8025, 0.2540, 0.2413, s.RR, False)}
    # rim width 9.5J / 10.5J, rim diameter 18 / 19 inch
    for k, (x, y, _, _, tr, fr) in spec.items():
        width, rr = (9.5 * 0.0254, 9 * 0.0254) if fr else (10.5 * 0.0254, 9.5 * 0.0254)
        rim, tyre = wheel(rr, width, tr, fr)
        for sg, nm in ((1, "r"), (-1, "l")):
            m = T(x, y * sg, tr) @ (R("X", -90) if sg > 0 else R("X", 90))
            o = (x, y * sg, tr)
            M().merge(rim, m).build(f"wheel_{k}{nm}", o)
            M().merge(tyre, m).build(f"tyre_{k}{nm}", o, angle=50)
    lin = M()
    for x, r in ((0, 0.392), (s.WB, 0.396)):
        for sg in (-1, 1):
            p = [(r, -0.17), (r, 0.165), (r + 0.004, 0.165), (r + 0.004, -0.174), (0.24, -0.174), (0.24, -0.170)]
            v, f = lib.revolve(p, 48, closed=True, sweep=206, start=-13)
            lin.add((v, f), "plastic", T(x, 0.735 * sg, s.WHEEL_Z) @ (R("X", 90) if sg < 0 else S(1, -1, 1) @ R("X", 90)))
    lin.build("wheel_liners")


def make():
    panels()
    lights()
    grilles()
    glasshouse()
    mirrors()
    wheels()


if __name__ == "__main__":
    lib.reset()
    make()
    a = sys.argv[sys.argv.index("--") + 1:]
    lib.export(a[0])
    t = sum(len(p.vertices) - 2 for o in bpy.data.objects for p in o.data.polygons)
    print("BODY", len(bpy.data.objects), "objects", t, "triangles")
    if len(a) > 1:
        import preview
        preview.stage()
        preview.shoot(a[1], a[2].split(","))
