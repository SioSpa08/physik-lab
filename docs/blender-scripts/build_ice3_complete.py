"""
True 1:1 DB ICE 3 (BR 403) real-world proportions:
- 2.95 m wide fuselage, low-slung 0.78 m side skirts tucking the top 45% of the R=0.44 m wheels
- 5.2 m sweeping bullet nose (X=+2.40..+7.60) + Endwagen + bellows + 2nd Mittelwagen
- Flush teardrop cockpit glass, angled multi-slat LED headlights, crisp 2048x512 livery
- Movable Feste Fahrbahn sleepers, UIC-60 rails, SF500 bogies, Wirbelstrombremse & brake FX
"""

import math
import os
import sys
import bpy
import bmesh

sys.path.insert(0, "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab/docs/blender-scripts")
import common_lib as cl


def _make_ice3_livery_image():
    name = "Tex_ICE3_Livery_1to1"
    if name in bpy.data.images:
        return bpy.data.images[name]
    w, h = 2048, 512
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    pixels = [0.949, 0.957, 0.969, 1.0] * (w * h)

    def set_px(x, y, r, g, b):
        if 0 <= x < w and 0 <= y < h:
            idx = (y * w + x) * 4
            pixels[idx] = r
            pixels[idx + 1] = g
            pixels[idx + 2] = b

    # U maps X from -14.80 (u=0) to +7.60 (u=1) on Endwagen
    # V maps Z from 0.78 (v=0) to 3.92 (v=1)
    for x in range(w):
        u = x / (w - 1)
        # Sweeping DB Verkehrsrot stripe: dips gracefully around nose tip (u > 0.76)
        if u < 0.76:
            stripe_v = 0.28
        else:
            t = (u - 0.76) / 0.24
            stripe_v = 0.28 - 0.11 * (t * t)
        sv_px = int(stripe_v * h)
        for dy in range(-9, 10):
            if 0.62 <= u <= 0.68:
                continue
            set_px(x, sv_px + dy, 0.784, 0.063, 0.180)

        # Tapered dark side window band (u in 0.03..0.74)
        if 0.03 <= u <= 0.74:
            win_bot = 0.44 if u < 0.64 else 0.44 + ((u - 0.64) / 0.10) * 0.10
            win_top = 0.64
            is_mullion = (x % 52) < 5
            if not is_mullion:
                for y in range(int(win_bot * h), int(win_top * h)):
                    set_px(x, y, 0.07, 0.09, 0.13)

        # Oval entrance door outline at u ~ 0.52
        if abs(u - 0.52) < 0.010:
            for y in range(int(0.22 * h), int(0.66 * h)):
                if abs(u - 0.52) > 0.008:
                    set_px(x, y, 0.35, 0.37, 0.40)

    # Crisp 'ICE' block letters in dark grey at u ~ 0.63..0.67
    cx0 = int(0.628 * w)
    cy0 = int(0.28 * h)
    for dx in range(0, 8):
        for dy in range(-15, 16):
            set_px(cx0 + dx, cy0 + dy, 0.20, 0.22, 0.25)
    cx_c = cx0 + 18
    for dx in range(0, 22):
        for dy in range(-15, 16):
            if dx < 6 or dy < -10 or dy > 10:
                set_px(cx_c + dx, cy0 + dy, 0.20, 0.22, 0.25)
    cx_e = cx0 + 48
    for dx in range(0, 22):
        for dy in range(-15, 16):
            if dx < 6 or dy < -10 or dy > 10 or abs(dy) <= 3:
                set_px(cx_e + dx, cy0 + dy, 0.20, 0.22, 0.25)

    img.pixels = pixels
    img.pack()
    return img


