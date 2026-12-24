"""Everything inside the body except the engine. Illustrative teaching shapes placed from
published overall dimensions (wheelbase, track, tyre and disc sizes)."""
import json
import math
import sys
from pathlib import Path
import bpy
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
import engine as en
import lib
import surface as s
from lib import M, R, S, T

WB = s.WB
YF, YR = 0.8085, 0.8025           # half track, 1,617 / 1,605 mm
ZF, ZR = s.RF, s.RR
AX = R("Y", 90)                    # local Z -> car X
AY = R("X", -90)                   # local Z -> car +Y


def lr(name, make, origin=None, **k):
    """Build a right-hand part and its mirror."""
    m = make()
    m.build(name + "_r", origin, **k)
    o = None if origin is None else (origin[0], -origin[1], origin[2])
    m.mirrored().build(name + "_l", o, **k)


def link(a, b, r=0.011, bush=0.021, w=0.034, cls="alu", bend=None, flat=None):
    """Suspension arm with a bushed eye at each end."""
    m = M()
    a, b = np.array(a, float), np.array(b, float)
    pts = [a, b] if bend is None else [a, (a + b) / 2 + bend, b]
    if flat:
        m.add(lib.sweep(pts, lib.rrect(flat[0], flat[1], min(flat) * 0.35), 8, scale=[1, .85, .8, .85, 1]), cls)
    else:
        m.add(lib.tube(pts, r, 18, 8), cls)
    for p in (a, b):
        m.add(lib.ring(bush, bush * 0.62, w, 32, 0.002), cls, T(*p) @ AX)
        m.add(lib.ring(bush * 0.62, bush * 0.30, w * 0.92, 28), "rubber", T(*p) @ AX)
        m.add(lib.cyl(bush * 0.30, w * 1.25, 20, 0.001), "steel", T(*p) @ AX)
    return m


# ------------------------------------------------------------------- cooling
def core(m, w, h, d, at, rows=22, cls="alu_dark"):
    m.add(lib.box(d * 0.72, w, h, 0.002), "steel_dark", at)
    for i in range(rows):
        m.add(lib.box(d, w, 0.0022, 0), cls, at @ T(0, 0, -h / 2 + h * (i + 0.5) / rows))
    for sg in (-1, 1):
        m.add(lib.box(d * 1.5, 0.036, h * 1.02, 0.010), "plastic", at @ T(0, sg * (w / 2 + 0.014), 0))
        m.add(lib.box(d * 1.2, w, 0.010, 0.002), "alu", at @ T(0, 0, sg * h / 2))
    return m


def cooling():
    core(M(), 0.60, 0.36, 0.026, T(-0.655, 0, 0.455), 26).build("radiator_lt")
    core(M(), 0.60, 0.39, 0.036, T(-0.590, 0, 0.450), 28, "alu").build("radiator_ht")
    m = M()
    core(m, 0.24, 0.20, 0.032, T(-0.40, 0.690, 0.360) @ R("Z", 38), 15)
    m.build("radiator_side_r")
    m.mirrored().build("radiator_side_l")
    core(M(), 0.46, 0.170, 0.030, T(-0.545, -0.02, 0.190) @ R("Y", 72), 12).build("oil_cooler")
    core(M(), 0.30, 0.095, 0.028, T(-0.700, 0.06, 0.225) @ R("Y", 28), 9).build("transmission_cooler")
    f = M()
    o = lib.rrect(0.62, 0.42, 0.04)
    a = np.linspace(0, 2 * np.pi, 72, endpoint=False)
    f.add(lib.extrude(o, 0.030, 0.004, 2, [np.column_stack([0.193 * np.cos(a), 0.193 * np.sin(a)])]), "plastic", T(-0.545, 0, 0.450) @ R("Y", 90) @ R("Z", 90))
    for i in range(7):
        f.add(lib.box(0.150, 0.010, 0.008, 0.002), "plastic", T(-0.527, 0, 0.450) @ AX @ R("Z", i * 360 / 7) @ T(0.118, 0, 0))
    f.add(lib.cyl(0.050, 0.040, 40, 0.006), "plastic", T(-0.525, 0, 0.450) @ AX)
    f.build("fan_shroud")
    b = M()
    b.add(lib.cyl(0.046, 0.030, 40, 0.006), "plastic", AX)
    for i in range(9):
        v = []
        for t in np.linspace(0, 1, 8):
            r, a0 = 0.042 + 0.143 * t, math.radians(i * 40 + 26 * t * t)
            for e, z in ((-0.5, -0.008), (0.5, 0.008)):
                a1 = a0 + e * (0.52 - 0.22 * t)
                v.append((z * (1 - 0.35 * t), r * math.cos(a1), r * math.sin(a1)))
        v = np.array(v)
        q = [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(7)]
        n = len(v)
        rim = [2 * j for j in range(8)] + [2 * j + 1 for j in range(7, -1, -1)]
        side = [(rim[j], rim[(j + 1) % 16], rim[(j + 1) % 16] + n, rim[j] + n) for j in range(16)]
        b.add(lib.clean(np.vstack([v - [0.0012, 0, 0], v + [0.0012, 0, 0]]), q + [tuple(reversed([w + n for w in x])) for x in q] + side, recalc=True), "plastic")
    b.add(lib.ring(0.189, 0.184, 0.024, 72), "plastic", AX)
    M().merge(b, T(-0.552, 0, 0.450)).build("fan", (-0.552, 0, 0.450))
    h = M()
    c = en.CZ
    for p, r in (([(-0.590, 0.315, 0.600), (-0.52, 0.345, 0.62), (-0.36, 0.22, 0.60), (-0.22, 0.05, 0.60), (-0.165, -0.02, 0.555), (en.XF, -0.03, c + 0.165)], 0.019),
                 ([(-0.590, -0.315, 0.300), (-0.50, -0.345, 0.29), (-0.36, -0.20, 0.32), (-0.27, -0.10, 0.42), (en.XF - 0.02, -0.088, c + 0.115)], 0.019),
                 ([(-0.40, 0.600, 0.450), (-0.44, 0.50, 0.50), (-0.50, 0.36, 0.52), (-0.590, 0.332, 0.52)], 0.013),
                 ([(-0.40, -0.600, 0.450), (-0.44, -0.50, 0.50), (-0.50, -0.36, 0.52), (-0.590, -0.332, 0.52)], 0.013),
                 ([(-0.40, 0.600, 0.290), (-0.46, 0.48, 0.27), (-0.52, 0.36, 0.28), (-0.590, 0.332, 0.30)], 0.013),
                 ([(-0.40, -0.600, 0.290), (-0.46, -0.48, 0.27), (-0.52, -0.36, 0.28), (-0.590, -0.332, 0.30)], 0.013)):
        h.add(lib.tube(p, r, 18), "rubber")
    h.build("coolant_hoses_ht")
    q = M()
    ic = (en.XF - 0.135 + 0.030, -0.080, en.DECK + 0.148)
    for p in ([(-0.655, 0.315, 0.60), (-0.60, 0.352, 0.655), (-0.45, 0.20, 0.725), (ic[0] - 0.02, ic[1] + 0.09, ic[2] + 0.035), (ic[0], ic[1] + 0.07, ic[2])],
              [(-0.655, -0.315, 0.32), (-0.60, -0.375, 0.34), (-0.46, -0.335, 0.52), (-0.38, -0.22, 0.70), (ic[0] - 0.03, ic[1] - 0.02, ic[2] + 0.035), (ic[0], ic[1], ic[2])]):
        q.add(lib.tube(p, 0.0115, 16), "rubber")
    q.add(lib.cyl(0.028, 0.075, 36, 0.005), "plastic", T(-0.455, -0.335, 0.535) @ AX)
    q.build("coolant_hoses_lt")
    e = M()
    e.add(lib.box(0.130, 0.120, 0.130, 0.026, 3), "white", T(0.250, -0.480, 0.720))
    e.add(lib.cyl(0.028, 0.026, 32, 0.004), "plastic", T(0.250, -0.480, 0.797))
    e.build("expansion_tank")


# ------------------------------------------------------------------- exhaust
def exhaust():
    c1 = en.TURBO[0] + [0.152, 0.086, -0.255]
    c2 = en.TURBO[1] + [0.166, 0.030, -0.255]
    m = M()
    pf = [c1, c1 + [0.05, -0.012, -0.045], (0.42, 0.235, 0.165), (0.62, 0.115, 0.165), (0.86, 0.075, 0.175)]
    pr = [c2, c2 + [0.05, -0.012, -0.025], (0.60, 0.205, 0.200), (0.70, 0.000, 0.172), (0.86, -0.075, 0.175)]
    for p in (pf, pr):
        m.add(lib.tube(p, [0.040, 0.034, 0.0325, 0.0325, 0.0325], 22), "hot")
    m.build("front_pipes")
    g = M()
    for y in (-0.075, 0.075):
        g.add(lib.revolve([(0, -0.17), (0.0325, -0.17), (0.0600, -0.125), (0.0620, -0.12), (0.0620, 0.12), (0.0600, 0.125), (0.0325, 0.17), (0, 0.17)], 48), "hot", T(1.03, y, 0.178) @ AX)
        for x in (-0.10, 0.10):
            g.add(lib.ring(0.0645, 0.061, 0.007, 48), "steel_dark", T(1.03 + x, y, 0.178) @ AX)
    g.build("particulate_filters")
    r = M()
    for sg in (-1, 1):
        r.add(lib.tube([(1.20, sg * 0.075, 0.178), (1.50, sg * 0.062, 0.182), (2.20, sg * 0.062, 0.190), (2.52, sg * 0.110, 0.205), (2.72, sg * 0.170, 0.205), (3.02, sg * 0.180, 0.222), (3.26, sg * 0.180, 0.300)], 0.0365, 24), "hot")
    r.add(lib.tube([(1.60, -0.062, 0.182), (1.60, 0.062, 0.182)], 0.026, 20, 0), "hot")
    r.build("exhaust_pipes")
    k = M()
    pl = lib.round_poly([(3.24, -0.52), (3.56, -0.56), (3.66, -0.30), (3.66, 0.30), (3.56, 0.56), (3.24, 0.52)], 0.07, 8)
    k.add(lib.extrude(pl, 0.170, 0.030, 4), "steel", T(0, 0, 0.345))
    k.add(lib.extrude(lib.round_poly(pl * [1, 1.012] + [0, 0], 0.01, 2), 0.004, 0.001), "steel", T(0, 0, 0.345))
    for i in range(5):
        k.add(lib.box(0.24, 0.010, 0.005, 0.002), "steel", T(3.45, -0.24 + 0.12 * i, 0.431))
    for sg in (-1, 1):
        for y in (0.455, 0.572):
            k.add(lib.tube([(3.56, sg * (y - 0.02), 0.345), (3.66, sg * y, 0.345), (3.735, sg * y, 0.345)], 0.036, 24), "steel")
    k.build("silencer")
    f = M()
    for sg in (-1, 1):
        f.add(lib.cyl(0.034, 0.003, 40, 0.0005), "brass", T(3.690, sg * 0.572, 0.345) @ R("Y", 90))
        f.add(lib.cyl(0.004, 0.090, 14), "steel", T(3.690, sg * 0.572, 0.345))
        f.add(lib.box(0.040, 0.048, 0.034, 0.006), "plastic", T(3.690, sg * 0.572, 0.410))
    f.build("exhaust_flaps")


