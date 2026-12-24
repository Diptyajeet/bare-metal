"""Mesh helpers shared by every part script. Units are metres.

Blender axes: +X points to the rear, +Y to the right of the car, +Z up.
The origin sits on the ground below the centre of the front axle.
"""
import math
import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt

# ---------------------------------------------------------------- materials
# Technical parts share one material. Colour and roughness travel in the vertex
# colour (alpha = roughness) and metalness in the first UV channel.
C = {
    "alu": ((0.58, 0.59, 0.60), 0.42, 0.9),
    "alu_dark": ((0.27, 0.28, 0.29), 0.5, 0.85),
    "steel": ((0.52, 0.51, 0.50), 0.26, 1.0),
    "steel_dark": ((0.16, 0.16, 0.17), 0.42, 0.9),
    "iron": ((0.20, 0.19, 0.185), 0.62, 0.7),
    "hot": ((0.36, 0.30, 0.25), 0.45, 0.95),
    "plastic": ((0.028, 0.029, 0.031), 0.55, 0.0),
    "rubber": ((0.017, 0.017, 0.018), 0.82, 0.0),
    "copper": ((0.62, 0.30, 0.15), 0.35, 1.0),
    "brass": ((0.60, 0.44, 0.18), 0.36, 1.0),
    "red": ((0.36, 0.035, 0.025), 0.45, 0.0),
    "blue": ((0.045, 0.12, 0.26), 0.4, 0.3),
    "orange": ((0.60, 0.20, 0.04), 0.5, 0.0),
    "green": ((0.06, 0.20, 0.10), 0.5, 0.0),
    "leather": ((0.045, 0.043, 0.042), 0.62, 0.0),
    "leather2": ((0.20, 0.17, 0.145), 0.62, 0.0),
    "carbon": ((0.022, 0.023, 0.025), 0.3, 0.2),
    "screen": ((0.008, 0.010, 0.013), 0.12, 0.0),
    "ceramic": ((0.24, 0.235, 0.23), 0.55, 0.2),
    "white": ((0.75, 0.73, 0.69), 0.5, 0.0),
    "hss": ((0.30, 0.36, 0.42), 0.5, 0.6),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    if name == "tech":
        a = m.node_tree.nodes.new("ShaderNodeVertexColor")
        a.layer_name = "Col"
        m.node_tree.links.new(a.outputs["Color"], b.inputs["Base Color"])
        m.node_tree.links.new(a.outputs["Alpha"], b.inputs["Roughness"])
        b.inputs["Metallic"].default_value = 0.6
    elif name == "paint":
        b.inputs["Base Color"].default_value = (0.030, 0.060, 0.055, 1)
        b.inputs["Metallic"].default_value = 0.55
        b.inputs["Roughness"].default_value = 0.34
        b.inputs["Coat Weight"].default_value = 1
        b.inputs["Coat Roughness"].default_value = 0.02
    elif name == "glass":
        b.inputs["Base Color"].default_value = (0.01, 0.012, 0.012, 1)
        b.inputs["Roughness"].default_value = 0.03
        b.inputs["Alpha"].default_value = 0.72
    elif name in ("lamp_white", "lamp_red"):
        col = (1, 0.96, 0.9, 1) if name == "lamp_white" else (1, 0.03, 0.02, 1)
        b.inputs["Emission Color"].default_value = col
        b.inputs["Emission Strength"].default_value = 6
    elif name == "black_gloss":
        b.inputs["Base Color"].default_value = (0.008, 0.008, 0.009, 1)
        b.inputs["Roughness"].default_value = 0.12
        b.inputs["Coat Weight"].default_value = 1
    return m


# ---------------------------------------------------------------- builder
class M:
    """A growing triangle/quad soup with one colour class per appended piece."""

    def __init__(self):
        self.v, self.f, self.c = [], [], []
        self.n = 0

    def add(self, vf, cls="alu", mat=None):
        v, f = vf
        v = np.asarray(v, float).reshape(-1, 3)
        if mat is not None:
            v = xf(v, mat)
            if np.linalg.det(np.array(mat)[:3, :3]) < 0:
                f = [tuple(reversed(q)) for q in f]
        self.v.append(v)
        self.f += [tuple(int(i) + self.n for i in q) for q in f]
        self.c += [cls] * len(f)
        self.n += len(v)
        return self

    def merge(self, other, mat=None):
        v = np.vstack(other.v)
        if mat is not None:
            v = xf(v, mat)
        flip = mat is not None and np.linalg.det(np.array(mat)[:3, :3]) < 0
        self.v.append(v)
        for q, c in zip(other.f, other.c):
            q = tuple(i + self.n for i in q)
            self.f.append(tuple(reversed(q)) if flip else q)
            self.c.append(c)
        self.n += len(v)
        return self

    def mirrored(self):
        return M().merge(self, Matrix.Diagonal((1, -1, 1, 1)))

    def build(self, name, origin=None, angle=32, mat="tech"):
        v = np.vstack(self.v)
        if origin is None:
            origin = (v.min(0) + v.max(0)) / 2
        origin = np.asarray(origin, float)
        me = bpy.data.meshes.new(name)
        me.from_pydata((v - origin).tolist(), [], self.f)
        me.validate(verbose=False)
        ob = finish(name, me, origin, mat)
        if len(me.polygons) == len(self.c):
            paint_faces(me, self.c)
        else:
            paint_faces(me, [self.c[0]] * len(me.polygons))
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(angle))
        return ob