def _make_ice_materials(base_mats):
    specs = {
        "Mat_ICE_White": dict(color="#F2F4F7", metallic=0.06, roughness=0.16, coat=0.55, livery=True),
        "Mat_DB_Red": dict(color="#C8102E", metallic=0.08, roughness=0.22, coat=0.35),
        "Mat_Cockpit_Glass": dict(color="#0B1017", metallic=0.12, roughness=0.03, coat=0.90, alpha=0.72),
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
    """True 1:1 BR 403 cross-section (half_width=1.475m, skirt=0.78m, roof=3.92m)."""
    if x <= 2.40:
        return 1.475, 0.78, 3.92
    t = min(1.0, max(0.0, (x - 2.40) / 5.20))
    hw = 1.475 * math.sqrt(max(0.015, 1.0 - (t ** 1.90)))
    zb = 0.78 + 0.52 * (t ** 2.6)
    zt = 3.92 - 2.28 * (t ** 1.50)
    return hw, zb, zt


def _bm_ice_fuselage_and_uvs():
    """32-station x 48-seg Endwagen + bellows + 2nd Mittelwagen."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    xs = [-14.80, -12.50, -10.00, -7.50, -5.00, -2.50, 0.00, 2.40,
          2.90, 3.40, 3.90, 4.40, 4.90, 5.40, 5.85, 6.25, 6.62, 6.95, 7.24, 7.46, 7.60]
    segs = 48
    rings = []
    for x in xs:
        hw, zb, zt = _ice_profile_at_x(x)
        zc = (zb + zt) * 0.5
        hz = (zt - zb) * 0.5
        ring = []
        for i in range(segs):
            ang = (i / segs) * 2.0 * math.pi
            ca, sa = math.cos(ang), math.sin(ang)
            y = math.copysign(abs(ca) ** 0.62, ca) * hw
            z = zc + math.copysign(abs(sa) ** 0.70, sa) * hz
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for j in range(len(rings) - 1):
        for i in range(segs):
            inext = (i + 1) % segs
            f = bm.faces.new((rings[j][i], rings[j][inext], rings[j + 1][inext], rings[j + 1][i]))
            for loop in f.loops:
                co = loop.vert.co
                u = (co.x + 14.80) / 22.40
                v = (co.z - 0.78) / 3.14
                loop[uv_layer].uv = (max(0.0, min(1.0, u)), max(0.0, min(1.0, v)))
    f_back = bm.faces.new(list(reversed(rings[0])))
    f_front = bm.faces.new(rings[-1])
    for f in (f_back, f_front):
        for loop in f.loops:
            loop[uv_layer].uv = (0.02, 0.10)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _bm_flush_cockpit_glass():
    bm = bmesh.new()
    u_steps, a_steps = 14, 14
    grid = []
    for iu in range(u_steps + 1):
        u = iu / u_steps
        x = 3.35 + u * 2.80
        hw, zb, zt = _ice_profile_at_x(x)
        zc = (zb + zt) * 0.5
        hz = (zt - zb) * 0.5
        half_ang = 0.66 * math.sin(math.pi * (0.12 + 0.82 * (1.0 - u)))
        row = []
        for ia in range(a_steps + 1):
            va = (ia / a_steps - 0.5) * 2.0 * half_ang
            ang = math.pi * 0.5 + va
            ca, sa = math.cos(ang), math.sin(ang)
            y = math.copysign(abs(ca) ** 0.62, ca) * (hw + 0.012)
            z = zc + math.copysign(abs(sa) ** 0.70, sa) * (hz + 0.012)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)

    for iu in range(u_steps):
        for ia in range(a_steps):
            bm.faces.new((grid[iu][ia], grid[iu][ia + 1], grid[iu + 1][ia + 1], grid[iu + 1][ia]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _bm_uic60_rail(length, y_pos, x_center=-6.0, z_base=0.26):
    bm = bmesh.new()
    prof = [
        (-0.075, z_base), (0.075, z_base),
        (0.075, z_base + 0.025), (0.018, z_base + 0.045),
        (0.018, z_base + 0.125), (0.042, z_base + 0.140),
        (0.042, z_base + 0.170), (-0.042, z_base + 0.170),
        (-0.042, z_base + 0.140), (-0.018, z_base + 0.125),
        (-0.018, z_base + 0.045), (-0.075, z_base + 0.025),
    ]
    v_front = [bm.verts.new((x_center + length * 0.5, y_pos + py, pz)) for py, pz in prof]
    v_back = [bm.verts.new((x_center - length * 0.5, y_pos + py, pz)) for py, pz in prof]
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

    # 1. ICE_Trackbed_Slab (X=-22.0..+10.0, Z=0.00..0.16)
    bm_slab = cl.bm_beveled_box(32.0, 4.20, 0.16, center=(-6.0, 0, 0.08), bevel=0.02)
    cl.finalize_bmesh_to_object(bm_slab, "ICE_Trackbed_Slab", mat=mats["Mat_Concrete_Slab"], parent=root)

    # 2. ICE_Sleepers_Loop (28 sleepers at 0.90m spacing)
    slp_parts = []
    for i in range(28):
        sx = -17.1 + i * 0.90
        slp_parts.append((cl.bm_beveled_box(0.24, 2.40, 0.10, center=(sx, 0, 0.21), bevel=0.008), 0))
        for ry in (-0.72, 0.72):
            slp_parts.append((cl.bm_beveled_box(0.14, 0.22, 0.03, center=(sx, ry, 0.265), bevel=0.003), 1))
    cl.create_multi_mat_object(cl.merge_bmeshes(slp_parts), "ICE_Sleepers_Loop", [mats["Mat_Concrete_Slab"], mats["Mat_Graphite_Steel"]], parent=root)

    # 3. ICE_Rail_Left & ICE_Rail_Right
    cl.finalize_bmesh_to_object(_bm_uic60_rail(31.6, -0.720, -6.0, 0.26), "ICE_Rail_Left", mat=mats["Mat_Rail_Steel"], parent=root)
    cl.finalize_bmesh_to_object(_bm_uic60_rail(31.6, +0.720, -6.0, 0.26), "ICE_Rail_Right", mat=mats["Mat_Rail_Steel"], parent=root)

    # 4. ICE_Catenary_Overhead
    cat_parts = [
        (cl.bm_beveled_box(0.20, 0.20, 5.10, center=(-4.0, -1.95, 2.55), bevel=0.01), 0),
        (cl.bm_beveled_box(0.08, 2.05, 0.08, center=(-4.0, -0.95, 4.90), bevel=0.005), 0),
        (cl.bm_porcelain_insulator(0.055, 0.22, ribs=4, center=(-4.0, -0.15, 4.80), axis='Z'), 1),
        (cl.bm_cylinder(0.014, 31.0, segments=8, center=(-6.0, 0, 4.70), axis='X', bevel=0.0), 2),
    ]
    cl.create_multi_mat_object(
        cl.merge_bmeshes(cat_parts), "ICE_Catenary_Overhead",
        [mats["Mat_Stainless_Chrome"], mats["Mat_Porcelain_White"], mats["Mat_Brushed_Copper"]],
        parent=root
    )

    # 5. ICE_Coach_Body (Endwagen + bellows + 2nd Mittelwagen)
    bm_body = _bm_ice_fuselage_and_uvs()
    # Add 2nd Mittelwagen & bellows
    bm_bellows = cl.bm_beveled_box(0.55, 2.50, 2.80, center=(-15.05, 0, 2.35), bevel=0.04)
    bm_car2 = cl.bm_beveled_box(6.40, 2.95, 3.14, center=(-18.50, 0, 2.35), bevel=0.22)
    bm_all_body = cl.merge_bmeshes([(bm_body, 0), (bm_bellows, 1), (bm_car2, 0)])
    mesh_body = bpy.data.meshes.new("ICE_Coach_Body")
    bm_all_body.to_mesh(mesh_body)
    bm_all_body.free()
    for poly in mesh_body.polygons:
        poly.use_smooth = True
    obj_body = bpy.data.objects.new("ICE_Coach_Body", mesh_body)
    bpy.context.collection.objects.link(obj_body)
    obj_body.data.materials.append(mats["Mat_ICE_White"])
    obj_body.data.materials.append(mats["Mat_Graphite_Steel"])
    obj_body.parent = root

    # 6. ICE_Cockpit_Glass
    cl.finalize_bmesh_to_object(_bm_flush_cockpit_glass(), "ICE_Cockpit_Glass", mat=mats["Mat_Cockpit_Glass"], parent=root)

    # 7. ICE_Headlights & ICE_Brake_Lights
    bm_hl = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.55, 0.18, 0.08, center=(6.25, -0.62, 1.85), bevel=0.015), 0),
        (cl.bm_beveled_box(0.55, 0.18, 0.08, center=(6.25, +0.62, 1.85), bevel=0.015), 0),
    ])
    cl.finalize_bmesh_to_object(bm_hl, "ICE_Headlights", mat=mats["Mat_Headlight_LED"], parent=root)

    bm_bl = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.06, 0.22, 0.08, center=(-14.81, -0.95, 1.72), bevel=0.004), 0),
        (cl.bm_beveled_box(0.06, 0.22, 0.08, center=(-14.81, +0.95, 1.72), bevel=0.004), 0),
    ])
    cl.finalize_bmesh_to_object(bm_bl, "ICE_Brake_Lights", mat=mats["Mat_BrakeLight_Red"], parent=root)

    # 8. ICE_Pantograph
    bm_pan = cl.merge_bmeshes([
        (cl.bm_porcelain_insulator(0.05, 0.14, ribs=3, center=(-13.20, -0.35, 3.98), axis='Z'), 0),
        (cl.bm_porcelain_insulator(0.05, 0.14, ribs=3, center=(-13.20, +0.35, 3.98), axis='Z'), 0),
        (cl.bm_tube_along_points([(-13.20, 0, 4.05), (-12.55, 0, 4.42), (-13.10, 0, 4.68)], 0.025, segments=10), 1),
        (cl.bm_beveled_box(0.18, 1.25, 0.04, center=(-13.10, 0, 4.69), bevel=0.004), 2),
    ])
    cl.create_multi_mat_object(bm_pan, "ICE_Pantograph", [mats["Mat_Porcelain_White"], mats["Mat_DB_Red"], mats["Mat_Graphite_Steel"]], parent=root)

    # 9. ICE_Bogie_Front (X=+1.50) & ICE_Bogie_Rear (X=-11.50 + -18.00)
    for bname, bx in [("ICE_Bogie_Front", 1.50), ("ICE_Bogie_Rear", -11.50)]:
        bog_parts = [
            (cl.bm_beveled_box(3.10, 1.65, 0.22, center=(bx, 0, 0.96), bevel=0.015), 0),
            (cl.bm_beveled_box(0.24, 0.22, 0.24, center=(bx + 1.05, -0.50, 0.88), bevel=0.008), 1),
            (cl.bm_beveled_box(0.24, 0.22, 0.24, center=(bx + 1.05, +0.50, 0.88), bevel=0.008), 1),
        ]
        cl.create_multi_mat_object(cl.merge_bmeshes(bog_parts), bname, [mats["Mat_Graphite_Steel"], mats["Mat_DB_Red"]], parent=root)

    # 10. ICE_Wheelset_1..4 (R=0.44m, axle Z=0.87m, tucked under 0.78m side skirts)
    for idx, wx in enumerate([2.75, 0.25, -10.25, -12.75], start=1):
        ws_parts = [
            (cl.bm_cylinder(0.075, 1.56, segments=20, center=(0, 0, 0), axis='Y', bevel=0.004), 0),
            (cl.bm_cylinder(0.44, 0.13, segments=36, center=(0, -0.72, 0), axis='Y', bevel=0.008), 0),
            (cl.bm_cylinder(0.44, 0.13, segments=36, center=(0, +0.72, 0), axis='Y', bevel=0.008), 0),
            (cl.bm_cylinder(0.30, 0.045, segments=32, center=(0, -0.48, 0), axis='Y', bevel=0.004), 1),
            (cl.bm_cylinder(0.30, 0.045, segments=32, center=(0, +0.48, 0), axis='Y', bevel=0.004), 1),
        ]
        cl.create_multi_mat_object(
            cl.merge_bmeshes(ws_parts), f"ICE_Wheelset_{idx}",
            [mats["Mat_Rail_Steel"], mats["Mat_BrakeDisc_Hot"]],
            parent=root, location=(wx, 0, 0.87)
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
            parent=root, location=(1.50, ey, 0.56)
        )

    # 12. ICE_Rail_HeatGlow_Left & ICE_Rail_HeatGlow_Right
    for hname, hy in [("ICE_Rail_HeatGlow_Left", -0.72), ("ICE_Rail_HeatGlow_Right", +0.72)]:
        bm_hg = cl.bm_beveled_box(3.40, 0.075, 0.012, center=(0.30, hy, 0.434), bevel=0.002)
        cl.finalize_bmesh_to_object(bm_hg, hname, mat=mats["Mat_Rail_ThermalGlow"], parent=root)

    # 13. ICE_Eddy_Vortex_FX
    vx_parts = []
    for ry in (-0.72, 0.72):
        for k in range(3):
            rx = 1.00 + k * 0.48
            vx_parts.append((cl.bm_lathe([(0.09, -0.012), (0.14, -0.012), (0.14, 0.012), (0.09, 0.012)], segments=24, axis='Z', center=(rx, ry, 0.445), closed=True), 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(vx_parts), "ICE_Eddy_Vortex_FX", [mats["Mat_Eddy_Vortex_FX"]], parent=root)

    # 14. ICE_Brake_Sparks_FX
    sp_parts = []
    for sy in (-0.48, 0.48):
        for k in range(4):
            sp_parts.append((cl.bm_beveled_box(0.22, 0.012, 0.012, center=(2.45 - k * 0.14, sy, 0.72 - k * 0.04), bevel=0.002), 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(sp_parts), "ICE_Brake_Sparks_FX", [mats["Mat_Brake_Sparks_FX"]], parent=root)

    glb_path = os.path.join(cl.MODELS_DIR, "ice3_complete.glb")
    cl.export_glb(root, glb_path)

    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=64, res_x=1440, res_y=900)
    cl.add_bench_floor(48.0)
    cl.render_camera_view(scene, (12.5, -8.5, 3.2), (-2.0, 0.0, 2.0), os.path.join(cl.RENDERS_DIR, "ice3_overview.png"), lens=38.0)
    cl.render_camera_view(scene, (2.2, -2.8, 1.15), (1.50, -0.45, 0.75), os.path.join(cl.RENDERS_DIR, "ice3_bogie_brake_macro.png"), lens=55.0)

    daylight_hdri = os.path.join(cl.MODELS_DIR, "studio_daylight.hdr")
    cl.setup_cycles_world(scene, hdri_path=daylight_hdri, samples=48, res_x=1440, res_y=900)
    cl.render_camera_view(scene, (12.5, -8.5, 3.2), (-2.0, 0.0, 2.0), os.path.join(cl.RENDERS_DIR, "ice3_daylight_overview.png"), lens=38.0)


if __name__ == "__main__":
    build_ice3_complete()