# ---------------------------------------------------------------- drivetrain
def drivetrain():
    z = en.CZ
    x0 = en.XR + 0.056
    tc = M()
    tc.add(lib.revolve([(0, 0.0), (0.030, 0.0), (0.040, 0.004), (0.115, 0.010), (0.136, 0.030), (0.138, 0.050), (0.128, 0.084), (0.095, 0.112), (0.050, 0.120), (0.034, 0.132), (0.034, 0.150), (0, 0.150)], 72), "steel_dark", T(x0, 0, z) @ AX)
    for i in range(24):
        tc.add(lib.box(0.0035, 0.046, 0.016, 0.001), "steel_dark", T(x0, 0, z) @ AX @ R("Z", 15 * i) @ T(0, 0.112, 0.098) @ R("X", 38))
    tc.build("torque_converter", (x0, 0, z))
    cs = M()
    prof = [(0.172, 0.000), (0.172, 0.014), (0.160, 0.018), (0.156, 0.120), (0.128, 0.200), (0.120, 0.260), (0.118, 0.460), (0.098, 0.500), (0.070, 0.560), (0.062, 0.640), (0.050, 0.644), (0.050, 0.636), (0.056, 0.632),
            (0.064, 0.556), (0.092, 0.496), (0.111, 0.456), (0.113, 0.260), (0.121, 0.198), (0.149, 0.116), (0.153, 0.012), (0.156, 0.000)]
    cs.add(lib.revolve(prof[::-1], 80, closed=True), "alu", T(x0 - 0.006, 0, z) @ AX)
    for i in range(16):
        cs.add(lib.box(0.006, 0.020, 0.240, 0.002), "alu", T(x0, 0, z) @ AX @ R("Z", 22.5 * i) @ T(0, 0.120, 0.345))
        cs.add(lib.bolt(0.007, 0.008), "steel", T(x0, 0, z) @ AX @ R("Z", 22.5 * i + 11) @ T(0, 0.165, 0.012))
    cs.add(lib.box(0.300, 0.215, 0.050, 0.014), "alu", T(x0 + 0.340, 0, z - 0.128))
    cs.build("gearbox_case")
    rng = []
    for i, (gx, r, w) in enumerate(((0.225, 0.094, 0.028), (0.290, 0.096, 0.028), (0.370, 0.096, 0.030), (0.440, 0.092, 0.030))):
        g = M()
        a = AX
        g.add(lib.ring(r, r - 0.008, w, 80), "steel_dark", a)
        # internal teeth
        for k in range(60):
            g.add(lib.box(0.003, 0.004, w * 0.95, 0), "steel_dark", a @ R("Z", 6 * k) @ T(0, r - 0.0085, 0))
        g.build(f"gearset_ring_{i + 1}", (0, 0, 0)).location = (x0 + gx, 0, z)
        sr = 0.036
        pr = (r - 0.0105 - sr) / 2
        q = M().add(lib.gear(sr, w, 30, 0.0042, 0.014), "steel", a)
        q.build(f"gearset_sun_{i + 1}", (0, 0, 0)).location = (x0 + gx, 0, z)
        c = M()
        for k in range(4):
            c.add(lib.gear(pr, w * 0.96, 17, 0.0042, 0.006), "brass", a @ R("Z", 90 * k) @ T(0, sr + pr - 0.0018, 0))
        c.add(lib.ring(sr + pr + 0.014, sr + pr - 0.014, 0.004, 64), "steel_dark", a @ T(0, 0, w * 0.62))
        c.build(f"gearset_carrier_{i + 1}", (0, 0, 0)).location = (x0 + gx, 0, z)
        rng.append(gx)
    cl = M()
    for gx in (0.180, 0.256, 0.328, 0.406, 0.478):
        for k in range(6):
            cl.add(lib.ring(0.086, 0.056, 0.0020, 56, 0.0002), "steel" if k % 2 else "brass", T(x0 + gx - 0.010 + 0.0040 * k, 0, z) @ AX)
    cl.build("gearbox_clutches")
    sh = M()
    sh.add(lib.cyl(0.013, 0.500, 28), "steel", T(x0 + 0.390, 0, z) @ AX)
    sh.build("gearbox_shaft", (x0, 0, z))
    me = M()
    me.add(lib.box(0.270, 0.180, 0.030, 0.004), "alu_dark", T(x0 + 0.340, 0, z - 0.120))
    for i in range(7):
        me.add(lib.cyl(0.0105, 0.042, 24, 0.001), "steel", T(x0 + 0.225 + 0.038 * i, 0.055, z - 0.122) @ R("X", 90))
        me.add(lib.cyl(0.0105, 0.042, 24, 0.001), "plastic", T(x0 + 0.225 + 0.038 * i, -0.055, z - 0.122) @ R("X", 90))
    me.build("mechatronics")
    xd = x0 + 0.650
    xe = WB - 0.225
    zd = ZR + 0.010
    ds = M()
    ds.add(lib.tube([(xd + 0.050, 0, z), ((xd + xe) / 2, 0, (z + zd) / 2), (xe - 0.045, 0, zd)], 0.041, 40, 0), "steel_dark")
    for x, zz in ((xd, z), (xe, zd)):
        ds.add(lib.cyl(0.054, 0.020, 48, 0.003), "steel", T(x + (0.010 if x == xd else -0.010), 0, zz) @ AX)
        ds.add(lib.cyl(0.046, 0.050, 40, 0.006), "steel", T(x + (0.032 if x == xd else -0.032), 0, zz) @ AX)
        for k in range(6):
            ds.add(lib.bolt(0.0055, 0.006), "steel", T(x + (0.020 if x == xd else -0.020), 0, zz) @ AX @ R("Z", 60 * k) @ T(0.043, 0, 0))
    ds.build("driveshaft", (xd, 0, z))
    # rear axle drive
    c = (WB, 0, ZR)
    dc = M()
    o = lib.clean(*lib.revolve([(0, -0.105), (0.060, -0.105), (0.072, -0.095), (0.106, -0.070), (0.124, -0.040), (0.124, 0.030), (0.106, 0.060), (0.080, 0.075), (0.066, 0.140), (0.056, 0.155), (0, 0.155)], 64), recalc=True)
    dc.add(o, "alu", T(*c) @ AY)
    dc.add(lib.revolve([(0, 0), (0.044, 0), (0.048, 0.010), (0.062, 0.090), (0.080, 0.130), (0, 0.130)], 48), "alu", T(xe, 0, zd) @ AX)
    for i in range(12):
        dc.add(lib.box(0.004, 0.026, 0.120, 0.001), "alu", T(*c) @ AY @ R("Z", 30 * i) @ T(0, 0.118, -0.008))
    dc.build("diff_case")
    rg = M()
    v, f = lib.revolve([(0.066, 0.0), (0.104, 0.0), (0.106, 0.004), (0.082, 0.026), (0.066, 0.026)][::-1], 72, closed=True)
    rg.add((v, f), "steel_dark", AY)
    for i in range(41):
        rg.add(lib.box(0.0042, 0.028, 0.0050, 0.0008), "steel", AY @ R("Z", i * 360 / 41) @ T(0, 0.093, 0.0165) @ R("X", -42) @ R("Z", 28))
    rg.build("ring_gear", (0, 0, 0)).location = (WB, 0.012 - 0.052, ZR)
    pn = M()
    pn.add(lib.cyl(0.030, 0.034, 40, 0.001, 0.021), "steel", T(-0.088, 0, 0) @ R("Y", -90))
    for i in range(13):
        pn.add(lib.box(0.0045, 0.005, 0.034, 0.001), "steel", T(-0.088, 0, 0) @ R("X", i * 360 / 13) @ T(0, 0, 0.0265) @ R("Y", 105) @ R("X", 24))
    pn.add(lib.cyl(0.0155, 0.110, 28, 0.001), "steel", T(-0.155, 0, 0) @ AX)
    pn.build("pinion", (0, 0, 0)).location = (WB - 0.012, 0, ZR)
    dk = M()
    for i in range(12):
        dk.add(lib.ring(0.058, 0.030, 0.0021, 56, 0.0002), "brass" if i % 2 else "steel", T(WB, 0.082 + 0.0036 * i, ZR) @ AY)
    dk.add(lib.ring(0.062, 0.028, 0.010, 56), "steel_dark", T(WB, 0.134, ZR) @ AY)
    dk.build("diff_clutch")
    dm = M()
    dm.add(lib.cyl(0.028, 0.095, 40, 0.005), "plastic", T(WB - 0.080, 0.118, ZR + 0.075) @ AX)
    dm.add(lib.gear(0.036, 0.012, 30, 0.004), "steel", T(WB - 0.020, 0.118, ZR + 0.066) @ AX)
    dm.build("diff_motor")
    bv = M()
    for sg in (-1, 1):
        bv.add(lib.cyl(0.034, 0.020, 40, 0.001, 0.022), "steel", T(0, sg * 0.028, 0) @ R("X", -90 * sg) @ R("X", 180))
        bv.add(lib.cyl(0.026, 0.016, 32, 0.001, 0.017), "brass", T(sg * 0.036, 0, 0) @ R("Y", -90 * sg))
    bv.add(lib.cyl(0.007, 0.096, 20), "steel", AX)
    bv.build("diff_bevels", (0, 0, 0)).location = c

    def shaft(xc, y0, y1, zz, r=0.0165):
        m = M()
        m.add(lib.cyl(r, y1 - y0 - 0.10, 28, 0.001), "steel_dark", T(xc, (y0 + y1) / 2, zz) @ AY)
        for y, d in ((y0, 1), (y1, -1)):
            m.add(lib.cyl(0.046, 0.052, 40, 0.005), "steel_dark", T(xc, y + d * 0.026, zz) @ AY)
            pr = [(0.044, 0.050)]
            for k in range(6):
                pr += [(0.040 - 0.0036 * k, 0.058 + 0.0125 * k), (0.033 - 0.0026 * k, 0.064 + 0.0125 * k)]
            pr += [(r + 0.002, 0.140), (r, 0.142), (r, 0.050)]
            m.add(lib.revolve(pr, 40, closed=True), "rubber", T(xc, y, zz) @ R("X", -90 * d))
        return m
    lr("half_shaft_rear", lambda: shaft(WB, 0.160, 0.735, ZR), (WB, 0.45, ZR))
    # all-wheel-drive variant
    t = M()
    t.add(lib.revolve([(0, 0), (0.095, 0), (0.105, 0.012), (0.105, 0.090), (0.080, 0.130), (0.052, 0.160), (0, 0.160)], 56), "alu", T(x0 + 0.480, 0, z) @ AX)
    t.add(lib.box(0.110, 0.235, 0.120, 0.024, 3), "alu", T(x0 + 0.540, -0.120, z - 0.030))
    t.add(lib.cyl(0.050, 0.060, 40, 0.006), "alu", T(x0 + 0.470, -0.200, z - 0.030) @ AX)
    t.add(lib.cyl(0.026, 0.080, 36, 0.004), "plastic", T(x0 + 0.570, -0.120, z + 0.052) @ AX)
    t.build("xdrive_transfer_case")
    fd = M()
    fz = ZF - 0.035
    fd.add(lib.tube([(x0 + 0.438, -0.200, z - 0.030), (0.085, -0.178, fz)], 0.0205, 28, 0), "steel_dark")
    for p in ((x0 + 0.42, -0.1995, z - 0.031), (0.115, -0.180, fz)):
        fd.add(lib.cyl(0.036, 0.044, 36, 0.004), "steel", T(*p) @ AX)
    fd.build("xdrive_front_shaft")
    fg = M()
    fg.add(lib.revolve([(0, -0.08), (0.050, -0.08), (0.082, -0.050), (0.088, 0.0), (0.082, 0.040), (0.050, 0.075), (0, 0.075)], 56), "alu", T(0, -0.178, ZF - 0.030) @ AY)
    fg.add(lib.cyl(0.040, 0.080, 40, 0.004), "alu", T(0.070, -0.178, ZF - 0.030) @ AX)
    fg.build("xdrive_front_diff")
    hs = M()
    hs.merge(shaft(0, 0.262, 0.745, ZF, 0.0135).mirrored())
    hs.merge(shaft(0, 0.200, 0.745, ZF, 0.0135))
    hs.add(lib.cyl(0.0135, 0.300, 24), "steel_dark", T(0, 0.050, ZF - 0.02) @ AY)
    hs.build("xdrive_half_shafts")


