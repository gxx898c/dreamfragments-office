# Furniture of the office. Rebuild: blender -b --factory-startup -P office/models.py      -> office/public/office.glb (one named object per piece; no rendering)
import bpy, os, math
from mathutils import Vector
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
M = {}
def mat(c, rough=.8):
    if c not in M:
        m = bpy.data.materials.new(c); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = [((int(c[i:i+2], 16) / 255) ** 2.2) for i in (1, 3, 5)] + [1]; b.inputs["Roughness"].default_value = rough; M[c] = m
    return M[c]
P = []
def done(o, c, bevel=0, seg=2):
    o.data.materials.append(mat(c)); P.append(o)
    for p in o.data.polygons: p.use_smooth = True
    if bevel: m = o.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = seg; m.harden_normals = True
    return o
# x right, y away from the viewer, z up; (x, y, z) = centre of the bottom
def box(x, y, z, w, d, h, c, bevel=.015, seg=2, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h / 2), rotation=rot); o = bpy.context.object; o.scale = (w, d, h); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return done(o, c, min(bevel, w / 2.1, d / 2.1, h / 2.1), seg)
def cyl(x, y, z, r, h, c, r2=None, n=20, bevel=.006, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z + h / 2), rotation=rot); return done(bpy.context.object, c, bevel)
def ball(x, y, z, sx, sy, sz, c, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1, location=(x, y, z), rotation=rot); o = bpy.context.object; o.scale = (sx, sy, sz); return done(o, c)
def piece(name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in P: o.select_set(True)
    bpy.context.view_layer.objects.active = P[0]
    bpy.ops.object.convert(target="MESH"); bpy.ops.object.join(); o = bpy.context.object
    bpy.context.scene.cursor.location = (0, 0, 0); bpy.ops.object.origin_set(type="ORIGIN_CURSOR"); bpy.ops.object.transform_apply(); o.name = o.data.name = name; P.clear()

W, W2, W3 = "#a8693c", "#8a5230", "#c98d55"   # woods
box(0, 0, .70, 1.5, .72, .05, W3, .02); box(0, -.30, .08, 1.4, .03, .62, W); [box(s * .68, .02, 0, .05, .62, .70, W2) for s in (-1, 1)]
box(.47, .1, .34, .36, .46, .34, W); [box(.47, .34, z, .12, .02, .02, "#d9b36a", .008) for z in (.42, .58)]; piece("desk")
box(0, 0, .43, .46, .46, .07, "#b5563f", .03, 3); box(0, .22, .56, .44, .06, .5, "#b5563f", .028, 3); [cyl(x, y, 0, .022, .44, W2, n=10) for x in (-.18, .18) for y in (-.18, .2)]; piece("chair")
cyl(0, 0, 0, .095, .025, "#3f6f66"); cyl(0, 0, .02, .012, .34, "#3f6f66", n=10); piece("lamp")          # the shade is made in the page, because it lights up
box(0, 0, 0, .40, .28, .018, "#5b5f73", .008); box(0, .15, .012, .40, .014, .27, "#5b5f73", .007, rot=(-.22, 0, 0)); piece("laptop")
box(0, 0, 0, 1.9, .36, .08, W2); box(0, .16, .05, 1.9, .03, 2.35, W2); [box(s * .93, 0, .05, .05, .36, 2.35, W) for s in (-1, 1)]; box(0, 0, 2.38, 1.98, .4, .05, W)
import random; random.seed(4)
B = ["#c8553d", "#e0a63b", "#3f7f78", "#3d4f80", "#efe0bf", "#8c4a5c", "#6d8a4d"]
for k in range(4):
    z = .10 + k * .57
    if k: box(0, 0, z - .03, 1.84, .34, .035, W)
    x = -.88
    while x < .8:
        if random.random() < .14: x += random.uniform(.1, .25); continue
        w = random.uniform(.045, .09); h = random.uniform(.28, .44); box(x + w / 2, -.02, z + .006, w * .94, .23, h, random.choice(B), .006, 1); x += w
piece("shelf")
C, C2 = "#3f7f78", "#4d938b"
box(0, 0, .10, 2.1, .85, .28, C, .06, 3); box(0, .34, .3, 2.1, .24, .55, C, .09, 4); [box(s * 1.0, 0, .12, .22, .88, .5, C, .08, 4) for s in (-1, 1)]; [box(s * .44, -.06, .36, .86, .66, .15, C2, .06, 4) for s in (-1, 1)]
box(-.66, .12, .5, .36, .14, .34, "#e8a92f", .06, 4, (.25, 0, .15)); [cyl(x, y, 0, .03, .12, W2, n=10) for x in (-.9, .9) for y in (-.32, .32)]; piece("sofa")
box(0, 0, .68, 3.2, 1.0, .06, W3, .025); [box(x, 0, 0, .10, .74, .68, W2, .02) for x in (-1.25, 1.25)]; box(0, 0, .22, 2.4, .07, .1, W2); piece("meeting")
cyl(0, 0, .40, .42, .04, W3, n=32, bevel=.012); cyl(0, 0, 0, .05, .4, W2); cyl(0, 0, 0, .22, .03, W2)
for x, y, c in ((-.14, -.08, "#efe0bf"), (.16, .06, "#c8553d")): cyl(x, y, .44, .042, .085, c, .048, bevel=.004); cyl(x, y, .515, .04, .012, "#4a2a18", bevel=0)
piece("coffee")
cyl(0, 0, 0, .15, .30, "#c8704a", .20); cyl(0, 0, .29, .18, .02, "#4a3222", bevel=0)
for k in range(13):
    a = k * 2.4; t = .35 + .5 * (k % 4) / 3; L = .34 + .1 * (k % 3); d = Vector((math.cos(a) * math.sin(t), math.sin(a) * math.sin(t), math.cos(t))); c = Vector((0, 0, .32)) + d * (L + .05)
    o = ball(*c, .085, .018, L * .62, ("#5c8a4a", "#477a45", "#77a257")[k % 3]); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d.to_track_quat("Z", "Y")
piece("plant")
O, O2 = "#e0913f", "#f6e3c2"                    # the cat sleeps, curled up
ball(0, 0, .10, .21, .16, .11, O); ball(-.17, -.07, .10, .092, .085, .08, O); ball(-.215, -.125, .075, .04, .03, .028, O2)
[cyl(-.17 + s * .045, -.055, .155, .03, .055, O, .002, 10, 0) for s in (-1, 1)]
[ball(.2 * math.cos(a) + .01, -.15 * math.sin(a) - .015, .045, .036, .036, .034, O if k < 7 else O2) for k in range(10) for a in [k * .23]]
[ball(x, 0, .19 - abs(x) * .25, .012, .1, .02, "#b9692a") for x in (-.03, .04, .11)]; piece("cat")
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public", "office.glb")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_texcoords=False, export_animations=False)
print("PIECES", [(o.name, len(o.data.polygons)) for o in bpy.data.objects], os.path.getsize(out))
