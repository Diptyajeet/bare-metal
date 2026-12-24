"""Straight-six teaching model. Bore and stroke are published values; every other
dimension is a teaching value and is labelled that way in the interface."""
import json
import math
import sys
from pathlib import Path
import bpy
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
import lib
from lib import M, R, S, T

G = json.loads((Path(__file__).parents[3] / "packages/engine-sim/src/geometry.json").read_text())
BORE, STROKE, ROD = G["bore"], G["stroke"], G["rod"]
CR = STROKE / 2
CX = [G["cyl1X"] + G["pitch"] * i for i in range(6)]
CZ = G["crankZ"]
DECK = CZ + G["deck"]
PHASE = G["phase"]
VA = math.radians(G["valveAngle"])
VY = G["valveY"]
VX = G["valveX"]
ROOF = G["roof"]
CAM_D = G["camDistance"]
XF, XR = CX[0] - 0.062, CX[5] + 0.062


def lift(d, dur, top):
    d = (d + 360) % 720 - 360
    return top * math.cos(math.pi * d / dur) ** 2 if abs(d) < dur / 2 else 0.0


def shared(name, m, places, angle=32):
    """One mesh, many placements: name.0, name.1 ..."""
    ob = m.build(name + ".0", (0, 0, 0), angle)
    ob.matrix_world = places[0]
    for i, p in enumerate(places[1:], 1):
        o = bpy.data.objects.new(f"{name}.{i}", ob.data)
        bpy.context.scene.collection.objects.link(o)
        o.matrix_world = p


def valve_frame(i, side, k):
    """Local +Z runs up the valve stem; origin at the centre of the closed head face."""
    sg = -1 if side == "in" else 1
    y = sg * VY
    z = DECK + ROOF - VY * math.tan(VA)
    return T(CX[i] + (k * 2 - 1) * VX, y, z) @ R("X", -sg * G["valveAngle"])


def cam_centre(side):
    sg = -1 if side == "in" else 1
    y = sg * (VY + CAM_D * math.sin(VA))
    return y, DECK + ROOF - VY * math.tan(VA) + CAM_D * math.cos(VA)


# --------------------------------------------------------------- rotating parts
def crank():
    m = M()
    main_r, pin_r = 0.0325, 0.027
    ax = R("Y", 90)
    for i in range(7):
        x = XF + 0.0165 + i * G["pitch"] if i else CX[0] - G["pitch"] / 2
        x = CX[0] - G["pitch"] / 2 + i * G["pitch"]
        m.add(lib.cyl(main_r, 0.026, 48, 0.002), "steel", T(x, 0, 0) @ ax)
    for i in range(6):
        a = math.radians(PHASE[i])
        c, n = np.array([math.sin(a), math.cos(a)]), np.array([math.cos(a), -math.sin(a)])
        m.add(lib.cyl(pin_r, 0.034, 40, 0.0015), "steel", T(CX[i], CR * c[0], CR * c[1]) @ ax)
        for sg in (-1, 1):
            # web with a counterweight, drawn along the throw direction
            out = [(0.000, CR + 0.033)]
            for t in np.linspace(70, -5, 7):
                out.append((0.036 * math.cos(math.radians(t)), CR + 0.036 * math.sin(math.radians(t)) - 0.003))
            out += [(0.043, 0.004)]
            for t in np.linspace(-14, -90, 9):
                out.append((0.071 * math.cos(math.radians(t)), 0.071 * math.sin(math.radians(t))))
            half = np.array(out)
            poly = np.vstack([half, (half * [-1, 1])[::-1][1:-1]])
            v, f = lib.extrude(poly[::-1], 0.0145, 0.003)
            w = np.column_stack([v[:, 2] + CX[i] + sg * 0.0247, v[:, 0] * n[0] + v[:, 1] * c[0], v[:, 0] * n[1] + v[:, 1] * c[1]])
            m.add(lib.clean(w, f, recalc=True), "steel_dark")
    m.add(lib.cyl(0.024, 0.075, 40, 0.002), "steel", T(XF - 0.030, 0, 0) @ ax)
    m.add(lib.cyl(0.040, 0.020, 48, 0.002), "steel", T(XR + 0.030, 0, 0) @ ax)
    m.add(lib.gear(G["crankSprocket"], 0.010, 24, 0.005), "steel_dark", T(XR + 0.014, 0, 0) @ ax)
    m.add(lib.gear(G["crankSprocket"] * 0.9, 0.007, 22, 0.005), "steel_dark", T(XR + 0.026, 0, 0) @ ax)
    m.build("crankshaft", (CX[2] + G["pitch"] / 2, 0, CZ) if False else None) if False else None
    v = M().merge(m, T(0, 0, CZ))
    v.build("crankshaft", (0, 0, CZ))
    d = M()
    d.add(lib.revolve([(0.022, -0.016), (0.050, -0.016), (0.052, -0.012), (0.052, -0.004), (0.068, -0.004), (0.070, -0.014), (0.078, -0.014),
                       (0.078, 0.014), (0.070, 0.014), (0.068, 0.006), (0.030, 0.006), (0.022, 0.012)][::-1], 72, closed=True), "steel_dark", T(XF - 0.052, 0, CZ) @ ax)
    for i in range(6):
        d.add(lib.ring(0.0787, 0.076, 0.0018, 72), "rubber", T(XF - 0.052 - 0.0105 + i * 0.0042, 0, CZ) @ ax)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        d.add(lib.bolt(0.007, 0.008), "steel", T(XF - 0.057, 0.036 * math.cos(a), CZ + 0.036 * math.sin(a)) @ R("Y", -90))
    d.build("vibration_damper", (0, 0, CZ))
    fl = M()
    fl.add(lib.ring(0.142, 0.045, 0.008, 96), "steel_dark", T(XR + 0.046, 0, CZ) @ ax)
    v, f = lib.gear(0.148, 0.010, 120, 0.0045, 0.139)
    fl.add((v, f), "steel", T(XR + 0.046, 0, CZ) @ ax)
    for i in range(8):
        a = math.radians(45 * i)
        fl.add(lib.bolt(0.006, 0.006), "steel", T(XR + 0.050, 0.055 * math.cos(a), CZ + 0.055 * math.sin(a)) @ R("Y", 90))
        fl.add(lib.cyl(0.012, 0.004, 20), "steel_dark", T(XR + 0.051, 0.098 * math.cos(a + .39), CZ + 0.098 * math.sin(a + .39)) @ ax)
    fl.build("flywheel", (0, 0, CZ))


