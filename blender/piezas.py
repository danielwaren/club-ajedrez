"""Modela las seis piezas Staunton y las exporta a GLB para la web.

Uso:
  blender -b -P blender/piezas.py                 # exporta las 6 piezas (completa + ligera)
  blender -b -P blender/piezas.py -- --preview    # además renderiza blender/out/piezas_preview.png
  blender -b -P blender/piezas.py -- --solo n --preview

Salida: public/models/chess/{king,queen,bishop,knight,rook,pawn}.glb y *-lite.glb
Convenciones (glTF, Y arriba): pivote en el centro de la base, base en y=0,
la "cara" de la pieza (hocico del caballo, corte del alfil) mira a +X.
Cada GLB lleva dos mallas: "body" (cuerpo torneado/tallado) y "felt" (fieltro
de la base). Los materiales de la web se asignan en código (marfil/ébano); los
del GLB son una referencia PBR neutra.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "models", "chess")
PREVIEW = os.path.join(ROOT, "blender", "out")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(PREVIEW, exist_ok=True)

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
DO_PREVIEW = "--preview" in ARGS
SOLO = ARGS[ARGS.index("--solo") + 1] if "--solo" in ARGS else None

NAMES = {"k": "king", "q": "queen", "b": "bishop", "n": "knight", "r": "rook", "p": "pawn"}
FELT = 0.008  # grosor del fieltro: el cuerpo se apoya sobre él

# ───────────────────────── perfiles ─────────────────────────


def arc(cx, cy, r, a0, a1, n=10):
    pts = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        pts.append((max(0.0, cx + r * math.cos(a)), cy + r * math.sin(a)))
    return pts


def spline(pts, n):
    """Catmull-Rom uniforme: tramos torneados suaves."""
    out = []
    seg = len(pts) - 1
    for i in range(n + 1):
        t = i / n * seg
        k = min(int(t), seg - 1)
        u = t - k
        p0, p1, p2, p3 = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, seg)]
        res = []
        for d in range(2):
            v0 = (p2[d] - p0[d]) * 0.5
            v1 = (p3[d] - p1[d]) * 0.5
            t2, t3 = u * u, u * u * u
            res.append((2 * p1[d] - 2 * p2[d] + v0 + v1) * t3 + (-3 * p1[d] + 3 * p2[d] - 2 * v0 - v1) * t2 + v0 * u + p1[d])
        out.append(tuple(res))
    return out


def plinth(r):
    """Peana Staunton: plinto biselado, caveto, toro grueso y junquillo."""
    return [
        (0, 0), (r, 0), (r + 0.01, 0.008), (r + 0.012, 0.04), (r + 0.004, 0.052),
        *spline([(r - 0.004, 0.056), (r - 0.022, 0.066), (r - 0.03, 0.08)], 4),
        *arc(r - 0.058, 0.108, 0.04, -70, 90, 10),
        (r - 0.07, 0.15),
        *arc(r - 0.082, 0.163, 0.014, -90, 90, 8),
        (r - 0.1, 0.18),
    ]


def collar(y, r, neck):
    """Collarín: toro, garganta y junquillo."""
    return [
        (neck + 0.015, y - 0.01),
        *arc(r - 0.02, y + 0.02, 0.022, -90, 90, 8),
        (neck + 0.03, y + 0.05),
        *arc(r - 0.04, y + 0.064, 0.013, -90, 90, 6),
        (neck + 0.005, y + 0.082),
    ]


def profile(t, q):
    if t == "p":
        return [
            *plinth(0.29),
            *spline([(0.19, 0.185), (0.16, 0.21), (0.13, 0.27), (0.112, 0.34), (0.102, 0.41), (0.1, 0.44)], q),
            (0.15, 0.448), *arc(0.162, 0.462, 0.014, -90, 90, 6), (0.14, 0.478), (0.09, 0.49),
            *arc(0, 0.61, 0.132, -62, 90, q),
        ]
    if t == "r":
        return [
            *plinth(0.33),
            *spline([(0.23, 0.185), (0.215, 0.21), (0.205, 0.3), (0.2, 0.42), (0.205, 0.52), (0.222, 0.58), (0.245, 0.612)], q),
            *arc(0.255, 0.628, 0.017, -90, 90, 6), (0.248, 0.65),
            (0.236, 0.662), (0.236, 0.9), (0.228, 0.91), (0.168, 0.91), (0.16, 0.9), (0.16, 0.84), (0, 0.84),
        ]
    if t == "n":
        return [*plinth(0.33), (0.236, 0.19), (0.226, 0.215), *arc(0.236, 0.233, 0.016, -90, 90, 6), (0.21, 0.255), (0.19, 0.27), (0, 0.27)]
    if t == "b":
        return [
            *plinth(0.31),
            *spline([(0.21, 0.185), (0.17, 0.21), (0.135, 0.28), (0.115, 0.38), (0.102, 0.47), (0.097, 0.53)], q),
            *collar(0.545, 0.18, 0.088),
            *spline([(0.088, 0.64), (0.125, 0.69), (0.155, 0.75), (0.162, 0.81), (0.152, 0.87), (0.125, 0.925), (0.08, 0.972), (0.03, 0.998)], q),
            (0.022, 1.004), *arc(0, 1.042, 0.04, -55, 90, 10),
        ]
    if t == "q":
        return [
            *plinth(0.345),
            *spline([(0.245, 0.185), (0.205, 0.215), (0.165, 0.29), (0.137, 0.4), (0.12, 0.52), (0.115, 0.62), (0.117, 0.66)], q),
            *collar(0.675, 0.215, 0.118),
            *spline([(0.118, 0.77), (0.132, 0.85), (0.162, 0.94), (0.196, 1.01), (0.222, 1.05)], q),
            (0.228, 1.062), (0.228, 1.1), (0.218, 1.108), (0.196, 1.104), (0.17, 1.075),
            *spline([(0.15, 1.075), (0.13, 1.1), (0.095, 1.142), (0.05, 1.165), (0.03, 1.17)], max(4, q // 2)),
            (0.026, 1.18), *arc(0, 1.222, 0.046, -55, 90, 10),
        ]
    if t == "k":
        return [
            *plinth(0.36),
            *spline([(0.26, 0.185), (0.225, 0.205), (0.19, 0.25), (0.168, 0.3), (0.152, 0.38), (0.14, 0.47), (0.132, 0.56), (0.129, 0.64), (0.132, 0.7)], q * 2),
            *collar(0.712, 0.232, 0.135),
            *spline([(0.137, 0.81), (0.137, 0.86), (0.146, 0.92), (0.165, 0.98), (0.19, 1.035), (0.213, 1.078), (0.228, 1.098)], q * 2),
            (0.238, 1.104), (0.24, 1.124), (0.226, 1.134), (0.196, 1.138),
            *spline([(0.176, 1.146), (0.152, 1.165), (0.12, 1.188), (0.08, 1.204), (0.042, 1.212)], q),
            (0.034, 1.222), *arc(0, 1.254, 0.04, -40, 90, 10),
        ]
    raise ValueError(t)


# ───────────────────────── utilidades de malla ─────────────────────────


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def activate(ob):
    bpy.context.view_layer.update()
    for o in list(bpy.context.selected_objects):
        if o:
            o.select_set(False)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)


def lathe(name, prof, segs):
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, z)) for r, z in prof]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1) if (verts[i].co - verts[i + 1].co).length > 1e-6]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1), steps=segs, angle=2 * math.pi, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me))


def apply_all(ob):
    activate(ob)
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def cut(ob, cutter, op="DIFFERENCE"):
    """Booleana exacta y limpieza del cortador."""
    mod = ob.modifiers.new("bool", "BOOLEAN")
    mod.operation = op
    mod.solver = "EXACT"
    mod.object = cutter
    apply_all(ob)
    bpy.data.objects.remove(cutter, do_unlink=True)


def box(size, loc, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return ob


def sphere(r, loc, scale=(1, 1, 1), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    ob = bpy.context.active_object
    ob.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return ob


def cylinder(r, depth, loc, rot=(0, 0, 0), seg=24):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=seg)
    return bpy.context.active_object


def join(objs):
    activate(objs[0])
    for o in objs[1:]:
        o.select_set(True)
    bpy.ops.object.join()
    return bpy.context.active_object


def finish(ob, angle=32):
    """Normales suaves con aristas vivas donde el ángulo lo pide."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    lim = math.radians(angle)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim:
            e.smooth = False
    bm.to_mesh(ob.data)
    bm.free()


