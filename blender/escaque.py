"""
Escaque — modelado y render de las láminas fotográficas del sitio (Blender 5.x, Cycles).

Uso:
  blender -b --factory-startup --python blender/escaque.py -- --escena estructura --calidad final
  escenas: estructura, bateria, comunidad, rey, caballo, escuela, reloj, sala  (o "todas")
  calidad: preview (640x360, rápido) | final (1600x900)

Las piezas usan los mismos perfiles que la escena Three.js (lib/pieces-geometry.ts)
para que fotografía y 3D en tiempo real sean el mismo juego.
"""
import bpy, bmesh, math, os, sys, argparse
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "blender", "out")
os.makedirs(OUT, exist_ok=True)

# ───────────────────────── utilidades ─────────────────────────


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def link(ob, col=None):
    (col or bpy.context.scene.collection).objects.link(ob)
    return ob


def arc(cx, cy, r, a0, a1, n=10):
    pts = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        pts.append((max(0.0, cx + r * math.cos(a)), cy + r * math.sin(a)))
    return pts


def spline(pts, n):
    """Catmull-Rom uniforme (equivale a THREE.SplineCurve.getPoints)."""
    out = []
    seg = len(pts) - 1
    for i in range(n + 1):
        t = i / n * seg
        k = min(int(t), seg - 1)
        u = t - k
        p0 = pts[max(k - 1, 0)]
        p1 = pts[k]
        p2 = pts[k + 1]
        p3 = pts[min(k + 2, seg)]
        res = []
        for d in range(2):
            v0 = (p2[d] - p0[d]) * 0.5
            v1 = (p3[d] - p1[d]) * 0.5
            t2, t3 = u * u, u * u * u
            res.append((2 * p1[d] - 2 * p2[d] + v0 + v1) * t3 + (-3 * p1[d] + 3 * p2[d] - 2 * v0 - v1) * t2 + v0 * u + p1[d])
        out.append(tuple(res))
    return out


def base(r):
    return [(0, 0), (r, 0), (r + 0.015, 0.02), (r + 0.015, 0.055), (r, 0.072), *arc(r - 0.045, 0.112, 0.048, -50, 90, 8)]


def collar(y, r, neck):
    return [(r - 0.01, y), (r + 0.005, y + 0.015), (r + 0.005, y + 0.03), (r - 0.012, y + 0.045), (neck + 0.02, y + 0.055),
            (r - 0.02, y + 0.065), (r - 0.012, y + 0.08), (r - 0.03, y + 0.095), (neck, y + 0.1)]


Q = 16
PROFILES = {
    "p": [*base(0.3), *spline([(0.255, 0.16), (0.2, 0.18), (0.145, 0.23), (0.12, 0.3), (0.106, 0.38), (0.1, 0.43)], Q),
          (0.16, 0.44), (0.178, 0.455), (0.178, 0.47), (0.16, 0.487), (0.09, 0.497), *arc(0, 0.618, 0.135, -60, 90, 14)],
    "r": [*base(0.33), *spline([(0.285, 0.16), (0.24, 0.175), (0.212, 0.21), (0.203, 0.3), (0.2, 0.42), (0.206, 0.52), (0.225, 0.58), (0.25, 0.61)], Q),
          (0.268, 0.625), (0.268, 0.648), (0.24, 0.664), (0.238, 0.68), (0.238, 0.8), (0.15, 0.8), (0.15, 0.78), (0, 0.78)],
    "n": [*base(0.33), (0.25, 0.17), (0.222, 0.2), (0.216, 0.235), (0.232, 0.255), (0.232, 0.28), (0.2, 0.3), (0, 0.3)],
    "b": [*base(0.31), *spline([(0.265, 0.16), (0.21, 0.18), (0.16, 0.23), (0.13, 0.31), (0.112, 0.41), (0.1, 0.5), (0.098, 0.54)], Q),
          *collar(0.545, 0.185, 0.09),
          *spline([(0.09, 0.65), (0.13, 0.7), (0.158, 0.76), (0.163, 0.82), (0.15, 0.88), (0.12, 0.935), (0.075, 0.98), (0.032, 1.005)], Q),
          *arc(0, 1.048, 0.045, -60, 90, 8)],
    "q": [*base(0.345), *spline([(0.3, 0.165), (0.245, 0.19), (0.19, 0.245), (0.15, 0.34), (0.127, 0.46), (0.117, 0.58), (0.117, 0.66)], Q),
          *collar(0.675, 0.22, 0.12), *spline([(0.12, 0.78), (0.138, 0.86), (0.172, 0.95), (0.204, 1.02), (0.218, 1.045)], Q),
          (0.2, 1.058), (0.15, 1.05), *spline([(0.135, 1.06), (0.11, 1.12), (0.07, 1.16), (0.03, 1.178)], 8),
          *arc(0, 1.232, 0.05, -60, 90, 8)],
    "k": [*base(0.355), *spline([(0.31, 0.17), (0.255, 0.2), (0.2, 0.255), (0.162, 0.36), (0.137, 0.49), (0.127, 0.63), (0.127, 0.72)], Q),
          *collar(0.735, 0.228, 0.13), *spline([(0.13, 0.84), (0.148, 0.93), (0.182, 1.03), (0.212, 1.11), (0.224, 1.13)], Q),
          (0.21, 1.146), (0.165, 1.152), *spline([(0.155, 1.17), (0.12, 1.2), (0.07, 1.218), (0.0, 1.224)], 8)],
}