def bottom():
    p = M()
    r = BORE / 2 - 0.0005
    h = G["compressionHeight"]
    prof = [(0, h - 0.0012), (r * 0.55, h - 0.0012), (r * 0.62, h), (r - 0.001, h), (r, h - 0.001)]
    z = h - 0.006
    for g in (0.0014, 0.0014, 0.0022):
        prof += [(r, z), (r - 0.0032, z), (r - 0.0032, z - g), (r, z - g)]
        z -= g + 0.0042
    prof += [(r, z), (r - 0.0008, h - 0.030), (r - 0.0042, h - 0.030), (r - 0.0042, h - 0.012), (0, h - 0.0085)]
    p.add(lib.revolve(prof[::-1], 72), "alu")
    # skirts and pin bosses
    for sg in (-1, 1):
        v, f = lib.revolve([(r, h - 0.030), (r - 0.0002, -0.022), (r - 0.0034, -0.022), (r - 0.0038, h - 0.030)][::-1], 20, closed=True, sweep=84, start=90 * sg - 42)
        p.add((v, f), "alu")
        p.add(lib.box(0.016, 0.040, 0.036, 0.006), "alu", T(sg * 0.0245, 0, h - 0.0290))
        p.add(lib.box(0.003, 0.058, 0.026, 0.001), "alu", T(sg * 0.031, 0, -0.004))
        for y in (-VY, VY):
            # shallow valve pockets drawn as dark crescents
            p.add(lib.cyl(0.0158 if y < 0 else 0.0138, 0.0007, 32, 0), "alu_dark", T(sg * VX, y * 0.98, h - 0.0001))
    z = h - 0.006
    for g, c in ((0.0012, "steel"), (0.0012, "steel_dark"), (0.0020, "steel")):
        p.add(lib.ring(BORE / 2, r - 0.0028, g, 72, 0.0001), c, T(0, 0, z - g * 0.55))
        z -= (0.0014 if g < 0.002 else 0.0022) + 0.0042
    p.add(lib.cyl(0.011, 0.060, 32, 0.001), "steel", R("Y", 90))
    rod = M()
    e1, e2 = lib.ring(0.0165, 0.0112, 0.022, 40), lib.ring(0.0365, 0.0272, 0.0215, 56)
    rod.add(e1, "steel_dark", R("Y", 90)).add(e2, "steel_dark", T(0, 0, -ROD) @ R("Y", 90))
    rod.add(lib.ring(0.0274, 0.0266, 0.020, 48, 0.0001), "copper", T(0, 0, -ROD) @ R("Y", 90))
    n = 12
    v = []
    for t in np.linspace(0, 1, n):
        z = -0.0125 - (ROD - 0.0125 - 0.031) * t
        w = 0.0095 + 0.0085 * t ** 1.4 + 0.004 * max(0, 1 - t * 9)
        for a, b in ((-1, -1), (-.55, -1), (-.42, -.35), (.42, -.35), (.55, -1), (1, -1), (1, 1), (.55, 1), (.42, .35), (-.42, .35), (-.55, 1), (-1, 1)):
            v.append((b * 0.0082, a * w, z))
    f = [(i * 12 + j, i * 12 + (j + 1) % 12, (i + 1) * 12 + (j + 1) % 12, (i + 1) * 12 + j) for i in range(n - 1) for j in range(12)]
    rod.add(lib.clean(v, f, recalc=True), "steel_dark")
    for sg in (-1, 1):
        rod.add(lib.box(0.020, 0.0125, 0.040, 0.002), "steel_dark", T(0, sg * 0.0385, -ROD))
        rod.add(lib.box(0.0204, 0.0128, 0.0004, 0), "rubber", T(0, sg * 0.0385, -ROD))
        rod.add(lib.bolt(0.0055, 0.006), "steel", T(0, sg * 0.0395, -ROD - 0.020) @ R("X", 180))
    pp, rp = [], []
    for i in range(6):
        a = math.radians(PHASE[i])
        zt = CR * math.cos(a) + math.sqrt(ROD ** 2 - (CR * math.sin(a)) ** 2)
        yb = CR * math.sin(a)
        pp.append(T(CX[i], 0, CZ + zt))
        rp.append(T(CX[i], 0, CZ + zt) @ R("X", math.degrees(math.asin(yb / ROD))))
    shared("piston", p, pp)
    shared("conrod", rod, rp)


# --------------------------------------------------------------- block and head
def block():
    L = XR - XF
    xc = (XR + XF) / 2
    h = DECK - (CZ - 0.055)
    sec = lib.round_poly([(-0.082, DECK), (0.082, DECK), (0.082, CZ + 0.105), (0.108, CZ + 0.062), (0.112, CZ - 0.055), (-0.112, CZ - 0.055), (-0.108, CZ + 0.062), (-0.082, CZ + 0.105)],
                         [0.003, 0.003, 0.02, 0.02, 0.004, 0.004, 0.02, 0.02])
    v, f = lib.extrude(sec, L, 0.003)
    body = (np.column_stack([v[:, 2] + xc, v[:, 0], v[:, 1]]), f)
    body = lib.clean(*body, recalc=True)
    for x in CX:
        body = lib.boolean(body, lib.at(lib.cyl(BORE / 2, 0.30, 72, 0), T(x, 0, DECK - 0.10)))
        body = lib.boolean(body, lib.at(lib.box(0.066, 0.190, 0.16, 0.008), T(x, 0, CZ + 0.005)))
    body = lib.boolean(body, lib.at(lib.cyl(0.0335, 1.0, 48, 0), T(xc, 0, CZ) @ R("Y", 90)))
    m = M().add(body, "alu")
    # bore edge chamfers and head-bolt bosses on the closed deck
    for x in CX:
        m.add(lib.ring(BORE / 2 + 0.004, BORE / 2 + 0.0002, 0.0008, 72, 0.0002), "steel", T(x, 0, DECK + 0.0002))
    for i in range(7):
        x = CX[0] - G["pitch"] / 2 + i * G["pitch"]
        for y in (-0.062, 0.062):
            m.add(lib.ring(0.0095, 0.0055, 0.0016, 24, 0.0003), "alu_dark", T(x, y, DECK + 0.0003))
        for sg in (-1, 1):
            m.add(lib.box(0.007, 0.018, 0.150, 0.003), "alu", T(x, sg * 0.0885, DECK - 0.080))
            m.add(lib.box(0.012, 0.012, 0.10, 0.004), "alu", T(x, sg * 0.1125, CZ + 0.004))
            m.add(lib.bolt(0.0065, 0.007), "steel", T(x, sg * 0.1185, CZ - 0.020) @ R("X", -90 * sg))
            m.add(lib.bolt(0.0065, 0.007), "steel", T(x, sg * 0.1185, CZ + 0.028) @ R("X", -90 * sg))
    for sg in (-1, 1):
        for z in (DECK - 0.045, DECK - 0.100):
            m.add(lib.box(L * 0.96, 0.008, 0.006, 0.002), "alu", T(xc, sg * 0.0845, z))
        for x in np.array(CX) + 0.0:
            m.add(lib.cyl(0.0125, 0.010, 28, 0.002), "steel_dark", T(x, sg * 0.084, DECK - 0.0725) @ R("X", 90))
    m.build("block")
    c = M()
    for x in CX:
        c.add(lib.ring(BORE / 2 + 0.0001, BORE / 2 - 0.0002, 0.128, 72, 0.00005), "steel", T(x, 0, DECK - 0.0645))
    c.build("bore_coating")
    b = M()
    for i in range(7):
        x = CX[0] - G["pitch"] / 2 + i * G["pitch"]
        cap = lib.round_poly([(-0.052, 0.0), (0.052, 0.0), (0.050, -0.040), (0.030, -0.052), (-0.030, -0.052), (-0.050, -0.040)], 0.006)
        v, f = lib.extrude(cap, 0.022, 0.002)
        v = np.column_stack([v[:, 2], v[:, 0], v[:, 1]])
        q = lib.boolean(lib.clean(v, f, recalc=True), lib.at(lib.cyl(0.034, 0.1, 48, 0), R("Y", 90)))
        b.add(q, "iron", T(x, 0, CZ))
        b.add(lib.at(lib.ring(0.0338, 0.0326, 0.020, 48, 0.0001), R("Y", 90)), "copper", T(x, 0, CZ))
        for y in (-0.041, 0.041):
            b.add(lib.bolt(0.007, 0.008), "steel", T(x, y, CZ - 0.047) @ R("X", 180))
    b.build("main_bearings")
    hs = [np.column_stack([x + 0.0435 * np.cos(t), 0.0435 * np.sin(t)]) for x in CX for t in [np.linspace(0, 2 * np.pi, 48, endpoint=False)]]
    for i in range(7):
        for y in (-0.062, 0.062):
            t = np.linspace(0, 2 * np.pi, 16, endpoint=False)
            hs.append(np.column_stack([CX[0] - G["pitch"] / 2 + i * G["pitch"] + 0.006 * np.cos(t), y + 0.006 * np.sin(t)]))
    out = lib.rrect(L - 0.004, 0.158, 0.012)
    out[:, 0] += xc
    M().add(lib.extrude(out, 0.0012, 0, 1, hs), "steel_dark", T(0, 0, DECK + 0.0012)).build("head_gasket")