# ------------------------------------------------------- suspension, steering
def suspension():
    sf = M()
    for sg in (-1, 1):
        sf.add(lib.sweep([(-0.220, sg * 0.400, 0.215), (-0.05, sg * 0.350, 0.195), (0.12, sg * 0.340, 0.195), (0.300, sg * 0.420, 0.215)], lib.rrect(0.070, 0.055, 0.014)), "alu")
        for x, y, zz in ((-0.220, 0.400, 0.235), (0.300, 0.420, 0.235)):
            sf.add(lib.cyl(0.030, 0.060, 32, 0.004), "alu", T(x, sg * y, zz))
    sf.add(lib.sweep([(-0.120, -0.36, 0.200), (-0.125, 0, 0.180), (-0.120, 0.36, 0.200)], lib.rrect(0.075, 0.045, 0.012)), "alu")
    sf.add(lib.sweep([(0.215, -0.37, 0.198), (0.215, 0, 0.150), (0.215, 0.37, 0.198)], lib.rrect(0.070, 0.036, 0.010)), "alu")
    sf.build("front_subframe")
    sp = M()
    pl = lib.round_poly([(-0.24, -0.40), (0.33, -0.44), (0.62, -0.62), (0.62, -0.50), (0.44, -0.20), (0.44, 0.20), (0.62, 0.50), (0.62, 0.62), (0.33, 0.44), (-0.24, 0.40)], 0.03)
    hole = [lib.round_poly(h, 0.03) for h in ([(-0.14, -0.27), (-0.14, 0.27), (0.02, 0.27), (0.02, -0.27)], [(0.10, -0.29), (0.10, 0.29), (0.26, 0.26), (0.26, -0.26)])]
    sp.add(lib.extrude(pl, 0.005, 0.001, 1, hole), "alu", T(0, 0, 0.138))
    for x in (-0.18, 0.06, 0.30):
        sp.add(lib.box(0.012, 0.66, 0.008, 0.003), "alu", T(x, 0, 0.143))
    sp.build("shear_panel")
    bj, hub = np.array([0.012, 0.730, 0.205]), np.array([0.0, 0.735, ZF])
    lr("front_wishbone", lambda: link((0.040, 0.350, 0.205), bj, flat=(0.052, 0.026), bush=0.024))
    lr("front_torque_arm", lambda: link((-0.250, 0.410, 0.215), bj + [-0.030, -0.010, 0.012], flat=(0.036, 0.026), bend=np.array([0.01, 0.03, 0]), bush=0.027))

    def knuckle(x, y, zz, front):
        m = M()
        m.add(lib.ring(0.060, 0.040, 0.050, 48, 0.004), "steel_dark" if front else "alu", T(x, y, zz) @ AY)
        c = "steel_dark" if front else "alu"
        if front:
            m.add(lib.sweep([(x + 0.012, y - 0.004, zz - 0.135), (x + 0.004, y - 0.010, zz - 0.055)], lib.rrect(0.050, 0.034, 0.008)), c)
            m.add(lib.sweep([(x, y - 0.014, zz + 0.050), (x + 0.006, y - 0.040, zz + 0.110), (x + 0.012, y - 0.068, zz + 0.165)], lib.rrect(0.060, 0.034, 0.008)), c)
            m.add(lib.sweep([(x - 0.050, y - 0.006, zz - 0.020), (x - 0.115, y - 0.030, zz - 0.050)], lib.rrect(0.026, 0.030, 0.006)), c)
            m.add(lib.ring(0.040, 0.0285, 0.060, 36, 0.003), c, T(x + 0.014, y - 0.078, zz + 0.180) @ R("X", 8))
        else:
            for p in ((0.03, -0.03, 0.150), (0.08, -0.03, -0.120), (-0.09, -0.02, -0.105), (-0.10, -0.03, 0.070), (0.105, -0.03, 0.040)):
                m.add(lib.sweep([(x + p[0] * 0.35, y - 0.012, zz + p[2] * 0.35), (x + p[0], y + p[1], zz + p[2])], lib.rrect(0.036, 0.030, 0.008), 4), c)
        return m
    lr("front_knuckle", lambda: knuckle(0, 0.735, ZF, True))

    def hubf(x, y, zz):
        m = M().add(lib.revolve([(0, -0.030), (0.036, -0.030), (0.038, 0.0), (0.050, 0.012), (0.074, 0.020), (0.076, 0.030), (0.040, 0.030), (0.036, 0.044), (0, 0.044)], 48), "steel_dark", T(x, y, zz) @ AY)
        for i in range(5):
            m.add(lib.cyl(0.006, 0.030, 16), "steel", T(x, y, zz) @ AY @ R("Z", 72 * i + 36) @ T(0.056, 0, 0.034))
        return m
    lr("hub_front", lambda: hubf(0, 0.750, ZF), (0, 0.750, ZF))
    lr("hub_rear", lambda: hubf(WB, 0.745, ZR), (WB, 0.745, ZR))
    a, b = np.array([0.014, 0.655, ZF + 0.150]), np.array([0.040, 0.585, 0.800])

    def damper(a, b, r=0.0265, rod=0.011, f=0.52):
        m = M()
        k = lib.align(a, b)
        L = np.linalg.norm(b - a)
        m.add(lib.cyl(r, L * f, 40, 0.003), "steel_dark", k @ T(0, 0, L * f / 2))
        m.add(lib.cyl(r * 0.92, 0.012, 40, 0.003), "steel", k @ T(0, 0, L * f + 0.004))
        m.add(lib.cyl(rod, L * (1 - f), 28, 0.001), "steel", k @ T(0, 0, L * (1 + f) / 2))
        m.add(lib.cyl(r * 0.62, 0.050, 32, 0.004), "plastic", k @ T(0, -r - 0.010, L * f * 0.38) @ R("X", 90))
        m.add(lib.ring(r + 0.020, r * 0.6, 0.016, 40, 0.004), "rubber", k @ T(0, 0, L - 0.010))
        return m, k, L
    lr("front_damper", lambda: damper(a, b)[0])

    def spr(a, b, r, wire, turns, z0, h):
        k = lib.align(a, b)
        m = M().add(lib.spring(r, wire, h, turns, 12, 26), "blue", k @ T(0, 0, z0))
        m.add(lib.revolve([(0.028, -0.008), (r + wire, -0.008), (r + wire + 0.006, 0.002), (r + wire, -0.002), (0.028, -0.002)][::-1], 48, closed=True), "steel_dark", k @ T(0, 0, z0 - wire))
        m.add(lib.revolve([(0.020, 0.0), (r + wire + 0.002, 0.0), (r + wire + 0.002, 0.006), (0.020, 0.008)][::-1], 48, closed=True), "steel_dark", k @ T(0, 0, z0 + h + wire))
        return m
    lr("front_spring", lambda: spr(a, b, 0.056, 0.0068, 4.6, 0.140, 0.165))
    ab = M()
    ab.add(lib.tube([(-0.075, -0.640, 0.300), (-0.170, -0.560, 0.245), (-0.195, -0.40, 0.245), (-0.195, 0.40, 0.245), (-0.170, 0.560, 0.245), (-0.075, 0.640, 0.300)], 0.0125, 20), "steel_dark")
    for sg in (-1, 1):
        ab.add(lib.box(0.045, 0.034, 0.044, 0.008), "alu", T(-0.195, sg * 0.31, 0.245))
        ab.add(lib.tube([(-0.070, sg * 0.645, 0.300), (-0.040, sg * 0.638, 0.480)], 0.006, 14, 0), "steel")
        ab.add(lib.cyl(0.012, 0.022, 24, 0.003), "rubber", T(-0.040, sg * 0.638, 0.482) @ AY)
    ab.build("front_anti_roll_bar")
    # steering
    rk = M()
    rk.add(lib.cyl(0.027, 0.560, 40, 0.003), "alu", T(-0.150, 0, 0.285) @ AY)
    rk.add(lib.cyl(0.040, 0.150, 44, 0.006), "alu_dark", T(-0.205, 0.120, 0.270) @ AY)
    rk.add(lib.box(0.070, 0.090, 0.060, 0.010), "plastic", T(-0.205, 0.240, 0.270))
    rk.add(lib.box(0.075, 0.048, 0.075, 0.012), "alu", T(-0.160, 0.170, 0.280))
    rk.add(lib.cyl(0.024, 0.085, 36, 0.004), "alu", T(-0.130, -0.250, 0.315) @ R("Y", 32))
    for sg in (-1, 1):
        pr = [(0.027, 0.0)]
        for k in range(7):
            pr += [(0.030 - 0.0015 * k, 0.008 + 0.014 * k), (0.022 - 0.001 * k, 0.015 + 0.014 * k)]
        pr += [(0.012, 0.108), (0.010, 0.108), (0.010, 0.0)]
        rk.add(lib.revolve(pr, 36, closed=True), "rubber", T(-0.150, sg * 0.280, 0.285) @ R("X", -90 * sg))
    rk.build("steering_rack")
    tr = M()
    for sg in (-1, 1):
        tr.add(lib.tube([(-0.150, sg * 0.340, 0.285), (-0.128, sg * 0.700, 0.286)], 0.0085, 18, 0), "steel_dark")
        tr.add(lib.cyl(0.015, 0.030, 28, 0.004), "steel_dark", T(-0.126, sg * 0.706, 0.287))
    tr.build("tie_rods")
    sc = M()
    pts = [(-0.108, -0.250, 0.350), (0.10, -0.330, 0.480), (0.50, -0.365, 0.625), (0.82, -0.370, 0.708), (1.10, -0.370, 0.790)]
    sc.add(lib.tube(pts, 0.011, 20, 0), "steel_dark")
    for p in pts[1:4]:
        sc.add(lib.cyl(0.021, 0.050, 28, 0.004), "steel", lib.align(p, pts[-1]))
    sc.add(lib.box(0.220, 0.090, 0.080, 0.012), "plastic", T(0.97, -0.370, 0.746) @ R("Y", -17))
    sc.build("steering_column")
    # rear axle
    rs = M()
    for sg in (-1, 1):
        rs.add(lib.sweep([(2.500, sg * 0.480, 0.300), (2.62, sg * 0.340, 0.260), (2.86, sg * 0.300, 0.240), (3.05, sg * 0.340, 0.270), (3.150, sg * 0.450, 0.320)], lib.rrect(0.066, 0.060, 0.014)), "steel_dark")
        for x, y, zz in ((2.500, 0.480, 0.315), (3.150, 0.450, 0.335)):
            rs.add(lib.cyl(0.038, 0.070, 36, 0.004), "steel_dark", T(x, sg * y, zz))
            rs.add(lib.bolt(0.011, 0.012), "steel", T(x, sg * y, zz - 0.036) @ R("X", 180))
        rs.add(lib.sweep([(2.80, sg * 0.300, 0.265), (2.82, sg * 0.330, 0.420), (2.86, sg * 0.360, 0.480)], lib.rrect(0.050, 0.036, 0.010)), "steel_dark")
    for x, zz in ((2.640, 0.262), (3.050, 0.270)):
        rs.add(lib.sweep([(x, -0.34, zz), (x, 0, zz + (0.170 if x > 3 else -0.085)), (x, 0.34, zz)], lib.rrect(0.060, 0.046, 0.012)), "steel_dark")
    rs.build("rear_subframe")
    k = np.array([WB, 0.735, ZR])
    arms = {"rear_camber_link": ((2.880, 0.360, 0.485), k + [0.030, -0.030, 0.150], dict(flat=(0.040, 0.022))),
            "rear_lower_arm": ((2.900, 0.310, 0.255), k + [0.080, -0.030, -0.120], dict(flat=(0.080, 0.028), cls="steel_dark")),
            "rear_tension_link": ((2.600, 0.390, 0.285), k + [-0.090, -0.020, -0.105], dict(r=0.012)),
            "rear_guide_link": ((2.640, 0.370, 0.375), k + [-0.100, -0.030, 0.070], dict(r=0.012)),
            "rear_toe_link": ((3.060, 0.350, 0.325), k + [0.105, -0.030, 0.040], dict(r=0.0115))}
    for n, (p, q, o) in arms.items():
        lr(n, lambda p=p, q=q, o=o: link(p, q, **o))
    lr("rear_knuckle", lambda: knuckle(WB, 0.735, ZR, False))
    ra, rb = np.array([2.965, 0.640, 0.250]), np.array([3.010, 0.560, 0.790])
    lr("rear_damper", lambda: damper(ra, rb, 0.024, 0.010, 0.50)[0])
    sa, sb = np.array([2.905, 0.480, 0.255]), np.array([2.905, 0.470, 0.500])
    lr("rear_spring", lambda: spr(sa, sb, 0.050, 0.0075, 4.2, 0.020, 0.200))
    ab = M()
    ab.add(lib.tube([(2.960, -0.600, 0.330), (3.080, -0.540, 0.390), (3.110, -0.36, 0.405), (3.110, 0.36, 0.405), (3.080, 0.540, 0.390), (2.960, 0.600, 0.330)], 0.0105, 20), "steel_dark")
    for sg in (-1, 1):
        ab.add(lib.tube([(2.960, sg * 0.600, 0.330), (2.945, sg * 0.605, 0.245)], 0.0055, 14, 0), "steel")
        ab.add(lib.box(0.040, 0.032, 0.040, 0.008), "alu", T(3.110, sg * 0.30, 0.402))
    ab.build("rear_anti_roll_bar")