# ───────────────────────── materiales ─────────────────────────

MATS = {}


def principled(name, color, rough=0.4, metal=0.0, coat=0.0, coat_rough=0.1, sss=0.0, emission=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Scale"].default_value = 0.02
    if emission:
        b.inputs["Emission Color"].default_value = (*emission, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m, b


def add_bump(m, b, scale=180.0, strength=0.04):
    nt = m.node_tree
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 6
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])


def mix_rgb(nt, fac, a, b):
    n = nt.nodes.new("ShaderNodeMix")
    n.data_type = "RGBA"
    if isinstance(fac, float):
        n.inputs[0].default_value = fac
    else:
        nt.links.new(fac, n.inputs[0])
    for idx, v in ((6, a), (7, b)):
        if isinstance(v, tuple):
            n.inputs[idx].default_value = (*v, 1) if len(v) == 3 else v
        else:
            nt.links.new(v, n.inputs[idx])
    return n.outputs[2]


def marble_layer(nt, coord, base_col, vein_col, seed):
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.inputs["Scale"].default_value = 1.6
    wave.inputs["Distortion"].default_value = 14 + seed
    wave.inputs["Detail"].default_value = 9
    wave.inputs["Detail Scale"].default_value = 1.4
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Location"].default_value = (seed * 3.1, seed * 1.7, 0)
    mapping.inputs["Rotation"].default_value = (0, 0, 0.6 + seed)
    nt.links.new(coord, mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], wave.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.0, (1, 1, 1, 1)
    el[1].position, el[1].color = 0.12, (0, 0, 0, 1)
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9
    noise.inputs["Detail"].default_value = 8
    nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
    clouded = mix_rgb(nt, noise.outputs["Fac"], tuple(c * 0.92 for c in base_col), base_col)
    return mix_rgb(nt, ramp.outputs["Color"], clouded, vein_col)