def head():
    L, xc = XR - XF, (XR + XF) / 2
    top = DECK + G["head"]
    sec = lib.round_poly([(-0.080, DECK + 0.002), (0.080, DECK + 0.002), (0.090, DECK + 0.030), (0.096, top - 0.030), (0.092, top), (-0.092, top), (-0.096, top - 0.030), (-0.090, DECK + 0.030)], 0.006)
    v, f = lib.extrude(sec, L, 0.003)
    b = lib.clean(np.column_stack([v[:, 2] + xc, v[:, 0], v[:, 1]]), f, recalc=True)
    # open cam space
    b = lib.boolean(b, lib.at(lib.box(L - 0.022, 0.166, 0.085, 0.010), T(xc, 0, top - 0.008)))
    for x in CX:
        hw = BORE / 2 - 0.0005
        ch = lib.round_poly([(-hw, -0.004), (hw, -0.004), (hw, 0.0022), (0.0025, ROOF), (-0.0025, ROOF), (-hw, 0.0022)], 0.001, 3)
        v, f = lib.extrude(ch, BORE - 0.004, 0.006)
        v = np.column_stack([v[:, 2] + x, v[:, 0], v[:, 1] + DECK + 0.002])
        b = lib.boolean(b, lib.clean(v, f, recalc=True))
    m = M().add(b, "alu")
    for x in CX:
        for sg in (-1, 1):
            m.add(lib.ring(0.026, 0.0165, 0.008, 36, 0.002), "alu", T(x - VX, sg * 0.0935, DECK + 0.052) @ R("X", 90))
            m.add(lib.ring(0.026, 0.0165, 0.008, 36, 0.002), "alu", T(x + VX, sg * 0.0935, DECK + 0.052) @ R("X", 90))
        # spark plug tube
        m.add(lib.ring(0.0135, 0.0115, G["head"] - 0.032, 32), "alu_dark", T(x, 0, DECK + 0.030 + (G["head"] - 0.032) / 2))
    for i in range(7):
        x = CX[0] - G["pitch"] / 2 + i * G["pitch"]
        for side in ("in", "ex"):
            y, z = cam_centre(side)
            m.add(lib.box(0.012, 0.050, 0.016, 0.003), "alu", T(x, y, z - 0.022))
            m.add(lib.box(0.012, 0.012, 0.036, 0.002), "alu", T(x, y, z - 0.046))
    m.build("cylinder_head")
    cv = M()
    sec = lib.round_poly([(-0.094, top), (0.094, top), (0.092, top + 0.030), (0.062, top + 0.052), (-0.062, top + 0.052), (-0.092, top + 0.030)], [0.002, 0.002, 0.014, 0.018, 0.018, 0.014])
    v, f = lib.extrude(sec, L - 0.004, 0.006)
    o = lib.clean(np.column_stack([v[:, 2] + xc, v[:, 0], v[:, 1] + 0.001]), f, recalc=True)
    v2 = o[0].copy()
    c = np.array([xc, 0, top - 0.004])
    v2 = (v2 - c) * [0.985, 0.955, 0.90] + c
    o = lib.boolean(o, (v2 - [0, 0, 0.003], o[1]))
    for x in CX:
        o = lib.boolean(o, lib.at(lib.cyl(0.017, 0.2, 32, 0), T(x, 0, top + 0.05)))
    cv.add(o, "plastic")
    for i in range(7):
        x = CX[0] - G["pitch"] / 2 + i * G["pitch"]
        cv.add(lib.box(0.004, 0.118, 0.005, 0.0015), "plastic", T(x, 0, top + 0.0545))
        for sg in (-1, 1):
            cv.add(lib.cyl(0.010, 0.022, 24, 0.002), "plastic", T(x, sg * 0.0935, top + 0.010))
            cv.add(lib.bolt(0.005, 0.005), "steel", T(x, sg * 0.0935, top + 0.021))
    cv.add(lib.cyl(0.026, 0.020, 40, 0.004, seg=2), "plastic", T(XF + 0.050, -0.052, top + 0.058))
    cv.build("cam_cover")
    # acoustic cover: original, unbranded
    ac = M()
    pl = lib.round_poly([(XF + 0.02, -0.105), (XR - 0.03, -0.105), (XR + 0.005, -0.06), (XR + 0.005, 0.075), (XR - 0.03, 0.115), (XF + 0.02, 0.115), (XF - 0.005, 0.07), (XF - 0.005, -0.06)], 0.02)
    ac.add(lib.extrude(pl, 0.016, 0.006, 3), "plastic", T(0, 0, top + 0.066))
    for i in range(9):
        ac.add(lib.box(L * 0.72, 0.0035, 0.004, 0.0012), "plastic", T(xc, -0.048 + 0.012 * i, top + 0.075))
    ac.build("acoustic_cover")


