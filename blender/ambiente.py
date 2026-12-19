"""
Objetos de ambiente del club, modelados en Blender y exportados a GLB (Draco):
  - reloj.glb: reloj de ajedrez analógico de nogal, esferas de marfil y bisel de latón.
  - lampara.glb: lámpara de biblioteca de latón con pantalla de tela.

Uso:  blender -b -P blender/ambiente.py [-- --preview]
Salida: public/models/env/{reloj,lampara}.glb
Unidades: 1 = una casilla del tablero. Origen en la base del objeto, +Y arriba en el GLB.
Materiales con nombre (nogal, laton, esfera, negro, rojo, tela, bombilla): la web los
reemplaza por sus materiales físicos según el nombre.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Quaternion, Vector

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "models", "env")


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=0.5, metal=0.0, emit=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    m.diffuse_color = (*color, 1)
    m.metallic = metal
    m.roughness = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = 3.0
    return m


def active():
    return bpy.context.active_object


def assign(ob, m):
    ob.data.materials.clear()
    ob.data.materials.append(m)
    return ob


def smooth(ob, angle=35):
    for p in ob.data.polygons:
        p.use_smooth = True
    try:
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    except Exception:
        pass
    return ob


def lathe(name, profile, segs=64, m=None):
    """Perfil [(radio, z)] girado alrededor de Z."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        ring = []
        for i in range(segs):
            a = i / segs * math.tau
            ring.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((a[i], a[j], b[j], b[i]))
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        if ring[0].co.xy.length > 1e-5:
            f = bm.faces.new(ring[::-1] if flip else ring)
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if m:
        assign(ob, m)
    return smooth(ob)


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = active()
    ob.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return ob


# ───────────────────────── reloj ─────────────────────────


def build_clock():
    M = {
        "nogal": mat("nogal", (0.09, 0.045, 0.022), 0.4),
        "laton": mat("laton", (0.62, 0.45, 0.22), 0.3, 1.0),
        "esfera": mat("esfera", (0.86, 0.8, 0.67), 0.45),
        "negro": mat("negro", (0.02, 0.02, 0.02), 0.4),
        "rojo": mat("rojo", (0.35, 0.03, 0.02), 0.5),
    }
    parts = []
    W, D, H = 1.9, 0.62, 0.62
    # Caja de nogal: frente inclinado (más profunda abajo), cantos biselados.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, H / 2))
    body = active()
    body.scale = (W, D, H)
    bpy.ops.object.transform_apply(scale=True)
    for v in body.data.vertices:
        if v.co.z > 0 and v.co.y < 0:
            v.co.y += 0.2
    bev = body.modifiers.new("bisel", "BEVEL")
    bev.width, bev.segments, bev.limit_method = 0.035, 4, "ANGLE"
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier="bisel")
    assign(body, M["nogal"])
    smooth(body, 30)
    parts.append(body)
    # Zócalo y patas de latón.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.02))
    plinth = active()
    plinth.scale = (W + 0.06, D + 0.06, 0.04)
    assign(plinth, M["nogal"])
    parts.append(plinth)
    for sx in (-1, 1):
        for sy in (-1, 1):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.045, location=(sx * (W / 2 - 0.08), sy * (D / 2 - 0.06), 0.012), segments=16, ring_count=8)
            assign(active(), M["laton"])
            parts.append(active())

    # Frente inclinado: plano de las esferas.
    tilt = math.atan2(0.2, H)
    normal = Vector((0, -math.cos(tilt), math.sin(tilt)))
    up = Vector((0, math.sin(tilt), math.cos(tilt)))
    for i, dx in enumerate((-0.47, 0.47)):
        # Centro de la esfera sobre la cara inclinada (que va de y=-D/2 abajo a y=-D/2+0.2 arriba).
        zc = H * 0.52
        c = Vector((dx, -D / 2 + 0.2 * (zc / H), zc))
        c += normal * 0.005

        def on_face(lx, lz, depth=0.0):
            return c + Vector((lx, 0, 0)) + up * lz + normal * depth

        rot = (math.pi / 2 - tilt, 0, 0)

        def face_rot(ob, ang):
            # Gira la pieza sobre la cara inclinada (eje = normal de la cara).
            ob.rotation_mode = "QUATERNION"
            ob.rotation_quaternion = Quaternion(normal, ang) @ Euler(rot).to_quaternion()
        # Bisel de latón y esfera de marfil.
        bpy.ops.mesh.primitive_torus_add(major_radius=0.235, minor_radius=0.028, location=on_face(0, 0, 0.012), rotation=rot, major_segments=64, minor_segments=12)
        assign(active(), M["laton"])
        parts.append(smooth(active()))
        bpy.ops.mesh.primitive_cylinder_add(radius=0.235, depth=0.02, location=on_face(0, 0, 0.0), rotation=rot, vertices=64)
        assign(active(), M["esfera"])
        parts.append(active())
        # Marcas horarias.
        for h in range(60):
            a = h / 60 * math.tau
            big = h % 5 == 0
            r = 0.19
            bpy.ops.mesh.primitive_cube_add(size=1, location=on_face(math.sin(a) * r, math.cos(a) * r, 0.012), rotation=rot)
            t = active()
            t.scale = (0.008 if big else 0.004, 0.032 if big else 0.014, 0.004)
            face_rot(t, -a)
            assign(t, M["negro"])
            parts.append(t)
        # Agujas.
        for length, ang, w in ((0.16, 52 + i * 150, 0.012), (0.11, 300 - i * 40, 0.018)):
            a = math.radians(ang)
            bpy.ops.mesh.primitive_cube_add(size=1, location=on_face(math.sin(a) * length / 2, math.cos(a) * length / 2, 0.02), rotation=rot)
            hnd = active()
            hnd.scale = (w, length, 0.004)
            face_rot(hnd, -a)
            assign(hnd, M["negro"])
            parts.append(hnd)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.016, depth=0.02, location=on_face(0, 0, 0.024), rotation=rot, vertices=16)
        assign(active(), M["laton"])
        parts.append(active())
        # Banderita roja junto a las 12.
        bpy.ops.mesh.primitive_cube_add(size=1, location=on_face(0.035, 0.14, 0.02), rotation=rot)
        f = active()
        f.scale = (0.03, 0.05, 0.004)
        assign(f, M["rojo"])
        parts.append(f)
        # Pulsador de latón sobre la caja (el derecho hundido: corre el reloj blanco).
        pressed = 0.0 if i == 0 else 0.04
        p = lathe(
            "boton",
            [(0.0, 0), (0.075, 0), (0.075, 0.012), (0.04, 0.03), (0.035, 0.12 - pressed), (0.055, 0.135 - pressed), (0.05, 0.16 - pressed), (0.0, 0.165 - pressed)],
            32,
            M["laton"],
        )
        p.location = (dx, 0.08, H - 0.005)
        parts.append(p)
    ob = join(parts, "reloj")
    return ob