def build_materials():
    m, b = principled("Marfil", lin("#e9dfca"), rough=0.3, coat=0.55, coat_rough=0.12, sss=0.12)
    add_bump(m, b, 220, 0.015)
    MATS["w"] = m
    m, b = principled("Ebano", lin("#141210"), rough=0.24, coat=1.0, coat_rough=0.06)
    add_bump(m, b, 160, 0.02)
    MATS["b"] = m
    m, b = principled("Oro", lin("#c9a15e"), rough=0.26, metal=1.0)
    add_bump(m, b, 90, 0.05)
    MATS["gold"] = m

    # Mármol del tablero: damero (Checker) que mezcla mármol marfil y mármol negro.
    m, b = principled("Marmol", (0.8, 0.8, 0.8), rough=0.14, coat=0.7, coat_rough=0.05)
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    checker = nt.nodes.new("ShaderNodeTexChecker")
    checker.inputs["Scale"].default_value = 8.0
    checker.inputs["Color1"].default_value = (1, 1, 1, 1)
    checker.inputs["Color2"].default_value = (0, 0, 0, 1)
    nt.links.new(tc.outputs["UV"], checker.inputs["Vector"])
    light = marble_layer(nt, tc.outputs["Object"], lin("#ece3d1"), lin("#8a8070"), 0.0)
    dark = marble_layer(nt, tc.outputs["Object"], lin("#171615"), lin("#5e5b57"), 1.3)
    col = mix_rgb(nt, checker.outputs["Fac"], dark, light)
    nt.links.new(col, b.inputs["Base Color"])
    MATS["marble"] = m

    m, b = principled("Madera", lin("#2a1b12"), rough=0.38, coat=0.6, coat_rough=0.2)
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 3.0
    wave.inputs["Distortion"].default_value = 6
    wave.inputs["Detail"].default_value = 6
    wave.bands_direction = "X"
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    col = mix_rgb(nt, wave.outputs["Fac"], lin("#1a100a"), lin("#3a2516"))
    nt.links.new(col, b.inputs["Base Color"])
    MATS["wood"] = m

    MATS["floor"] = principled("Suelo", (0.006, 0.006, 0.006), rough=0.32)[0]
    MATS["table"] = principled("Mesa", lin("#120c08"), rough=0.45, coat=0.3)[0]
    MATS["glow"] = principled("Brillo", (0, 0, 0), emission=lin("#d9891f"), strength=6.0)[0]
    MATS["clockface"] = principled("Esfera", lin("#efe8d8"), rough=0.5)[0]
    MATS["black"] = principled("Negro", (0.01, 0.01, 0.01), rough=0.35)[0]
    MATS["lamp"] = principled("Bombilla", (1, 1, 1), emission=lin("#ffd9a0"), strength=25.0)[0]
    MATS["shade"] = principled("Pantalla", lin("#1b1612"), rough=0.4, metal=0.6)[0]


# ───────────────────────── geometría de piezas ─────────────────────────


def bm_lathe(bm, profile, segs, mat_index=0):
    verts = [bm.verts.new((r, 0, z)) for r, z in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)
             if (verts[i].co - verts[i + 1].co).length > 1e-6]
    res = bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1), steps=segs, angle=2 * math.pi)
    return res


def bm_torus(bm, R, r, z, seg=64, ring=12):
    rows = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        row = []
        for j in range(ring):
            b = 2 * math.pi * j / ring
            x = (R + r * math.cos(b)) * math.cos(a)
            y = (R + r * math.cos(b)) * math.sin(a)
            row.append(bm.verts.new((x, y, z + r * math.sin(b))))
        rows.append(row)
    faces = []
    for i in range(seg):
        for j in range(ring):
            a, b2 = rows[i][j], rows[(i + 1) % seg][j]
            c, d = rows[(i + 1) % seg][(j + 1) % ring], rows[i][(j + 1) % ring]
            faces.append(bm.faces.new((a, b2, c, d)))
    return faces


def bm_box(bm, size, loc):
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(loc) @ Matrix.Diagonal((*size, 1)))
    return list({f for v in res["verts"] for f in v.link_faces})


def bm_sphere(bm, r, loc, seg=20):
    res = bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r, matrix=Matrix.Translation(loc))
    return list({f for v in res["verts"] for f in v.link_faces})


def knight_outline(n=20):
    pts = [(-0.19, 0.28)]
    cur = [(-0.19, 0.28)]

    def L(p):
        pts.append(p)
        cur[0] = p

    def Qd(c, p):
        p0 = cur[0]
        for i in range(1, n + 1):
            t = i / n
            pts.append(tuple((1 - t) ** 2 * p0[k] + 2 * (1 - t) * t * c[k] + t * t * p[k] for k in range(2)))
        cur[0] = p

    def C(c1, c2, p):
        p0 = cur[0]
        for i in range(1, n + 1):
            t = i / n
            pts.append(tuple((1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * c1[k] + 3 * (1 - t) * t * t * c2[k] + t ** 3 * p[k] for k in range(2)))
        cur[0] = p

    L((0.17, 0.28))
    Qd((0.215, 0.37), (0.13, 0.45))
    Qd((0.1, 0.49), (0.14, 0.51))
    C((0.2, 0.52), (0.255, 0.53), (0.285, 0.57))
    Qd((0.315, 0.61), (0.28, 0.655))
    C((0.21, 0.72), (0.13, 0.8), (0.075, 0.86))
    L((0.06, 0.965))
    L((0.0, 0.9))
    L((-0.035, 0.955))
    L((-0.07, 0.875))
    C((-0.14, 0.84), (-0.2, 0.76), (-0.21, 0.63))
    C((-0.225, 0.5), (-0.255, 0.38), (-0.19, 0.28))
    # Quita el punto final duplicado y puntos casi iguales.
    clean = []
    for p in pts[:-1]:
        if not clean or (abs(p[0] - clean[-1][0]) + abs(p[1] - clean[-1][1])) > 1e-4:
            clean.append(p)
    return clean


def knight_head_mesh():
    depth = 0.15
    bm = bmesh.new()
    vs = [bm.verts.new((x, -depth / 2, z)) for x, z in knight_outline()]
    face = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("cabeza_tmp")
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new("cabeza_tmp", me))
    bev = ob.modifiers.new("bisel", "BEVEL")
    bev.width = 0.03
    bev.segments = 4
    bev.limit_method = "ANGLE"
    bev.angle_limit = math.radians(35)
    tri = ob.modifiers.new("tri", "TRIANGULATE")
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me2 = bpy.data.meshes.new_from_object(ev)
    bpy.data.objects.remove(ob)
    return me2