def valvetrain():
    spec = {"in": (0.0162, G["intakeDuration"], G["intakePeak"], "intake"), "ex": (0.0140, G["exhaustDuration"], G["exhaustPeak"], "exhaust")}
    for side, (r, dur, peak, nm) in spec.items():
        stem = G["stem"]
        v = M().add(lib.revolve([(0, 0), (r - 0.001, 0), (r, 0.0008), (r, 0.0018), (r * 0.80, 0.0042), (r * 0.42, 0.0082), (0.0042, 0.0135), (0.0029, 0.020), (0.0029, stem - 0.002), (0.0022, stem), (0, stem)], 36), "steel" if side == "in" else "hot")
        v.add(lib.revolve([(0.003, stem - 0.010), (0.0128, stem - 0.0095), (0.0128, stem - 0.0070), (0.0060, stem - 0.0045), (0.003, stem - 0.0045)][::1], 32, closed=True), "steel_dark")
        fr = [valve_frame(i, side, k) for i in range(6) for k in (0, 1)]
        shared("valve_" + side, v, fr)
        sp = M().add(lib.spring(0.0098, 0.00155, G["spring"], 6.0, 8, 18), "steel_dark")
        shared("spring_" + side, sp, [q @ T(0, 0, stem - 0.0105 - G["spring"]) for q in fr])
        # roller finger followers
        fo = M()
        fo.add(lib.cyl(0.0082, 0.009, 28, 0.0008), "steel", T(0, 0, 0.0092) @ R("Y", 90))
        fo.add(lib.sweep([(0, 0.004, 0.0035), (0, -0.012, 0.0070), (0, -0.030, 0.0015)], lib.rrect(0.015, 0.006, 0.002), 5), "steel_dark")
        fo.add(lib.cyl(0.0060, 0.026, 24, 0.001), "steel", T(0, -0.030, -0.013))
        sg = -1 if side == "in" else 1
        # origin at the pivot so the follower can rock with the lift
        shared("follower_" + side, M().merge(fo, T(0, 0.030, 0)), [q @ T(0, 0, stem) @ (R("Z", 180) if sg > 0 else R("Z", 0)) @ T(0, -0.030, 0) for q in fr])
        y, z = cam_centre(side)
        c = M()
        ax = R("Y", 90)
        c.add(lib.cyl(0.0125, XR - XF - 0.002, 36, 0.001), "steel_dark", T((XF + XR) / 2 + 0.004, 0, 0) @ ax)
        for i in range(7):
            c.add(lib.cyl(0.0140, 0.013, 36, 0.001), "steel", T(CX[0] - G["pitch"] / 2 + i * G["pitch"], 0, 0) @ ax)
        for i in range(6):
            for k in (0, 1):
                pts = []
                fire = G["fireAt"][i]
                for t in range(0, 360, 5):
                    rad = G["camBase"] + lift(2 * t, dur, G["lift"])
                    # at engine angle fire + peak the nose points down the valve stem
                    pts.append((rad * math.cos(math.radians(t)), rad * math.sin(math.radians(t))))
                v, f = lib.extrude(np.array(pts), 0.0125, 0.0008, 1)
                # nose direction when the engine angle is zero
                down = math.atan2(-math.cos(VA), -math.sin(VA) * sg)
                a0 = down + math.radians((fire + peak) / 2)
                yy = v[:, 0] * math.cos(a0) - v[:, 1] * math.sin(a0)
                zz = v[:, 0] * math.sin(a0) + v[:, 1] * math.cos(a0)
                w = np.column_stack([v[:, 2] + CX[i] + (k * 2 - 1) * VX, yy, zz])
                c.add(lib.clean(w, f, recalc=True), "steel")
        M().merge(c, T(0, y, z)).build("camshaft_" + side, (0, y, z))
        s = M()
        rs = G["crankSprocket"] * 2
        s.add(lib.gear(rs, 0.010, 48, 0.005, 0.016), "steel_dark", T(XR + 0.014, y, z) @ ax)
        s.add(lib.cyl(rs * 0.80, 0.030, 56, 0.003), "steel", T(XR + 0.030, y, z) @ ax)
        s.add(lib.cyl(0.013, 0.036, 28, 0.002), "steel_dark", T(XR + 0.032, y, z) @ ax)
        for i in range(5):
            a = math.radians(72 * i)
            s.add(lib.bolt(0.0035, 0.004), "steel_dark", T(XR + 0.045, y + 0.026 * math.cos(a), z + 0.026 * math.sin(a)) @ ax)
        s.build("vanos_" + side, (0, y, z))
    # fully variable lift on the intake side
    y, z = cam_centre("in")
    e = M()
    ez, ey = z + 0.028, y + 0.052
    e.add(lib.cyl(0.0085, XR - XF - 0.03, 32, 0.001), "steel", T((XF + XR) / 2, ey, ez) @ R("Y", 90))
    for i in range(6):
        e.add(lib.cyl(0.0125, 0.020, 32, 0.001), "steel_dark", T(CX[i], ey + 0.0035, ez + 0.002) @ R("Y", 90))
    e.add(lib.gear(0.030, 0.012, 40, 0.003), "steel_dark", T(CX[3] - G["pitch"] / 2, ey, ez) @ R("Y", 90))
    e.build("eccentric_shaft", (0, ey, ez))
    lv = M()
    for i in range(6):
        for k in (0, 1):
            x = CX[i] + (k * 2 - 1) * VX
            lv.add(lib.sweep([(x, ey - 0.012, ez - 0.004), (x, ey - 0.026, ez - 0.020), (x, y + 0.012, z - 0.022), (x, y + 0.004, z - 0.034)], lib.rrect(0.009, 0.007, 0.002), 5), "steel")
            lv.add(lib.cyl(0.0065, 0.011, 24, 0.0006), "steel_dark", T(x, ey - 0.013, ez - 0.004) @ R("Y", 90))
    lv.build("valvetronic_levers")
    sm = M()
    sm.add(lib.cyl(0.024, 0.066, 40, 0.004, seg=2), "plastic", T(CX[3] - G["pitch"] / 2, -0.118, ez + 0.004) @ R("X", 78))
    sm.add(lib.cyl(0.0075, 0.050, 24), "steel", T(CX[3] - G["pitch"] / 2, -0.074, ez + 0.012) @ R("X", 78))
    sm.build("valvetronic_motor")
    # timing drive guides and tensioner (the chain itself is drawn by the viewer)
    yi, zc = cam_centre("in")
    ye, _ = cam_centre("ex")
    t = M()
    rr = G["crankSprocket"] * 2
    x = XR + 0.014
    for pts, c in (([(x, ye + rr + 0.004, zc - 0.012), (x, ye + rr - 0.004, (zc + CZ) / 2 + 0.03), (x, G["crankSprocket"] + 0.012, CZ + 0.045)], "brass"),
                   ([(x, yi - rr - 0.004, zc - 0.012), (x, yi - rr + 0.010, (zc + CZ) / 2 + 0.03), (x, -G["crankSprocket"] - 0.010, CZ + 0.045)], "brass"),
                   ([(x, yi + 0.020, zc + rr + 0.004), (x, 0, zc + rr + 0.007), (x, ye - 0.020, zc + rr + 0.004)], "brass")):
        t.add(lib.sweep(pts, lib.rrect(0.006, 0.016, 0.002) if pts[0][1] * pts[-1][1] >= 0 and abs(pts[0][2] - pts[-1][2]) > 0.05 else lib.rrect(0.016, 0.006, 0.002), 8), c)
    t.add(lib.cyl(0.011, 0.036, 28, 0.002), "steel", T(x, yi - rr - 0.012, (zc + CZ) / 2 + 0.03) @ R("X", 90))
    t.build("chain_guides")