# -------------------------------------------------------------------- brakes
def brakes():
    def disc(r, w, bell):
        m = M()
        t = 0.0095
        for sg in (-1, 1):
            m.add(lib.ring(r, bell + 0.012, t, 96, 0.0008), "iron", T(0, 0, sg * (w - t) / 2))
        for i in range(48):
            m.add(lib.box(0.0042, r - bell - 0.020, w - 2 * t + 0.001, 0), "iron", R("Z", 7.5 * i) @ T(0, (r + bell) / 2 + 0.005, 0) @ R("Z", 18))
        for i in range(12):
            for j in range(5):
                a, q = math.radians(30 * i + 5.2 * j), bell + 0.024 + (r - bell - 0.036) * j / 4
                for sg in (-1, 1):
                    m.add(lib.cyl(0.0032, 0.0004, 12, 0), "rubber", T(q * math.cos(a), q * math.sin(a), sg * (w / 2 + 0.0001)))
        m.add(lib.revolve([(0.036, 0.034), (bell - 0.006, 0.034), (bell, 0.028), (bell, -0.010), (bell + 0.016, -0.010), (bell + 0.016, -0.016), (bell - 0.007, -0.016), (bell - 0.007, 0.026), (0.036, 0.026)], 72, closed=True), "alu_dark")
        for i in range(10):
            a = math.radians(36 * i)
            m.add(lib.cyl(0.0055, 0.010, 16, 0.001), "steel", T((bell + 0.008) * math.cos(a), (bell + 0.008) * math.sin(a), -0.012))
        return m

    def caliper(r, w, span, depth, pist, floating, cls):
        """Arc block over the disc edge. Local X is the outward radius."""
        m = M()
        a0, a1 = -span / 2, span / 2
        sec = [(r - depth, w / 2 + 0.012), (r - depth, w / 2 + 0.052), (r - 0.018, w / 2 + 0.056), (r + 0.020, w / 2 + 0.040), (r + 0.026, 0), (r + 0.020, -w / 2 - 0.040), (r - 0.018, -w / 2 - 0.056),
               (r - depth, -w / 2 - 0.052), (r - depth, -w / 2 - 0.012), (r + 0.006, -w / 2 - 0.012), (r + 0.006, w / 2 + 0.012)]
        v, f = lib.revolve(sec, 22, closed=True, sweep=span, start=a0)
        bm_v, bm_f = lib.clean(v, f, recalc=True)
        m.add((bm_v, bm_f), cls)
        for i in range(3 if not floating else 2):
            a = a0 + span * (i + 0.5) / (3 if not floating else 2)
            for sg in ((-1, 1) if not floating else (-1,)):
                pr = pist[i] if not floating else pist[0]
                if floating and i:
                    continue
                aa = a if not floating else 0
                m.add(lib.cyl(pr + 0.006, 0.010, 36, 0.003), cls, R("Z", aa) @ T(r - depth * 0.52, 0, sg * (w / 2 + 0.056)))
        for sg in (-1, 1):
            m.add(lib.bolt(0.008, 0.008), "steel", R("Z", sg * span * 0.44) @ T(r + 0.010, 0, w / 2 + 0.044))
        m.add(lib.box(0.024, 0.090, 0.004, 0.0015), "steel", T(r + 0.020, 0, 0.0) @ R("Y", 90))
        return m

    def pads(r, w, span, depth):
        m = M()
        for sg in (-1, 1):
            p = [(r - depth + 0.004, 0), (r - 0.004, 0), (r - 0.004, 0.0105), (r - depth + 0.004, 0.0105)]
            v, f = lib.revolve([(a, sg * (w / 2 + 0.0008 + b)) for a, b in p], 14, closed=True, sweep=span * 0.82, start=-span * 0.41)
            m.add(lib.clean(v, f, recalc=True), "iron")
            v, f = lib.revolve([(a, sg * (w / 2 + 0.0113 + b * 0.5)) for a, b in p], 14, closed=True, sweep=span * 0.86, start=-span * 0.43)
            m.add(lib.clean(v, f, recalc=True), "steel_dark")
        return m
    for ax, x, y, zz, r, w, bell, ang, sp, dp, ps, fl in (("front", 0, 0.768, ZF, 0.190, 0.036, 0.098, 180, 74, 0.068, (0.017, 0.019, 0.021), False),
                                                       ("rear", WB, 0.764, ZR, 0.185, 0.028, 0.100, 20, 44, 0.056, (0.023,), True)):
        b = T(x, y, zz) @ AY
        lr(f"brake_disc_{ax}", lambda: M().merge(disc(r, w, bell), b), (x, y, zz))
        c = b @ R("Z", ang)
        lr(f"brake_caliper_{ax}", lambda: M().merge(caliper(r, w, sp, dp, ps, fl, "blue"), c))
        lr(f"brake_pads_{ax}", lambda: M().merge(pads(r, w, sp, dp), c))
    u = M()
    ux, uy, uz = 0.520, -0.430, 0.735
    u.add(lib.box(0.110, 0.120, 0.120, 0.010), "alu", T(ux, uy, uz))
    u.add(lib.cyl(0.044, 0.090, 44, 0.006), "alu_dark", T(ux - 0.095, uy - 0.010, uz + 0.005) @ AX)
    u.add(lib.box(0.120, 0.026, 0.130, 0.006), "plastic", T(ux, uy + 0.074, uz))
    u.add(lib.box(0.130, 0.095, 0.060, 0.016), "white", T(ux - 0.010, uy - 0.006, uz + 0.094))
    u.add(lib.cyl(0.021, 0.018, 28, 0.003), "plastic", T(ux - 0.036, uy - 0.006, uz + 0.131))
    u.add(lib.cyl(0.012, 0.090, 24), "steel", T(ux + 0.095, uy, uz - 0.006) @ AX)
    u.build("brake_unit")
    p = M()
    for q in ([(ux, uy, uz - 0.06), (0.30, -0.50, 0.60), (0.08, -0.60, 0.52), (-0.16, -0.735, 0.40)],
              [(ux + 0.02, uy, uz - 0.06), (0.66, -0.20, 0.62), (0.62, 0.30, 0.62), (0.20, 0.56, 0.58), (0.06, 0.62, 0.50), (-0.16, 0.735, 0.40)],
              [(ux + 0.03, uy + 0.02, uz - 0.06), (0.72, -0.30, 0.40), (0.90, -0.26, 0.165), (2.30, -0.30, 0.165), (2.62, -0.42, 0.34), (3.01, -0.730, 0.42)],
              [(ux + 0.04, uy + 0.04, uz - 0.06), (0.74, -0.26, 0.40), (0.92, -0.24, 0.165), (2.28, -0.27, 0.165), (2.50, 0.00, 0.46), (2.62, 0.42, 0.36), (3.01, 0.730, 0.42)]):
        p.add(lib.tube(q, 0.0032, 10, 10), "steel")
    p.build("brake_lines")