def mark_sharp(bm, angle=38):
    for f in bm.faces:
        f.smooth = True
    lim = math.radians(angle)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim:
            e.smooth = False


def build_piece_mesh(t):
    bm = bmesh.new()
    bm_lathe(bm, PROFILES[t], 96)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    gold = []
    if t == "r":
        for i in range(6):
            a0 = i / 6 * 2 * math.pi
            v = [bm.verts.new((0.15 * math.cos(a0), 0.15 * math.sin(a0), 0.8)),
                 bm.verts.new((0.238 * math.cos(a0), 0.238 * math.sin(a0), 0.8)),
                 bm.verts.new((0.238 * math.cos(a0), 0.238 * math.sin(a0), 0.885)),
                 bm.verts.new((0.15 * math.cos(a0), 0.15 * math.sin(a0), 0.885))]
            f = bm.faces.new(v)
            bmesh.ops.spin(bm, geom=[f] + v + list(f.edges), cent=(0, 0, 0), axis=(0, 0, 1), steps=10, angle=2 * math.pi / 6 - 0.36)
        gold += bm_torus(bm, 0.268, 0.011, 0.637)
    if t == "n":
        tmp = knight_head_mesh()
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        gold += bm_torus(bm, 0.233, 0.011, 0.267)
    if t == "b":
        gold += bm_torus(bm, 0.19, 0.01, 0.567)
        gold += bm_sphere(bm, 0.02, (0, 0, 1.1), 12)
    if t == "q":
        for i in range(9):
            a = i / 9 * 2 * math.pi
            bm_sphere(bm, 0.032, (math.cos(a) * 0.2, math.sin(a) * 0.2, 1.07), 14)
        gold += bm_torus(bm, 0.225, 0.011, 0.697)
        gold += bm_torus(bm, 0.214, 0.012, 1.045)
    if t == "k":
        gold += bm_torus(bm, 0.233, 0.011, 0.757)
        gold += bm_torus(bm, 0.222, 0.012, 1.13)
        gold += bm_box(bm, (0.058, 0.058, 0.25), (0, 0, 1.345))
        gold += bm_box(bm, (0.18, 0.058, 0.058), (0, 0, 1.385))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mark_sharp(bm)
    gold_set = set(gold)
    for f in bm.faces:
        f.material_index = 1 if f in gold_set else 0
    me = bpy.data.meshes.new(f"pieza_{t}")
    bm.to_mesh(me)
    bm.free()
    return me


MESHES = {}


def piece_mesh(t, side):
    key = (t, side)
    if key not in MESHES:
        if t not in MESHES:
            MESHES[t] = build_piece_mesh(t)
        me = MESHES[t].copy()
        me.materials.append(MATS[side])
        me.materials.append(MATS["gold"])
        MESHES[key] = me
    return MESHES[key]


def place_piece(t, side, x, y, z=0.0, rot=0.0, col=None, name=None):
    ob = bpy.data.objects.new(name or f"{side}{t}", piece_mesh(t, side))
    if t == "n":
        rot += math.radians(90 if side == "w" else -90) + math.radians(-20 if side == "w" else 20)
    ob.location = (x, y, z)
    ob.rotation_euler = (0, 0, rot)
    return link(ob, col)


# ───────────────────────── ajedrez ─────────────────────────

FILES = "abcdefgh"
BACK = "rnbqkbnr"


def sq(s):
    return FILES.index(s[0]) - 3.5, int(s[1]) - 4.5