# --------------------------------------------------------------- fuel, spark
def fuel():
    top = DECK + G["head"]
    inj, plug, coil = M(), M(), M()
    inj.add(lib.revolve([(0, 0), (0.0032, 0), (0.0036, 0.004), (0.0036, 0.030), (0.0085, 0.036), (0.0085, 0.066), (0.0065, 0.070), (0.0065, 0.092), (0, 0.092)], 28), "steel")
    inj.add(lib.box(0.014, 0.018, 0.020, 0.003), "plastic", T(0, -0.012, 0.055))
    inj.add(lib.ring(0.0092, 0.0084, 0.004, 28), "orange", T(0, 0, 0.040))
    ip = [T(x, -0.0385, DECK + 0.0045) @ R("X", 62) for x in CX]
    shared("injector", inj, ip)
    plug.add(lib.revolve([(0, 0.002), (0.0014, 0.002), (0.0014, 0.008), (0.0045, 0.010), (0.0058, 0.010), (0.0060, 0.012), (0.0060, 0.030), (0.0092, 0.031), (0.0092, 0.042), (0.0050, 0.043), (0.0050, 0.066), (0.0028, 0.067), (0.0028, 0.076), (0, 0.076)], 28), "steel")
    plug.add(lib.cyl(0.0051, 0.022, 24), "white", T(0, 0, 0.0545))
    plug.add(lib.box(0.002, 0.007, 0.0014, 0.0003), "steel_dark", T(0, 0.0022, -0.0002))
    shared("spark_plug", plug, [T(x, 0, DECK + ROOF - 0.006) for x in CX])
    coil.add(lib.cyl(0.0100, 0.052, 28, 0.001), "rubber", T(0, 0, 0.026))
    coil.add(lib.box(0.034, 0.048, 0.024, 0.005), "plastic", T(0, 0.006, 0.066))
    coil.add(lib.box(0.018, 0.018, 0.014, 0.003), "plastic", T(0, 0.036, 0.066))
    shared("ignition_coil", coil, [T(x, 0, DECK + ROOF + 0.064) for x in CX])
    ra = M()
    ry, rz = -0.137, DECK + 0.060
    ra.add(lib.tube([(CX[0] - 0.035, ry, rz), (CX[5] + 0.030, ry, rz)], 0.0115, 24, 0), "steel")
    for x in CX:
        e = np.array(T(x, -0.0385, DECK + 0.0045) @ R("X", 62) @ T(0, 0, 0.090))[:3, 3]
        ra.add(lib.tube([(x, ry, rz), (x, ry + 0.004, rz - 0.006), tuple(e)], 0.0075, 16, 5), "steel")
    ra.build("fuel_rail")
    pu = M()
    px = XR - 0.055
    pu.add(lib.cyl(0.024, 0.050, 36, 0.004, seg=2), "steel", T(px, -0.128, top - 0.004) @ R("X", 70))
    pu.add(lib.cyl(0.030, 0.012, 36, 0.002), "steel_dark", T(px, -0.108, top - 0.011) @ R("X", 70))
    pu.add(lib.box(0.024, 0.024, 0.020, 0.003), "plastic", T(px + 0.030, -0.136, top + 0.004))
    pu.add(lib.tube([(px - 0.018, -0.140, top - 0.010), (px - 0.05, -0.165, top - 0.030), (CX[5] + 0.010, -0.160, rz + 0.012), (CX[5] + 0.020, ry, rz)], 0.004, 12), "steel")
    pu.build("fuel_pump_hp")


# --------------------------------------------------------------- air and exhaust
def volute(r0, r1, core, sweep=330, n=40, k=18, start=0):
    """Scroll of growing section around local Z. r0..r1 tube radius, core ring radius."""
    v = []
    for t in np.linspace(0, 1, n):
        a = math.radians(start + sweep * t)
        r = r0 + (r1 - r0) * t
        c = core + r * 0.92
        for b in np.linspace(0, 2 * np.pi, k, endpoint=False):
            rr = c + r * math.cos(b)
            v.append((rr * math.cos(a), rr * math.sin(a), r * 0.95 * math.sin(b)))
    f = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(n - 1) for j in range(k)]
    f += [tuple(reversed(range(k))), tuple((n - 1) * k + j for j in range(k))]
    return lib.clean(v, f, recalc=True)


def blades(n, r_in, r_out, h, twist, hub, split=False):
    m = []
    for i in range(n):
        a0 = 2 * math.pi * i / n
        k, u = 7, 6
        ro = r_out
        v = []
        hh = h * (0.7 if split and i % 2 else 1)
        for a in range(k):
            t = a / (k - 1)
            z = hh * (1 - t)
            tip = r_in + (ro - r_in) * t ** 2.2
            root = hub + (ro - 0.0015 - hub) * t ** 3.2
            for b in range(u):
                s = b / (u - 1)
                r = root + (tip - root) * s
                ang = a0 + twist * (t - 0.4) * (0.4 + 0.6 * s) - 0.25 * t * t
                v.append((r * math.cos(ang), r * math.sin(ang), z))
        v = np.array(v)
        off = np.column_stack([-np.sin(np.arctan2(v[:, 1], v[:, 0])), np.cos(np.arctan2(v[:, 1], v[:, 0])), np.zeros(len(v))]) * 0.00045
        f = [(p * u + q, p * u + q + 1, (p + 1) * u + q + 1, (p + 1) * u + q) for p in range(k - 1) for q in range(u - 1)]
        N = len(v)
        f2 = [tuple(reversed([w + N for w in q])) for q in f]
        edge = [q for q in range(u)] + [p * u + u - 1 for p in range(1, k)] + [(k - 1) * u + q for q in range(u - 2, -1, -1)] + [p * u for p in range(k - 2, 0, -1)]
        side = [(edge[w], edge[(w + 1) % len(edge)], edge[(w + 1) % len(edge)] + N, edge[w] + N) for w in range(len(edge))]
        m.append(lib.clean(np.vstack([v - off, v + off]), f + f2 + side, recalc=True))
    return lib.join(*m)


TURBO = [np.array([0.035, 0.232, CZ + 0.150]), np.array([0.318, 0.232, CZ + 0.150])]