# --------------------------------------------------------- body and structure
def off(F, p, d):
    p = np.asarray(p, float)
    return p - s.grad(F, p) * d


def structure():
    fl = M()
    sec = [(-0.74, 0.185), (-0.30, 0.185), (-0.205, 0.205), (-0.165, 0.300), (-0.135, 0.440), (-0.08, 0.488), (0.08, 0.488), (0.135, 0.440), (0.165, 0.300), (0.205, 0.205), (0.30, 0.185), (0.74, 0.185)]
    q = lib.catmull(sec, 4)
    n = len(q)

    def sheet(xs, prof, t=0.003):
        k = len(prof[0])
        v = np.vstack([np.column_stack([np.full(k, x), p[:, 0], p[:, 1]]) for x, p in zip(xs, prof)])
        f = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(len(xs) - 1) for j in range(k - 1)]
        N = len(v)
        e = [j for j in range(k)] + [i * k + k - 1 for i in range(1, len(xs))] + [(len(xs) - 1) * k + j for j in range(k - 2, -1, -1)] + [i * k for i in range(len(xs) - 2, 0, -1)]
        side = [(e[a], e[(a + 1) % len(e)], e[(a + 1) % len(e)] + N, e[a] + N) for a in range(len(e))]
        return lib.clean(np.vstack([v, v + [0, 0, t]]), f + [tuple(reversed([w + N for w in g])) for g in f] + side, recalc=True)
    xs = np.linspace(0.74, 2.42, 15)
    fl.add(sheet(xs, [q + np.column_stack([np.zeros(n), np.clip((x - 1.9) / 0.5, 0, 1) * 0.02 * np.ones(n)]) for x in xs]), "hss")
    for x in (1.28, 1.86):
        for sg in (-1, 1):
            fl.add(lib.box(0.070, 0.540, 0.050, 0.008), "hss", T(x, sg * 0.470, 0.213))
    for y in np.linspace(0.32, 0.68, 6):
        for sg in (-1, 1):
            fl.add(lib.box(1.0, 0.010, 0.006, 0.002), "hss", T(1.58, sg * y, 0.190))
    yy = np.linspace(-0.55, 0.55, 12)
    bx = np.linspace(2.42, 3.78, 12)
    fl.add(sheet(bx, [np.column_stack([yy * (0.86 if 2.55 < x < 3.2 else 1.0), np.interp(x, [2.42, 2.52, 2.62, 3.20, 3.26, 3.78], [0.24, 0.40, 0.535, 0.545, 0.470, 0.470]) * np.ones(12)]) for x in bx]), "hss")
    fl.build("floor")
    si = M()
    for sg in (-1, 1):
        si.add(lib.sweep([(0.46, sg * 0.775, 0.235), (1.4, sg * 0.775, 0.232), (2.44, sg * 0.775, 0.235)], lib.rrect(0.080, 0.125, 0.018), 6), "hss")
    si.build("sills")
    pl = M()
    for sg in (1, -1):
        f = np.array([1, sg, 1])
        ap = s.top_pts(s.green, [(0.86, 0.700), (1.05, 0.650), (1.22, 0.602), (1.40, 0.555)])
        rr = s.top_pts(s.green, [(1.58, 0.548), (1.90, 0.545), (2.25, 0.535), (2.55, 0.520)])
        cp = s.top_pts(s.green, [(2.80, 0.520), (3.02, 0.525)])
        path = np.vstack([[[0.60, 0.720, 0.62], [0.68, 0.735, 0.83]], off(s.green, np.vstack([ap, rr, cp]), 0.038), [[3.22, 0.560, 0.930]]])
        pl.add(lib.sweep(path * f, lib.rrect(0.064, 0.052, 0.016), 6), "hss")
        pl.add(lib.sweep(np.array([(0.56, 0.745, 0.25), (0.575, 0.735, 0.45), (0.60, 0.725, 0.66)]) * f, lib.rrect(0.090, 0.080, 0.016)), "hss")
        b = off(s.green, s.side_pts(s.green, [(2.045, 0.98), (2.035, 1.15), (2.02, 1.29)]), 0.036)
        pl.add(lib.sweep(np.vstack([[[2.02, 0.765, 0.28], [2.04, 0.762, 0.60], [2.05, 0.755, 0.86]], b]) * f, lib.rrect(0.060, 0.095, 0.016), scale=[1.35, 1.1, 1, .85, .8]), "hss")
    ends = off(s.green, s.top_pts(s.green, np.column_stack([np.full(9, 1.42), np.linspace(-0.52, 0.52, 9)])), 0.034)
    pl.add(lib.sweep(ends, lib.rrect(0.030, 0.070, 0.008), 3), "hss")
    ends = off(s.green, s.top_pts(s.green, np.column_stack([np.full(9, 2.58), np.linspace(-0.49, 0.49, 9)])), 0.034)
    pl.add(lib.sweep(ends, lib.rrect(0.030, 0.070, 0.008), 3), "hss")
    pl.build("pillar_frame")
    bh = M()
    o = lib.round_poly([(-0.735, 0.24), (0.735, 0.24), (0.735, 0.80), (0.60, 0.895), (-0.60, 0.895), (-0.735, 0.80)], 0.04)
    tu = lib.round_poly([(-0.185, 0.245), (0.185, 0.245), (0.150, 0.500), (-0.150, 0.500)], 0.03)
    v, f = lib.extrude(o, 0.004, 0.001, 1, [tu])
    bh.add((np.column_stack([v[:, 2] + 0.735, v[:, 0], v[:, 1]]), f), "hss")
    bh.add(lib.box(0.090, 1.42, 0.060, 0.012), "hss", T(0.700, 0, 0.880))
    bh.add(lib.cyl(0.026, 1.40, 32), "hss", T(0.93, 0, 0.760) @ AY)
    bh.build("bulkhead")
    fr = M()
    for sg in (-1, 1):
        fr.add(lib.sweep([(-0.560, sg * 0.480, 0.480), (-0.20, sg * 0.475, 0.480), (0.20, sg * 0.480, 0.480), (0.50, sg * 0.510, 0.440), (0.72, sg * 0.560, 0.260)], lib.rrect(0.110, 0.066, 0.014)), "hss")
        fr.add(lib.sweep([(-0.46, sg * 0.700, 0.680), (0.05, sg * 0.725, 0.780), (0.40, sg * 0.740, 0.800), (0.62, sg * 0.745, 0.800)], lib.rrect(0.050, 0.044, 0.010)), "hss")
        d = lib.revolve([(0.060, 0.030), (0.092, 0.024), (0.112, -0.010), (0.128, -0.30), (0.124, -0.30), (0.108, -0.012), (0.089, 0.018), (0.060, 0.024)], 48, closed=True)
        fr.add(d, "alu", T(0.040, sg * 0.590, 0.800))
        for k in range(3):
            fr.add(lib.bolt(0.008, 0.010), "steel", T(0.040, sg * 0.590, 0.826) @ R("Z", 120 * k) @ T(0.074, 0, 0))
        fr.add(lib.revolve([(0.395, -0.09), (0.395, 0.16), (0.399, 0.16), (0.399, -0.09)], 30, closed=True, sweep=176, start=2), "hss", T(WB, sg * 0.62, s.WHEEL_Z) @ (R("X", 90) if sg < 0 else S(1, -1, 1) @ R("X", 90)))
        fr.add(lib.sweep([(2.44, sg * 0.700, 0.250), (2.56, sg * 0.520, 0.400), (2.85, sg * 0.490, 0.560), (3.30, sg * 0.500, 0.460), (3.68, sg * 0.500, 0.460)], lib.rrect(0.085, 0.060, 0.014)), "hss")
    fr.build("body_rails")
    cf = M()
    y = np.linspace(-0.62, 0.62, 13)
    p = np.column_stack([-0.700 + 0.17 * (np.abs(y) / 0.62) ** 2.4, y, np.full(13, 0.500)])
    cf.add(lib.sweep(p, lib.rrect(0.040, 0.100, 0.012), 3), "alu")
    for sg in (-1, 1):
        cf.add(lib.sweep([(-0.668, sg * 0.480, 0.490), (-0.565, sg * 0.480, 0.484)], lib.rrect(0.090, 0.066, 0.010), 0), "alu")
    cf.build("crash_front")
    cr = M()
    p = np.column_stack([3.790 - 0.13 * (np.abs(y) / 0.62) ** 2.4, y, np.full(13, 0.500)])
    cr.add(lib.sweep(p, lib.rrect(0.036, 0.095, 0.012), 3), "alu")
    for sg in (-1, 1):
        cr.add(lib.sweep([(3.680, sg * 0.500, 0.480), (3.752, sg * 0.500, 0.490)], lib.rrect(0.085, 0.060, 0.010), 0), "alu")
    cr.build("crash_rear")
    b = M()
    zt = 0.838
    for sg in (-1, 1):
        b.add(lib.tube([(0.040, sg * 0.590, zt), (0.33, sg * 0.40, zt + 0.018), (0.640, sg * 0.165, zt + 0.020)], 0.0150, 24), "alu")
        b.add(lib.tube([(0.010, sg * 0.580, zt), (-0.26, sg * 0.500, zt - 0.050), (-0.530, sg * 0.360, zt - 0.115)], 0.0135, 24), "alu")
        b.add(lib.ring(0.092, 0.050, 0.008, 48), "alu", T(0.040, sg * 0.590, zt - 0.004))
        b.add(lib.tube([(0.215, sg * 0.375, 0.215), (0.40, sg * 0.56, 0.30), (0.56, sg * 0.700, 0.360)], 0.013, 20), "alu")
    b.build("strut_braces")
    db = M()
    for sg in (-1, 1):
        for a, c in (((0.68, 0.790, 0.62), (1.90, 0.795, 0.44)), ((0.70, 0.785, 0.82), (1.95, 0.780, 0.84))):
            q = np.array([a, c]) * [1, sg, 1]
            db.add(lib.tube(q, 0.0165, 24, 0), "hss")
        db.add(lib.box(0.42, 0.014, 0.30, 0.006), "plastic", T(1.40, sg * 0.770, 0.56))
        db.add(lib.cyl(0.075, 0.034, 40, 0.008), "plastic", T(0.86, sg * 0.768, 0.44) @ AY)
    db.build("door_beams")
    ta = M()
    ta.add(lib.box(0.30, 0.44, 0.200, 0.040, 3), "plastic", T(2.360, 0.370, 0.310))
    ta.add(lib.box(0.30, 0.44, 0.200, 0.040, 3), "plastic", T(2.360, -0.370, 0.310))
    ta.add(lib.box(0.22, 0.42, 0.050, 0.018, 3), "plastic", T(2.360, 0, 0.392))
    ta.add(lib.tube([(2.40, 0.55, 0.38), (2.55, 0.66, 0.56), (2.80, 0.76, 0.76), (2.95, 0.80, 0.80)], 0.021, 20), "plastic")
    ta.add(lib.cyl(0.060, 0.012, 40, 0.002), "plastic", T(2.36, 0.36, 0.414))
    ta.build("fuel_tank")
    fu = M()
    fu.add(lib.tube([(2.30, -0.30, 0.170), (2.0, -0.34, 0.160), (1.0, -0.34, 0.160), (0.78, -0.38, 0.30), (0.66, -0.30, 0.60), (0.46, -0.22, 0.66), (en.XR - 0.03, -0.165, en.DECK + 0.09)], 0.0045, 12, 10), "steel")
    fu.build("fuel_line")
    # aerodynamics
    u = M()
    for sg in (-1, 1):
        u.add(lib.extrude(lib.round_poly([(0.66, 0.17 * sg), (2.40, 0.17 * sg), (2.40, 0.70 * sg), (0.66, 0.70 * sg)], 0.03), 0.004, 0.001), "plastic", T(0, 0, 0.145))
        for i in range(4):
            u.add(lib.box(1.60, 0.008, 0.006, 0.002), "plastic", T(1.53, sg * (0.26 + 0.12 * i), 0.141))
    u.add(lib.extrude(lib.round_poly([(-0.72, -0.62), (-0.26, -0.72), (-0.26, 0.72), (-0.72, 0.62)], 0.06), 0.004, 0.001), "plastic", T(0, 0, 0.133))
    u.build("underbody")
    bd = M()
    for sg in (-1, 1):
        bd.add(lib.sweep([(-0.640, sg * 0.660, 0.420), (-0.50, sg * 0.640, 0.340), (-0.330, sg * 0.660, 0.270), (-0.235, sg * 0.690, 0.280)], lib.rrect(0.060, 0.110, 0.016)), "plastic")
    bd.build("brake_ducts")