# ───────────────────────── lámpara ─────────────────────────


def build_lamp():
    M = {
        "laton": mat("laton", (0.62, 0.45, 0.22), 0.32, 1.0),
        "tela": mat("tela", (0.42, 0.3, 0.17), 0.9),
        "bombilla": mat("bombilla", (1.0, 0.85, 0.6), 0.3, 0.0, emit=(1.0, 0.78, 0.5)),
    }
    parts = []
    # Pie torneado de latón: base escalonada, columna con anillos.
    base = lathe(
        "pie",
        [
            (0.0, 0.0), (0.62, 0.0), (0.64, 0.03), (0.6, 0.07), (0.44, 0.1), (0.36, 0.16), (0.2, 0.2),
            (0.12, 0.24), (0.1, 0.3), (0.075, 0.34), (0.06, 0.4), (0.06, 1.3), (0.095, 1.34), (0.1, 1.38),
            (0.06, 1.42), (0.05, 1.45), (0.05, 2.35), (0.085, 2.4), (0.09, 2.45), (0.05, 2.5), (0.035, 2.58), (0.0, 2.6),
        ],
        64,
        M["laton"],
    )
    parts.append(base)
    # Pantalla de tela: cono truncado con espesor.
    shade = lathe(
        "pantalla",
        [(0.82, 2.18), (0.84, 2.2), (0.42, 2.92), (0.4, 2.94), (0.38, 2.92), (0.79, 2.2)],
        64,
        M["tela"],
    )
    parts.append(shade)
    # Aros de latón en los bordes de la pantalla.
    for r, z in ((0.83, 2.2), (0.41, 2.93)):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.012, location=(0, 0, z), major_segments=64, minor_segments=8)
        assign(active(), M["laton"])
        parts.append(smooth(active()))
    # Bombilla.
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.13, location=(0, 0, 2.5), segments=24, ring_count=12)
    assign(active(), M["bombilla"])
    parts.append(smooth(active()))
    return join(parts, "lampara")


def export(ob, name):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    path = os.path.join(OUT, f"{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_normals=True,
        export_texcoords=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
    )
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    print(f"[ambiente] {name}: {tris} triángulos, {os.path.getsize(path) // 1024} KB")


def preview(objs):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.light = "STUDIO"
    sc.display.shading.color_type = "MATERIAL"
    sc.render.resolution_x, sc.render.resolution_y = 1400, 800
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = (1.0, -7.5, 2.0)
    cam.data.lens = 38
    d = Vector((1.0, 0, 1.3)) - cam.location
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(HERE, "out", "ambiente_preview.png")
    bpy.ops.render.render(write_still=True)
    print("[ambiente] preview:", sc.render.filepath)


def main():
    reset()
    clock = build_clock()
    export(clock, "reloj")
    lamp = build_lamp()
    export(lamp, "lampara")
    if "--preview" in ARGS:
        clock.location = (-0.6, -1.2, 0)
        lamp.location = (2.4, 0, 0)
        preview([clock, lamp])


main()