def turbos():
    """Local +Z of each turbo runs from compressor to turbine, along the car."""
    base = {}
    c = M()  # compressor housing
    c.add(volute(0.0085, 0.0200, 0.036, 325, start=20), "alu", T(0, 0, -0.062))
    c.add(lib.revolve([(0.0265, -0.112), (0.0265, -0.082), (0.0375, -0.062), (0.052, -0.056), (0.052, -0.046), (0.058, -0.046), (0.058, -0.066), (0.044, -0.074), (0.032, -0.090), (0.032, -0.108), (0.034, -0.112)][::-1], 56, closed=True), "alu")
    c.add(lib.tube([(0.0535, -0.030, -0.062), (0.058, 0.004, -0.062), (0.060, 0.050, -0.062), (0.060, 0.074, -0.064)], [0.0195, 0.020, 0.021, 0.022], 24), "alu")
    c.add(lib.ring(0.0245, 0.0195, 0.006, 32), "alu", T(0.060, 0.074, -0.064) @ R("X", 90))
    base["compressor_housing"] = c
    t = M()  # turbine housing
    t.add(volute(0.0080, 0.0185, 0.033, 325, start=200), "iron", T(0, 0, 0.052))
    t.add(lib.revolve([(0.0245, 0.100), (0.0245, 0.070), (0.032, 0.050), (0.046, 0.042), (0.046, 0.034), (0.054, 0.034), (0.054, 0.056), (0.040, 0.066), (0.033, 0.080), (0.033, 0.092), (0.043, 0.094), (0.043, 0.100)], 56, closed=True), "iron")
    t.add(lib.tube([(-0.0500, 0.022, 0.052), (-0.055, -0.006, 0.052), (-0.060, -0.040, 0.052), (-0.074, -0.066, 0.052)], [0.0180, 0.0185, 0.0195, 0.021], 24), "iron")
    v = lib.rrect(0.066, 0.058, 0.010)
    t.add(lib.extrude(v, 0.009, 0.002), "iron", T(-0.077, -0.071, 0.052) @ R("Z", 45) @ R("Y", 90))
    base["turbine_housing"] = t
    b = M()  # bearing housing
    b.add(lib.revolve([(0.0065, -0.046), (0.050, -0.046), (0.052, -0.040), (0.030, -0.034), (0.027, -0.020), (0.027, 0.012), (0.034, 0.024), (0.046, 0.030), (0.046, 0.034), (0.0065, 0.034)][::-1], 56, closed=True), "iron")
    for a in (0, 180):
        b.add(lib.cyl(0.010, 0.016, 24, 0.002), "iron", R("Z", a) @ T(0.029, 0, -0.004) @ R("Y", 90))
        b.add(lib.cyl(0.0085, 0.006, 6, 0.0006), "brass", R("Z", a) @ T(0.040, 0, -0.004) @ R("Y", 90))
    b.add(lib.cyl(0.0075, 0.018, 20), "steel", T(0, 0.030, -0.004) @ R("X", 90))
    b.add(lib.cyl(0.010, 0.020, 20), "steel", T(0, -0.030, -0.004) @ R("X", 90))
    base["bearing_housing"] = b
    rt = M()  # rotor: shaft and both wheels
    rt.add(lib.cyl(0.0040, 0.128, 24, 0.0006), "steel", T(0, 0, -0.006))
    hub_c = [(0, -0.094), (0.0055, -0.092), (0.0065, -0.086), (0.0072, -0.080), (0.010, -0.070), (0.018, -0.060), (0.034, -0.0535), (0.0355, -0.0520), (0.0355, -0.0505), (0, -0.0505)]
    rt.add(lib.revolve(hub_c[::1], 48), "alu")
    rt.add(blades(12, 0.0255, 0.0355, 0.034, 1.15, 0.0068, True), "alu", T(0, 0, -0.0525) @ S(1, 1, -1))
    hub_t = [(0, 0.038), (0.031, 0.038), (0.032, 0.040), (0.030, 0.042), (0.016, 0.049), (0.009, 0.060), (0.0075, 0.072), (0.005, 0.076), (0, 0.077)]
    rt.add(lib.revolve(hub_t, 48), "hot")
    rt.add(blades(11, 0.0232, 0.0318, 0.030, -0.95, 0.0085), "hot", T(0, 0, 0.0405))
    base["rotor"] = rt
    w = M()  # wastegate
    w.add(lib.cyl(0.0215, 0.050, 32, 0.004, seg=2), "plastic", T(0.066, -0.052, -0.016))
    w.add(lib.box(0.030, 0.026, 0.022, 0.004), "plastic", T(0.066, -0.052, -0.050))
    w.add(lib.tube([(0.066, -0.052, 0.008), (0.066, -0.052, 0.060), (0.058, -0.046, 0.082)], 0.0030, 12), "steel")
    w.add(lib.box(0.030, 0.009, 0.005, 0.0015), "steel", T(0.047, -0.040, 0.083) @ R("Z", 35))
    w.add(lib.cyl(0.0145, 0.005, 28, 0.001), "hot", T(0.030, -0.028, 0.096) @ R("X", 25))
    base["wastegate"] = w
    for i, p in enumerate(TURBO):
        nm = "f" if i == 0 else "r"
        # local x -> car +Y (outwards), local y -> up, local z -> rear
        fr = lib.Matrix(((0, 0, 1, p[0]), (1, 0, 0, p[1]), (0, 1, 0, p[2]), (0, 0, 0, 1)))
        for k, m in base.items():
            M().merge(m, fr).build(f"turbo_{nm}_{k}", tuple(p), angle=38)
    for i, (a, nm) in enumerate(((0, "f"), (3, "r"))):
        p = TURBO[i]
        inlet = np.array([p[0] + 0.052, p[1] - 0.079, p[2] - 0.074])
        m = M()
        ports = [np.array([x, 0.0975, DECK + 0.052]) for x in CX[a:a + 3]]
        col = inlet + [0, -0.012, -0.010]
        for q in ports:
            d = col[0] - q[0]
            path = [q, q + [0.0, 0.026, -0.004], q + [d * 0.45, 0.052, -0.045], [q[0] + d * 0.85, col[1] + 0.012, col[2] + 0.034], [col[0], col[1] + 0.006, col[2] + 0.006]]
            m.add(lib.tube(path, [0.0170, 0.0172, 0.0175, 0.0175, 0.0165], 20, 8), "hot")
            m.add(lib.extrude(lib.round_poly([(-0.043, 0), (0, 0.030), (0.043, 0), (0, -0.030)], 0.014), 0.009, 0.002), "hot", T(q[0], q[1] + 0.0045, q[2]) @ R("X", 90))
            for sg in (-1, 1):
                m.add(lib.bolt(0.0048, 0.006), "steel", T(q[0] + sg * 0.031, q[1] + 0.009, q[2]) @ R("X", -90))
        m.add(lib.tube([col + [0, 0.004, 0.012], col + [0, 0.002, 0.002], inlet], [0.021, 0.0225, 0.0215], 24, 6), "hot")
        m.build("exhaust_manifold_" + nm)
        ct = M()
        o = p + [0.100, 0, 0]
        if i == 0:
            pts = [o, o + [0.026, 0.012, -0.004], o + [0.045, 0.060, -0.050], o + [0.050, 0.085, -0.115], o + [0.052, 0.086, -0.135]]
            cc = o + [0.052, 0.086, -0.190]
        else:
            pts = [o, o + [0.030, 0.004, -0.006], o + [0.058, 0.022, -0.050], o + [0.066, 0.030, -0.115], o + [0.066, 0.030, -0.135]]
            cc = o + [0.066, 0.030, -0.190]
        ct.add(lib.tube(pts, [0.027, 0.029, 0.031, 0.036, 0.046], 24), "hot")
        ct.add(lib.revolve([(0.040, -0.062), (0.054, -0.048), (0.0555, -0.045), (0.0555, 0.045), (0.054, 0.048), (0.044, 0.060), (0, 0.060), (0, -0.062)][::1][::-1][::-1], 48), "hot", T(*cc))
        for z in (-0.040, 0.0, 0.040):
            ct.add(lib.ring(0.0575, 0.055, 0.005, 48), "steel_dark", T(*(cc + [0, 0, z])))
        ct.add(lib.cyl(0.0085, 0.030, 6, 0.001), "brass", T(*(cc + [0.0, 0.048, 0.074])) @ R("X", -60))
        ct.build("catalyst_" + nm)


