"""
Rebuilt realistic ICE-3 (BR 403/407) high-speed train + movable Feste Fahrbahn rail track +
Siemens SF500 bogies + Linear-Wirbelstrombremse + ventilated disc brakes + brake FX.
Matches the smooth aerodynamic BR 403 reference with surface-conforming cockpit glass,
flush angled headlights, and packed DB Verkehrsrot + ICE livery texture.
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab/docs/blender-scripts")
import common_lib as cl


def _make_ice3_livery_image():
    """Generates a 1024x512 packed livery texture: ceramic white, sweeping DB red stripe,
    tapered dark side windows, oval door outline, and crisp 'ICE' lettering."""
    name = "Tex_ICE3_Livery"
    if name in bpy.data.images:
        return bpy.data.images[name]
    w, h = 1024, 512
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    # Ceramic white base (#F2F4F7)
    pixels = [0.949, 0.957, 0.969, 1.0] * (w * h)

    def set_px(x, y, r, g, b):
        if 0 <= x < w and 0 <= y < h:
            idx = (y * w + x) * 4
            pixels[idx] = r
            pixels[idx + 1] = g
            pixels[idx + 2] = b

    # U maps X from -5.80 (u=0) to +4.80 (u=1)
    # V maps Z/circumference from bottom (v=0) to top (v=1)
    for x in range(w):
        u = x / (w - 1)
        # Sweeping DB Verkehrsrot stripe: dips down at nose (u > 0.72), steady along flank
        if u < 0.72:
            stripe_v = 0.34
        else:
            t = (u - 0.72) / 0.28
            stripe_v = 0.34 - 0.14 * (t * t)
        sv_px = int(stripe_v * h)
        for dy in range(-10, 11):
            # Break stripe around 'ICE' logo (u in 0.56..0.64)
            if 0.56 <= u <= 0.64:
                continue
            set_px(x, sv_px + dy, 0.784, 0.063, 0.180)  # #C8102E

        # Tapered dark side window band (u in 0.04..0.69)
        if 0.04 <= u <= 0.69:
            win_bot = 0.50 if u < 0.58 else 0.50 + ((u - 0.58) / 0.11) * 0.10
            win_top = 0.70
            # Mullions every ~36 px
            is_mullion = (x % 38) < 4
            if not is_mullion:
                for y in range(int(win_bot * h), int(win_top * h)):
                    set_px(x, y, 0.08, 0.11, 0.15)

        # Oval entrance door outline at u ~ 0.45
        if abs(u - 0.45) < 0.014:
            for y in range(int(0.28 * h), int(0.72 * h)):
                if abs(u - 0.45) > 0.011:
                    set_px(x, y, 0.35, 0.37, 0.40)

    # Crisp 'ICE' block letters in dark grey at u in 0.565..0.635, v ~ 0.34
    cx0 = int(0.572 * w)
    cy0 = int(0.34 * h)
    # I
    for dx in range(0, 6):
        for dy in range(-14, 15):
            set_px(cx0 + dx, cy0 + dy, 0.22, 0.24, 0.27)
    # C
    cx_c = cx0 + 14
    for dx in range(0, 16):
        for dy in range(-14, 15):
            if dx < 5 or dy < -9 or dy > 9:
                set_px(cx_c + dx, cy0 + dy, 0.22, 0.24, 0.27)
    # E
    cx_e = cx0 + 36
    for dx in range(0, 16):
        for dy in range(-14, 15):
            if dx < 5 or dy < -9 or dy > 9 or abs(dy) <= 3:
                set_px(cx_e + dx, cy0 + dy, 0.22, 0.24, 0.27)

    img.pixels = pixels
    img.pack()
    return img


def _make_ice_materials(base_mats):
    specs = {
        "Mat_ICE_White": dict(color="#F2F4F7", metallic=0.06, roughness=0.16, coat=0.55, livery=True),
        "Mat_DB_Red": dict(color="#C8102E", metallic=0.08, roughness=0.22, coat=0.35),
        "Mat_Cockpit_Glass": dict(color="#0B1017", metallic=0.12, roughness=0.03, coat=0.85, alpha=0.62),
        "Mat_Concrete_Slab": dict(color="#7A7D82", metallic=0.0, roughness=0.86),
        "Mat_Rail_Steel": dict(color="#6D737C", metallic=0.94, roughness=0.22),
        "Mat_BrakeDisc_Hot": dict(color="#4A352E", metallic=0.85, roughness=0.34, emission="#FF4500", emission_strength=1.8),
        "Mat_Rail_ThermalGlow": dict(color="#FF5A1F", metallic=0.0, roughness=0.30, emission="#FF4A10", emission_strength=2.4, alpha=0.75),
        "Mat_Eddy_Vortex_FX": dict(color="#38BDF8", metallic=0.0, roughness=0.20, emission="#0EA5E9", emission_strength=3.2, alpha=0.78),
        "Mat_Brake_Sparks_FX": dict(color="#FFE082", metallic=0.0, roughness=0.10, emission="#FFAB2E", emission_strength=5.0, alpha=0.88),
        "Mat_Headlight_LED": dict(color="#FFFBF0", metallic=0.0, roughness=0.10, emission="#FFF8E6", emission_strength=4.5),
        "Mat_BrakeLight_Red": dict(color="#FF1A1A", metallic=0.0, roughness=0.12, emission="#FF1414", emission_strength=3.8),
    }
    mats = dict(base_mats)
    for name, s in specs.items():
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        nt = mat.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = cl.hex_to_rgba(s["color"])
        bsdf.inputs["Metallic"].default_value = s.get("metallic", 0.0)
        bsdf.inputs["Roughness"].default_value = s.get("roughness", 0.5)
        if s.get("livery"):
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = _make_ice3_livery_image()
            tex.location = (-350, 100)
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if "coat" in s:
            bsdf.inputs["Coat Weight"].default_value = s["coat"]
            bsdf.inputs["Coat Roughness"].default_value = 0.12
        if "alpha" in s:
            bsdf.inputs["Alpha"].default_value = s["alpha"]
            mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else 'HASHED'
        if "emission" in s:
            bsdf.inputs["Emission Color"].default_value = cl.hex_to_rgba(s["emission"])
            bsdf.inputs["Emission Strength"].default_value = s.get("emission_strength", 1.0)
        mats[name] = mat
    return mats


def _ice_profile_at_x(x):
    """Smooth parametric BR 403 cross-section (half_width, z_bottom, z_top) for x in [-5.80, 4.80]."""
    if x <= 1.50:
        return 1.12, 1.15, 3.38
    t = min(1.0, max(0.0, (x - 1.50) / 3.30))
    # Smooth aerodynamic nose taper
    hw = 1.12 * math.sqrt(max(0.02, 1.0 - (t ** 1.85)))
    zb = 1.15 + 0.30 * (t ** 2.4)
    zt = 3.38 - 1.78 * (t ** 1.55)
    return hw, zb, zt


def _bm_ice_fuselage_and_uvs():
    """28 axial stations x 44 circumferential segments with clean side-projected livery UVs."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    xs = [-5.80, -4.50, -3.20, -1.80, -0.50, 0.80, 1.50,
          1.85, 2.20, 2.55, 2.90, 3.25, 3.60, 3.92, 4.20, 4.44, 4.64, 4.78]
    segs = 40
    rings = []
    for x in xs:
        hw, zb, zt = _ice_profile_at_x(x)
        zc = (zb + zt) * 0.5
        hz = (zt - zb) * 0.5
        ring = []
        for i in range(segs):
            ang = (i / segs) * 2.0 * math.pi
            ca, sa = math.cos(ang), math.sin(ang)
            y = math.copysign(abs(ca) ** 0.65, ca) * hw
            z = zc + math.copysign(abs(sa) ** 0.72, sa) * hz
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for j in range(len(rings) - 1):
        for i in range(segs):
            inext = (i + 1) % segs
            f = bm.faces.new((rings[j][i], rings[j][inext], rings[j + 1][inext], rings[j + 1][i]))
            for loop in f.loops:
                co = loop.vert.co
                u = (co.x + 5.80) / 10.60
                v = (co.z - 1.15) / 2.23
                loop[uv_layer].uv = (max(0.0, min(1.0, u)), max(0.0, min(1.0, v)))
    f_back = bm.faces.new(list(reversed(rings[0])))
    f_front = bm.faces.new(rings[-1])
    for f in (f_back, f_front):
        for loop in f.loops:
            loop[uv_layer].uv = (0.02, 0.10)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _bm_flush_cockpit_glass():
    """Teardrop curved windshield conformed directly to the parametric BR 403 nose surface."""
    bm = bmesh.new()
    u_steps = 10
    a_steps = 12
    grid = []
    for iu in range(u_steps + 1):
        u = iu / u_steps
        x = 2.35 + u * 1.55
        hw, zb, zt = _ice_profile_at_x(x)
        zc = (zb + zt) * 0.5
        hz = (zt - zb) * 0.5
        # Teardrop width narrows toward nose tip
        half_ang = 0.68 * math.sin(math.pi * (0.15 + 0.80 * (1.0 - u)))
        row = []
        for ia in range(a_steps + 1):
            va = (ia / a_steps - 0.5) * 2.0 * half_ang
            ang = math.pi * 0.5 + va
            ca, sa = math.cos(ang), math.sin(ang)
            y = math.copysign(abs(ca) ** 0.65, ca) * (hw + 0.010)
            z = zc + math.copysign(abs(sa) ** 0.72, sa) * (hz + 0.010)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)

    for iu in range(u_steps):
        for ia in range(a_steps):
            bm.faces.new((grid[iu][ia], grid[iu][ia + 1], grid[iu + 1][ia + 1], grid[iu + 1][ia]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _bm_uic60_rail(length, y_pos, z_base=0.26):
    bm = bmesh.new()
    prof = [
        (-0.075, z_base), (0.075, z_base),
        (0.075, z_base + 0.025), (0.018, z_base + 0.045),
        (0.018, z_base + 0.125), (0.042, z_base + 0.140),
        (0.042, z_base + 0.170), (-0.042, z_base + 0.170),
        (-0.042, z_base + 0.140), (-0.018, z_base + 0.125),
        (-0.018, z_base + 0.045), (-0.075, z_base + 0.025),
    ]
    v_front = [bm.verts.new((length * 0.5, y_pos + py, pz)) for py, pz in prof]
    v_back = [bm.verts.new((-length * 0.5, y_pos + py, pz)) for py, pz in prof]
    bm.faces.new(v_front)
    bm.faces.new(list(reversed(v_back)))
    n = len(prof)
    for i in range(n):
        inext = (i + 1) % n
        bm.faces.new((v_back[i], v_back[inext], v_front[inext], v_front[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def build_ice3_complete():
    scene = cl.reset_scene()
    mats = _make_ice_materials(cl.get_or_create_materials())
    root = cl.create_empty("ICE_Root")

    # 1. ICE_Trackbed_Slab (flush on Z=0.000..0.160)
    bm_slab = cl.bm_beveled_box(12.2, 3.60, 0.16, center=(-0.4, 0, 0.08), bevel=0.015)
    cl.finalize_bmesh_to_object(bm_slab, "ICE_Trackbed_Slab", mat=mats["Mat_Concrete_Slab"], parent=root)

    # 2. ICE_Sleepers_Loop (12 sleepers at 0.90 spacing + Pandrol clips)
    slp_parts = []
    for i in range(12):
        sx = -5.40 + i * 0.90
        slp_parts.append((cl.bm_beveled_box(0.24, 2.35, 0.10, center=(sx, 0, 0.21), bevel=0.008), 0))
        for ry in (-0.72, 0.72):
            slp_parts.append((cl.bm_beveled_box(0.14, 0.22, 0.03, center=(sx, ry, 0.265), bevel=0.003), 1))
    cl.create_multi_mat_object(cl.merge_bmeshes(slp_parts), "ICE_Sleepers_Loop", [mats["Mat_Concrete_Slab"], mats["Mat_Graphite_Steel"]], parent=root)

    # 3. ICE_Rail_Left & ICE_Rail_Right (Y = -0.720, +0.720, crown Z = 0.430)
    cl.finalize_bmesh_to_object(_bm_uic60_rail(12.0, -0.720, 0.26), "ICE_Rail_Left", mat=mats["Mat_Rail_Steel"], parent=root)
    cl.finalize_bmesh_to_object(_bm_uic60_rail(12.0, +0.720, 0.26), "ICE_Rail_Right", mat=mats["Mat_Rail_Steel"], parent=root)

    # 4. ICE_Catenary_Overhead
    cat_parts = [
        (cl.bm_beveled_box(0.18, 0.18, 4.65, center=(-2.20, -1.65, 2.325), bevel=0.008), 0),
        (cl.bm_beveled_box(0.08, 1.75, 0.08, center=(-2.20, -0.82, 4.45), bevel=0.005), 0),
        (cl.bm_porcelain_insulator(0.055, 0.22, ribs=4, center=(-2.20, -0.15, 4.35), axis='Z'), 1),
        (cl.bm_cylinder(0.012, 11.8, segments=10, center=(-0.4, 0, 4.25), axis='X', bevel=0.0), 2),
        (cl.bm_cylinder(0.010, 11.8, segments=10, center=(-0.4, 0, 4.55), axis='X', bevel=0.0), 2),
    ]
    cl.create_multi_mat_object(
        cl.merge_bmeshes(cat_parts), "ICE_Catenary_Overhead",
        [mats["Mat_Stainless_Chrome"], mats["Mat_Porcelain_White"], mats["Mat_Brushed_Copper"]],
        parent=root
    )

    # 5. ICE_Coach_Body (smooth lofted BR 403 fuselage with packed livery UVs)
    bm_body = _bm_ice_fuselage_and_uvs()
    mesh_body = bpy.data.meshes.new("ICE_Coach_Body")
    bm_body.to_mesh(mesh_body)
    bm_body.free()
    for poly in mesh_body.polygons:
        poly.use_smooth = True
    obj_body = bpy.data.objects.new("ICE_Coach_Body", mesh_body)
    bpy.context.collection.objects.link(obj_body)
    obj_body.data.materials.append(mats["Mat_ICE_White"])
    obj_body.parent = root

    # 6. ICE_Cockpit_Glass (flush surface-conforming teardrop windshield)
    cl.finalize_bmesh_to_object(_bm_flush_cockpit_glass(), "ICE_Cockpit_Glass", mat=mats["Mat_Cockpit_Glass"], parent=root)

    # 7. ICE_Headlights & ICE_Brake_Lights
    bm_hl = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.28, 0.14, 0.06, center=(4.12, -0.46, 1.66), bevel=0.01), 0),
        (cl.bm_beveled_box(0.28, 0.14, 0.06, center=(4.12, +0.46, 1.66), bevel=0.01), 0),
    ])
    cl.finalize_bmesh_to_object(bm_hl, "ICE_Headlights", mat=mats["Mat_Headlight_LED"], parent=root)

    bm_bl = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.06, 0.22, 0.08, center=(-5.81, -0.78, 1.72), bevel=0.004), 0),
        (cl.bm_beveled_box(0.06, 0.22, 0.08, center=(-5.81, +0.78, 1.72), bevel=0.004), 0),
    ])
    cl.finalize_bmesh_to_object(bm_bl, "ICE_Brake_Lights", mat=mats["Mat_BrakeLight_Red"], parent=root)

    # 8. ICE_Pantograph
    bm_pan = cl.merge_bmeshes([
        (cl.bm_porcelain_insulator(0.05, 0.14, ribs=3, center=(-3.20, -0.35, 3.42), axis='Z'), 0),
        (cl.bm_porcelain_insulator(0.05, 0.14, ribs=3, center=(-3.20, +0.35, 3.42), axis='Z'), 0),
        (cl.bm_tube_along_points([(-3.20, 0, 3.50), (-2.55, 0, 3.92), (-3.10, 0, 4.22)], 0.025, segments=10), 1),
        (cl.bm_beveled_box(0.18, 1.15, 0.04, center=(-3.10, 0, 4.23), bevel=0.004), 2),
    ])
    cl.create_multi_mat_object(bm_pan, "ICE_Pantograph", [mats["Mat_Porcelain_White"], mats["Mat_DB_Red"], mats["Mat_Graphite_Steel"]], parent=root)

    # 9. ICE_Bogie_Front & ICE_Bogie_Rear
    for bname, bx in [("ICE_Bogie_Front", 1.65), ("ICE_Bogie_Rear", -2.25)]:
        bog_parts = [
            (cl.bm_beveled_box(2.50, 1.65, 0.24, center=(bx, 0, 1.05), bevel=0.015), 0),
            (cl.bm_helix(0.09, 0.24, turns=5, wire_radius=0.018, steps_per_turn=12, tube_segs=6, axis='Z', center=(bx, -0.72, 1.18)), 0),
            (cl.bm_helix(0.09, 0.24, turns=5, wire_radius=0.018, steps_per_turn=12, tube_segs=6, axis='Z', center=(bx, +0.72, 1.18)), 0),
            (cl.bm_beveled_box(0.24, 0.22, 0.26, center=(bx + 0.90, -0.50, 0.96), bevel=0.008), 1),
            (cl.bm_beveled_box(0.24, 0.22, 0.26, center=(bx + 0.90, +0.50, 0.96), bevel=0.008), 1),
        ]
        cl.create_multi_mat_object(cl.merge_bmeshes(bog_parts), bname, [mats["Mat_Graphite_Steel"], mats["Mat_DB_Red"]], parent=root)

    # 10. ICE_Wheelset_1..4
    for idx, wx in enumerate([2.55, 0.75, -1.35, -3.15], start=1):
        ws_parts = [
            (cl.bm_cylinder(0.08, 1.56, segments=20, center=(0, 0, 0), axis='Y', bevel=0.004), 0),
            (cl.bm_cylinder(0.46, 0.13, segments=36, center=(0, -0.72, 0), axis='Y', bevel=0.008), 0),
            (cl.bm_cylinder(0.46, 0.13, segments=36, center=(0, +0.72, 0), axis='Y', bevel=0.008), 0),
            (cl.bm_cylinder(0.32, 0.045, segments=32, center=(0, -0.48, 0), axis='Y', bevel=0.004), 1),
            (cl.bm_cylinder(0.32, 0.045, segments=32, center=(0, +0.48, 0), axis='Y', bevel=0.004), 1),
        ]
        cl.create_multi_mat_object(
            cl.merge_bmeshes(ws_parts), f"ICE_Wheelset_{idx}",
            [mats["Mat_Rail_Steel"], mats["Mat_BrakeDisc_Hot"]],
            parent=root, location=(wx, 0, 0.88)
        )

    # 11. ICE_EddyBrake_Left & ICE_EddyBrake_Right
    for ename, ey in [("ICE_EddyBrake_Left", -0.72), ("ICE_EddyBrake_Right", +0.72)]:
        eb_parts = [
            (cl.bm_beveled_box(1.55, 0.18, 0.16, center=(0, 0, 0), bevel=0.008), 0),
            (cl.bm_cylinder(0.035, 0.36, segments=12, center=(-0.45, 0, 0.24), axis='Z', bevel=0.003), 1),
            (cl.bm_cylinder(0.035, 0.36, segments=12, center=(+0.45, 0, 0.24), axis='Z', bevel=0.003), 1),
        ]
        for p in range(4):
            px = -0.54 + p * 0.36
            eb_parts.append((cl.bm_beveled_box(0.26, 0.16, 0.08, center=(px, 0, -0.09), bevel=0.004), 2 if p % 2 == 0 else 3))
        cl.create_multi_mat_object(
            cl.merge_bmeshes(eb_parts), ename,
            [mats["Mat_Copper_Winding"], mats["Mat_Stainless_Chrome"], mats["Mat_Terminal_Red"], mats["Mat_Terminal_Blue"]],
            parent=root, location=(1.65, ey, 0.56)
        )

    # 12. ICE_Rail_HeatGlow_Left & ICE_Rail_HeatGlow_Right
    for hname, hy in [("ICE_Rail_HeatGlow_Left", -0.72), ("ICE_Rail_HeatGlow_Right", +0.72)]:
        bm_hg = cl.bm_beveled_box(3.40, 0.075, 0.012, center=(0.45, hy, 0.434), bevel=0.002)
        cl.finalize_bmesh_to_object(bm_hg, hname, mat=mats["Mat_Rail_ThermalGlow"], parent=root)

    # 13. ICE_Eddy_Vortex_FX
    vx_parts = []
    for ry in (-0.72, 0.72):
        for k in range(3):
            rx = 1.15 + k * 0.48
            vx_parts.append((cl.bm_lathe([(0.09, -0.012), (0.14, -0.012), (0.14, 0.012), (0.09, 0.012)], segments=24, axis='Z', center=(rx, ry, 0.445), closed=True), 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(vx_parts), "ICE_Eddy_Vortex_FX", [mats["Mat_Eddy_Vortex_FX"]], parent=root)

    # 14. ICE_Brake_Sparks_FX
    sp_parts = []
    for sy in (-0.48, 0.48):
        for k in range(4):
            sp_parts.append((cl.bm_beveled_box(0.22, 0.012, 0.012, center=(2.35 - k * 0.14, sy, 0.72 - k * 0.04), bevel=0.002), 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(sp_parts), "ICE_Brake_Sparks_FX", [mats["Mat_Brake_Sparks_FX"]], parent=root)

    glb_path = os.path.join(cl.MODELS_DIR, "ice3_complete.glb")
    cl.export_glb(root, glb_path)

    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=64, res_x=1440, res_y=900)
    cl.add_bench_floor(32.0)
    cl.render_camera_view(scene, (7.8, -5.8, 2.8), (0.6, 0.0, 1.6), os.path.join(cl.RENDERS_DIR, "ice3_overview.png"), lens=42.0)
    cl.render_camera_view(scene, (2.2, -2.5, 1.15), (1.65, -0.45, 0.75), os.path.join(cl.RENDERS_DIR, "ice3_bogie_brake_macro.png"), lens=55.0)

    daylight_hdri = os.path.join(cl.MODELS_DIR, "studio_daylight.hdr")
    cl.setup_cycles_world(scene, hdri_path=daylight_hdri, samples=48, res_x=1440, res_y=900)
    cl.render_camera_view(scene, (7.8, -5.8, 2.8), (0.6, 0.0, 1.6), os.path.join(cl.RENDERS_DIR, "ice3_daylight_overview.png"), lens=42.0)


if __name__ == "__main__":
    build_ice3_complete()