# --------------------------------------------------------------- electronics
def electronics():
    b = M()
    b.add(lib.box(0.175, 0.278, 0.190, 0.008), "plastic", T(3.420, 0.400, 0.570))
    b.add(lib.box(0.178, 0.281, 0.026, 0.004), "plastic", T(3.420, 0.400, 0.655))
    for y, c in ((0.300, "red"), (0.500, "steel_dark")):
        b.add(lib.cyl(0.010, 0.022, 20), c, T(3.375, y, 0.678))
    b.build("battery")

    def box(name, at, sz, conn=2):
        m = M().add(lib.box(*sz, 0.004), "alu_dark", at)
        for i in range(8):
            m.add(lib.box(0.003, sz[1] * 0.86, 0.006, 0.0008), "alu_dark", at @ T(-sz[0] * 0.38 + sz[0] * 0.76 * i / 7, 0, sz[2] / 2 + 0.002))
        for i in range(conn):
            m.add(lib.box(0.030, 0.050, 0.020, 0.003), "plastic", at @ T(sz[0] / 2 + 0.010, (i - (conn - 1) / 2) * 0.066, 0))
        return m.build(name)
    box("ecu_engine", T(0.560, 0.480, 0.760), (0.150, 0.190, 0.036), 3)
    box("ecu_gateway", T(0.900, 0.420, 0.560) @ R("Y", 60), (0.120, 0.160, 0.032), 2)
    box("ecu_airbag", T(1.250, 0.0, 0.510), (0.110, 0.090, 0.034), 1)
    box("ecu_damper", T(3.300, -0.440, 0.520), (0.130, 0.130, 0.030), 2)
    c = M()
    p = off(s.green, s.top_pts(s.green, [(1.235, 0.0)]), 0.030)[0]
    c.add(lib.box(0.090, 0.110, 0.034, 0.010), "plastic", T(*p) @ R("Y", 28))
    for dy in (-0.030, 0.0, 0.030):
        c.add(lib.cyl(0.009, 0.020, 24, 0.002), "screen", T(p[0] - 0.046, dy, p[2] - 0.018) @ AX)
    c.build("camera_front")
    r = M()
    r.add(lib.box(0.030, 0.100, 0.080, 0.008), "plastic", T(-0.745, 0.0, 0.545))
    r.add(lib.box(0.006, 0.088, 0.068, 0.004), "screen", T(-0.762, 0.0, 0.545))
    for sg in (-1, 1):
        r.add(lib.box(0.030, 0.090, 0.075, 0.008), "plastic", T(3.655, sg * 0.700, 0.560) @ R("Z", sg * 40))
    r.build("radar_sensors")
    u = M()
    for q in ((0.62, 0.545), (0.24, 0.535)):
        for sg in (-1, 1):
            a = s.end_pts(s.lower, [(sg * q[0], q[1])], -1)
            n = s.grad(s.lower, a)[0]
            u.add(lib.cyl(0.0105, 0.030, 24, 0.001), "plastic", lib.align(a[0] - n * 0.028, a[0] + n) @ T(0, 0, 0.014))
            a = s.end_pts(s.lower, [(sg * q[0], 0.520)], 1)
            n = s.grad(s.lower, a)[0]
            u.add(lib.cyl(0.0105, 0.030, 24, 0.001), "plastic", lib.align(a[0] - n * 0.028, a[0] + n) @ T(0, 0, 0.014))
    u.build("ultrasonic_sensors")
    w = M()
    for x, y, z in ((0.05, 0.700, ZF + 0.045), (WB + 0.05, 0.700, ZR + 0.045)):
        for sg in (-1, 1):
            w.add(lib.cyl(0.008, 0.034, 20, 0.002), "plastic", T(x, sg * y, z) @ AY)
            w.add(lib.tube([(x, sg * y, z), (x + 0.04, sg * (y - 0.06), z + 0.06), (x + 0.06, sg * (y - 0.12), z + 0.16)], 0.003, 10), "rubber")
    w.build("wheel_speed_sensors")
    h = M()
    for p, rr in (([(0.560, 0.390, 0.745), (0.70, 0.40, 0.70), (0.90, 0.44, 0.60), (1.05, 0.66, 0.35), (1.60, 0.69, 0.215), (2.35, 0.68, 0.235), (2.62, 0.52, 0.48), (3.10, 0.46, 0.500), (3.34, 0.40, 0.520)], 0.0095),
                  ([(0.560, 0.390, 0.745), (0.66, 0.10, 0.800), (0.62, -0.30, 0.790), (0.52, -0.36, 0.740)], 0.007),
                  ([(0.90, 0.42, 0.60), (0.92, 0.10, 0.690), (0.95, -0.30, 0.740)], 0.007),
                  ([(0.90, 0.42, 0.60), (1.05, 0.20, 0.520), (1.22, 0.03, 0.505)], 0.006),
                  ([(0.560, 0.390, 0.745), (0.30, 0.46, 0.800), (-0.10, 0.45, 0.700), (-0.50, 0.40, 0.660), (-0.72, 0.10, 0.590)], 0.007),
                  ([(3.34, 0.40, 0.520), (3.44, 0.0, 0.500), (3.32, -0.38, 0.515)], 0.006)):
        h.add(lib.tube(p, rr, 12, 10), "orange")
    h.build("wiring_harness")


# --------------------------------------------------------------------- cabin
def cushion(sx, sy, sz, r=0.045, puff=0.010):
    v, f = lib.box(sx, sy, sz, r, 5)
    k = np.clip(1 - (2 * v[:, 0] / sx) ** 4, 0, 1) * np.clip(1 - (2 * v[:, 1] / sy) ** 4, 0, 1)
    v = v.copy()
    v[:, 2] += np.sign(v[:, 2]) * puff * k
    return v, f