def paint_faces(me, classes):
    col = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    uv = me.uv_layers.new(name="pbr")
    n = len(me.loops)
    rgba, uvs = np.empty((n, 4)), np.empty((n, 2))
    for p, c in zip(me.polygons, classes):
        rgb, rough, metal = C[c]
        s, e = p.loop_start, p.loop_start + p.loop_total
        rgba[s:e] = (*rgb, rough)
        uvs[s:e] = (metal, 0)
    col.data.foreach_set("color", rgba.ravel())
    uv.data.foreach_set("uv", uvs.ravel())
    me.color_attributes.active_color = col


def finish(name, me, origin, mat):
    ob = bpy.data.objects.new(name, me)
    ob.location = Vector(origin)
    me.materials.append(material(mat))
    bpy.context.scene.collection.objects.link(ob)
    return ob


# ---------------------------------------------------------------- transforms
def xf(v, m):
    a = np.array(m)
    return np.asarray(v) @ a[:3, :3].T + a[:3, 3]


def T(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


def R(axis, deg):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def S(x=1, y=1, z=1):
    return Matrix.Diagonal((x, y, z, 1))


def align(a, b):
    """Matrix placing local +Z from point a towards point b."""
    a, b = Vector(a), Vector(b)
    q = (b - a).to_track_quat("Z", "Y")
    return Matrix.Translation(a) @ q.to_matrix().to_4x4()


# ---------------------------------------------------------------- primitives
def _bm(bm):
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    v = np.array([x.co[:] for x in bm.verts]) if bm.verts else np.zeros((0, 3))
    f = [tuple(x.index for x in q.verts) for q in bm.faces]
    bm.free()
    return v, f


def _bevel(bm, b, seg, angle=30):
    if b <= 0:
        return
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle)]
    bmesh.ops.bevel(bm, geom=es, offset=b, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)