def initial():
    pos = {}
    for i, f in enumerate(FILES):
        pos[f"{f}1"] = ("w", BACK[i])
        pos[f"{f}2"] = ("w", "p")
        pos[f"{f}7"] = ("b", "p")
        pos[f"{f}8"] = ("b", BACK[i])
    return pos


GAME = [("e2", "e4"), ("e7", "e5"), ("g1", "f3"), ("b8", "c6"), ("f1", "c4"), ("f8", "c5"), ("e1", "g1", "h1", "f1"),
        ("g8", "f6"), ("f1", "e1"), ("e8", "g8", "h8", "f8"), ("c2", "c3"), ("d7", "d6"), ("d1", "b3")]


def after(n):
    pos = initial()
    for m in GAME[:n]:
        pos[m[1]] = pos.pop(m[0])
        if len(m) == 4:
            pos[m[3]] = pos.pop(m[2])
    return pos


def place_position(pos, col=None, skip=()):
    for s, (side, t) in pos.items():
        if s in skip:
            continue
        x, y = sq(s)
        place_piece(t, side, x, y, col=col, name=f"{side}{t}_{s}")


def build_board(col=None, letters=True):
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0.002))
    top = bpy.context.active_object
    top.data.materials.append(MATS["marble"])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -0.18))
    frame = bpy.context.active_object
    frame.scale = (9.2, 9.2, 0.36)
    frame.data.materials.append(MATS["wood"])
    bev = frame.modifiers.new("bisel", "BEVEL")
    bev.width = 0.04
    bev.segments = 3
    bev.affect = "EDGES"
    obs = [top, frame]
    s = 8.09
    for i in range(4):
        horiz = i < 2
        sign = 1 if i % 2 == 0 else -1
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, sign * s / 2, 0.006) if horiz else (sign * s / 2, 0, 0.006))
        g = bpy.context.active_object
        g.scale = (s + 0.045, 0.045, 0.012) if horiz else (0.045, s + 0.045, 0.012)
        g.data.materials.append(MATS["gold"])
        obs.append(g)
    if letters:
        for i in range(8):
            for txt, loc, rot in ((FILES[i], (i - 3.5, -4.3, 0.001), 0), (str(i + 1), (-4.3, i - 3.5, 0.001), 0),
                                  (FILES[i], (i - 3.5, 4.3, 0.001), math.pi), (str(i + 1), (4.3, i - 3.5, 0.001), math.pi)):
                cu = bpy.data.curves.new(f"c_{txt}", "FONT")
                cu.body = txt
                cu.size = 0.3
                cu.align_x = "CENTER"
                cu.align_y = "CENTER"
                cu.extrude = 0.002
                ob = bpy.data.objects.new(f"txt_{txt}", cu)
                ob.location = loc
                ob.rotation_euler = (0, 0, rot)
                ob.data.materials.append(MATS["gold"])
                link(ob)
                obs.append(ob)
    if col is not None:
        for o in obs:
            for c in o.users_collection:
                c.objects.unlink(o)
            col.objects.link(o)
    return obs


def floor(z=-0.36, size=120, mat="floor"):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z))
    bpy.context.active_object.data.materials.append(MATS[mat])


def glow_square(s, strength=1.0):
    x, y = sq(s)
    bpy.ops.mesh.primitive_plane_add(size=0.96, location=(x, y, 0.004))
    ob = bpy.context.active_object
    m = MATS["glow"].copy()
    m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 12.0 * strength
    m.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.8
    ob.data.materials.append(m)


# ───────────────────────── luz y cámara ─────────────────────────


def world(strength=0.0, color=(0.004, 0.004, 0.004)):
    w = bpy.data.worlds.new("Mundo")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*color, 1)
    bg.inputs["Strength"].default_value = 1.0 if strength == 0 else strength
    bpy.context.scene.world = w