def seat():
    """Sport seat at its own origin: hip point above the floor, facing -X."""
    m = M()
    m.add(cushion(0.50, 0.34, 0.11), "leather", T(-0.10, 0, 0.0) @ R("Y", 9))
    for i in range(4):
        m.add(lib.box(0.010, 0.30, 0.010, 0.004), "leather2", T(-0.27 + 0.105 * i, 0, 0.0625 + 0.017 * (3 - i) - 0.004) @ R("Y", 9))
    for sg in (-1, 1):
        m.add(lib.sweep([(0.12, sg * 0.205, 0.045), (-0.08, sg * 0.215, 0.080), (-0.28, sg * 0.200, 0.075), (-0.345, sg * 0.17, 0.045)], lib.rrect(0.080, 0.120, 0.036, 6), scale=[1, 1.05, 1, .7]), "leather")
    bk = T(0.175, 0, 0.0) @ R("Y", 19)
    m.add(cushion(0.10, 0.36, 0.62), "leather", bk @ T(0, 0, 0.34))
    for i in range(6):
        m.add(lib.box(0.012, 0.27, 0.010, 0.004), "leather2", bk @ T(-0.052, 0, 0.16 + 0.065 * i))
    for sg in (-1, 1):
        m.add(lib.sweep([(-0.015, sg * 0.205, 0.075), (-0.060, sg * 0.235, 0.24), (-0.055, sg * 0.235, 0.40), (0.0, sg * 0.200, 0.560), (0.01, sg * 0.150, 0.640)], lib.rrect(0.125, 0.080, 0.036, 6), scale=[.9, 1.1, 1.1, .85, .6]), "leather", bk)
    m.add(cushion(0.095, 0.255, 0.215, 0.040, 0.006), "leather", bk @ T(-0.008, 0, 0.735))
    m.add(lib.box(0.020, 0.40, 0.56, 0.008), "carbon", bk @ T(0.062, 0, 0.34))
    for sg in (-1, 1):
        m.add(lib.box(0.52, 0.030, 0.026, 0.005), "steel_dark", T(-0.06, sg * 0.195, -0.100))
        m.add(lib.box(0.40, 0.022, 0.050, 0.008), "plastic", T(-0.06, sg * 0.262, -0.025))
    return m


def cabin():
    st = seat()
    for y, n in ((-0.370, "l"), (0.370, "r")):
        M().merge(st, T(1.700, y, 0.385)).build("seat_front_" + n, angle=50)
    r = M()
    for sg in (-1, 1):
        r.add(cushion(0.46, 0.50, 0.12, 0.05), "leather", T(2.300, sg * 0.300, 0.470) @ R("Y", 13))
        r.add(cushion(0.11, 0.50, 0.52, 0.05), "leather", T(2.605, sg * 0.300, 0.720) @ R("Y", 27))
        r.add(cushion(0.08, 0.24, 0.13, 0.035), "leather", T(2.745, sg * 0.300, 1.010) @ R("Y", 22))
        for i in range(4):
            r.add(lib.box(0.008, 0.40, 0.010, 0.003), "leather2", T(2.492 + 0.045 * i, sg * 0.300, 0.600 + 0.085 * i) @ R("Y", 27))
    r.add(lib.box(0.40, 0.09, 0.080, 0.020), "plastic", T(2.300, 0, 0.500) @ R("Y", 13))
    r.build("seat_rear", angle=50)
    d = M()
    # lofted dashboard
    rows = [[(0.820, 0.930), (0.900, 0.962), (1.010, 0.955), (1.080, 0.915), (1.090, 0.880), (1.050, 0.845), (1.060, 0.770), (1.040, 0.690), (0.960, 0.640), (0.840, 0.660)]]
    y = np.linspace(-0.700, 0.700, 29)
    prof = lib.catmull(rows[0], 5, closed=True)
    v = []
    for a in y:
        k = np.exp(-((a + 0.37) / 0.16) ** 4) * 0.020
        p = prof.copy()
        p[:, 1] += k * np.clip((p[:, 1] - 0.88) / 0.06, 0, 1)
        p[:, 0] += 0.075 * (abs(a) / 0.70) ** 3 * -1
        v.append(np.column_stack([p[:, 0], np.full(len(p), a), p[:, 1]]))
    n = len(prof)
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(28) for j in range(n)]
    f += [tuple(range(n)), tuple(28 * n + j for j in range(n))]
    d.add(lib.clean(np.vstack(v), f, recalc=True), "leather")
    d.add(lib.box(0.012, 0.62, 0.034, 0.005), "carbon", T(1.052, 0.360, 0.815))
    for a in (-0.60, 0.10, -0.10, 0.60):
        d.add(lib.box(0.016, 0.130, 0.036, 0.006), "plastic", T(1.066 if abs(a) < 0.3 else 1.030, a, 0.862))
        for k in range(3):
            d.add(lib.box(0.010, 0.120, 0.003, 0.001), "alu_dark", T(1.074 if abs(a) < 0.3 else 1.038, a, 0.851 + 0.010 * k))
    d.build("dashboard", angle=50)
    sc = M()
    sc.add(lib.box(0.016, 0.310, 0.120, 0.006), "screen", T(1.062, -0.370, 0.925) @ R("Y", -14))
    sc.build("instrument_display", mat="screen")
    sc = M()
    sc.add(lib.box(0.014, 0.262, 0.108, 0.006), "screen", T(1.070, 0.010, 0.955) @ R("Y", -10) @ R("Z", 6))
    sc.build("control_display", mat="screen")
    c = M()
    c.add(lib.sweep([(1.02, 0, 0.640), (1.16, 0, 0.575), (1.36, 0, 0.545), (1.62, 0, 0.545), (1.96, 0, 0.560)], lib.rrect(0.240, 0.130, 0.030, 6)), "leather")
    c.add(lib.box(0.300, 0.190, 0.070, 0.026, 4), "leather2", T(1.790, 0, 0.645))
    c.add(lib.box(0.340, 0.180, 0.006, 0.002), "carbon", T(1.420, 0, 0.6120))
    c.add(lib.cyl(0.026, 0.020, 40, 0.003), "alu_dark", T(1.500, 0.045, 0.624))
    c.build("centre_console", angle=50)
    g = M()
    g.add(lib.sweep([(1.390, -0.030, 0.612), (1.392, -0.030, 0.665), (1.402, -0.030, 0.715)], lib.rrect(0.034, 0.048, 0.014, 6), scale=[.6, .8, 1.05]), "leather")
    g.add(lib.box(0.030, 0.026, 0.006, 0.002), "alu", T(1.405, -0.030, 0.741) @ R("Y", 12))
    g.build("gear_selector")
    k = M()
    for i in range(4):
        k.add(lib.box(0.022, 0.026, 0.008, 0.002), "plastic", T(1.460 + 0.028 * i, -0.040, 0.619))
    k.add(lib.cyl(0.017, 0.010, 32, 0.002), "red", T(1.330, -0.030, 0.620))
    k.build("drive_mode_controls")
    w = M()
    fr = T(1.205, -0.370, 0.815) @ R("Y", 90 - 24)   # local +Z towards the driver
    a = np.linspace(0, 2 * np.pi, 49)[:-1]
    ring = np.column_stack([0.183 * np.cos(a) - 0.004, 0.186 * np.sin(a), np.zeros(48)])
    ring[:, 0] = np.where(ring[:, 0] > 0.158, 0.158 + (ring[:, 0] - 0.158) * 0.35, ring[:, 0])
    w.add(lib.tube(ring, 0.0165, 18, 0, closed=True), "leather", fr)
    w.add(lib.box(0.125, 0.150, 0.050, 0.024, 4), "leather", fr @ T(0.010, 0, -0.012))
    for sg in (-1, 1):
        w.add(lib.sweep([(0.0, sg * 0.060, -0.012), (0.004, sg * 0.120, -0.010), (-0.004, sg * 0.176, -0.002)], lib.rrect(0.056, 0.018, 0.007)), "alu_dark", fr)
        w.add(lib.box(0.040, 0.050, 0.008, 0.003), "plastic", fr @ T(0.002, sg * 0.105, 0.006))
        w.add(lib.cyl(0.011, 0.008, 24, 0.002), "red", fr @ T(-0.030, sg * 0.082, 0.010))
        w.add(lib.box(0.105, 0.042, 0.004, 0.0015), "carbon", fr @ T(-0.020, sg * 0.135, -0.040))
    w.add(lib.sweep([(0.050, 0, -0.012), (0.110, 0, -0.010), (0.156, 0, -0.002)], lib.rrect(0.050, 0.016, 0.006)), "alu_dark", fr)
    o = np.array(fr)[:3, 3]
    w.build("steering_wheel", tuple(o), angle=50)
    p = M()
    for y, h in ((-0.415, 0.090), (-0.290, 0.130)):
        p.add(lib.box(0.010, 0.060 if h < 0.1 else 0.046, h, 0.003), "alu", T(0.880, y, 0.335) @ R("Y", 28))
        p.add(lib.tube([(0.860, y, 0.36), (0.820, y, 0.50), (0.800, y, 0.600)], 0.008, 14), "steel_dark")
    p.build("pedals")
    b = M()
    for sg in (-1, 1):
        o1 = off(s.green, s.side_pts(s.green, [(2.06, 1.16)]), 0.085)[0] * [1, sg, 1]
        q = [o1, [1.92, sg * 0.46, 0.99], [1.76, sg * 0.37, 0.80], [1.66, sg * 0.28, 0.60], [1.68, sg * 0.165, 0.440]]
        b.add(lib.sweep(q, lib.rrect(0.0022, 0.046, 0.001, 2), 8), "red")
        b.add(lib.box(0.030, 0.026, 0.060, 0.006), "plastic", T(1.68, sg * 0.160, 0.420))
        b.add(lib.box(0.070, 0.050, 0.120, 0.010), "plastic", T(2.06, sg * 0.715, 0.500))
    b.build("seat_belts")
    ai = M()
    ai.add(cushion(0.10, 0.12, 0.034, 0.014, 0.004), "white", fr @ T(0.008, 0, -0.010))
    ai.add(cushion(0.130, 0.300, 0.060, 0.02), "white", T(0.930, 0.370, 0.905))
    for sg in (-1, 1):
        ai.add(cushion(0.060, 0.050, 0.300, 0.020, 0.004), "white", T(1.870, sg * 0.620, 0.720) @ R("Y", 19))
        q = off(s.green, s.top_pts(s.green, np.column_stack([np.linspace(1.35, 2.75, 12), np.linspace(0.530, 0.510, 12)])), 0.075) * [1, sg, 1]
        ai.add(lib.tube(q, 0.015, 16, 3), "white")
    ai.build("airbags", angle=50)
    dc = M()
    for sg in (-1, 1):
        xs = np.linspace(0.70, 1.94, 12)
        sec = lib.catmull([(0.715, 0.300), (0.700, 0.42), (0.690, 0.54), (0.655, 0.590), (0.665, 0.640), (0.705, 0.70), (0.725, 0.80), (0.735, 0.905), (0.760, 0.905), (0.765, 0.60), (0.760, 0.300)], 4, closed=True)
        n = len(sec)
        v = np.vstack([np.column_stack([np.full(n, x), sg * (sec[:, 0] + 0.012 * ((x - 1.3) / 0.6) ** 2), sec[:, 1]]) for x in xs])
        f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(11) for j in range(n)] + [tuple(range(n)), tuple(11 * n + j for j in range(n))]
        dc.add(lib.clean(v, f, recalc=True), "leather")
        dc.add(lib.box(0.62, 0.010, 0.030, 0.004), "carbon", T(1.25, sg * 0.700, 0.715))
        dc.add(lib.cyl(0.075, 0.008, 40, 0.002), "plastic", T(0.88, sg * 0.694, 0.440) @ AY)
    dc.build("door_cards", angle=50)
    hl = M()
    u = np.linspace(-0.500, 0.500, 13)
    v = np.vstack([off(s.green, s.top_pts(s.green, np.column_stack([np.full(13, x), u])), 0.055) for x in np.linspace(1.42, 2.58, 12)])
    f = [(i * 13 + j, i * 13 + j + 1, (i + 1) * 13 + j + 1, (i + 1) * 13 + j) for i in range(11) for j in range(12)]
    N = len(v)
    e = list(range(13)) + [i * 13 + 12 for i in range(1, 12)] + [11 * 13 + j for j in range(11, -1, -1)] + [i * 13 for i in range(10, 0, -1)]
    side = [(e[a], e[(a + 1) % len(e)], e[(a + 1) % len(e)] + N, e[a] + N) for a in range(len(e))]
    hl.add(lib.clean(np.vstack([v, v - [0, 0, 0.006]]), f + [tuple(reversed([w + N for w in g])) for g in f] + side, recalc=True), "leather")
    hl.build("headliner", angle=50)