def box(sx, sy, sz, bevel=0.004, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    _bevel(bm, min(bevel, 0.49 * min(sx, sy, sz)), seg)
    return _bm(bm)


def cyl(r, h, n=32, bevel=0.0015, r2=None, seg=1):
    """Cylinder on local Z, centred."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    _bevel(bm, min(bevel, 0.4 * h, 0.4 * r), seg, 40)
    return _bm(bm)


def ring(ro, ri, h, n=48, b=0.001):
    b = min(b, (ro - ri) * 0.4, h * 0.4)
    return revolve([(ri, -h / 2 + b), (ri + b, -h / 2), (ro - b, -h / 2), (ro, -h / 2 + b),
                    (ro, h / 2 - b), (ro - b, h / 2), (ri + b, h / 2), (ri, h / 2 - b)], n, closed=True)


def revolve(profile, n=48, closed=False, sweep=360.0, start=0.0):
    """Revolve (radius, z) points about local Z. Points run so that faces look outwards."""
    p = np.asarray(profile, float)
    full = abs(sweep) >= 359.999
    k = n if full else n + 1
    ang = np.radians(start) + np.radians(sweep) * np.arange(k) / n
    v = np.stack([np.outer(np.cos(ang), p[:, 0]), np.outer(np.sin(ang), p[:, 0]), np.tile(p[:, 1], (k, 1))], -1)
    m = len(p)
    f = []
    for i in range(n):
        j = (i + 1) % k
        for a in range(m if closed else m - 1):
            b = (a + 1) % m
            q = (i * m + a, j * m + a, j * m + b, i * m + b)
            if p[a, 0] < 1e-9:
                q = (q[0], q[2], q[3])
            elif p[b, 0] < 1e-9:
                q = (q[0], q[1], q[2])
            f.append(q)
    if not full and closed:
        f.append(tuple(reversed(range(m))))
        f.append(tuple((k - 1) * m + a for a in range(m)))
    return clean(v.reshape(-1, 3), f)


def clean(v, f, dist=1e-6, recalc=False):
    bm = bmesh.new()
    vs = [bm.verts.new(x) for x in v]
    for q in f:
        try:
            bm.faces.new([vs[i] for i in q])
        except ValueError:
            pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-7)
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _bm(bm)


def catmull(pts, n=8, closed=False):
    p = np.asarray(pts, float)
    m = len(p)
    out = []
    for i in range(m if closed else m - 1):
        if closed:
            a, b, c, d = (p[(i + k) % m] for k in (-1, 0, 1, 2))
        else:
            b, c = p[i], p[i + 1]
            a = p[i - 1] if i else 2 * b - c
            d = p[i + 2] if i + 2 < m else 2 * c - b
        # centripetal knots keep the curve free of loops
        t = [0.0]
        for u, w in ((a, b), (b, c), (c, d)):
            t.append(t[-1] + max(np.linalg.norm(w - u), 1e-9) ** 0.5)
        for s in np.linspace(t[1], t[2], n, endpoint=False):
            A1 = ((t[1] - s) * a + (s - t[0]) * b) / (t[1] - t[0])
            A2 = ((t[2] - s) * b + (s - t[1]) * c) / (t[2] - t[1])
            A3 = ((t[3] - s) * c + (s - t[2]) * d) / (t[3] - t[2])
            B1 = ((t[2] - s) * A1 + (s - t[0]) * A2) / (t[2] - t[0])
            B2 = ((t[3] - s) * A2 + (s - t[1]) * A3) / (t[3] - t[1])
            out.append(((t[2] - s) * B1 + (s - t[1]) * B2) / (t[2] - t[1]))
    if not closed:
        out.append(p[-1])
    return np.array(out)


def frames(path, closed=False):
    p = np.asarray(path, float)
    t = np.gradient(p, axis=0)
    if closed:
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    u = np.cross(t[0], (0, 0, 1))
    if np.linalg.norm(u) < 1e-3:
        u = np.cross(t[0], (0, 1, 0))
    u /= np.linalg.norm(u)
    us = [u]
    for i in range(1, len(p)):
        u = us[-1] - t[i] * np.dot(us[-1], t[i])
        us.append(u / (np.linalg.norm(u) + 1e-12))
    us = np.array(us)
    return p, t, us, np.cross(t, us)


def tube(path, r, n=16, smooth=8, closed=False, caps=True):
    """Sweep a circle; r may be a number or one radius per control point."""
    pts = np.asarray(path, float)
    rad = np.full(len(pts), r) if np.isscalar(r) else np.asarray(r, float)
    if smooth:
        q = catmull(np.column_stack([pts]), smooth, closed)
        s = np.linspace(0, len(pts) - 1, len(q))
        rad = np.interp(s, np.arange(len(pts)), rad)
        pts = q
    p, t, u, w = frames(pts, closed)
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    v = p[:, None] + rad[:, None, None] * (np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * w[:, None])
    k = len(p)
    f = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % k) * n + (j + 1) % n, ((i + 1) % k) * n + j)
         for i in range(k if closed else k - 1) for j in range(n)]
    if caps and not closed:
        f += [tuple(reversed(range(n))), tuple((k - 1) * n + j for j in range(n))]
    return v.reshape(-1, 3), f


def pipe(path, r, wall=0.0015, n=16, smooth=8):
    """Open tube with a wall, so a cut shows a real thickness."""
    a, fa = tube(path, r, n, smooth, caps=False)
    b, fb = tube(path, r - wall, n, smooth, caps=False)
    o = len(a)
    f = fa + [tuple(reversed([i + o for i in q])) for q in fb]
    last = len(a) - n
    for j in range(n):
        k = (j + 1) % n
        f.append((k, j, o + j, o + k))
        f.append((last + j, last + k, o + last + k, o + last + j))
    return np.vstack([a, b]), f


def spring(r, wire, h, turns, n=10, per=20):
    s = np.linspace(0, 1, int(turns * per) + 1)
    a = s * turns * 2 * np.pi
    # end coils lie nearly flat, like a ground spring
    z = h * np.interp(s, [0, 1 / turns * 0.8, 1 - 1 / turns * 0.8, 1], [0, wire * 1.6 / h, 1 - wire * 1.6 / h, 1])
    return tube(np.column_stack([r * np.cos(a), r * np.sin(a), z]), wire, n, 0)


def sweep(path, section, smooth=8, closed=False, scale=None):
    """Sweep a closed 2D section (u, w) along a path."""
    pts = catmull(path, smooth, closed) if smooth else np.asarray(path, float)
    p, t, u, w = frames(pts, closed)
    sec = np.asarray(section, float)
    n, k = len(sec), len(p)
    sc = np.ones(k) if scale is None else np.interp(np.linspace(0, 1, k), np.linspace(0, 1, len(scale)), scale)
    v = p[:, None] + sc[:, None, None] * (sec[None, :, :1] * u[:, None] + sec[None, :, 1:] * w[:, None])
    f = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % k) * n + (j + 1) % n, ((i + 1) % k) * n + j)
         for i in range(k if closed else k - 1) for j in range(n)]
    if not closed:
        f += [tuple(reversed(range(n))), tuple((k - 1) * n + j for j in range(n))]
    return clean(v.reshape(-1, 3), f, recalc=True)


def rrect(w, h, r, n=5):
    r = min(r, w / 2 - 1e-5, h / 2 - 1e-5)
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for a in np.radians(np.linspace(a0, a0 + 90, n)):
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return np.array(out)


def round_poly(pts, r, n=6):
    """Round the corners of a polygon. r is one radius or one per corner."""
    p = np.asarray(pts, float)
    m = len(p)
    rs = [r] * m if np.isscalar(r) else r
    out = []
    for i in range(m):
        a, b, c = p[i - 1], p[i], p[(i + 1) % m]
        u, w = a - b, c - b
        lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        d = min(rs[i], 0.49 * lu, 0.49 * lw)
        if d < 1e-6:
            out.append(b)
            continue
        s, e = b + u / lu * d, b + w / lw * d
        for t in np.linspace(0, 1, n):
            out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e)
    return np.array(out)


def area2(p):
    return 0.5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])


def inside(q, poly):
    q = np.atleast_2d(q)
    x, y = q[:, 0:1], q[:, 1:2]
    a, b = poly, np.roll(poly, -1, 0)
    c = (a[:, 1] > y) != (b[:, 1] > y)
    with np.errstate(divide="ignore", invalid="ignore"):
        xi = (b[:, 0] - a[:, 0]) * (y - a[:, 1]) / (b[:, 1] - a[:, 1]) + a[:, 0]
    return (np.sum(c & (x < xi), 1) % 2) == 1


def cdt(outer, holes=(), pts=None):
    """Triangulate a polygon with holes and optional interior points."""
    loops = [np.asarray(outer, float)] + [np.asarray(h, float) for h in holes]
    vs, es, k = [], [], 0
    for lp in loops:
        vs.append(lp)
        es += [(k + i, k + (i + 1) % len(lp)) for i in range(len(lp))]
        k += len(lp)
    if pts is not None and len(pts):
        vs.append(pts)
    allv = np.vstack(vs)
    v, _, f, orig, _, _ = delaunay_2d_cdt([Vector(p) for p in allv], es, [], 0, 1e-7)
    v = np.array([p[:] for p in v])
    f = np.array([q for q in f if len(q) == 3])
    cen = v[f].mean(1)
    keep = inside(cen, loops[0])
    for h in loops[1:]:
        keep &= ~inside(cen, h)
    return v, f[keep], orig


def extrude(poly, h, bevel=0.003, seg=2, holes=()):
    """Extrude a 2D outline along local Z, centred, with bevelled rims."""
    poly = np.asarray(poly, float)
    if area2(poly) < 0:
        poly = poly[::-1]
    v, f, _ = cdt(poly, holes)
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, -h / 2)) for x, y in v]
    for t in f:
        a, b, c = v[t]
        ccw = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0
        t = t if ccw else t[::-1]
        bm.faces.new([lo[i] for i in reversed(t)])
    ext = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces), use_keep_orig=True)
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 1.2
              and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=es, offset=min(bevel, h * 0.45), segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    return _bm(bm)


def boolean(a, b, op="DIFFERENCE"):
    """Exact boolean of two (v, f) solids."""
    obs = []
    for v, f in (a, b):
        me = bpy.data.meshes.new("tmp")
        me.from_pydata([tuple(p) for p in v], [], f)
        ob = bpy.data.objects.new("tmp", me)
        bpy.context.scene.collection.objects.link(ob)
        obs.append(ob)
    md = obs[0].modifiers.new("b", "BOOLEAN")
    md.operation, md.object, md.solver = op, obs[1], "EXACT"
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obs[0].evaluated_get(dg).to_mesh()
    v = np.array([p.co[:] for p in ev.vertices])
    f = [tuple(p.vertices) for p in ev.polygons]
    for ob in obs:
        bpy.data.meshes.remove(ob.data)
    return v, f


def join(*parts):
    v, f, n = [], [], 0
    for a, b in parts:
        v.append(np.asarray(a))
        f += [tuple(i + n for i in q) for q in b]
        n += len(a)
    return np.vstack(v), f


def at(vf, m):
    return xf(vf[0], m), vf[1]


def bolt(r=0.006, h=0.006):
    """Hexagon head with a washer face, standing on local Z = 0."""
    return join(at(cyl(r * 1.35, h * 0.25, 16, 0.0004), T(0, 0, h * 0.12)), at(cyl(r, h, 6, 0.0006), T(0, 0, h * 0.62)))


def gear(r, h, teeth, depth=None, bore=0.0):
    d = depth or r * 0.09
    a = np.linspace(0, 2 * np.pi, teeth * 4, endpoint=False)
    rad = np.tile([r - d, r, r, r - d], teeth)
    p = np.column_stack([rad * np.cos(a), rad * np.sin(a)])
    holes = []
    if bore:
        b = np.linspace(0, 2 * np.pi, 24, endpoint=False)
        holes = [np.column_stack([bore * np.cos(b), bore * np.sin(b)])]
    return extrude(p, h, 0.0006, 1, holes)


def export(path):
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_yup=True, export_apply=False,
                              export_normals=True, export_texcoords=True, export_vertex_color="ACTIVE",
                              export_materials="EXPORT", export_animations=False, export_extras=True)


_material = material


def material(name):  # noqa: F811  exterior-only looks live here so the base table stays short
    known = name in bpy.data.materials
    m = _material(name)
    if known:
        return m
    b = m.node_tree.nodes["Principled BSDF"]
    if name in ("lens", "lens_red"):
        b.inputs["Base Color"].default_value = (0.02, 0.02, 0.022, 1) if name == "lens" else (0.10, 0.004, 0.004, 1)
        b.inputs["Roughness"].default_value = 0.02
        b.inputs["Alpha"].default_value = 0.28 if name == "lens" else 0.55
    elif name == "carbon":
        b.inputs["Base Color"].default_value = (0.016, 0.017, 0.018, 1)
        b.inputs["Roughness"].default_value = 0.35
        b.inputs["Coat Weight"].default_value = 1
        b.inputs["Coat Roughness"].default_value = 0.03
    return m
