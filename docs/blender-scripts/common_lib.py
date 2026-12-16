"""
Shared Blender 5.3+ lookdev, PBR material library, precision bmesh CAD builders,
glTF 2.0 Draco exporter, and Cycles verification renderer for Physik Lab.
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

ROOT_DIR = "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab"
MODELS_DIR = os.path.join(ROOT_DIR, "public", "models")
RENDERS_DIR = os.path.join(ROOT_DIR, "docs", "blender-renders")
SCRIPTS_DIR = os.path.join(ROOT_DIR, "docs", "blender-scripts")
HDRI_PATH = os.path.join(MODELS_DIR, "studio_oppenheimer.hdr")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    return scene


def hex_to_rgba(hex_str, alpha=1.0):
    h = hex_str.lstrip('#')
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    # sRGB to linear
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), alpha)


def _make_cast_iron_bump_image():
    name = "Tex_CastIron_Bump"
    if name in bpy.data.images:
        return bpy.data.images[name]
    w, h = 256, 256
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    pixels = [0.5] * (w * h * 4)
    # Deterministic sand-cast micro-grain
    seed = 1337
    for y in range(h):
        for x in range(w):
            seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
            v = 0.35 + 0.30 * ((seed >> 16) / 65535.0)
            idx = (y * w + x) * 4
            pixels[idx] = v
            pixels[idx + 1] = v
            pixels[idx + 2] = v
            pixels[idx + 3] = 1.0
    img.pixels = pixels
    img.pack()
    return img


def _make_copper_winding_bump_image():
    name = "Tex_CopperWinding_Bump"
    if name in bpy.data.images:
        return bpy.data.images[name]
    w, h = 256, 256
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    pixels = [0.5] * (w * h * 4)
    # Parallel enameled wire strands along U
    strands = 32
    for y in range(h):
        phase = (y / h) * strands * math.pi * 2.0
        v = 0.5 + 0.45 * abs(math.sin(phase * 0.5))
        for x in range(w):
            idx = (y * w + x) * 4
            pixels[idx] = v
            pixels[idx + 1] = v
            pixels[idx + 2] = v
            pixels[idx + 3] = 1.0
    img.pixels = pixels
    img.pack()
    return img


def _make_ivory_scale_image():
    name = "Tex_Ivory_Scale"
    if name in bpy.data.images:
        return bpy.data.images[name]
    w, h = 512, 512
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    base_r, base_g, base_b = 0.91, 0.886, 0.831  # #E8E2D4
    pixels = [base_r, base_g, base_b, 1.0] * (w * h)
    # Draw crisp dark tick marks along V
    for y in range(h):
        is_major = (y % 64) < 3
        is_mid = (y % 32) < 2
        is_minor = (y % 8) < 1
        for x in range(w):
            draw = False
            if is_major and x < 220:
                draw = True
            elif is_mid and x < 150:
                draw = True
            elif is_minor and x < 90:
                draw = True
            if draw:
                idx = (y * w + x) * 4
                pixels[idx] = 0.08
                pixels[idx + 1] = 0.07
                pixels[idx + 2] = 0.06
    img.pixels = pixels
    img.pack()
    return img


def _make_brushed_metal_rough_image():
    name = "Tex_BrushedMetal_Rough"
    if name in bpy.data.images:
        return bpy.data.images[name]
    w, h = 256, 256
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    pixels = [0.25] * (w * h * 4)
    seed = 4242
    for y in range(h):
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        row_v = 0.20 + 0.12 * ((seed >> 16) / 65535.0)
        for x in range(w):
            v = row_v + 0.02 * math.sin(x * 0.15)
            idx = (y * w + x) * 4
            pixels[idx] = v
            pixels[idx + 1] = v
            pixels[idx + 2] = v
            pixels[idx + 3] = 1.0
    img.pixels = pixels
    img.pack()
    return img


def _make_brushed_metal_bump_image():
    name = "Tex_BrushedMetal_Bump"
    if name in bpy.data.images:
        return bpy.data.images[name]
    w, h = 256, 256
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    pixels = [0.5] * (w * h * 4)
    seed = 7777
    for y in range(h):
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        v = 0.35 + 0.30 * ((seed >> 16) / 65535.0)
        for x in range(w):
            idx = (y * w + x) * 4
            pixels[idx] = v
            pixels[idx + 1] = v
            pixels[idx + 2] = v
            pixels[idx + 3] = 1.0
    img.pixels = pixels
    img.pack()
    return img


def _make_bakelite_rough_image():
    name = "Tex_Bakelite_Rough"
    if name in bpy.data.images:
        return bpy.data.images[name]
    w, h = 256, 256
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    pixels = [0.26] * (w * h * 4)
    seed = 9001
    for y in range(h):
        for x in range(w):
            seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
            v = 0.22 + 0.10 * ((seed >> 16) / 65535.0)
            idx = (y * w + x) * 4
            pixels[idx] = v
            pixels[idx + 1] = v
            pixels[idx + 2] = v
            pixels[idx + 3] = 1.0
    img.pixels = pixels
    img.pack()
    return img


def _apply_box_uvs(bm, scale=1.5):
    """Applies clean cubic UV projection so packed PBR maps never stretch."""
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def get_or_create_materials():
    """Creates and returns the 16 standardized glTF 2.0 PBR materials."""
    specs = {
        "Mat_Graphite_Steel": dict(color="#1D2127", metallic=0.88, roughness=0.32, rough_map="brushed"),
        "Mat_Cast_Iron": dict(color="#15171B", metallic=0.42, roughness=0.64, bump="cast_iron"),
        "Mat_Stainless_Chrome": dict(color="#B8BEC6", metallic=0.96, roughness=0.18, rough_map="brushed"),
        "Mat_Bakelite_Dark": dict(color="#181311", metallic=0.0, roughness=0.26, coat=0.18, rough_map="bakelite"),
        "Mat_Aged_Brass": dict(color="#B99652", metallic=0.94, roughness=0.25, rough_map="brushed", bump="brushed"),
        "Mat_Brushed_Copper": dict(color="#B86B3B", metallic=0.95, roughness=0.22, rough_map="brushed", bump="brushed"),
        "Mat_Copper_Winding": dict(color="#9E5327", metallic=0.92, roughness=0.28, bump="copper_winding"),
        "Mat_Porcelain_White": dict(color="#E6E1D6", metallic=0.0, roughness=0.15, coat=0.35),
        "Mat_Mica_Spacer": dict(color="#A89C84", metallic=0.0, roughness=0.30, alpha=0.72),
        "Mat_Borosilicate_Glass": dict(color="#F4F8FA", metallic=0.0, roughness=0.04, ior=1.47, transmission=0.92, alpha=0.26),
        "Mat_Tungsten_Hot": dict(color="#5C5854", metallic=0.92, roughness=0.36, emission="#FF8A2B", emission_strength=2.2),
        "Mat_Phosphor_P1": dict(color="#142B1D", metallic=0.0, roughness=0.45, emission="#081C10", emission_strength=0.35),
        "Mat_Ivory_Scale": dict(color="#E8E2D4", metallic=0.0, roughness=0.48, tex="ivory_scale"),
        "Mat_Cork_Liner": dict(color="#5A4634", metallic=0.0, roughness=0.85),
        "Mat_Rubber_Black": dict(color="#141416", metallic=0.0, roughness=0.78),
        "Mat_Terminal_Red": dict(color="#9E2626", metallic=0.0, roughness=0.32),
        "Mat_Terminal_Blue": dict(color="#1F4E82", metallic=0.0, roughness=0.32),
    }

    mats = {}
    for name, s in specs.items():
        if name in bpy.data.materials:
            mats[name] = bpy.data.materials[name]
            continue
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()

        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (400, 0)
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (0, 0)
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        bsdf.inputs["Base Color"].default_value = hex_to_rgba(s["color"])
        bsdf.inputs["Metallic"].default_value = s.get("metallic", 0.0)
        bsdf.inputs["Roughness"].default_value = s.get("roughness", 0.5)

        if "ior" in s:
            bsdf.inputs["IOR"].default_value = s["ior"]
        if "coat" in s:
            bsdf.inputs["Coat Weight"].default_value = s["coat"]
            bsdf.inputs["Coat Roughness"].default_value = 0.18
        if "transmission" in s:
            bsdf.inputs["Transmission Weight"].default_value = s["transmission"]
        if "alpha" in s:
            bsdf.inputs["Alpha"].default_value = s["alpha"]
            mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else 'HASHED'
        if "emission" in s:
            bsdf.inputs["Emission Color"].default_value = hex_to_rgba(s["emission"])
            bsdf.inputs["Emission Strength"].default_value = s.get("emission_strength", 1.0)

        if s.get("bump") == "cast_iron":
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = _make_cast_iron_bump_image()
            tex.image.colorspace_settings.name = 'Non-Color'
            tex.location = (-400, -200)
            bump = nt.nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = 0.08
            bump.inputs["Distance"].default_value = 0.002
            bump.location = (-180, -200)
            nt.links.new(tex.outputs["Color"], bump.inputs["Height"])
            nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

        elif s.get("bump") == "copper_winding":
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = _make_copper_winding_bump_image()
            tex.image.colorspace_settings.name = 'Non-Color'
            tex.location = (-400, -200)
            bump = nt.nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = 0.18
            bump.inputs["Distance"].default_value = 0.003
            bump.location = (-180, -200)
            nt.links.new(tex.outputs["Color"], bump.inputs["Height"])
            nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

        elif s.get("bump") == "brushed":
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = _make_brushed_metal_bump_image()
            tex.image.colorspace_settings.name = 'Non-Color'
            tex.location = (-400, -200)
            bump = nt.nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = 0.04
            bump.inputs["Distance"].default_value = 0.001
            bump.location = (-180, -200)
            nt.links.new(tex.outputs["Color"], bump.inputs["Height"])
            nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

        elif s.get("tex") == "ivory_scale":
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = _make_ivory_scale_image()
            tex.location = (-350, 100)
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

        if s.get("rough_map") == "brushed":
            rtex = nt.nodes.new("ShaderNodeTexImage")
            rtex.image = _make_brushed_metal_rough_image()
            rtex.image.colorspace_settings.name = 'Non-Color'
            rtex.location = (-400, 0)
            nt.links.new(rtex.outputs["Color"], bsdf.inputs["Roughness"])
        elif s.get("rough_map") == "bakelite":
            rtex = nt.nodes.new("ShaderNodeTexImage")
            rtex.image = _make_bakelite_rough_image()
            rtex.image.colorspace_settings.name = 'Non-Color'
            rtex.location = (-400, 0)
            nt.links.new(rtex.outputs["Color"], bsdf.inputs["Roughness"])

        mats[name] = mat
    return mats


def create_empty(name, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = 'PLAIN_AXES'
    obj.empty_display_size = 0.1
    bpy.context.collection.objects.link(obj)
    obj.location = location
    if parent is not None:
        obj.parent = parent
    return obj


def finalize_bmesh_to_object(bm, name, mat=None, parent=None, location=(0, 0, 0), smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _apply_box_uvs(bm)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    if mat is not None:
        obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def merge_bmeshes(bm_list):
    """Merges a list of (bmesh, mat_index) or bmeshes into one bmesh."""
    out = bmesh.new()
    for item in bm_list:
        if isinstance(item, tuple):
            bm_src, mat_idx = item
        else:
            bm_src, mat_idx = item, 0
        v_map = {}
        for v in bm_src.verts:
            v_map[v] = out.verts.new(v.co)
        for f in bm_src.faces:
            try:
                nf = out.faces.new([v_map[v] for v in f.verts])
                nf.material_index = mat_idx
            except ValueError:
                pass
        bm_src.free()
    bmesh.ops.recalc_face_normals(out, faces=out.faces)
    return out


def create_multi_mat_object(bm, name, materials, parent=None, location=(0, 0, 0), smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _apply_box_uvs(bm)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    for m in materials:
        obj.data.materials.append(m)
    if parent is not None:
        obj.parent = parent
    return obj


# ==============================================================================
# PRECISION BMESH CAD BUILDERS
# ==============================================================================

def bm_beveled_box(size_x, size_y, size_z, center=(0, 0, 0), bevel=0.008, segments=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(size_x, size_y, size_z), verts=bm.verts)
    if bevel > 0:
        b = min(bevel, size_x * 0.25, size_y * 0.25, size_z * 0.25)
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=b,
            segments=segments,
            profile=0.5,
            affect='EDGES',
        )
    if center != (0, 0, 0):
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm


def bm_cylinder(radius, length, segments=32, center=(0, 0, 0), axis='Z', bevel=0.004):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=length,
    )
    if bevel > 0:
        cap_edges = [e for e in bm.edges if len(e.link_faces) == 2 and abs(e.link_faces[0].normal.dot(e.link_faces[1].normal)) < 0.5]
        if cap_edges:
            bmesh.ops.bevel(
                bm,
                geom=cap_edges,
                offset=min(bevel, radius * 0.25, length * 0.2),
                segments=2,
                profile=0.5,
                affect='EDGES',
            )
    if axis == 'X':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
    elif axis == 'Y':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    if center != (0, 0, 0):
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm


def bm_lathe(profile_rz, segments=48, axis='Z', center=(0, 0, 0), closed=False):
    """
    Revolves a 2D profile [(r, z), ...] around Z (then rotates to axis if X or Y).
    If closed=True, connects last point to first point.
    """
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for i in range(segments):
            ang = (i / segments) * 2.0 * math.pi
            v = bm.verts.new((r * math.cos(ang), r * math.sin(ang), z))
            ring.append(v)
        rings.append(ring)

    n_rings = len(rings)
    limit = n_rings if closed else n_rings - 1
    for j in range(limit):
        r0 = rings[j]
        r1 = rings[(j + 1) % n_rings]
        for i in range(segments):
            i_next = (i + 1) % segments
            try:
                bm.faces.new((r0[i], r0[i_next], r1[i_next], r1[i]))
            except ValueError:
                pass

    if not closed:
        if profile_rz[0][0] > 1e-4:
            try:
                bm.faces.new(list(reversed(rings[0])))
            except ValueError:
                pass
        if profile_rz[-1][0] > 1e-4:
            try:
                bm.faces.new(rings[-1])
            except ValueError:
                pass

    if axis == 'X':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
    elif axis == 'Y':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
    if center != (0, 0, 0):
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_knurled_knob(radius, height, ridges=24, center=(0, 0, 0), axis='Z'):
    """Builds a stepped machined brass knob with real radial knurling ridges."""
    bm = bmesh.new()
    segs = ridges * 2
    rings = []
    z_vals = [-height * 0.5, -height * 0.44, height * 0.40, height * 0.5]
    r_mult = [0.92, 1.0, 1.0, 0.88]
    for z, rm in zip(z_vals, r_mult):
        ring = []
        for i in range(segs):
            ang = (i / segs) * 2.0 * math.pi
            knurl = 1.0 + (0.035 if (i % 2 == 0 and 0.99 < rm < 1.01) else 0.0)
            r = radius * rm * knurl
            ring.append(bm.verts.new((r * math.cos(ang), r * math.sin(ang), z)))
        rings.append(ring)

    for j in range(len(rings) - 1):
        for i in range(segs):
            inext = (i + 1) % segs
            bm.faces.new((rings[j][i], rings[j][inext], rings[j + 1][inext], rings[j + 1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    if axis == 'X':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
    elif axis == 'Y':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
    if center != (0, 0, 0):
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_tube_along_points(points, radius, segments=10, cap_ends=True):
    """Sweeps a circular cross-section along a 3D polyline."""
    bm = bmesh.new()
    if len(points) < 2:
        return bm
    pts = [Vector(p) for p in points]
    rings = []
    prev_n = Vector((0, 0, 1))

    for idx, p in enumerate(pts):
        if idx == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif idx == len(pts) - 1:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[idx + 1] - pts[idx - 1]).normalized()
        if tan.length < 1e-6:
            tan = Vector((1, 0, 0))
        if abs(tan.dot(prev_n)) > 0.95:
            prev_n = Vector((0, 1, 0)) if abs(tan.y) < 0.9 else Vector((1, 0, 0))
        binorm = tan.cross(prev_n).normalized()
        norm = binorm.cross(tan).normalized()
        prev_n = norm

        ring = []
        for s in range(segments):
            ang = (s / segments) * 2.0 * math.pi
            offset = (norm * math.cos(ang) + binorm * math.sin(ang)) * radius
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    for j in range(len(rings) - 1):
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((rings[j][s], rings[j][sn], rings[j + 1][sn], rings[j + 1][s]))

    if cap_ends:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_helix(radius, length, turns=8, wire_radius=0.014, steps_per_turn=18, tube_segs=8, axis='X', center=(0, 0, 0)):
    pts = []
    total = int(turns * steps_per_turn)
    for i in range(total + 1):
        u = i / total
        ang = u * turns * 2.0 * math.pi
        z = (u - 0.5) * length
        x = radius * math.cos(ang)
        y = radius * math.sin(ang)
        pts.append((x, y, z))
    bm = bm_tube_along_points(pts, wire_radius, segments=tube_segs, cap_ends=True)
    if axis == 'X':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
    elif axis == 'Y':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
    if center != (0, 0, 0):
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm


def bm_porcelain_insulator(radius=0.055, height=0.22, ribs=5, center=(0, 0, 0), axis='Z'):
    """5-ribbed glazed porcelain HV stand-off insulator."""
    prof = [(radius * 0.65, -height * 0.5)]
    for i in range(ribs):
        z0 = -height * 0.5 + (i / ribs) * height
        z_mid = z0 + (height / ribs) * 0.5
        z1 = z0 + (height / ribs) * 0.92
        prof.append((radius * 0.55, z0 + 0.004))
        prof.append((radius * 1.0, z_mid))
        prof.append((radius * 0.55, z1))
    prof.append((radius * 0.65, height * 0.5))
    return bm_lathe(prof, segments=28, axis=axis, center=center, closed=False)


def bm_banana_post(center=(0, 0, 0), axis='Z', scale=1.0):
    """Returns (bm_collar_sleeve, bm_brass_nut_and_cap) for 4mm lab binding post."""
    r = 0.042 * scale
    h = 0.14 * scale
    bm_sleeve = bm_cylinder(r, h * 0.55, segments=20, center=(0, 0, h * 0.275), axis='Z', bevel=0.003 * scale)
    bm_brass = merge_bmeshes([
        bm_cylinder(r * 1.15, h * 0.2, segments=6, center=(0, 0, h * 0.1), axis='Z', bevel=0.002 * scale),
        bm_knurled_knob(r * 0.95, h * 0.42, ridges=14, center=(0, 0, h * 0.78), axis='Z'),
    ])
    for bm in (bm_sleeve, bm_brass):
        if axis == 'X':
            bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
        elif axis == 'Y':
            bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
        bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm_sleeve, bm_brass


# ==============================================================================
# GLTF 2.0 DRACO EXPORTER & CYCLES RENDERER
# ==============================================================================

def select_hierarchy_only(root_obj):
    bpy.ops.object.select_all(action='DESELECT')
    stack = [root_obj]
    while stack:
        obj = stack.pop()
        obj.select_set(True)
        for ch in obj.children:
            stack.append(ch)
    bpy.context.view_layer.objects.active = root_obj


def export_glb(root_obj, filepath):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    select_hierarchy_only(root_obj)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials='EXPORT',
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    print(f"[EXPORT] Wrote {filepath} ({os.path.getsize(filepath)} bytes)")


def setup_cycles_world(scene, hdri_path=HDRI_PATH, samples=64, res_x=1280, res_y=800):
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons.get('cycles')
    if prefs:
        cp = prefs.preferences
        try:
            cp.compute_device_type = 'METAL'
            cp.get_devices()
            scene.cycles.device = 'GPU'
        except Exception:
            scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'

    if hdri_path and os.path.exists(hdri_path):
        world = bpy.data.worlds.new("Oppenheimer_World")
        scene.world = world
        world.use_nodes = True
        nt = world.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputWorld")
        bg = nt.nodes.new("ShaderNodeBackground")
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(hdri_path)
        bg.inputs["Strength"].default_value = 1.0
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
        nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def add_bench_floor(size=24.0):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=size * 0.5)
    mat = bpy.data.materials.new("Mat_Bench_Floor")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba("#121418")
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Metallic"].default_value = 0.08
    return finalize_bmesh_to_object(bm, "_Temp_Bench_Floor", mat=mat, location=(0, 0, 0), smooth=False)


def render_camera_view(scene, cam_loc, target_loc, out_path, lens=50.0, dof_fstop=4.0):
    cam_data = bpy.data.cameras.new("_Temp_Cam")
    cam_data.lens = lens
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("_Temp_Cam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = Vector(cam_loc)
    direction = Vector(target_loc) - Vector(cam_loc)
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_obj
    scene.render.filepath = out_path
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data, do_unlink=True)
