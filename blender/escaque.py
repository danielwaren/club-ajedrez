"""
Escaque — modelado y render de las láminas fotográficas del sitio (Blender 5.x, Cycles).

Uso:
  blender -b --factory-startup --python blender/escaque.py -- --escena estructura --calidad final
  escenas: estructura, idea, comunidad, rey, caballo, escuela, reloj, sala  (o "todas")
  calidad: preview (640x360, rápido) | final (1600x900)

Las piezas son los mismos modelos Staunton que usa la escena Three.js
(public/models/chess/*.glb, generados con blender/piezas.py) y la partida es la
misma Najdorf de lib/chess.ts: fotografía y 3D en tiempo real son el mismo juego.
"""
import bpy, bmesh, math, os, sys, argparse
from mathutils import Vector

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
    # Fieltro verde de la base de las piezas (igual que en la escena 3D).
    m, b = principled("Fieltro", lin("#16271d"), rough=1.0)
    b.inputs["Sheen Weight"].default_value = 1.0
    b.inputs["Sheen Tint"].default_value = (*lin("#3d5c47"), 1)
    MATS["felt"] = m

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


MODEL_NAMES = {"k": "king", "q": "queen", "r": "rook", "b": "bishop", "n": "knight", "p": "pawn"}


def build_piece_mesh(t):
    """Importa el modelo Staunton del sitio y une cuerpo (material 0) y fieltro (material 1)."""
    path = os.path.join(ROOT, "public", "models", "chess", f"{MODEL_NAMES[t]}.glb")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    body = next(o for o in new if o.type == "MESH" and o.name.startswith("body"))
    felt = next(o for o in new if o.type == "MESH" and o.name.startswith("felt"))
    names = [o.name for o in new]
    # Unir conservando las normales personalizadas del modelo (bmesh las perdería).
    for idx, ob in enumerate((body, felt)):
        for poly in ob.data.polygons:
            poly.material_index = idx
    with bpy.context.temp_override(active_object=body, selected_editable_objects=[body, felt], object=body):
        bpy.ops.object.join()
    body.data.transform(body.matrix_world)
    out = body.data
    out.name = f"pieza_{t}"
    out.materials.clear()
    for n in names:
        if n in bpy.data.objects:
            bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
    return out


MESHES = {}


def piece_mesh(t, side):
    key = (t, side)
    if key not in MESHES:
        if t not in MESHES:
            MESHES[t] = build_piece_mesh(t)
        me = MESHES[t].copy()
        me.materials.append(MATS[side])
        me.materials.append(MATS["felt"])
        MESHES[key] = me
    return MESHES[key]


def place_piece(t, side, x, y, z=0.0, rot=0.0, col=None, name=None):
    ob = bpy.data.objects.new(name or f"{side}{t}", piece_mesh(t, side))
    # Caballos y alfiles miran de perfil, igual que en la escena 3D.
    if t in ("n", "b"):
        rot += math.radians(90 if side == "w" else -90)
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


# Siciliana Najdorf (la misma de lib/chess.ts):
# 1.e4 c5 2.Cf3 d6 3.d4 cxd4 4.Cxd4 Cf6 5.Cc3 a6 6.Ae2 e5 7.Cb3 Ae7 8.O-O O-O
GAME = [("e2", "e4"), ("c7", "c5"), ("g1", "f3"), ("d7", "d6"), ("d2", "d4"), ("c5", "d4"), ("f3", "d4"),
        ("g8", "f6"), ("b1", "c3"), ("a7", "a6"), ("f1", "e2"), ("e7", "e5"), ("d4", "b3"), ("f8", "e7"),
        ("e1", "g1", "h1", "f1"), ("e8", "g8", "h8", "f8")]


def after(n):
    pos = initial()
    for m in GAME[:n]:
        pos[m[1]] = pos.pop(m[0])  # una captura simplemente reemplaza a la pieza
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


def esc_idea():
    # 5...a6: el peón de a6 le quita b5 a las blancas (la idea de la Najdorf).
    build_board()
    floor()
    place_position(after(10))
    glow_square("a6", 1.0)
    glow_square("b5", 1.4)
    camera((-6.6, -5.7, 3.1), (-2.2, 1.4, 0.3), lens=55, fstop=3.2, focus=(-3.0, 1.0, 0.5))
    area("Cenital", (-1.0, 0.0, 7.0), (0, 0, 0), 900, 6.0, 4.0, WARM)
    area("Contraluz", (3.0, 7.5, 2.5), (0, 0, 0.5), 1200, 6.0, 1.0, COOL)
    spot("Peon", (-5.0, -1.5, 4.5), (-3.0, 1.0, 0.5), 900, 22, 0.8, lin("#fff1dc"))


def esc_comunidad():
    build_board()
    floor()
    place_piece("k", "w", 0, 0, name="rey_centro")
    others = []
    pos = initial()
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
    # De frente y a tres cuartos: la cara del caballo hacia la cámara.
    camera((3.9, 1.0, 1.25), (1.5, -1.5, 0.6), lens=80, fstop=2.0, focus=(1.5, -1.5, 0.6))
    spot("Clave", (3.5, -4.2, 3.2), (1.5, -1.5, 0.6), 520, 30, 0.9, lin("#fff3e0"), 0.5)
    area("Contraluz", (-0.6, 0.8, 1.6), (1.5, -1.5, 0.6), 520, 1.0, 2.0, COOL)
    area("Ambiente", (0, 0, 7), (0, 0, 0), 180, 8, 8, WARM)


def esc_escuela():
    build_board()
    floor()
    place_position(after(16))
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
    place_position(after(10))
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
    "idea": esc_idea,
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
