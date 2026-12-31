"""
Makes raw/extra.glb: parts that raw/body.glb lacks, mislabels or draws badly. build-models.mjs lets them replace
the same names in body.glb.

  blender -b --factory-startup --disable-autoexec <Z-Anatomy Startup.blend> --python tools/make-extra-models.py -- <folder with FMA7204.stl and FMA7205.stl> raw/extra.glb

Sources: Z-Anatomy (downloaded 2026-12-31, CC BY-SA 4.0) and BodyParts3D kidneys (CC BY 4.0).
"""
import sys

import bmesh
import bpy
from mathutils import Matrix

stl_dir, out = sys.argv[sys.argv.index("--") + 1:]
src = bpy.data.objects
made = []


def add(name, bm):
    bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    me.shade_smooth()
    ob = bpy.data.objects.new("extra", me)
    made.append((name, ob))
    return ob


def world_mesh(ob, keep=("SUBSURF",)):
    """The object as drawn, in world space. Solidify is dropped: it only adds an inner wall nobody sees."""
    for m in ob.modifiers:
        m.show_viewport = m.type in keep
        if m.type == "SUBSURF":
            m.levels = max(m.levels, 1)
    bpy.context.view_layer.update()
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    bm = bmesh.new()
    bm.from_mesh(ev.to_mesh())
    bm.transform(ob.matrix_world)
    ev.to_mesh_clear()
    return bm


def cut(ob, z, above, below):
    """Split a hollow organ at a height and close both ends."""
    for name, sign in ((above, 1), (below, -1)):
        bm = world_mesh(ob)
        r = bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, z), plane_no=(0, 0, sign), clear_inner=True)
        bmesh.ops.holes_fill(bm, edges=[e for e in r["geom_cut"] if isinstance(e, bmesh.types.BMEdge)])
        add(name, bm)


# Z-Anatomy draws the large bowel as three tubes and the small bowel after the duodenum as one.
# Heights are in metres, read off the bones and the ileocaecal junction of the same model.
cut(src["Ascending colon"], 0.968, "Ascending colon", "Caecum")  # where the ileum enters
cut(src["Descending colon"], 0.955, "Descending colon", "Sigmoid colon")  # pelvic brim
cut(src["Sigmoid colon"], 0.835, "Rectum", "Anal canal")  # pelvic floor; this tube starts at S3

# Small bowel: the first two fifths are jejunum, the rest ileum. The curve starts at the caecum.
bowel = src["Jejunum"]
pts = [(p.co.copy(), p.handle_left.copy(), p.handle_right.copy()) for p in bowel.data.splines[0].bezier_points]
length = [0.0]
for a, b in zip(pts, pts[1:]):
    length.append(length[-1] + (b[0] - a[0]).length)
split = next(i for i, v in enumerate(length) if v >= 0.6 * length[-1])
for name, part in (("Ileum", pts[: split + 1]), ("Jejunum", pts[split:])):
    ob = bowel.copy()
    ob.data = bowel.data.copy()
    ob.data.splines.clear()
    s = ob.data.splines.new("BEZIER")
    s.bezier_points.add(len(part) - 1)
    for p, (co, left, right) in zip(s.bezier_points, part):
        p.handle_left_type = p.handle_right_type = "FREE"
        p.co, p.handle_left, p.handle_right = co, left, right
    ob.data.resolution_u, ob.data.bevel_resolution = 5, 3
    ob.data.use_fill_caps = True
    bpy.context.scene.collection.objects.link(ob)
    add(name, world_mesh(ob))

add("Oesophagus", world_mesh(src["Oesophagus"]))

# far too heavy in the source
for side in "lr":
    ob = src[f"Central retinal artery.{side}"]
    ob.data.resolution_u, ob.data.bevel_resolution = 2, 0
    add(ob.name, world_mesh(ob))

# body.glb was exported without smoothing, which leaves these as boxes
for n in ("Superior parathyroid gland", "Inferior parathyroid gland", "Epididymis", "Testis", "Seminal gland"):
    for side in "lr":
        ob = src[f"{n}.{side}"]
        smooth = next((m for m in ob.modifiers if m.type == "SUBSURF"), None) or ob.modifiers.new("smooth", "SUBSURF")
        smooth.levels = 2
        add(ob.name, world_mesh(ob))

# right-sided vessels whose name does not match the left one in the source
for name, wrong in (
    ("Insular branches of middle cerebral artery (M2-segment).r", "Insular branches of middle cerebral artery (M2).r"),
    ("Right testicular artery", "Right testicular artery.r"),
    ("Descending branch of lateral circumflex femoral artery.r", "Descending branch of lateral circumflex femoral artery"),
):
    add(name, world_mesh(src[wrong]))


# The source draws the "straight sinus" in front of the brainstem. Drawn again where the falx meets the tentorium:
# from the back end of the inferior sagittal sinus to the confluence of the sinuses.
def points(name):
    ob = src[name]
    return [ob.matrix_world @ p.co.to_3d() for s in ob.data.splines for p in (s.bezier_points or s.points)]


line = bpy.data.curves.new("line", "CURVE")
line.dimensions = "3D"
line.bevel_depth, line.bevel_resolution, line.use_fill_caps = 0.0015, 3, True
ends = max(points("Inferior sagittal sinus"), key=lambda p: p.y), max((p for p in points("Transverse sinus.l") if abs(p.x) < 0.006), key=lambda p: p.y)
s = line.splines.new("POLY")
s.points.add(1)
for p, co in zip(s.points, ends):
    p.co = (*co, 1)
ob = bpy.data.objects.new("line", line)
bpy.context.scene.collection.objects.link(ob)
add("Straight sinus", world_mesh(ob))

# BodyParts3D kidneys (millimetres). Scale from 14 organs both models share; the shift lines each kidney up with its own renal vessels.
for fma, name, shift in ((7204, "Kidney.r", (4.5, -13.5, 1.0)), (7205, "Kidney.l", (3.0, -2.0, 3.5))):
    bpy.ops.wm.stl_import(filepath=f"{stl_dir}/FMA{fma}.stl")
    ob = bpy.context.object
    ob.modifiers.new("fewer", "DECIMATE").ratio = 0.4
    bm = world_mesh(ob, keep=("DECIMATE",))
    place = Matrix.Translation((3.0, 92.3, 21.6)) @ Matrix.Diagonal((1.0166, 0.966, 1.0198, 1))
    bm.transform(Matrix.Scale(0.001, 4) @ Matrix.Translation(shift) @ place)
    add(name, bm)

for name, ob in made:  # rename only now: the source objects still use these names
    if name in src:
        src[name].name = f"old {name}"
    ob.name = name
scene = bpy.data.scenes.new("extra")
for _, ob in made:
    scene.collection.objects.link(ob)
bpy.context.window.scene = scene
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_active_scene=True, export_yup=True, export_materials="NONE", export_animations=False)
for name, ob in made:
    zs = [v.co.z for v in ob.data.vertices]
    print("MADE", name, len(ob.data.polygons), "triangles, height %.3f to %.3f" % (min(zs), max(zs)))
    assert len(ob.data.polygons) >= 12, name