def intake():
    m = M()
    y, z = -0.205, DECK + 0.035
    x0, x1 = CX[0] - 0.045, CX[5] + 0.045
    m.add(lib.tube([(x0, y, z), (x0 + 0.04, y, z), (x1 - 0.05, y, z), (x1, y, z)], [0.040, 0.050, 0.048, 0.036], 28), "plastic")
    for x in CX:
        for s in (-1, 1):
            pass
        m.add(lib.sweep([(x, y + 0.020, z + 0.018), (x, y + 0.050, z + 0.046), (x, -0.126, DECK + 0.062), (x, -0.100, DECK + 0.054)], lib.rrect(0.074, 0.036, 0.014), 7), "plastic")
        m.add(lib.box(0.086, 0.008, 0.050, 0.005), "plastic", T(x, -0.1015, DECK + 0.053))
        for rr in (-0.030, 0.0, 0.030):
            m.add(lib.box(0.004, 0.062, 0.006, 0.0015), "plastic", T(x + rr, y - 0.018, z + 0.043) @ R("X", 25))
    m.build("intake_manifold")
    th = M()
    tx = x0 - 0.030
    th.add(lib.ring(0.045, 0.0375, 0.044, 48, 0.002), "alu", T(tx, y, z) @ R("Y", 90))
    th.add(lib.box(0.042, 0.046, 0.062, 0.006), "plastic", T(tx, y - 0.056, z - 0.008))
    th.build("throttle_body")
    pl = M().add(lib.cyl(0.0370, 0.0024, 48, 0.0005), "brass", T(tx, y, z) @ R("Y", 90))
    pl.add(lib.cyl(0.0035, 0.088, 16), "steel", T(tx, y, z) @ R("X", 90))
    pl.build("throttle_plate", (tx, y, z))
    # air-to-water charge cooler ahead of the engine
    ic = M()
    cx, cy, cz = XF - 0.135, -0.030, DECK + 0.075
    ic.add(lib.box(0.120, 0.300, 0.086, 0.010), "alu", T(cx, cy, cz))
    for i in range(23):
        ic.add(lib.box(0.124, 0.0035, 0.078, 0.001), "alu_dark", T(cx, cy - 0.132 + 0.012 * i, cz))
    for sg in (-1, 1):
        ic.add(lib.box(0.112, 0.036, 0.092, 0.014), "plastic", T(cx, cy + sg * 0.165, cz))
    for dy in (-0.05, 0.02):
        ic.add(lib.cyl(0.011, 0.034, 24, 0.002), "plastic", T(cx + 0.030, cy + dy, cz + 0.056))
    ic.build("charge_cooler")
    q = M()
    ps = []
    for i, p in enumerate(TURBO):
        o = p + [-0.064, 0.060, 0.076]
        if i == 0:
            ps.append([o, o + [-0.004, -0.002, 0.040], [cx + 0.075, cy + 0.235, cz + 0.004], [cx + 0.02, cy + 0.205, cz + 0.002], [cx + 0.0, cy + 0.178, cz]])
        else:
            ps.append([o, o + [-0.010, 0.012, 0.045], [0.10, 0.310, cz + 0.030], [-0.08, 0.300, cz + 0.026], [cx + 0.03, cy + 0.225, cz + 0.022], [cx - 0.025, cy + 0.176, cz + 0.004]])
    for p in ps:
        q.add(lib.pipe(p, 0.0235, 0.002, 24), "plastic")
        for e in (p[0], p[-1]):
            d = np.array(p[1]) - np.array(p[0]) if e is p[0] else np.array(p[-2]) - np.array(p[-1])
            q.add(lib.ring(0.0262, 0.0236, 0.010, 32), "steel", lib.align(e, np.array(e) + d) @ T(0, 0, 0.008))
    p = [(cx, cy - 0.178, cz), (cx + 0.005, cy - 0.215, cz - 0.010), (tx - 0.060, y - 0.012, z + 0.018), (tx - 0.022, y, z)]
    q.add(lib.pipe(p, 0.036, 0.0025, 28), "plastic")
    q.build("charge_pipes")
    # clean-air side
    a = M()
    bx, by, bz = -0.36, 0.40, 0.655
    a.add(lib.box(0.250, 0.250, 0.070, 0.018, 3), "plastic", T(bx, by, bz - 0.030))
    a.add(lib.box(0.240, 0.240, 0.050, 0.016, 3), "plastic", T(bx, by, bz + 0.032))
    a.add(lib.box(0.258, 0.258, 0.008, 0.003), "plastic", T(bx, by, bz + 0.005))
    for i in range(4):
        a.add(lib.box(0.200, 0.006, 0.006, 0.002), "plastic", T(bx, by - 0.075 + 0.05 * i, bz + 0.058))
    a.build("air_filter_box")
    fl = M()
    n = 44
    v = []
    for i in range(n + 1):
        xx = bx - 0.108 + 0.216 * i / n
        zz = bz - 0.006 + (0.016 if i % 2 else -0.016)
        v += [(xx, by - 0.108, zz), (xx, by + 0.108, zz)]
    f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
    v = np.array(v)
    N = len(v)
    f2 = [tuple(reversed([w + N for w in q])) for q in f]
    fl.add((np.vstack([v + [0, 0, 0.0008], v - [0, 0, 0.0008]]), f + f2), "white")
    fl.build("air_filter", angle=10)
    ip = M()
    for i, p in enumerate(TURBO):
        o = p + [-0.112, 0, 0]
        sx = 0.035 * i
        path = [(bx + 0.118, by - 0.040 + 0.07 * i, bz + 0.030), (bx + 0.150, by - 0.050 + 0.07 * i, bz + 0.026), tuple(o + [-0.070 - sx, 0.030 + 0.05 * i, 0.040]), tuple(o + [-0.034, 0.004, 0.003]), tuple(o)]
        if i:
            path = [path[0], path[1], (-0.12, 0.372, bz - 0.030), (0.06, 0.352, bz - 0.075), tuple(o + [-0.050, 0.050, 0.004]), tuple(o + [-0.016, 0.006, 0.0]), tuple(o)]
        ip.add(lib.pipe(path, 0.030, 0.002, 24), "plastic")
    ip.build("intake_pipes")


