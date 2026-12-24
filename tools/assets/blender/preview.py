"""Offline preview renders. Usage: blender -b -P preview.py -- out_prefix [glb ...] [--views a,b] [--surface]"""
import math
import sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).parent))
import lib
import surface as s

VIEWS = {
    "front": ((-4.6, -3.3, 0.72), (0.95, 0.0, 0.60), 42),
    "side": ((1.45, -9.5, 0.95), (1.45, 0, 0.66), 62),
    "rear": ((7.0, -3.6, 1.35), (2.0, 0.0, 0.62), 42),
    "top": ((-3.2, -2.2, 3.4), (1.2, 0, 0.5), 38),
    "nose": ((-6.5, 0, 0.75), (0, 0, 0.62), 60),
    "tail": ((9.5, 0, 0.95), (3, 0, 0.62), 60),
}


def nets(F, lo, hi, h):
    """Surface nets with vertices settled onto F = 0."""
    ax = [np.arange(a, b, h) for a, b in zip(lo, hi)]
    X, Y, Z = np.meshgrid(*ax, indexing="ij")
    v = F(X, Y, Z)
    neg = v < 0
    cnt = sum(neg[i:neg.shape[0] - 1 + i, j:neg.shape[1] - 1 + j, k:neg.shape[2] - 1 + k].astype(np.int8)
              for i in (0, 1) for j in (0, 1) for k in (0, 1))
    act = (cnt > 0) & (cnt < 8)
    idx = -np.ones(act.shape, int)
    idx[act] = np.arange(act.sum())
    c = np.argwhere(act)
    p = np.column_stack([ax[i][c[:, i]] + h / 2 for i in range(3)])
    for _ in range(8):
        val = F(p[:, 0], p[:, 1], p[:, 2])
        g = np.stack([(F(*(p + np.eye(3)[i] * 1e-3).T) - F(*(p - np.eye(3)[i] * 1e-3).T)) / 2e-3 for i in range(3)], -1)
        p = p - np.clip(val / (np.sum(g * g, 1) + 1e-9), -h, h)[:, None] * g * 0.9
    faces = []
    for a in range(3):
        b, d = (a + 1) % 3, (a + 2) % 3
        n0 = np.take(neg, range(neg.shape[a] - 1), a)
        n1 = np.take(neg, range(1, neg.shape[a]), a)
        e = np.argwhere(n0 != n1)
        e = e[(e[:, b] > 0) & (e[:, d] > 0) & (e[:, b] < act.shape[b]) & (e[:, d] < act.shape[d])]
        sgn = n0[tuple(e.T)]
        ub, ud = np.eye(3, dtype=int)[b], np.eye(3, dtype=int)[d]
        q = np.stack([idx[tuple(x.T)] for x in (e - ub - ud, e - ud, e, e - ub)], 1)
        q[~sgn] = q[~sgn][:, ::-1]
        faces.append(q[(q >= 0).all(1)])
    return p, np.vstack(faces)


def stage():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 40
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1000, 560
    sc.view_settings.view_transform = "AgX"
    try:
        pr = bpy.context.preferences.addons["cycles"].preferences
        pr.compute_device_type = "HIP"
        pr.get_devices()
        for d in pr.devices:
            d.use = d.type == "HIP"
        sc.cycles.device = "GPU"
    except Exception as e:
        print("CPU render", e)
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.012, 0.012, 0.013, 1)
    for x, y, sx, sy, e in ((1.4, 0.0, 6.5, 0.5, 260), (1.4, -2.3, 7, 0.35, 210), (1.4, 2.3, 7, 0.35, 210)):
        l = bpy.data.lights.new("l", "AREA")
        l.shape, l.size, l.size_y, l.energy = "RECTANGLE", sx, sy, e
        l.color = (1, 0.97, 0.93)
        o = bpy.data.objects.new("l", l)
        o.location = (x, y, 3.3)
        o.rotation_euler = (math.radians(-18 * np.sign(y)), 0, 0)
        sc.collection.objects.link(o)
    me = bpy.data.meshes.new("floor")
    me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
    fl = bpy.data.objects.new("floor", me)
    m = bpy.data.materials.new("floor")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.035, 0.035, 0.037, 1)
    b.inputs["Roughness"].default_value = 0.28
    me.materials.append(m)
    sc.collection.objects.link(fl)


def shoot(prefix, names, views=VIEWS):
    sc = bpy.context.scene
    for n in names:
        loc, tgt, lens = views[n]
        c = bpy.data.cameras.new(n)
        c.lens = lens
        o = bpy.data.objects.new(n, c)
        o.location = loc
        o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)
        sc.camera = o
        sc.render.filepath = f"{prefix}_{n}.png"
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]
    names = ["front", "side", "rear"]
    if "--views" in a:
        i = a.index("--views")
        names = a[i + 1].split(",")
        a = a[:i] + a[i + 2:]
    lib.reset()
    if "--surface" in a:
        def F(x, y, z):
            f = s.body(x, y, z)
            for xc, r in ((0, 0.372), (s.WB, 0.376)):
                f = np.maximum(f, -np.maximum(np.sqrt((x - xc) ** 2 + (z - s.WHEEL_Z) ** 2) - r, 0.62 - np.abs(y)))
            return f
        p, q = nets(F, (-1.0, -1.0, 0.08), (4.05, 1.0, 1.45), 0.014)
        me = bpy.data.meshes.new("skin")
        me.from_pydata(p.tolist(), [], q.tolist())
        me.shade_smooth()
        me.normals_split_custom_set_from_vertices(s.grad(F, p).tolist())
        ob = bpy.data.objects.new("skin", me)
        me.materials.append(lib.material("paint"))
        bpy.context.scene.collection.objects.link(ob)
        for x in (0, s.WB):
            for y in (-0.80, 0.80):
                lib.M().add(lib.cyl(0.338, 0.25, 64, 0.03, seg=3), "rubber", lib.T(x, y, 0.338) @ lib.R("X", 90)).build("w")
    for g in a[1:]:
        if g.endswith(".glb"):
            bpy.ops.import_scene.gltf(filepath=g)
    stage()
    shoot(a[0], names)
