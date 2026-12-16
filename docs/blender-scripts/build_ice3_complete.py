"""
Builds the complete, ultra-detailed ICE-3 (BR 403/407) high-speed train +
movable Feste Fahrbahn rail track + Siemens SF500 bogies + Linear-Wirbelstrombremse +
ventilated disc brakes + brake FX (ice3_complete.glb).
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab/docs/blender-scripts")
import common_lib as cl


def _make_ice_materials(base_mats):
    specs = {
        "Mat_ICE_White": dict(color="#F2F4F7", metallic=0.06, roughness=0.18, coat=0.45),
        "Mat_DB_Red": dict(color="#C8102E", metallic=0.08, roughness=0.22, coat=0.35),
        "Mat_Cockpit_Glass": dict(color="#0E141C", metallic=0.10, roughness=0.04, coat=0.80, alpha=0.55),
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


def _bm_uic60_rail(length, y_pos, z_base=0.26):
    """True I-beam Vignoles UIC-60 rail profile extruded along X."""
    bm = bmesh.new()
    # Profile in (Y, Z)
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


def _bm_ice_nose_body():
    """Sculpted aerodynamic ICE-3 (BR 403) coach & nose lofted along X."""
    bm = bmesh.new()
    # Stations: (x, half_width, z_bottom, z_top)
    stations = [
        (-4.20, 1.09, 1.25, 3.35),
        (-0.50, 1.09, 1.25, 3.35),
        (1.60, 1.09, 1.25, 3.35),
        (2.45, 1.06, 1.26, 3.22),
        (3.15, 0.96, 1.28, 2.85),
        (3.75, 0.74, 1.32, 2.25),
        (4.10, 0.42, 1.38, 1.82),
        (4.25, 0.12, 1.46, 1.62),
    ]
    rings = []
    segs = 20
    for x, hw, zb, zt in stations:
        zc = (zb + zt) * 0.5
        hz = (zt - zb) * 0.5
        ring = []
        for i in range(segs):
            ang = (i / segs) * 2.0 * math.pi
            # Superellipse cross-section for sleek aerodynamic ICE-3 silhouette
            ca, sa = math.cos(ang), math.sin(ang)
            y = math.copysign(abs(ca) ** 0.55, ca) * hw
            z = zc + math.copysign(abs(sa) ** 0.65, sa) * hz
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for j in range(len(rings) - 1):
        for i in range(segs):
            inext = (i + 1) % segs
            bm.faces.new((rings[j][i], rings[j][inext], rings[j + 1][inext], rings[j + 1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def build_ice3_complete():
    scene = cl.reset_scene()
    mats = _make_ice_materials(cl.get_or_create_materials())
    root = cl.create_empty("ICE_Root")

    # 1. ICE_Trackbed_Slab (flush on Z=0.000..0.160)
    bm_slab = cl.bm_beveled_box(11.0, 3.50, 0.16, center=(0, 0, 0.08), bevel=0.015)
    cl.finalize_bmesh_to_object(bm_slab, "ICE_Trackbed_Slab", mat=mats["Mat_Concrete_Slab"], parent=root)

    # 2. ICE_Sleepers_Loop (12 sleepers at 0.90 spacing + Pandrol clips)
    slp_parts = []
    for i in range(12):
        sx = -4.95 + i * 0.90
        slp_parts.append((cl.bm_beveled_box(0.24, 2.35, 0.10, center=(sx, 0, 0.21), bevel=0.008), 0))
        for ry in (-0.72, 0.72):
            slp_parts.append((cl.bm_beveled_box(0.14, 0.22, 0.03, center=(sx, ry, 0.265), bevel=0.003), 1))
    cl.create_multi_mat_object(cl.merge_bmeshes(slp_parts), "ICE_Sleepers_Loop", [mats["Mat_Concrete_Slab"], mats["Mat_Graphite_Steel"]], parent=root)

    # 3. ICE_Rail_Left & ICE_Rail_Right (Y = -0.720, +0.720, crown Z = 0.430)
    cl.finalize_bmesh_to_object(_bm_uic60_rail(10.8, -0.720, 0.26), "ICE_Rail_Left", mat=mats["Mat_Rail_Steel"], parent=root)
    cl.finalize_bmesh_to_object(_bm_uic60_rail(10.8, +0.720, 0.26), "ICE_Rail_Right", mat=mats["Mat_Rail_Steel"], parent=root)

    # 4. ICE_Catenary_Overhead (DB mast + arm + insulators + twin copper wires at Z=4.25)
    cat_parts = [
        (cl.bm_beveled_box(0.18, 0.18, 4.65, center=(-1.50, -1.65, 2.325), bevel=0.008), 0),
        (cl.bm_beveled_box(0.08, 1.75, 0.08, center=(-1.50, -0.82, 4.45), bevel=0.005), 0),
        (cl.bm_porcelain_insulator(0.055, 0.22, ribs=4, center=(-1.50, -0.15, 4.35), axis='Z'), 1),
        (cl.bm_cylinder(0.012, 10.6, segments=10, center=(0, 0, 4.25), axis='X', bevel=0.0), 2),
        (cl.bm_cylinder(0.010, 10.6, segments=10, center=(0, 0, 4.55), axis='X', bevel=0.0), 2),
    ]
    cl.create_multi_mat_object(
        cl.merge_bmeshes(cat_parts), "ICE_Catenary_Overhead",
        [mats["Mat_Stainless_Chrome"], mats["Mat_Porcelain_White"], mats["Mat_Brushed_Copper"]],
        parent=root
    )

    # 5. ICE_Coach_Body (white aerodynamic body + DB Verkehrsrot stripe)
    bm_coach = cl.merge_bmeshes([
        (_bm_ice_nose_body(), 0),
        (cl.bm_beveled_box(5.80, 2.20, 0.14, center=(-1.30, 0, 1.80), bevel=0.004), 1),
        (cl.bm_beveled_box(3.40, 1.15, 0.22, center=(-1.80, 0, 3.38), bevel=0.03), 0),
    ])
    cl.create_multi_mat_object(bm_coach, "ICE_Coach_Body", [mats["Mat_ICE_White"], mats["Mat_DB_Red"]], parent=root)

    # 6. ICE_Cockpit_Glass
    bm_glass = cl.merge_bmeshes([
        (cl.bm_beveled_box(1.15, 1.55, 0.48, center=(2.95, 0, 2.45), bevel=0.04), 0),
        (cl.bm_beveled_box(5.40, 2.19, 0.42, center=(-1.20, 0, 2.42), bevel=0.01), 0),
    ])
    cl.finalize_bmesh_to_object(bm_glass, "ICE_Cockpit_Glass", mat=mats["Mat_Cockpit_Glass"], parent=root)

    # 7. ICE_Headlights & ICE_Brake_Lights
    bm_hl = cl.merge_bmeshes([
        (cl.bm_cylinder(0.08, 0.06, segments=16, center=(3.95, -0.48, 1.62), axis='X', bevel=0.005), 0),
        (cl.bm_cylinder(0.08, 0.06, segments=16, center=(3.95, +0.48, 1.62), axis='X', bevel=0.005), 0),
    ])
    cl.finalize_bmesh_to_object(bm_hl, "ICE_Headlights", mat=mats["Mat_Headlight_LED"], parent=root)

    bm_bl = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.06, 0.22, 0.08, center=(-4.21, -0.78, 1.72), bevel=0.004), 0),
        (cl.bm_beveled_box(0.06, 0.22, 0.08, center=(-4.21, +0.78, 1.72), bevel=0.004), 0),
    ])
    cl.finalize_bmesh_to_object(bm_bl, "ICE_Brake_Lights", mat=mats["Mat_BrakeLight_Red"], parent=root)

    # 8. ICE_Pantograph (Z=3.35..4.25)
    bm_pan = cl.merge_bmeshes([
        (cl.bm_porcelain_insulator(0.05, 0.14, ribs=3, center=(-2.40, -0.35, 3.42), axis='Z'), 0),
        (cl.bm_porcelain_insulator(0.05, 0.14, ribs=3, center=(-2.40, +0.35, 3.42), axis='Z'), 0),
        (cl.bm_tube_along_points([(-2.40, 0, 3.50), (-1.75, 0, 3.92), (-2.30, 0, 4.22)], 0.025, segments=10), 1),
        (cl.bm_beveled_box(0.18, 1.15, 0.04, center=(-2.30, 0, 4.23), bevel=0.004), 2),
    ])
    cl.create_multi_mat_object(bm_pan, "ICE_Pantograph", [mats["Mat_Porcelain_White"], mats["Mat_DB_Red"], mats["Mat_Graphite_Steel"]], parent=root)

    # 9. ICE_Bogie_Front (X=+1.65) & ICE_Bogie_Rear (X=-2.25)
    for bname, bx in [("ICE_Bogie_Front", 1.65), ("ICE_Bogie_Rear", -2.25)]:
        bog_parts = [
            (cl.bm_beveled_box(2.50, 1.65, 0.24, center=(bx, 0, 1.05), bevel=0.015), 0),
            (cl.bm_helix(0.09, 0.24, turns=5, wire_radius=0.018, steps_per_turn=12, tube_segs=6, axis='Z', center=(bx, -0.72, 1.18)), 0),
            (cl.bm_helix(0.09, 0.24, turns=5, wire_radius=0.018, steps_per_turn=12, tube_segs=6, axis='Z', center=(bx, +0.72, 1.18)), 0),
            # Pneumatic brake calipers
            (cl.bm_beveled_box(0.24, 0.22, 0.26, center=(bx + 0.90, -0.50, 0.96), bevel=0.008), 1),
            (cl.bm_beveled_box(0.24, 0.22, 0.26, center=(bx + 0.90, +0.50, 0.96), bevel=0.008), 1),
        ]
        cl.create_multi_mat_object(cl.merge_bmeshes(bog_parts), bname, [mats["Mat_Graphite_Steel"], mats["Mat_DB_Red"]], parent=root)

    # 10. ICE_Wheelset_1..4 (each with exact origin at (wx, 0, 0.88) for axle spin!)
    for idx, wx in enumerate([2.55, 0.75, -1.35, -3.15], start=1):
        ws_parts = [
            (cl.bm_cylinder(0.08, 1.56, segments=20, center=(0, 0, 0), axis='Y', bevel=0.004), 0),
            (cl.bm_cylinder(0.46, 0.13, segments=36, center=(0, -0.72, 0), axis='Y', bevel=0.008), 0),
            (cl.bm_cylinder(0.46, 0.13, segments=36, center=(0, +0.72, 0), axis='Y', bevel=0.008), 0),
            # Ventilated axle-mounted brake discs (Mat_BrakeDisc_Hot)
            (cl.bm_cylinder(0.32, 0.045, segments=32, center=(0, -0.48, 0), axis='Y', bevel=0.004), 1),
            (cl.bm_cylinder(0.32, 0.045, segments=32, center=(0, +0.48, 0), axis='Y', bevel=0.004), 1),
        ]
        cl.create_multi_mat_object(
            cl.merge_bmeshes(ws_parts), f"ICE_Wheelset_{idx}",
            [mats["Mat_Rail_Steel"], mats["Mat_BrakeDisc_Hot"]],
            parent=root, location=(wx, 0, 0.88)
        )

    # 11. ICE_EddyBrake_Left & ICE_EddyBrake_Right (origin at own center (1.65, +-0.72, 0.56))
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

    # 13. ICE_Eddy_Vortex_FX (6 inductive vortex rings on rail crowns under eddy brake poles)
    vx_parts = []
    for ry in (-0.72, 0.72):
        for k in range(3):
            rx = 1.15 + k * 0.48
            vx_parts.append((cl.bm_lathe([(0.09, -0.012), (0.14, -0.012), (0.14, 0.012), (0.09, 0.012)], segments=24, axis='Z', center=(rx, ry, 0.445), closed=True), 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(vx_parts), "ICE_Eddy_Vortex_FX", [mats["Mat_Eddy_Vortex_FX"]], parent=root)

    # 14. ICE_Brake_Sparks_FX (directional friction spark streaks at front brake discs)
    sp_parts = []
    for sy in (-0.48, 0.48):
        for k in range(4):
            sp_parts.append((cl.bm_beveled_box(0.22, 0.012, 0.012, center=(2.35 - k * 0.14, sy, 0.72 - k * 0.04), bevel=0.002), 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(sp_parts), "ICE_Brake_Sparks_FX", [mats["Mat_Brake_Sparks_FX"]], parent=root)

    glb_path = os.path.join(cl.MODELS_DIR, "ice3_complete.glb")
    cl.export_glb(root, glb_path)

    # Render 3 Cycles verification views
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=64, res_x=1440, res_y=900)
    cl.add_bench_floor(32.0)
    cl.render_camera_view(scene, (6.8, -6.5, 3.1), (0.2, 0.0, 1.5), os.path.join(cl.RENDERS_DIR, "ice3_overview.png"), lens=42.0)
    cl.render_camera_view(scene, (2.2, -2.5, 1.15), (1.65, -0.45, 0.75), os.path.join(cl.RENDERS_DIR, "ice3_bogie_brake_macro.png"), lens=55.0)

    daylight_hdri = os.path.join(cl.MODELS_DIR, "studio_daylight.hdr")
    cl.setup_cycles_world(scene, hdri_path=daylight_hdri, samples=48, res_x=1440, res_y=900)
    cl.render_camera_view(scene, (6.8, -6.5, 3.1), (0.2, 0.0, 1.5), os.path.join(cl.RENDERS_DIR, "ice3_daylight_overview.png"), lens=42.0)


if __name__ == "__main__":
    build_ice3_complete()