# --------------------------------------------------------------- oil, water, drive
def fluids():
    L, xc = XR - XF, (XR + XF) / 2
    zt = CZ - 0.056
    sec = lib.round_poly([(XF + 0.002, 0.110), (XR - 0.002, 0.110), (XR - 0.002, -0.110), (XF + 0.002, -0.110)], 0.012)
    m = M()

    def pan(x0, x1, y, z0, w, wall=0.004):
        o = lib.at(lib.box(x1 - x0, w * 2, zt - z0, 0.016, 3), T((x0 + x1) / 2, y, (zt + z0) / 2))
        i = lib.at(lib.box(x1 - x0 - 2 * wall, w * 2 - 2 * wall, zt - z0, 0.013, 2), T((x0 + x1) / 2, y, (zt + z0) / 2 + wall))
        return lib.boolean(o, i)
    m.add(pan(XF + 0.004, XF + 0.200, 0, 0.225, 0.100), "alu")
    m.add(pan(XF + 0.196, XR - 0.004, 0, 0.168, 0.100), "alu")
    hole = lib.rrect(L - 0.030, 0.196, 0.016)
    hole[:, 0] += xc
    m.add(lib.extrude(sec, 0.008, 0.002, 2, [hole]), "alu", T(0, 0, zt - 0.004))
    for i in range(12):
        m.add(lib.box(0.004, 0.150, 0.006, 0.0015), "alu", T(XF + 0.225 + i * 0.030, 0, 0.1665))
    for x in np.linspace(XF + 0.02, XR - 0.02, 8):
        for sg in (-1, 1):
            m.add(lib.bolt(0.0045, 0.005), "steel", T(x, sg * 0.1055, zt - 0.008) @ R("X", 180))
    m.add(lib.cyl(0.013, 0.010, 6, 0.001), "brass", T(XR - 0.06, 0.03, 0.164))
    m.build("sump")
    p = M()
    px, pz = 0.215, 0.232
    p.add(lib.box(0.090, 0.078, 0.062, 0.010), "alu_dark", T(px, 0.0, pz))
    p.add(lib.gear(0.031, 0.010, 30, 0.004), "steel", T(px + 0.052, 0, pz) @ R("Y", 90))
    p.add(lib.cyl(0.026, 0.018, 32, 0.003), "alu_dark", T(px - 0.050, 0, pz) @ R("Y", 90))
    p.add(lib.cyl(0.012, 0.030, 24, 0.002), "plastic", T(px - 0.012, 0.045, pz + 0.006) @ R("X", 90))
    p.build("oil_pump")
    k = M()
    k.add(lib.tube([(px, 0.0, pz - 0.028), (px + 0.06, 0.012, pz - 0.034), (px + 0.115, 0.018, 0.192), (px + 0.125, 0.018, 0.182)], [0.010, 0.010, 0.012, 0.026], 20), "plastic")
    k.add(lib.tube([(px - 0.055, 0.0, pz), (0.06, -0.020, 0.250), (-0.075, -0.020, 0.252), (-0.095, -0.020, 0.240)], [0.008, 0.008, 0.009, 0.018], 18), "plastic")
    k.build("oil_pickups")
    fl = M()
    fl.add(lib.box(0.110, 0.050, 0.110, 0.012), "alu", T(-0.050, -0.138, CZ + 0.090))
    fl.add(lib.cyl(0.040, 0.105, 44, 0.006, seg=3), "plastic", T(-0.050, -0.172, CZ + 0.165))
    fl.add(lib.cyl(0.018, 0.012, 6, 0.002), "plastic", T(-0.050, -0.172, CZ + 0.222))
    for i in range(16):
        fl.add(lib.box(0.003, 0.004, 0.070, 0.001), "plastic", T(-0.050, -0.172, CZ + 0.165) @ R("Z", 22.5 * i) @ T(0.0405, 0, 0))
    fl.build("oil_filter")
    # front accessory drive
    bx = XF - 0.052
    w = M()
    wp = (-0.050, CZ + 0.120)
    w.add(lib.cyl(0.050, 0.040, 48, 0.006), "alu", T(XF - 0.012, *wp) @ R("Y", 90))
    w.add(volute(0.010, 0.019, 0.034, 320, 30, 16, 40), "alu", T(XF - 0.012, *wp) @ R("Y", 90))
    w.add(lib.revolve([(0.010, -0.014), (0.044, -0.014), (0.046, -0.011), (0.046, 0.011), (0.044, 0.014), (0.036, 0.014), (0.036, -0.006), (0.010, -0.006)][::-1], 56, closed=True), "steel_dark", T(bx, *wp) @ R("Y", 90))
    w.build("water_pump")
    im = M().add(blades(7, 0.018, 0.031, 0.018, 0.9, 0.008), "plastic", T(XF - 0.018, *wp) @ R("Y", 90))
    im.add(lib.cyl(0.031, 0.003, 40), "plastic", T(XF - 0.019, *wp) @ R("Y", 90))
    im.build("water_pump_impeller", (XF - 0.018, *wp))
    al = M()
    ay, az = -0.172, CZ + 0.060 + 0.0
    ay, az = -0.200, CZ - 0.010
    al.add(lib.cyl(0.062, 0.110, 56, 0.008, seg=3), "alu", T(bx + 0.085, ay, az) @ R("Y", 90))
    for i in range(18):
        al.add(lib.box(0.030, 0.004, 0.016, 0.001), "alu_dark", T(bx + 0.060, ay, az) @ R("X", 20 * i) @ T(0, 0, 0.0595))
        al.add(lib.box(0.030, 0.004, 0.016, 0.001), "alu_dark", T(bx + 0.115, ay, az) @ R("X", 20 * i) @ T(0, 0, 0.0595))
    al.add(lib.cyl(0.028, 0.026, 40, 0.002), "steel_dark", T(bx, ay, az) @ R("Y", 90))
    al.build("alternator")
    ac = M()
    cy, cz = 0.165, CZ - 0.045
    ac.add(lib.cyl(0.056, 0.140, 48, 0.010, seg=3), "alu", T(bx + 0.100, cy, cz) @ R("Y", 90))
    ac.add(lib.revolve([(0.012, -0.013), (0.052, -0.013), (0.053, 0.013), (0.012, 0.013)][::-1], 56, closed=True), "steel_dark", T(bx, cy, cz) @ R("Y", 90))
    ac.add(lib.box(0.050, 0.030, 0.030, 0.005), "alu", T(bx + 0.120, cy, cz + 0.060))
    ac.build("ac_compressor")
    te = M()
    ty, tz = 0.085, CZ + 0.085
    te.add(lib.cyl(0.030, 0.026, 44, 0.002), "plastic", T(bx, ty, tz) @ R("Y", 90))
    te.add(lib.sweep([(bx + 0.022, ty, tz), (bx + 0.024, ty - 0.03, tz + 0.045), (bx + 0.024, ty - 0.045, tz + 0.070)], lib.rrect(0.024, 0.014, 0.004)), "alu")
    te.build("belt_tensioner")
    # belt: convex wrap of the pulleys
    cir = [(0, CZ, 0.079), (ay, az, 0.029), (wp[0], wp[1], 0.047), (ty, tz, 0.031), (cy, cz, 0.054)]
    pts = np.array([(a + r * math.cos(t), b + r * math.sin(t)) for a, b, r in cir for t in np.linspace(0, 2 * np.pi, 72, endpoint=False)])
    from mathutils.geometry import convex_hull_2d
    hull = pts[convex_hull_2d([tuple(p) for p in pts])]
    if lib.area2(hull) < 0:
        hull = hull[::-1]
    path = np.column_stack([np.full(len(hull), bx), hull])
    n = len(hull)
    e = np.roll(hull, -1, 0) - np.roll(hull, 1, 0)
    e /= np.linalg.norm(e, axis=1, keepdims=True)
    o = np.column_stack([e[:, 1], -e[:, 0]])
    v = []
    for a, b in ((-0.0125, 0), (0.0125, 0), (0.0125, 0.0045), (-0.0125, 0.0045)):
        v.append(np.column_stack([np.full(n, bx + a), hull + o * b]))
    v = np.concatenate(v)
    f = [(k * n + i, k * n + (i + 1) % n, ((k + 1) % 4) * n + (i + 1) % n, ((k + 1) % 4) * n + i) for k in range(4) for i in range(n)]
    M().add(lib.clean(v, f, recalc=True), "rubber").build("drive_belt")
    ew = M()
    ew.add(lib.cyl(0.030, 0.070, 40, 0.005, seg=2), "plastic", T(XR - 0.05, -0.175, CZ + 0.055) @ R("Y", 90))
    ew.add(volute(0.008, 0.014, 0.022, 320, 26, 14), "plastic", T(XR - 0.095, -0.175, CZ + 0.055) @ R("Y", 90))
    ew.add(lib.tube([(XR - 0.105, -0.175, CZ + 0.055), (XR - 0.135, -0.175, CZ + 0.055)], 0.012, 20, 0), "plastic")
    ew.build("electric_water_pump")
    mt = M()
    for sg in (-1, 1):
        mt.add(lib.sweep([(CX[2], sg * 0.112, CZ + 0.010), (CX[2], sg * 0.190, CZ + 0.000), (CX[2] - 0.01, sg * 0.262, CZ - 0.040)], lib.rrect(0.070, 0.026, 0.008)), "alu")
        mt.add(lib.cyl(0.040, 0.060, 40, 0.008, seg=2), "rubber", T(CX[2] - 0.01, sg * 0.268, CZ - 0.082))
        mt.add(lib.cyl(0.046, 0.010, 40, 0.002), "steel_dark", T(CX[2] - 0.01, sg * 0.268, CZ - 0.116))
    mt.build("engine_mounts")


def make():
    crank()
    bottom()
    block()
    head()
    valvetrain()
    fuel()
    turbos()
    intake()
    fluids()


if __name__ == "__main__":
    lib.reset()
    make()
    a = sys.argv[sys.argv.index("--") + 1:]
    lib.export(a[0])
    t = sum(len(p.vertices) - 2 for me in bpy.data.meshes for p in me.polygons)
    print("ENGINE", len(bpy.data.objects), "objects", t, "unique triangles")
    if len(a) > 1:
        import preview
        preview.stage()
        V = {"er": ((-0.75, 1.55, 1.05), (0.12, 0.05, 0.52), 50), "el": ((-0.75, -1.6, 1.0), (0.12, -0.03, 0.52), 50), "eu": ((-1.4, 1.2, 0.55), (0.12, 0.05, 0.48), 55)}
        if "--open" in a:
            for n in ("acoustic_cover", "cam_cover", "block", "cylinder_head", "charge_pipes", "intake_pipes", "air_filter_box", "charge_cooler", "intake_manifold", "engine_mounts"):
                bpy.data.objects.remove(bpy.data.objects[n])
        preview.shoot(a[1], a[2].split(","), V)
