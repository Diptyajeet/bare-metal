"""The coupe's outer skin as one smooth implicit surface.

F(x, y, z) is negative inside the car. Every panel is cut from this one
function, so reflections flow across panel gaps without a break.
The design is original: published overall dimensions, no traced shapes.
"""
import numpy as np
from lib import catmull

NOSE, TAIL = -0.862, 3.932          # 4,794 mm long
WB = 2.857                          # wheelbase
HALF = 0.9435                       # 1,887 mm wide
HEIGHT = 1.393
WHEEL_Z = 0.338
RF, RR = 0.338, 0.341


class Curve:
    """Monotone-parameter smooth curve y(x) through control points."""

    def __init__(self, pts):
        q = catmull(np.asarray(pts, float), 40)
        o = np.argsort(q[:, 0], kind="stable")
        self.x, self.y = q[o, 0], q[o, 1]

    def __call__(self, x):
        return np.interp(x, self.x, self.y)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * t * (t * (6 * t - 15) + 10)


def smax(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1)
    return b + (a - b) * h + k * h * (1 - h)


def bump(x, c, w):
    return np.exp(-(((x - c) / w) ** 2))


# centre line of bonnet, cowl, belt and boot lid
Z_TOP = Curve([(-1.2, 0.60), (-0.86, 0.690), (-0.70, 0.755), (-0.40, 0.832), (0.0, 0.896), (0.40, 0.941), (0.80, 0.972),
               (1.3, 0.975), (2.0, 0.978), (2.6, 0.992), (3.0, 1.022), (3.4, 1.040), (3.70, 1.052), (3.86, 1.066), (4.3, 1.09)])
# half width at the waist without the wheel-arch flares
W_MAX = Curve([(-1.2, 0.862), (-0.6, 0.872), (0.0, 0.884), (0.6, 0.876), (1.1, 0.868), (1.6, 0.868), (2.1, 0.876), (2.7, 0.898), (3.2, 0.893), (3.9, 0.862), (4.3, 0.84)])
# height of the widest line
Z_WAIST = Curve([(-1.2, 0.60), (0.0, 0.645), (1.4, 0.650), (2.8, 0.700), (4.3, 0.74)])
# roof line, windscreen base to boot
Z_ROOF = Curve([(-1.0, -0.80), (0.0, 0.30), (0.34, 0.68), (0.62, 0.945), (0.95, 1.135), (1.25, 1.292), (1.45, 1.362), (1.70, 1.392), (1.95, 1.390), (2.25, 1.360),
                (2.60, 1.284), (2.95, 1.172), (3.25, 1.062), (3.50, 0.940), (3.62, 0.70), (3.74, 0.10), (4.4, -3.0)])
W_BELT = Curve([(0.2, 0.755), (0.8, 0.782), (1.4, 0.800), (2.0, 0.798), (2.6, 0.768), (3.1, 0.700), (3.6, 0.62)])


def z_belt(x):
    return 0.905 + 0.030 * smooth(0.6, 3.0, x)


def lower(x, y, z):
    """Body below the glass."""
    a = np.abs(y)
    # -- side surface
    zw = Z_WAIST(x)
    up = np.clip(z - zw, 0, None)
    dn = np.clip(zw - z, 0, None)
    w = W_MAX(x) - 0.62 * up ** 2 - 0.16 * up - 0.42 * dn ** 2
    # soft shoulder crease that rises towards the rear wheel
    zc = 0.795 + 0.052 * smooth(0.3, 3.3, x)
    d = z - zc
    w = w + 0.011 * np.exp(-((d / 0.050) ** 2)) * smooth(-0.1, 0.5, x) * (1 - 0.3 * smooth(3.3, 3.9, x))
    # hollow along the lower door, returning to a firm sill
    w = w - 0.026 * bump(z, 0.44, 0.105) * smooth(0.42, 1.0, x) * (1 - smooth(1.95, 2.45, x))
    w = w + 0.024 * smooth(0.33, 0.24, z) * smooth(0.38, 0.8, x) * (1 - smooth(2.0, 2.45, x))
    # flared arches: a swelling measured from each wheel centre
    for xc, amp, rr in ((0.0, 0.0555, RF), (WB, 0.0500, RR)):
        rho = np.sqrt((x - xc) ** 2 + (z - WHEEL_Z) ** 2)
        fl = 1 - smooth(rr + 0.075, rr + 0.335, rho)
        w = w + amp * fl * smooth(0.12, 0.30, z)
    # rear haunch
    w = w + 0.018 * bump(x, 2.86, 0.52) * bump(z, 0.86, 0.12)
    side = a - w
    # -- top surface
    yn = a / 0.9
    top = Z_TOP(x) - 0.052 * yn ** 2 - 0.045 * yn ** 6
    fr = 1 - smooth(0.55, 0.95, x)
    # front wings stand above the bonnet edge; the bonnet has a raised centre
    top = top + 0.040 * bump(a, 0.745, 0.125) * bump(x, 0.02, 0.62) * fr
    edge = 0.36 + 0.16 * smooth(-0.8, 0.7, x)
    top = top + 0.0135 * (1 - smooth(edge - 0.035, edge + 0.045, a)) * smooth(-0.72, -0.25, x) * fr
    top = top - 0.012 * bump(a, 0.0, 0.17) * smooth(-0.6, 0.0, x) * fr
    # boot-lid kick
    top = top + 0.017 * smooth(3.60, 3.83, x) * (1 - 0.5 * yn ** 4)
    tp = z - top
    f = smax(tp, side, 0.085)
    # -- nose
    zn = z - 0.50
    front = NOSE + 0.030 + 0.40 * np.clip(a / 0.93, 0, 1.2) ** 3.1 + 0.045 * (a / 0.9) ** 2
    front = front + 0.55 * np.clip(zn - 0.06, 0, None) ** 2 + 0.50 * np.clip(-zn - 0.02, 0, None) ** 2 - 0.030 * bump(z, 0.225, 0.05)
    f = smax(f, (front - x) * 0.93, 0.068)
    # -- tail
    rear = TAIL - 0.012 - 0.27 * np.clip(a / 0.90, 0, 1.2) ** 3.4 - 0.050 * (a / 0.9) ** 2
    rear = rear - 0.050 * smooth(0.985, 0.80, z) + 0.042 * bump(z, 0.60, 0.13) - 0.55 * np.clip(0.42 - z, 0, None) ** 1.6
    f = smax(f, (x - rear) * 0.95, 0.040)
    # -- underside
    zb = 0.135 + 0.10 * smooth(3.1, 3.9, x)
    f = smax(f, zb - z, 0.030)
    return f