def cyl_uv(ob, height):
    """UV cilíndricas: u alrededor del eje, v a lo alto (la veta corre vertical)."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        # Centro del polígono para no partir la costura dentro de una cara.
        c = poly.center
        uc = math.atan2(c.y, c.x) / (2 * math.pi) + 0.5
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = math.atan2(co.y, co.x) / (2 * math.pi) + 0.5
            if abs(u - uc) > 0.5:
                u += 1 if uc > u else -1
            uv.data[li].uv = (u, co.z / height)


# ───────────────────────── detalles ─────────────────────────


def king_cross(segs_hi):
    """Cruz patada biselada sobre la bola."""
    n = 0.016
    pts = []

    def quad(p0, c, p1, k=6):
        for i in range(1, k + 1):
            t = i / k
            pts.append(tuple((1 - t) ** 2 * p0[j] + 2 * (1 - t) * t * c[j] + t * t * p1[j] for j in range(2)))

    start = (0.034, -0.12)
    pts.append(start)
    quad(start, (n, -0.05), (n, -n))
    quad((n, -n), (0.05, -n), (0.08, -0.034))
    pts.append((0.08, 0.034))
    quad((0.08, 0.034), (0.05, n), (n, n))
    quad((n, n), (n, 0.045), (0.03, 0.07))
    pts.append((-0.03, 0.07))
    quad((-0.03, 0.07), (-n, 0.045), (-n, n))
    quad((-n, n), (-0.05, n), (-0.08, 0.034))
    pts.append((-0.08, -0.034))
    quad((-0.08, -0.034), (-0.05, -n), (-n, -n))
    quad((-n, -n), (-n, -0.05), (-0.034, -0.12))
    depth = 0.05
    bm = bmesh.new()
    vs = [bm.verts.new((x, -depth / 2, z + 1.39)) for x, z in pts]
    face = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("cruz")
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new("cruz", me))
    bev = ob.modifiers.new("bisel", "BEVEL")
    bev.width = 0.009
    bev.segments = 3 if segs_hi else 2
    bev.limit_method = "ANGLE"
    bev.angle_limit = math.radians(30)
    apply_all(ob)
    return ob


def queen_coronet(body):
    """Ocho puntas en el borde de la corona: escotaduras redondeadas."""
    for i in range(8):
        a = (i + 0.5) / 8 * 2 * math.pi
        c = cylinder(0.034, 0.2, (math.cos(a) * 0.23, math.sin(a) * 0.23, 1.108), rot=(math.pi / 2, 0, a + math.pi / 2), seg=20)
        cut(body, c)


def bishop_mitre(body):
    """Corte diagonal de la mitra, solo en la mitad frontal (+X)."""
    slit = box((0.32, 0.5, 0.026), (0.165, 0, 0.84), rot=(math.radians(-38), 0, 0))
    cut(body, slit)


def rook_crenels(body):
    """Seis almenas: escotaduras rectas en el torreón."""
    for i in range(6):
        a = (i + 0.5) / 6 * 2 * math.pi
        b = box((0.3, 0.07, 0.1), (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.9), rot=(0, 0, a))
        cut(body, b)


def knight_head(hi):
    """Cabeza tallada: volumen con metaballs, remallado y detalles a cincel.

    Mira a +X. Los ejes: X hacia el hocico, Y lateral, Z arriba.
    """
    mb = bpy.data.metaballs.new("caballo")
    mb.resolution = 0.01
    mb.render_resolution = 0.01
    mb.threshold = 0.6
    ob = link(bpy.data.objects.new("caballo", mb))

    def el(co, size, rad=1.0, rot=(0, 0, 0), kind="ELLIPSOID", stiff=2.0):
        # `size` son medias dimensiones reales: en Blender el elipsoide visible
        # mide ≈0,574 × radio × tamaño (umbral 0,6, rigidez 2). La fusión entre
        # elementos añade volumen, por eso se encogen un poco.
        e = mb.elements.new(type=kind)
        e.co = co
        e.radius = 1.0
        e.stiffness = stiff
        e.size_x, e.size_y, e.size_z = (v / 0.574 * 0.9 for v in size)
        e.rotation = Euler(rot).to_quaternion()
        return e

    d = math.radians
    # Pecho y arranque del cuello sobre la peana.
    el((0.02, 0, 0.33), (0.175, 0.122, 0.1), 0.12)
    el((-0.01, 0, 0.43), (0.15, 0.11, 0.14), 0.12, rot=(0, d(-10), 0))
    # Cuello: arqueado hacia atrás y luego hacia delante.
    el((-0.03, 0, 0.55), (0.13, 0.105, 0.16), 0.12, rot=(0, d(-15), 0))
    el((0.0, 0, 0.68), (0.12, 0.1, 0.13), 0.11, rot=(0, d(-30), 0))
    # Cráneo y frente.
    el((0.05, 0, 0.82), (0.115, 0.095, 0.085), 0.11, rot=(0, d(-20), 0))
    # Mejilla / quijada ancha.
    el((0.075, 0, 0.72), (0.1, 0.1, 0.085), 0.1, rot=(0, d(25), 0))
    # Caña nasal y hocico, inclinados hacia abajo.
    el((0.18, 0, 0.73), (0.13, 0.072, 0.06), 0.1, rot=(0, d(32), 0))
    el((0.27, 0, 0.655), (0.06, 0.068, 0.066), 0.1, rot=(0, d(32), 0))
    # Belfo inferior.
    el((0.225, 0, 0.62), (0.07, 0.055, 0.035), 0.09, rot=(0, d(30), 0))
    # Garganta: une quijada y cuello.
    el((0.06, 0, 0.63), (0.07, 0.07, 0.07), 0.08)
    # Crin: cresta alta y estrecha por la nuca y el dorso del cuello.
    for i in range(7):
        t = i / 6
        x = -0.185 + t * 0.17 + 0.06 * math.sin(t * math.pi)
        z = 0.38 + t * 0.5
        el((x, 0, z), (0.055, 0.042, 0.075), 0.07, rot=(0, d(-20 - 25 * t), 0))
    # Orejas: hojas afiladas, ligeramente abiertas y echadas atrás.
    for s in (-1, 1):
        el((0.025, s * 0.045, 0.94), (0.022, 0.018, 0.07), 0.045, rot=(d(s * -12), d(-18), 0))

    activate(ob)
    bpy.ops.object.convert(target="MESH")
    head = bpy.context.active_object
    head.name = "cabeza"
    # Cabeza con más presencia sobre la peana (las Staunton la tallan ancha).
    me = head.data
    for v in me.vertices:
        v.co.x *= 1.16
        v.co.y *= 1.24
        v.co.z = 0.27 + (v.co.z - 0.27) * 1.1
    me.update()

    # Remallado por vóxeles y suavizado: superficie continua, sin costuras.
    head.data.remesh_voxel_size = 0.0045 if hi else 0.007
    bpy.ops.object.voxel_remesh()
    sm = head.modifiers.new("suave", "SMOOTH")
    sm.factor = 0.8
    sm.iterations = 6
    apply_all(head)

    # Detalles a cincel, colocados sobre la superficie real (rayos).
    def surf(origin, direction):
        bpy.context.view_layer.update()
        o = Vector((origin[0] * 1.16, origin[1] * 1.24, 0.27 + (origin[2] - 0.27) * 1.1))
        ok, loc, nor, _ = head.ray_cast(o, Vector(direction).normalized())
        return (loc, nor) if ok else (None, None)

    for s in (-1, 1):
        # Ojo: cuenca suave y globo apenas saliente.
        loc, nor = surf((0.1, s * 0.4, 0.805), (0, -s, 0))
        if loc is not None:
            cut(head, sphere(0.024, loc + nor * 0.008, scale=(1.2, 0.8, 0.9), seg=20))
            loc, nor = surf((0.1, s * 0.4, 0.805), (0, -s, 0))
            cut(head, sphere(0.0135, loc - nor * 0.006, scale=(1.15, 1.0, 0.9), seg=16), "UNION")
        # Ollar, en la cara frontal del hocico.
        loc, nor = surf((0.6, s * 0.032, 0.64), (-1, 0, 0))
        if loc is not None:
            cut(head, sphere(0.016, loc + nor * 0.002, scale=(1.0, 0.75, 1.3), seg=16))
        # Hueco interior de la oreja (cara frontal).
        loc, nor = surf((0.3, s * 0.045, 0.95), (-1, 0, 0))
        if loc is not None:
            cut(head, sphere(0.011, loc + nor * 0.003, scale=(0.6, 0.6, 2.2), seg=12))
    # Comisura de la boca: un corte corto y poco profundo bajo el hocico.
    for side in (-1, 1):
        loc, nor = surf((0.255, side * 0.4, 0.62), (0, -side, 0))
        if loc is not None:
            cut(head, sphere(0.01, loc + nor * 0.003, scale=(5.0, 1.0, 0.7), seg=14))
    # Mechones de la crin: surcos poco profundos que cruzan la cresta.
    for i in range(11):
        t = (i + 0.5) / 11
        x = -0.17 + t * 0.15 + 0.05 * math.sin(t * math.pi)
        z = 0.41 + t * 0.46
        x = -0.2 + t * 0.17 + 0.06 * math.sin(t * math.pi)
        loc, nor = surf((x - 0.5, 0, z - 0.08), (1, 0, 0.16))
        if loc is not None:
            g = sphere(0.013, loc + nor * 0.001, scale=(1.0, 7.0, 1.0), seg=12)
            g.rotation_euler = (math.radians(20 if i % 2 else -20), 0, 0)
            cut(head, g)
    # Separa la crin del cuello con un surco continuo a cada lado.
    for side in (-1, 1):
        for i in range(16):
            t = (i + 0.5) / 16
            x = -0.1 + t * 0.12 + 0.04 * math.sin(t * math.pi)
            z = 0.43 + t * 0.43
            loc, nor = surf((x, side * 0.4, z), (0, -side, 0))
            if loc is not None:
                cut(head, sphere(0.0085, loc + nor * 0.003, scale=(1.0, 0.7, 2.6), seg=10))

    # Densidad final.
    dec = head.modifiers.new("dec", "DECIMATE")
    dec.ratio = 0.22 if hi else 0.1
    apply_all(head)
    return head


# ───────────────────────── pieza completa ─────────────────────────


def build(t, hi=True):
    segs = 96 if hi else 40
    q = 16 if hi else 7
    body = lathe(f"{t}_cuerpo", profile(t, q), segs)
    if t == "k":
        body = join([body, king_cross(hi)])
    elif t == "q":
        queen_coronet(body)
    elif t == "b":
        bishop_mitre(body)
    elif t == "r":
        rook_crenels(body)
    elif t == "n":
        body = join([body, knight_head(hi)])
    if t == "q":
        pearls = []
        for i in range(8):
            a = i / 8 * 2 * math.pi
            pearls.append(sphere(0.019, (math.cos(a) * 0.226, math.sin(a) * 0.226, 1.106), seg=14 if hi else 8))
        body = join([body] + pearls)
    finish(body, 34 if t != "n" else 60)
    # Sube el cuerpo sobre el fieltro.
    body.location.z = FELT
    activate(body)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    height = max(v.co.z for v in body.data.vertices)
    cyl_uv(body, height)
    body.name = "body"
    body.data.name = "body"

    r = profile(t, 4)[1][0]
    felt = cylinder(r - 0.004, FELT, (0, 0, FELT / 2), seg=segs)
    bpy.ops.object.transform_apply(location=True)
    finish(felt, 30)
    cyl_uv(felt, 1)
    felt.name = "felt"
    felt.data.name = "felt"
    return body, felt


def materials():
    def pr(name, col, rough, coat=0.0, sheen=0.0):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*col, 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Sheen Weight"].default_value = sheen
        return m

    return pr("marfil", (0.78, 0.68, 0.52), 0.38, 0.5), pr("fieltro", (0.03, 0.07, 0.045), 1.0, 0, 0.6)


def export(t, hi):
    reset()
    ivory, felt_m = materials()
    body, felt = build(t, hi)
    body.data.materials.append(ivory)
    felt.data.materials.append(felt_m)
    activate(body)
    felt.select_set(True)
    name = NAMES[t] + ("" if hi else "-lite")
    path = os.path.join(OUT_DIR, name + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_draco_position_quantization=15,
        export_draco_normal_quantization=11,
        export_draco_texcoord_quantization=12,
    )
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    print(f"[piezas] {name}: {tris} triángulos, alto {max(v.co.z for v in body.data.vertices):.3f}, {os.path.getsize(path) // 1024} KB")


def preview():
    """Render de control (Workbench): las seis piezas en fila y el caballo de cerca."""
    reset()
    ivory, _ = materials()
    order = ["r", "n", "b", "q", "k", "p"] if not SOLO else [SOLO, SOLO]
    for i, t in enumerate(order):
        body, felt = build(t, True)
        for o in (body, felt):
            o.location.x = (i - (len(order) - 1) / 2) * (0.85 if not SOLO else 0.7)
            o.rotation_euler.z = math.radians(-60 if not SOLO else (0 if i == 0 else -55)) if t in "nb" else 0
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.light = "STUDIO"
    sc.display.shading.color_type = "SINGLE"
    sc.display.shading.single_color = (0.82, 0.74, 0.6)
    sc.display.shading.show_cavity = True
    sc.display.shading.cavity_type = "BOTH"
    sc.display.shading.show_shadows = True
    sc.render.resolution_x = 1800 if not SOLO else 1400
    sc.render.resolution_y = 700 if not SOLO else 900
    sc.render.film_transparent = False
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    link(cam)
    sc.camera = cam
    if SOLO:
        cam.location = (0, -3.2, 1.0)
        cam.data.lens = 70
        target = Vector((0, 0, 0.62))
    else:
        cam.location = (0, -6.2, 1.5)
        cam.data.lens = 50
        target = Vector((0, 0, 0.62))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(PREVIEW, f"piezas_preview{'_' + SOLO if SOLO else ''}.png")
    bpy.ops.render.render(write_still=True)
    print("[piezas] preview:", sc.render.filepath)


if __name__ == "__main__":
    kinds = [SOLO] if SOLO else ["k", "q", "b", "n", "r", "p"]
    if "--no-export" not in ARGS:
        for t in kinds:
            export(t, True)
            export(t, False)
    if DO_PREVIEW:
        preview()