def area(name, loc, target, power, size=2.0, size_y=None, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = power
    ld.color = color
    if size_y:
        ld.shape = "RECTANGLE"
        ld.size, ld.size_y = size, size_y
    else:
        ld.size = size
    ob = link(bpy.data.objects.new(name, ld))
    ob.location = loc
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return ob


def spot(name, loc, target, power, angle=30, blend=0.6, color=(1, 1, 1), radius=0.2):
    ld = bpy.data.lights.new(name, "SPOT")
    ld.energy = power
    ld.spot_size = math.radians(angle)
    ld.spot_blend = blend
    ld.color = color
    ld.shadow_soft_size = radius
    ob = link(bpy.data.objects.new(name, ld))
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def camera(loc, target, lens=50, fstop=2.8, focus=None, roll=0.0):
    cd = bpy.data.cameras.new("Camara")
    cd.lens = lens
    cd.sensor_width = 36
    ob = link(bpy.data.objects.new("Camara", cd))
    ob.location = loc
    d = Vector(target) - Vector(loc)
    q = d.to_track_quat("-Z", "Y")
    ob.rotation_euler = q.to_euler()
    if roll:
        ob.rotation_euler.rotate_axis("Z", math.radians(roll))
    cd.dof.use_dof = fstop is not None
    if fstop:
        cd.dof.aperture_fstop = fstop
        cd.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
    bpy.context.scene.camera = ob
    return ob


WARM = lin("#ffc489")
COOL = lin("#c8d6ff")
GOLDL = lin("#ffb86b")

# ───────────────────────── escenas ─────────────────────────


def esc_estructura():
    build_board()
    floor()
    place_position(initial())
    camera((7.4, -2.95, 0.55), (-3.4, -2.3, 0.3), lens=70, fstop=2.2, focus=(3.5, -2.5, 0.45))
    area("Cenital", (1.5, -1.0, 5.5), (0, -2.5, 0), 550, 3.5, 1.5, WARM)
    area("Contraluz", (-1.0, 4.5, 2.2), (0, -2.5, 0.4), 900, 4.0, 0.8, COOL)
    area("Relleno", (6.5, -6.0, 1.0), (2, -2.5, 0.4), 60, 3.0)


def esc_bateria():
    build_board()
    floor()
    place_position(after(13))
    for i, s in enumerate(["c4", "d5", "e6", "f7"]):
        glow_square(s, 0.7 + i * 0.15)
    for s in ["a4", "a3", "c2", "d1", "b4", "b5", "b6", "b7"]:
        glow_square(s, 0.22)
    glow_square("b3", 1.0)
    camera((-6.6, -5.7, 3.1), (0.2, 1.3, 0.3), lens=55, fstop=3.2, focus=(-2.5, -1.5, 0.6))
    area("Cenital", (-1.0, 0.0, 7.0), (0, 0, 0), 900, 6.0, 4.0, WARM)
    area("Contraluz", (3.0, 7.5, 2.5), (0, 0, 0.5), 1200, 6.0, 1.0, COOL)
    spot("Dama", (-4.0, -3.5, 4.5), (-2.5, -1.5, 0.6), 900, 22, 0.8, lin("#fff1dc"))


def esc_comunidad():
    build_board()
    floor()
    place_piece("k", "w", 0, 0, name="rey_centro")
    others = []
    pos = after(13)
    for s, (side, t) in pos.items():
        if not (side == "w" and t == "k"):
            others.append((side, t))
    w = [p for p in others if p[0] == "w"]
    b = [p for p in others if p[0] == "b"]
    ring = []
    for i in range(max(len(w), len(b))):
        if i < len(b):
            ring.append(b[i])
        if i < len(w):
            ring.append(w[i])
    n = len(ring)
    for i, (side, t) in enumerate(ring):
        a = i / n * 2 * math.pi + math.pi / 2
        x, y = math.cos(a) * 7.1, math.sin(a) * 7.1
        face = math.atan2(-y, -x)
        place_piece(t, side, x, y, -0.36, rot=face - (math.radians(70 if side == "w" else -70) if t == "n" else 0))
    camera((0.0, -12.5, 9.5), (0, 0.6, -0.2), lens=32, fstop=6.0, focus=(0, 0, 0.6))
    spot("Rey", (0.8, -1.2, 7.0), (0, 0, 0.7), 2600, 16, 0.85, lin("#fff2dc"))
    area("Calido1", (-9, -4, 3.5), (0, 0, 0), 1400, 5, 2, GOLDL)
    area("Calido2", (9, 5, 3.0), (0, 0, 0), 900, 5, 2, GOLDL)
    area("Contraluz", (0, 12, 4), (0, 0, 0), 700, 8, 1, COOL)


def esc_rey():
    build_board(letters=False)
    floor()
    place_position(initial())
    camera((-0.9, -10.2, 1.3), (0.5, -3.5, 0.98), lens=100, fstop=2.0, focus=(0.5, -3.5, 0.8))
    spot("Clave", (-2.2, -5.6, 3.0), (0.5, -3.5, 0.8), 420, 26, 0.9, lin("#fff3e0"), 0.4)
    area("Borde", (2.6, -1.8, 1.9), (0.5, -3.5, 0.8), 320, 1.2, 2.5, COOL)
    area("Fondo", (0, 4, 4), (0, 0, 0), 120, 6, 1, WARM)


def esc_caballo():
    build_board()
    floor()
    place_position(after(3))
    camera((5.6, -0.9, 1.05), (1.5, -1.5, 0.55), lens=90, fstop=2.0, focus=(1.5, -1.5, 0.6))
    spot("Clave", (3.5, -4.2, 3.2), (1.5, -1.5, 0.6), 520, 30, 0.9, lin("#fff3e0"), 0.5)
    area("Contraluz", (-0.6, 0.8, 1.6), (1.5, -1.5, 0.6), 520, 1.0, 2.0, COOL)
    area("Ambiente", (0, 0, 7), (0, 0, 0), 180, 8, 8, WARM)


def esc_escuela():
    build_board()
    floor()
    place_position(after(13))
    camera((0.0, -0.4, 13.5), (0, -0.2, 0), lens=50, fstop=None, roll=-8)
    area("Cenital", (5, -4, 9), (0, 0, 0), 800, 4, 4, WARM)
    area("Lateral", (-9, 2, 3), (0, 0, 0), 300, 4, 4, COOL)


def build_clock(loc):
    x, y, z = loc
    col = bpy.context.scene.collection
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + 0.33))
    body = bpy.context.active_object
    body.scale = (1.7, 0.62, 0.66)
    bpy.ops.object.mode_set(mode="EDIT")
    bm = bmesh.from_edit_mesh(body.data)
    for v in bm.verts:
        if v.co.z > 0 and v.co.y > 0:
            v.co.y -= 0.18
    bmesh.update_edit_mesh(body.data)
    bpy.ops.object.mode_set(mode="OBJECT")
    bev = body.modifiers.new("bisel", "BEVEL")
    bev.width = 0.03
    bev.segments = 3
    body.data.materials.append(MATS["wood"])
    for i, dx in enumerate((-0.42, 0.42)):
        cx, cz = x + dx, z + 0.36
        bpy.ops.mesh.primitive_cylinder_add(radius=0.24, depth=0.04, location=(cx, y - 0.33, cz), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.data.materials.append(MATS["gold"])
        bpy.ops.mesh.primitive_cylinder_add(radius=0.21, depth=0.02, location=(cx, y - 0.355, cz), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.data.materials.append(MATS["clockface"])
        for h in range(12):
            a = h / 12 * 2 * math.pi
            bpy.ops.mesh.primitive_cube_add(size=1, location=(cx + math.sin(a) * 0.17, y - 0.368, cz + math.cos(a) * 0.17))
            t = bpy.context.active_object
            t.scale = (0.012, 0.004, 0.04 if h % 3 == 0 else 0.022)
            t.rotation_euler = (0, -a, 0)
            t.data.materials.append(MATS["black"])
        for length, ang, w in ((0.15, 40 + i * 130, 0.012), (0.1, 160 + i * 60, 0.018)):
            a = math.radians(ang)
            bpy.ops.mesh.primitive_cube_add(size=1, location=(cx + math.sin(a) * length / 2, y - 0.372, cz + math.cos(a) * length / 2))
            hnd = bpy.context.active_object
            hnd.scale = (w, 0.004, length)
            hnd.rotation_euler = (0, -a, 0)
            hnd.data.materials.append(MATS["black"])
        pressed = 0.0 if i == 0 else 0.05
        bpy.ops.mesh.primitive_cylinder_add(radius=0.07, depth=0.12, location=(cx, y + 0.02, z + 0.7 - pressed))
        bpy.context.active_object.data.materials.append(MATS["gold"])


def esc_reloj():
    build_board()
    floor()
    place_position(after(9))
    build_clock((5.9, -0.8, -0.36))
    camera((8.8, -4.6, 0.75), (5.6, -0.6, 0.0), lens=70, fstop=2.0, focus=(5.9, -1.15, 0.1))
    spot("Clave", (6.0, -5.0, 3.2), (5.9, -0.8, 0.0), 700, 35, 0.9, lin("#fff1dc"), 0.5)
    area("Contraluz", (4.0, 3.0, 2.0), (5.9, -0.8, 0.2), 500, 3, 1, COOL)
    area("Tablero", (0, -2, 6), (0, 0, 0), 500, 6, 6, WARM)


def esc_sala():
    # Un juego completo (tablero + piezas) en una colección que se instancia en cada mesa.
    juego = bpy.data.collections.new("Juego")
    bpy.context.scene.collection.children.link(juego)
    build_board(col=juego, letters=False)
    place_position(initial(), col=juego)
    bpy.context.view_layer.layer_collection.children["Juego"].exclude = True
    floor(0, 200, "floor")
    s = 0.11
    rows, cols = 5, 4
    for r in range(rows):
        for c in range(cols):
            x = (c - (cols - 1) / 2) * 2.6
            y = r * 2.4
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, 0.74))
            t = bpy.context.active_object
            t.scale = (1.5, 1.0, 0.05)
            t.data.materials.append(MATS["table"])
            for lx in (-0.68, 0.68):
                for ly in (-0.42, 0.42):
                    bpy.ops.mesh.primitive_cube_add(size=1, location=(x + lx, y + ly, 0.36))
                    leg = bpy.context.active_object
                    leg.scale = (0.04, 0.04, 0.72)
                    leg.data.materials.append(MATS["table"])
            inst = bpy.data.objects.new(f"juego_{r}_{c}", None)
            inst.instance_type = "COLLECTION"
            inst.instance_collection = juego
            inst.location = (x, y, 0.765 + 0.36 * s)
            inst.scale = (s, s, s)
            inst.rotation_euler = (0, 0, math.radians(90))
            link(inst)
            # Lámpara colgante sobre cada mesa.
            bpy.ops.mesh.primitive_cone_add(radius1=0.32, radius2=0.06, depth=0.26, location=(x, y, 2.3))
            bpy.context.active_object.data.materials.append(MATS["shade"])
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=(x, y, 2.2))
            bpy.context.active_object.data.materials.append(MATS["lamp"])
            bpy.ops.mesh.primitive_cylinder_add(radius=0.006, depth=2.0, location=(x, y, 3.4))
            bpy.context.active_object.data.materials.append(MATS["black"])
            spot(f"luz_{r}_{c}", (x, y, 2.15), (x, y, 0.7), 420, 80, 0.7, lin("#ffd6a0"), 0.1)
    camera((-1.2, -4.6, 2.0), (0.6, 6.0, 0.6), lens=35, fstop=2.8, focus=(-1.3, 0.0, 0.8))
    area("Ventanal", (-8, 6, 3), (0, 6, 0.8), 1500, 2, 8, COOL)
    world(color=(0.006, 0.005, 0.0045))