def green(x, y, z):
    """Glass, pillars and roof."""
    a = np.abs(y)
    xs = x - 0.16 * (a / 0.75) ** 2 * (1 - smooth(1.2, 2.0, x)) + 0.10 * (a / 0.75) ** 2 * smooth(2.0, 2.7, x)
    top = Z_ROOF(xs) - 0.052 * (a / 0.62) ** 2.2
    h = np.clip(z - 0.92, -0.2, None)
    w = W_BELT(x) - 0.30 * np.clip(h, 0, None) + 0.9 * np.clip(h, None, 0) - 0.62 * np.clip(h, 0, None) ** 2
    return smax((z - top) * 0.86, (a - w) * 0.95, 0.075)


def body(x, y, z):
    return np.minimum(lower(x, y, z), green(x, y, z))


def grad(F, p, e=6e-4):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    g = np.stack([F(x + e, y, z) - F(x - e, y, z), F(x, y + e, z) - F(x, y - e, z), F(x, y, z + e) - F(x, y, z - e)], -1)
    return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-12)


def cast(F, o, d, far=1.6, n=96):
    """Outermost crossing of F along rays o + t d, searching inwards from far."""
    o, d = np.broadcast_arrays(np.asarray(o, float), np.asarray(d, float))
    far = np.broadcast_to(np.asarray(far, float), (len(o),))
    ts = far[:, None] * np.linspace(1, 0.02, n)[None]
    p = o[:, None] + ts[..., None] * d[:, None]
    v = F(p[..., 0], p[..., 1], p[..., 2])
    i = np.argmax(v < 0, 1)
    ok = v[np.arange(len(o)), i] < 0
    i = np.maximum(i, 1)
    lo, hi = ts[np.arange(len(o)), i], ts[np.arange(len(o)), i - 1]
    for _ in range(26):
        m = (lo + hi) / 2
        q = o + m[:, None] * d
        neg = F(q[:, 0], q[:, 1], q[:, 2]) < 0
        lo, hi = np.where(neg, m, lo), np.where(neg, hi, m)
    return o + ((lo + hi) / 2)[:, None] * d, ok


# -------------------------------------------------------- panel coordinates
class Cyl:
    """(x, s): rays from a long axis. s = 0 straight up, positive to the right."""
    R = 0.8

    def __init__(self, F, z0):
        self.F, self.z0 = F, z0

    def to3(self, q):
        a = q[:, 1] / self.R
        o = np.column_stack([q[:, 0], np.zeros(len(q)), np.full(len(q), self.z0)])
        return cast(self.F, o, np.column_stack([np.zeros(len(q)), np.sin(a), np.cos(a)]))[0]

    def to2(self, p):
        return np.column_stack([p[:, 0], self.R * np.arctan2(p[:, 1], p[:, 2] - self.z0)])


class Ball:
    """(azimuth, elevation) about a point, for the wrapped bumpers."""
    R = 1.0

    def __init__(self, F, c, sx):
        self.F, self.c, self.sx = F, np.asarray(c, float), sx

    def to3(self, q):
        a, e = q[:, 0] / self.R, q[:, 1] / self.R
        d = np.column_stack([self.sx * np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e)])
        return cast(self.F, np.tile(self.c, (len(q), 1)), d, 1.9, 128)[0]

    def to2(self, p):
        d = p - self.c
        return np.column_stack([self.R * np.arctan2(d[:, 1], self.sx * d[:, 0]), self.R * np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1]))])


def must(res, src):
    p, ok = res
    if not ok.all():
        raise ValueError(f"outline misses the body at {np.round(src[~ok][:4], 3).tolist()}")
    return p


def side_pts(F, xz, right=True):
    """Side-view outline points put onto the surface."""
    xz = np.asarray(xz, float)
    s = 1.0 if right else -1.0
    o = np.column_stack([xz[:, 0], np.zeros(len(xz)), xz[:, 1]])
    return must(cast(F, o, np.tile([0, s, 0], (len(xz), 1)), 1.1), xz)


def top_pts(F, xy):
    xy = np.asarray(xy, float)
    o = np.column_stack([xy[:, 0], xy[:, 1], np.full(len(xy), 0.3)])
    return must(cast(F, o, np.tile([0, 0, 1.0], (len(xy), 1)), 1.2), xy)


def end_pts(F, yz, sx):
    yz = np.asarray(yz, float)
    x0 = 0.6 if sx < 0 else 2.6
    o = np.column_stack([np.full(len(yz), x0), yz[:, 0], yz[:, 1]])
    return must(cast(F, o, np.tile([sx, 0, 0], (len(yz), 1)), 1.6), yz)