# --------------------------------------------------------------------- flows
def flows():
    """Centre lines for moving flows, in viewer axes (x rear, y up, z = -right)."""
    t0, t1 = en.TURBO
    z, dk = en.CZ, en.DECK
    ic = np.array([en.XF - 0.135, -0.030, dk + 0.075])
    pl = np.array([0, -0.205, dk + 0.035])
    F = []

    def add(kind, pts, r=0.016, cyl=None):
        q = lib.catmull(np.array(pts, float), 6)
        F.append({"kind": kind, "r": r, "cyl": cyl, "pts": [[round(float(a), 4), round(float(c), 4), round(float(-b), 4)] for a, b, c in q]})
    for i, t in enumerate((t0, t1)):
        c = t + [-0.112, 0, 0]
        add("intake", [(-0.86, 0.36, 0.60), (-0.62, 0.40, 0.68), (-0.36, 0.40, 0.690), (-0.22, 0.36 + 0.05 * i, 0.68), c + [-0.05, 0.03 + 0.03 * i, 0.03], c, t + [-0.062, 0, 0]], 0.020)
        o = t + [-0.064, 0.060, 0.076]
        mid = [o + [-0.004, -0.002, 0.040], [ic[0] + 0.075, ic[1] + 0.235, ic[2] + 0.004]] if i == 0 else [o + [-0.010, 0.012, 0.045], [0.10, 0.310, ic[2] + 0.030], [-0.08, 0.300, ic[2] + 0.026]]
        add("charge_hot", [t + [-0.062, 0.030, 0.01], o, *mid, ic + [0, 0.20, 0], ic + [0, 0.05, 0]], 0.017)
        for x in en.CX[3 * i:3 * i + 3]:
            k = en.CX.index(x) + 1
            col = np.array([t[0] + 0.052, t[1] - 0.085, t[2] - 0.080])
            add("exhaust", [(x, 0.022, dk + 0.012), (x, 0.060, dk + 0.045), (x, 0.0975, dk + 0.052), (x, 0.150, dk + 0.02), ((x + col[0]) / 2, col[1] + 0.02, col[2] + 0.06), col, t + [0.052, -0.03, -0.04]], 0.013, k)
        cc = t + ([0.152, 0.086, -0.19] if i == 0 else [0.166, 0.030, -0.19])
        out = [(0.62, 0.115, 0.165), (0.86, 0.075, 0.175), (1.20, 0.075, 0.178)] if i == 0 else [(0.70, 0.0, 0.172), (0.86, -0.075, 0.175), (1.20, -0.075, 0.178)]
        sg = 1 if i == 0 else -1
        add("exhaust", [t + [0.055, 0, 0], t + [0.100, 0, 0], (t + cc) / 2 + [0.05, 0.02, 0.05], cc, cc - [0, 0.0, 0.08], *out, (2.20, sg * 0.062, 0.190), (2.72, sg * 0.170, 0.205), (3.02, sg * 0.180, 0.222), (3.30, sg * 0.20, 0.33), (3.50, sg * 0.42, 0.345), (3.95, sg * 0.52, 0.345)], 0.022)
    add("charge", [ic + [0, -0.05, 0], ic + [0, -0.19, 0], (en.XF - 0.14, -0.217, pl[2] + 0.018), (en.CX[0] - 0.05, -0.205, pl[2]), (en.CX[5], -0.205, pl[2])], 0.022)
    for i, x in enumerate(en.CX):
        add("charge", [(x, -0.205, pl[2]), (x, -0.160, dk + 0.075), (x, -0.100, dk + 0.054), (x, -0.055, dk + 0.036), (x, -0.024, dk + 0.012)], 0.013, i + 1)
    ry, rz = -0.137, dk + 0.060
    add("fuel", [(2.36, -0.30, 0.30), (2.0, -0.34, 0.160), (1.0, -0.34, 0.160), (0.78, -0.38, 0.30), (0.66, -0.30, 0.60), (0.46, -0.22, 0.66), (en.XR - 0.05, -0.130, dk + 0.12)], 0.006)
    add("fuel", [(en.XR - 0.05, -0.130, dk + 0.12), (en.CX[5] + 0.02, ry, rz), (en.CX[0], ry, rz)], 0.007)
    for i, x in enumerate(en.CX):
        add("fuel", [(x, ry, rz), (x, -0.085, dk + 0.030), (x, -0.036, dk + 0.004)], 0.004, i + 1)
    add("oil", [(0.34, 0.018, 0.185), (0.27, 0.01, 0.200), (0.215, 0, 0.232), (0.10, -0.06, 0.25), (-0.05, -0.13, z + 0.06), (-0.05, -0.172, z + 0.165), (-0.05, -0.10, z + 0.08), (0.12, -0.055, z + 0.055), (en.CX[5], -0.055, z + 0.055)], 0.008)
    for x in en.CX[::2]:
        add("oil", [(x + 0.045, -0.055, z + 0.055), (x + 0.045, 0, z), (x + 0.045, 0.03, z - 0.04), (x + 0.045, 0.03, 0.19)], 0.005)
    add("oil", [(en.CX[5] + 0.045, -0.055, z + 0.055), (en.CX[5] + 0.045, -0.07, dk), (en.CX[5] + 0.045, -0.06, dk + 0.10), (en.CX[0], -0.06, dk + 0.115)], 0.006)
    for t in (t0, t1):
        add("oil", [(t[0], 0.06, z + 0.06), (t[0], 0.17, z + 0.20), t + [0, 0, 0.03], t + [0, 0, -0.03], (t[0], 0.12, z - 0.02), (t[0], 0.05, 0.20)], 0.005)
    add("coolant", [(-0.590, -0.315, 0.300), (-0.50, -0.345, 0.29), (-0.36, -0.20, 0.32), (-0.27, -0.10, 0.42), (en.XF - 0.02, -0.050, z + 0.12), (en.CX[0], -0.066, dk - 0.08), (en.CX[5], -0.066, dk - 0.08), (en.CX[5] + 0.04, 0.0, dk + 0.02),
                    (en.CX[5], 0.066, dk + 0.03), (en.CX[0], 0.066, dk + 0.03), (en.XF, 0.0, z + 0.165), (-0.22, 0.05, 0.60), (-0.36, 0.22, 0.60), (-0.52, 0.345, 0.62), (-0.590, 0.315, 0.600), (-0.590, 0, 0.45), (-0.590, -0.315, 0.300)], 0.014)
    a = (ic[0] + 0.030, -0.080, dk + 0.148)
    add("coolant_lt", [(-0.655, 0.315, 0.60), (-0.60, 0.352, 0.655), (-0.45, 0.20, 0.725), (a[0] - 0.02, a[1] + 0.09, a[2] + 0.035), (a[0], a[1] + 0.07, a[2]), ic, (a[0], a[1], a[2]), (a[0] - 0.03, a[1] - 0.02, a[2] + 0.035), (-0.38, -0.22, 0.70),
                       (-0.46, -0.335, 0.52), (-0.60, -0.375, 0.34), (-0.655, -0.315, 0.32), (-0.655, 0, 0.45), (-0.655, 0.315, 0.60)], 0.010)
    for y, h in ((0, 0.05), (0.25, 0.04), (-0.25, 0.04), (0.50, 0.02), (-0.50, 0.02)):
        q = [(-1.55, y, 0.80)]
        for x in (-0.80 if abs(y) < 0.4 else -0.62, -0.4, 0.0, 0.5, 0.9, 1.3, 1.7, 2.1, 2.5, 2.9, 3.3, 3.7):
            q.append((x, y, s.top_pts(s.body, [(x, y)])[0][2] + h))
        add("aero", q + [(4.5, y * 0.9, 0.98)], 0.007)
    for y in (0.18, -0.18, 0.46, -0.46):
        add("aero", [(-1.55, y, 0.12), (-0.85, y, 0.10), (0.5, y, 0.085), (2.4, y, 0.085), (3.2, y, 0.12), (3.8, y, 0.24), (4.5, y, 0.36)], 0.007)
    for sg in (-1, 1):
        add("aero", [(-1.5, sg * 0.74, 0.42), (-0.70, sg * 0.755, 0.42), (-0.42, sg * 0.90, 0.40), (0.0, sg * 0.985, 0.42), (0.6, sg * 0.965, 0.45), (1.8, sg * 0.955, 0.50), (2.86, sg * 0.99, 0.55), (3.6, sg * 0.90, 0.60), (4.5, sg * 0.72, 0.62)], 0.007)
    return F


SYSTEMS = {"cooling": cooling, "exhaust": exhaust, "drivetrain": drivetrain, "suspension": suspension, "brakes": brakes, "structure": structure, "electronics": electronics, "cabin": cabin}

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    lib.reset()
    if a[0] == "preview":
        for k in a[2].split(","):
            SYSTEMS[k]()
        t = sum(len(p.vertices) - 2 for me in bpy.data.meshes for p in me.polygons)
        print("VEHICLE", len(bpy.data.objects), "objects", t, "triangles")
        import preview
        preview.stage()
        V = {"q": ((-3.0, -3.4, 2.2), (1.45, 0, 0.4), 38), "r": ((5.4, 2.6, 1.6), (2.0, 0, 0.35), 42), "f": ((-1.6, -1.7, 1.0), (0.05, -0.1, 0.42), 45), "c": ((3.0, -1.6, 2.4), (1.4, 0, 0.6), 38)}
        preview.shoot(a[1], a[3].split(","), V)