ESCENAS = {
    "estructura": esc_estructura,
    "bateria": esc_bateria,
    "comunidad": esc_comunidad,
    "rey": esc_rey,
    "caballo": esc_caballo,
    "escuela": esc_escuela,
    "reloj": esc_reloj,
    "sala": esc_sala,
}

# ───────────────────────── render ─────────────────────────


def configure(calidad):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.device = "CPU"
    final = calidad == "final"
    sc.render.resolution_x = 1600 if final else 640
    sc.render.resolution_y = 900 if final else 360
    sc.render.resolution_percentage = 100
    cy.samples = 72 if final else 24
    cy.adaptive_threshold = 0.015 if final else 0.08
    cy.use_denoising = True
    cy.denoiser = "OPENIMAGEDENOISE"
    cy.max_bounces = 8
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 4
    cy.transmission_bounces = 2
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    sc.render.film_transparent = False
    try:
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Punchy"
    except TypeError:
        pass
    sc.view_settings.exposure = 0.0
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "8"


def render(nombre, calidad):
    reset()
    build_materials()
    world()
    ESCENAS[nombre]()
    configure(calidad)
    sufijo = "" if calidad == "final" else "_preview"
    path = os.path.join(OUT, f"{nombre}{sufijo}.png")
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path)
    MESHES.clear()
    MATS.clear()


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--escena", default="todas")
    ap.add_argument("--calidad", default="preview", choices=["preview", "final"])
    a = ap.parse_args(argv)
    nombres = list(ESCENAS) if a.escena == "todas" else a.escena.split(",")
    for n in nombres:
        render(n, a.calidad)


main()
