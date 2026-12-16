"""
Phase 2: Flagship Hero #1 - Elektronenablenkröhre (braun_crt.glb).
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab/docs/blender-scripts")
import common_lib as cl


def build_braun_crt():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    root = cl.create_empty("CRT_Root")
    az = 1.650  # Optical beam axis Z in Blender Z-up

    # 1. CRT_Glass_Neck: X = -3.950 to -1.660, outer R = 0.580, wall = 0.035
    neck_prof = [
        (0.545, -3.950),
        (0.580, -3.950),
        (0.580, -1.660),
        (0.545, -1.660),
    ]
    bm_neck = cl.bm_lathe(neck_prof, segments=56, axis='X', closed=True)
    bmesh.ops.translate(bm_neck, vec=(0, 0, az), verts=bm_neck.verts)
    cl.finalize_bmesh_to_object(bm_neck, "CRT_Glass_Neck", mat=mats["Mat_Borosilicate_Glass"], parent=root)

    # 2. CRT_Glass_Body: Smooth S-curve flare X=-1.660 (R=0.580) to X=-1.180 (R=1.340), bell to +3.550, wall=0.040
    flare_steps = 12
    outer_pts = []
    inner_pts = []
    for i in range(flare_steps + 1):
        u = i / flare_steps
        s = u * u * (3 - 2 * u)
        x = -1.660 + u * (-1.180 - (-1.660))
        r_out = 0.580 + s * (1.340 - 0.580)
        r_in = r_out - (0.035 + s * 0.005)
        outer_pts.append((r_out, x))
        inner_pts.append((r_in, x))
    outer_pts.append((1.340, 3.550))
    inner_pts.append((1.300, 3.550))
    body_prof = outer_pts + list(reversed(inner_pts))
    bm_body = cl.bm_lathe(body_prof, segments=56, axis='X', closed=True)
    bmesh.ops.translate(bm_body, vec=(0, 0, az), verts=bm_body.verts)
    # Molded glass HV feedthrough side-stubs at X=-0.350, Z = az +- 1.340
    bm_stub_t = cl.bm_cylinder(0.065, 0.14, segments=20, center=(-0.350, 0, az + 1.37), axis='Z', bevel=0.008)
    bm_stub_b = cl.bm_cylinder(0.065, 0.14, segments=20, center=(-0.350, 0, az - 1.37), axis='Z', bevel=0.008)
    bm_body_all = cl.merge_bmeshes([(bm_body, 0), (bm_stub_t, 0), (bm_stub_b, 0)])
    cl.create_multi_mat_object(bm_body_all, "CRT_Glass_Body", [mats["Mat_Borosilicate_Glass"]], parent=root)

    # 3. CRT_Gun_Base: Bakelite octal socket at X=-3.950 + ceramic base + 4 stainless rods + 2 mica spacers
    gun_parts = [
        (cl.bm_cylinder(0.56, 0.24, segments=36, center=(-4.02, 0, az), axis='X', bevel=0.012), 0),
        (cl.bm_porcelain_insulator(0.30, 0.22, ribs=4, center=(-3.80, 0, az), axis='X'), 1),
    ]
    for ang in (0.785, 2.356, 3.927, 5.498):
        ry = 0.34 * math.cos(ang)
        rz = az + 0.34 * math.sin(ang)
        gun_parts.append((cl.bm_cylinder(0.018, 1.65, segments=12, center=(-2.90, ry, rz), axis='X', bevel=0.002), 2))
    for mx in (-3.35, -2.55):
        gun_parts.append((cl.bm_cylinder(0.49, 0.018, segments=32, center=(mx, 0, az), axis='X', bevel=0.002), 3))
    cl.create_multi_mat_object(
        cl.merge_bmeshes(gun_parts), "CRT_Gun_Base",
        [mats["Mat_Bakelite_Dark"], mats["Mat_Porcelain_White"], mats["Mat_Stainless_Chrome"], mats["Mat_Mica_Spacer"]],
        parent=root
    )

    # 4. CRT_Filament_Helix (Mat_Tungsten_Hot) centered at (-3.550, 0, az)
    bm_fil = cl.bm_helix(radius=0.055, length=0.22, turns=9, wire_radius=0.010, steps_per_turn=16, tube_segs=8, axis='X', center=(-3.550, 0, az))
    cl.finalize_bmesh_to_object(bm_fil, "CRT_Filament_Helix", mat=mats["Mat_Tungsten_Hot"], parent=root)

    # 5. CRT_Cathode_Cap
    bm_cath = cl.bm_lathe([(0.06, -3.65), (0.11, -3.65), (0.11, -3.40), (0.04, -3.40), (0.04, -3.44), (0.08, -3.44), (0.08, -3.62), (0.06, -3.62)], segments=28, axis='X', closed=True)
    bmesh.ops.translate(bm_cath, vec=(0, 0, az), verts=bm_cath.verts)
    cl.finalize_bmesh_to_object(bm_cath, "CRT_Cathode_Cap", mat=mats["Mat_Stainless_Chrome"], parent=root)

    # 6. CRT_Wehnelt_Cup (X=-3.45 to -3.00, front aperture R=0.09)
    weh_prof = [(0.18, -3.45), (0.22, -3.45), (0.22, -3.00), (0.09, -3.00), (0.09, -3.04), (0.18, -3.04)]
    bm_weh = cl.bm_lathe(weh_prof, segments=32, axis='X', closed=True)
    bmesh.ops.translate(bm_weh, vec=(0, 0, az), verts=bm_weh.verts)
    cl.finalize_bmesh_to_object(bm_weh, "CRT_Wehnelt_Cup", mat=mats["Mat_Graphite_Steel"], parent=root)

    # 7. CRT_Anode_Cylinder (X=-2.85 to -2.05, exit pinhole at X=-2.050)
    ano_prof = [(0.16, -2.85), (0.21, -2.85), (0.21, -2.05), (0.05, -2.05), (0.05, -2.10), (0.16, -2.10)]
    bm_ano = cl.bm_lathe(ano_prof, segments=32, axis='X', closed=True)
    bmesh.ops.translate(bm_ano, vec=(0, 0, az), verts=bm_ano.verts)
    cl.finalize_bmesh_to_object(bm_ano, "CRT_Anode_Cylinder", mat=mats["Mat_Stainless_Chrome"], parent=root)

    # 8 & 9. Movable Copper Deflection Plates (exact origins!)
    # CRT_Plate_Top origin at (-0.350, 0.000, 2.1325), bottom face Z=2.100
    bm_pt = cl.merge_bmeshes([
        (cl.bm_beveled_box(2.000, 1.060, 0.065, center=(0, 0, 0), bevel=0.006), 0),
        (cl.bm_porcelain_insulator(0.045, 0.18, ribs=4, center=(0, 0, 0.12), axis='Z'), 1),
    ])
    cl.create_multi_mat_object(
        bm_pt, "CRT_Plate_Top",
        [mats["Mat_Brushed_Copper"], mats["Mat_Porcelain_White"]],
        parent=root, location=(-0.350, 0.000, 2.1325)
    )

    # CRT_Plate_Bottom origin at (-0.350, 0.000, 1.1675), top face Z=1.200
    bm_pb = cl.merge_bmeshes([
        (cl.bm_beveled_box(2.000, 1.060, 0.065, center=(0, 0, 0), bevel=0.006), 0),
        (cl.bm_porcelain_insulator(0.045, 0.18, ribs=4, center=(0, 0, -0.12), axis='Z'), 1),
    ])
    cl.create_multi_mat_object(
        bm_pb, "CRT_Plate_Bottom",
        [mats["Mat_Brushed_Copper"], mats["Mat_Porcelain_White"]],
        parent=root, location=(-0.350, 0.000, 1.1675)
    )

    # 10. CRT_Phosphor_Screen (inner face flush at X=+3.550, R=1.280)
    bm_scr = cl.bm_cylinder(1.280, 0.03, segments=56, center=(3.565, 0, az), axis='X', bevel=0.004)
    cl.finalize_bmesh_to_object(bm_scr, "CRT_Phosphor_Screen", mat=mats["Mat_Phosphor_P1"], parent=root)

    # 11. CRT_Screen_Bezel (outer R=1.380, inner R=1.265)
    bez_prof = [(1.265, 3.50), (1.380, 3.50), (1.380, 3.63), (1.265, 3.63)]
    bm_bez = cl.bm_lathe(bez_prof, segments=56, axis='X', closed=True)
    bmesh.ops.translate(bm_bez, vec=(0, 0, az), verts=bm_bez.verts)
    cl.finalize_bmesh_to_object(bm_bez, "CRT_Screen_Bezel", mat=mats["Mat_Graphite_Steel"], parent=root)

    # 12. CRT_Stand_Left (X=-2.850, Y=0, flush on Z=0, gripping neck at Z=1.650)
    bm_st_l = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.46, 0.10, 0.05, center=(-2.85, 0, 0.045), bevel=0.008), 0),
        (cl.bm_beveled_box(0.10, 0.46, 0.05, center=(-2.85, 0, 0.045), bevel=0.008), 0),
        (cl.bm_cylinder(0.035, 0.02, segments=16, center=(-3.03, 0, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.035, 0.02, segments=16, center=(-2.67, 0.18, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.035, 0.02, segments=16, center=(-2.67, -0.18, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.045, 0.98, segments=20, center=(-2.85, 0, 0.56), bevel=0.003), 2),
        # Cork-lined brass collar gripping neck (R=0.58)
        (cl.bm_lathe([(0.585, -0.06), (0.635, -0.06), (0.635, 0.06), (0.585, 0.06)], segments=40, axis='X', center=(-2.85, 0, az), closed=True), 3),
        (cl.bm_knurled_knob(0.035, 0.05, ridges=16, center=(-2.85, -0.66, az), axis='Y'), 3),
    ])
    cl.create_multi_mat_object(
        bm_st_l, "CRT_Stand_Left",
        [mats["Mat_Cast_Iron"], mats["Mat_Rubber_Black"], mats["Mat_Stainless_Chrome"], mats["Mat_Aged_Brass"]],
        parent=root
    )

    # 13. CRT_Stand_Right (X=+1.650, Y=0, flush on Z=0, saddle cradling Z=0.310)
    bm_st_r = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.50, 0.11, 0.05, center=(1.65, 0, 0.045), bevel=0.008), 0),
        (cl.bm_beveled_box(0.11, 0.50, 0.05, center=(1.65, 0, 0.045), bevel=0.008), 0),
        (cl.bm_cylinder(0.035, 0.02, segments=16, center=(1.45, 0, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.035, 0.02, segments=16, center=(1.85, 0.20, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.035, 0.02, segments=16, center=(1.85, -0.20, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.050, 0.24, segments=20, center=(1.65, 0, 0.19), bevel=0.003), 2),
        (cl.bm_beveled_box(0.18, 0.55, 0.04, center=(1.65, 0, 0.29), bevel=0.006), 3),
    ])
    cl.create_multi_mat_object(
        bm_st_r, "CRT_Stand_Right",
        [mats["Mat_Cast_Iron"], mats["Mat_Rubber_Black"], mats["Mat_Stainless_Chrome"], mats["Mat_Aged_Brass"]],
        parent=root
    )

    # 14. CRT_PSU_Unit (flush on Z=0, centered X=-3.350, Y=+1.250, size 1.45 x 0.85 x 0.72)
    px, py = -3.350, 1.250
    psu_parts = [
        (cl.bm_beveled_box(1.45, 0.85, 0.68, center=(px, py, 0.38), bevel=0.015), 0),
        (cl.bm_cylinder(0.04, 0.04, segments=16, center=(px - 0.62, py - 0.34, 0.02), bevel=0.004), 1),
        (cl.bm_cylinder(0.04, 0.04, segments=16, center=(px + 0.62, py - 0.34, 0.02), bevel=0.004), 1),
        (cl.bm_cylinder(0.04, 0.04, segments=16, center=(px - 0.62, py + 0.34, 0.02), bevel=0.004), 1),
        (cl.bm_cylinder(0.04, 0.04, segments=16, center=(px + 0.62, py + 0.34, 0.02), bevel=0.004), 1),
        (cl.bm_cylinder(0.18, 0.03, segments=28, center=(px - 0.36, py - 0.43, 0.46), axis='Y', bevel=0.003), 2),
        (cl.bm_cylinder(0.15, 0.015, segments=24, center=(px - 0.36, py - 0.44, 0.46), axis='Y', bevel=0.001), 3),
        (cl.bm_knurled_knob(0.08, 0.06, ridges=20, center=(px + 0.18, py - 0.45, 0.48), axis='Y'), 2),
        (cl.bm_knurled_knob(0.08, 0.06, ridges=20, center=(px + 0.48, py - 0.45, 0.48), axis='Y'), 2),
    ]
    for bx, midx in [(-0.45, 4), (-0.15, 5), (0.15, 4), (0.45, 5)]:
        sl, br = cl.bm_banana_post(center=(px + bx, py - 0.43, 0.18), axis='Y', scale=0.85)
        psu_parts.append((sl, midx))
        psu_parts.append((br, 2))
    cl.create_multi_mat_object(
        cl.merge_bmeshes(psu_parts), "CRT_PSU_Unit",
        [mats["Mat_Bakelite_Dark"], mats["Mat_Rubber_Black"], mats["Mat_Aged_Brass"],
         mats["Mat_Ivory_Scale"], mats["Mat_Terminal_Red"], mats["Mat_Terminal_Blue"]],
        parent=root
    )

    # 15. CRT_Cables (smooth catenary rubber HV leads from PSU to octal socket & plate feedthroughs)
    c1_pts = [(-3.80, 0.78, 0.18), (-4.20, 0.45, 0.55), (-4.22, 0.15, 1.15), (-4.14, 0.0, az - 0.12)]
    c2_pts = [(-3.20, 0.78, 0.18), (-2.20, 0.90, 0.12), (-0.80, 0.70, 0.12), (-0.35, 0.35, 0.25), (-0.35, 0.0, az - 1.42)]
    bm_cables = cl.merge_bmeshes([
        (cl.bm_tube_along_points(c1_pts, 0.022, segments=10), 0),
        (cl.bm_tube_along_points(c2_pts, 0.022, segments=10), 0),
    ])
    cl.create_multi_mat_object(bm_cables, "CRT_Cables", [mats["Mat_Rubber_Black"]], parent=root)

    glb_path = os.path.join(cl.MODELS_DIR, "braun_crt.glb")
    cl.export_glb(root, glb_path)

    # Render 3 Cycles verification views
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=64, res_x=1440, res_y=900)
    cl.add_bench_floor(24.0)
    cl.render_camera_view(scene, (0.25, -8.5, 3.3), (0.0, 0.0, az), os.path.join(cl.RENDERS_DIR, "phase2_braun_overview.png"), lens=45.0)
    cl.render_camera_view(scene, (-2.75, -1.65, az + 0.35), (-3.35, 0.0, az), os.path.join(cl.RENDERS_DIR, "phase2_braun_gun_macro.png"), lens=65.0)
    cl.render_camera_view(scene, (-0.35, -2.90, az + 0.55), (-0.35, 0.0, az), os.path.join(cl.RENDERS_DIR, "phase2_braun_plates_macro.png"), lens=55.0)


if __name__ == "__main__":
    build_braun_crt()
