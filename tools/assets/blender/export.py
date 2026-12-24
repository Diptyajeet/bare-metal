"""Build packages. Usage: blender -b -P export.py -- <out_dir> <package,...>"""
import json
import sys
from pathlib import Path
import bpy
sys.path.insert(0, str(Path(__file__).parent))
import lib

out, names = sys.argv[sys.argv.index("--") + 1:][:2]
Path(out).mkdir(parents=True, exist_ok=True)
for name in names.split(","):
    lib.reset()
    if name == "body":
        import body
        body.make()
    elif name == "engine":
        import engine
        engine.make()
    else:
        import vehicle
        vehicle.SYSTEMS[name]()
        if name == "cooling":
            Path(out, "flows.json").write_text(json.dumps(vehicle.flows()))
    lib.export(Path(out, name + ".glb"))
    print("PACKAGE", name, len(bpy.data.objects))
