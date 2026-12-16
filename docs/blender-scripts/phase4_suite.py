"""
Phase 4 (Upgraded Macro-Detail Fidelity): Complete Abitur Hero Apparatus Suite:
  4.1 millikan.glb (MIL_Root)
  4.2 franck_hertz.glb (FH_Root)
  4.3 cyclotron.glb (CYC_Root)
  4.4 mass_spec.glb (MS_Root)
  4.5 electron_diffraction.glb (DEB_Root)
"""

import math
import os
import sys
import bpy
import bmesh

sys.path.insert(0, "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab/docs/blender-scripts")
import common_lib as cl


def build_millikan():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    root = cl.create_empty("MIL_Root")

    # 1. MIL_Tripod_Base (flush on Z=0, 3 knurled leveling feet + spirit bubble level)
    base_parts = [
        (cl.bm_cylinder(1.15, 0.16, segments=48, center=(0, 0, 0.14), bevel=0.012), 0),
        (cl.bm_cylinder(0.12, 0.04, segments=24, center=(0.82, 0, 0.23), bevel=0.004), 1),
        (cl.bm_cylinder(0.09, 0.045, segments=20, center=(0.82, 0, 0.235), bevel=0.002), 2),
    ]
    for ang in (0.0, 2.094, 4.189):
        fx, fy = 1.05 * math.cos(ang), 1.05 * math.sin(ang)
        base_parts.append((cl.bm_knurled_knob(0.11, 0.06, ridges=18, center=(fx, fy, 0.03), axis='Z'), 1))
    cl.create_multi_mat_object(
        cl.merge_bmeshes(base_parts), "MIL_Tripod_Base",
        [mats["Mat_Cast_Iron"], mats["Mat_Aged_Brass"], mats["Mat_Borosilicate_Glass"]],
        parent=root
    )

    # 2. MIL_Chamber_Housing + brass viewing-port bezels
    hc_prof = [(1.12, 0.22), (1.24, 0.22), (1.24, 0.90), (1.12, 0.90)]
    bm_hc = cl.merge_bmeshes([
        (cl.bm_lathe(hc_prof, segments=48, axis='Z', closed=True), 0),
        (cl.bm_lathe([(0.18, -0.04), (0.24, -0.04), (0.24, 0.04), (0.18, 0.04)], segments=28, axis='X', center=(-1.24, 0, 0.56), closed=True), 1),
        (cl.bm_lathe([(0.18, -0.04), (0.24, -0.04), (0.24, 0.04), (0.18, 0.04)], segments=28, axis='X', center=(1.24, 0, 0.56), closed=True), 1),
    ])
    cl.create_multi_mat_object(bm_hc, "MIL_Chamber_Housing", [mats["Mat_Graphite_Steel"], mats["Mat_Aged_Brass"]], parent=root)

    # 3. MIL_Chamber_Glass (centered Z=1.65)
    gl_prof = [(1.12, 0.90), (1.16, 0.90), (1.16, 2.40), (1.12, 2.40)]
    bm_gl = cl.bm_lathe(gl_prof, segments=56, axis='Z', closed=True)
    cl.finalize_bmesh_to_object(bm_gl, "MIL_Chamber_Glass", mat=mats["Mat_Borosilicate_Glass"], parent=root)

    # 4 & 5. MIL_Plate_Top (origin at (0, 0, 2.15)) & MIL_Plate_Bottom (origin at (0, 0, 1.15))
    bm_pt = cl.bm_lathe([(0.06, -0.04), (0.88, -0.04), (0.88, 0.04), (0.06, 0.04)], segments=48, axis='Z', closed=True)
    cl.finalize_bmesh_to_object(bm_pt, "MIL_Plate_Top", mat=mats["Mat_Aged_Brass"], parent=root, location=(0, 0, 2.15))
    bm_pb = cl.bm_cylinder(0.88, 0.08, segments=48, center=(0, 0, 0), bevel=0.006)
    cl.finalize_bmesh_to_object(bm_pb, "MIL_Plate_Bottom", mat=mats["Mat_Aged_Brass"], parent=root, location=(0, 0, 1.15))

    # 6. MIL_Spacer_Ring
    sp_prof = [(0.88, 1.19), (0.94, 1.19), (0.94, 2.11), (0.88, 2.11)]
    bm_sp = cl.bm_lathe(sp_prof, segments=48, axis='Z', closed=True)
    cl.finalize_bmesh_to_object(bm_sp, "MIL_Spacer_Ring", mat=mats["Mat_Porcelain_White"], parent=root)

    # 7. MIL_Atomizer (curved brass nozzle + glass oil reservoir + rubber squeeze bulb)
    bm_at = cl.merge_bmeshes([
        (cl.bm_cylinder(0.14, 0.65, segments=24, center=(0, 0, 2.75), bevel=0.008), 0),
        (cl.bm_cylinder(0.16, 0.24, segments=24, center=(0, 0, 2.95), bevel=0.006), 2),
        (cl.bm_cylinder(0.20, 0.36, segments=24, center=(0.35, 0, 3.15), axis='X', bevel=0.04), 1),
    ])
    cl.create_multi_mat_object(bm_at, "MIL_Atomizer", [mats["Mat_Aged_Brass"], mats["Mat_Rubber_Black"], mats["Mat_Borosilicate_Glass"]], parent=root)

    # 8. MIL_Microscope along -X at X=-2.60, Z=1.65 (dual brass focus wheels + objective + eyepiece)
    bm_sc = cl.merge_bmeshes([
        (cl.bm_cylinder(0.28, 0.08, segments=28, center=(-2.45, 0, 0.04), bevel=0.006), 0),
        (cl.bm_cylinder(0.04, 1.48, segments=20, center=(-2.45, 0, 0.80), bevel=0.003), 1),
        (cl.bm_cylinder(0.14, 1.25, segments=32, center=(-2.45, 0, 1.65), axis='X', bevel=0.008), 0),
        (cl.bm_knurled_knob(0.08, 0.05, ridges=20, center=(-2.45, -0.17, 1.65), axis='Y'), 2),
        (cl.bm_knurled_knob(0.08, 0.05, ridges=20, center=(-2.45, 0.17, 1.65), axis='Y'), 2),
        (cl.bm_cylinder(0.09, 0.22, segments=24, center=(-3.18, 0, 1.65), axis='X', bevel=0.006), 2),
    ])
    cl.create_multi_mat_object(bm_sc, "MIL_Microscope", [mats["Mat_Graphite_Steel"], mats["Mat_Stainless_Chrome"], mats["Mat_Aged_Brass"]], parent=root)

    # 9. MIL_Lamp at X=+2.20, Y=+0.43, Z=1.65 (cooling fins + condenser lens bezel)
    lamp_parts = [
        (cl.bm_cylinder(0.26, 0.08, segments=24, center=(2.20, 0.43, 0.04), bevel=0.006), 0),
        (cl.bm_cylinder(0.04, 1.48, segments=16, center=(2.20, 0.43, 0.80), bevel=0.003), 1),
        (cl.bm_cylinder(0.16, 0.65, segments=28, center=(2.20, 0.43, 1.65), axis='X', bevel=0.008), 0),
        (cl.bm_cylinder(0.17, 0.05, segments=28, center=(1.86, 0.43, 1.65), axis='X', bevel=0.004), 2),
    ]
    for fx in (2.05, 2.15, 2.25, 2.35):
        lamp_parts.append((cl.bm_cylinder(0.19, 0.02, segments=28, center=(fx, 0.43, 1.65), axis='X', bevel=0.002), 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(lamp_parts), "MIL_Lamp", [mats["Mat_Graphite_Steel"], mats["Mat_Stainless_Chrome"], mats["Mat_Aged_Brass"]], parent=root)

    cl.export_glb(root, os.path.join(cl.MODELS_DIR, "millikan.glb"))
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=48, res_x=1280, res_y=800)
    cl.add_bench_floor(20.0)
    cl.render_camera_view(scene, (0.0, -6.2, 2.8), (0.0, 0.0, 1.65), os.path.join(cl.RENDERS_DIR, "phase4_millikan.png"), lens=45.0)


def build_franck_hertz():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    root = cl.create_empty("FH_Root")
    az = 1.65

    # 1. FH_Base (flush on Z=0, analog picoammeter + banana posts)
    base_parts = [
        (cl.bm_beveled_box(6.40, 2.60, 0.16, center=(0, 0, 0.08), bevel=0.015), 0),
        (cl.bm_cylinder(0.06, 0.04, segments=24, center=(-2.2, -1.31, 0.09), axis='Y', bevel=0.003), 1),
    ]
    for bx, midx in [(-1.2, 2), (-0.6, 3), (0.6, 2), (1.2, 3)]:
        sl, br = cl.bm_banana_post(center=(bx, -1.25, 0.16), axis='Z', scale=0.8)
        base_parts.append((sl, midx))
        base_parts.append((br, 1))
    cl.create_multi_mat_object(
        cl.merge_bmeshes(base_parts), "FH_Base",
        [mats["Mat_Bakelite_Dark"], mats["Mat_Aged_Brass"], mats["Mat_Terminal_Red"], mats["Mat_Terminal_Blue"]],
        parent=root
    )

    # 2. FH_Oven_Shell (open cutaway viewing frame so internal electrodes are clearly visible)
    bm_ov = cl.merge_bmeshes([
        (cl.bm_lathe([(1.15, -2.60), (1.26, -2.60), (1.26, -2.20), (1.15, -2.20)], segments=40, axis='X', closed=True), 0),
        (cl.bm_lathe([(1.15, 2.00), (1.26, 2.00), (1.26, 2.40), (1.15, 2.40)], segments=40, axis='X', closed=True), 0),
        (cl.bm_beveled_box(4.60, 0.12, 0.12, center=(-0.10, 0.0, 1.20), bevel=0.006), 0),
        (cl.bm_beveled_box(4.60, 0.12, 0.12, center=(-0.10, 0.0, -1.20), bevel=0.006), 0),
    ])
    bmesh.ops.translate(bm_ov, vec=(0, 0, az), verts=bm_ov.verts)
    cl.create_multi_mat_object(bm_ov, "FH_Oven_Shell", [mats["Mat_Graphite_Steel"]], parent=root)

    # 3. FH_Thermometer
    bm_th = cl.merge_bmeshes([
        (cl.bm_cylinder(0.035, 0.85, segments=16, center=(0.4, 0, az + 1.55), bevel=0.004), 0),
        (cl.bm_cylinder(0.06, 0.12, segments=16, center=(0.4, 0, az + 1.25), bevel=0.004), 1),
    ])
    cl.create_multi_mat_object(bm_th, "FH_Thermometer", [mats["Mat_Borosilicate_Glass"], mats["Mat_Aged_Brass"]], parent=root)

    # 4. FH_Glass_Tube
    gt_prof = [(0.82, -2.85), (0.86, -2.85), (0.86, 2.55), (0.82, 2.55)]
    bm_gt = cl.bm_lathe(gt_prof, segments=56, axis='X', closed=True)
    bmesh.ops.translate(bm_gt, vec=(0, 0, az), verts=bm_gt.verts)
    cl.finalize_bmesh_to_object(bm_gt, "FH_Glass_Tube", mat=mats["Mat_Borosilicate_Glass"], parent=root)

    # 5. FH_Filament_Helix
    bm_fil = cl.bm_helix(0.08, 0.28, turns=8, wire_radius=0.012, steps_per_turn=14, tube_segs=6, axis='X', center=(-2.55, 0, az))
    cl.finalize_bmesh_to_object(bm_fil, "FH_Filament_Helix", mat=mats["Mat_Tungsten_Hot"], parent=root)

    # 6. FH_Cathode
    bm_cath = cl.bm_cylinder(0.24, 0.18, segments=28, center=(-2.75, 0, az), axis='X', bevel=0.008)
    cl.finalize_bmesh_to_object(bm_cath, "FH_Cathode", mat=mats["Mat_Porcelain_White"], parent=root)

    # 7 & 8. FH_Grid_1 (-2.05) & FH_Grid_2 (+1.35) with cross-wire mesh bars
    for name, gx in [("FH_Grid_1", -2.05), ("FH_Grid_2", 1.35)]:
        g_parts = [(cl.bm_lathe([(0.55, -0.025), (0.76, -0.025), (0.76, 0.025), (0.55, 0.025)], segments=36, axis='X', center=(gx, 0, az), closed=True), 0)]
        for offset in (-0.32, -0.16, 0.0, 0.16, 0.32):
            g_parts.append((cl.bm_cylinder(0.008, 1.08, segments=8, center=(gx, offset, az), axis='Z', bevel=0.0), 0))
            g_parts.append((cl.bm_cylinder(0.008, 1.08, segments=8, center=(gx, 0, az + offset), axis='Y', bevel=0.0), 0))
        cl.create_multi_mat_object(cl.merge_bmeshes(g_parts), name, [mats["Mat_Aged_Brass"]], parent=root)

    # 9. FH_Anode (+2.15)
    bm_an = cl.bm_cylinder(0.72, 0.12, segments=36, center=(2.15, 0, az), axis='X', bevel=0.008)
    cl.finalize_bmesh_to_object(bm_an, "FH_Anode", mat=mats["Mat_Stainless_Chrome"], parent=root)

    cl.export_glb(root, os.path.join(cl.MODELS_DIR, "franck_hertz.glb"))
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=48, res_x=1280, res_y=800)
    cl.add_bench_floor(20.0)
    cl.render_camera_view(scene, (0.0, -7.2, 3.0), (0.0, 0.0, az), os.path.join(cl.RENDERS_DIR, "phase4_franck_hertz.png"), lens=45.0)


def build_cyclotron():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    root = cl.create_empty("CYC_Root")

    # 1. CYC_Magnet_Yoke (chamfered H-frame yoke + hex bolt heads)
    yoke_parts = [
        (cl.bm_beveled_box(5.60, 3.80, 0.35, center=(0, 0, 0.175), bevel=0.025), 0),
        (cl.bm_beveled_box(5.60, 3.80, 0.35, center=(0, 0, 2.825), bevel=0.025), 0),
        (cl.bm_beveled_box(0.55, 3.40, 2.30, center=(-2.50, 0, 1.50), bevel=0.025), 0),
        (cl.bm_beveled_box(0.55, 3.40, 2.30, center=(2.50, 0, 1.50), bevel=0.025), 0),
    ]
    for bx in (-2.50, 2.50):
        for by in (-1.40, 0.0, 1.40):
            yoke_parts.append((cl.bm_cylinder(0.06, 0.05, segments=6, center=(bx, by, 3.01), bevel=0.003), 1))
    cl.create_multi_mat_object(cl.merge_bmeshes(yoke_parts), "CYC_Magnet_Yoke", [mats["Mat_Cast_Iron"], mats["Mat_Aged_Brass"]], parent=root)

    # 2. CYC_Field_Coils
    bm_fc = cl.merge_bmeshes([
        (cl.bm_lathe([(1.85, 0.40), (2.25, 0.40), (2.25, 0.78), (1.85, 0.78)], segments=56, axis='Z', closed=True), 0),
        (cl.bm_lathe([(1.85, 2.22), (2.25, 2.22), (2.25, 2.60), (1.85, 2.60)], segments=56, axis='Z', closed=True), 0),
    ])
    cl.create_multi_mat_object(bm_fc, "CYC_Field_Coils", [mats["Mat_Copper_Winding"]], parent=root)

    # 3 & 4. CYC_Pole_Top & CYC_Pole_Bottom
    bm_pt = cl.bm_cylinder(1.85, 0.50, segments=48, center=(0, 0, 2.40), bevel=0.015)
    cl.finalize_bmesh_to_object(bm_pt, "CYC_Pole_Top", mat=mats["Mat_Graphite_Steel"], parent=root)
    bm_pb = cl.bm_cylinder(1.85, 0.50, segments=48, center=(0, 0, 0.60), bevel=0.015)
    cl.finalize_bmesh_to_object(bm_pb, "CYC_Pole_Bottom", mat=mats["Mat_Graphite_Steel"], parent=root)

    # 5. CYC_Vacuum_Wall
    vw_prof = [(1.92, 1.25), (2.05, 1.25), (2.05, 1.75), (1.92, 1.75)]
    bm_vw = cl.bm_lathe(vw_prof, segments=56, axis='Z', closed=True)
    cl.finalize_bmesh_to_object(bm_vw, "CYC_Vacuum_Wall", mat=mats["Mat_Aged_Brass"], parent=root)

    # 6. CYC_Sight_Glass
    bm_sg = cl.bm_cylinder(1.92, 0.04, segments=48, center=(0, 0, 1.75), bevel=0.004)
    cl.finalize_bmesh_to_object(bm_sg, "CYC_Sight_Glass", mat=mats["Mat_Borosilicate_Glass"], parent=root)

    # 7 & 8. CYC_Dee_Left & CYC_Dee_Right
    def make_dee(name, sign):
        bm = bmesh.new()
        segs = 32
        r = 1.85
        h = 0.26
        x_gap = sign * 0.14
        pts_top, pts_bot = [], []
        for i in range(segs + 1):
            ang = (-math.pi / 2 if sign > 0 else math.pi / 2) + (i / segs) * math.pi
            px = x_gap + r * 0.90 * math.cos(ang)
            py = r * 0.90 * math.sin(ang)
            pts_top.append(bm.verts.new((px, py, 1.50 + h * 0.5)))
            pts_bot.append(bm.verts.new((px, py, 1.50 - h * 0.5)))
        bm.faces.new(pts_top)
        bm.faces.new(list(reversed(pts_bot)))
        for i in range(segs):
            bm.faces.new((pts_bot[i], pts_bot[i + 1], pts_top[i + 1], pts_top[i]))
        bm.faces.new((pts_bot[-1], pts_bot[0], pts_top[0], pts_top[-1]))
        cl.finalize_bmesh_to_object(bm, name, mat=mats["Mat_Brushed_Copper"], parent=root)

    make_dee("CYC_Dee_Left", -1)
    make_dee("CYC_Dee_Right", +1)

    # 9. CYC_RF_Feed + porcelain coaxial feedthroughs
    bm_rf = cl.merge_bmeshes([
        (cl.bm_cylinder(0.08, 1.20, segments=20, center=(-2.45, 0, 1.50), axis='X', bevel=0.005), 0),
        (cl.bm_cylinder(0.08, 1.20, segments=20, center=(2.45, 0, 1.50), axis='X', bevel=0.005), 0),
        (cl.bm_porcelain_insulator(0.14, 0.24, ribs=4, center=(-2.95, 0, 1.50), axis='X'), 1),
        (cl.bm_porcelain_insulator(0.14, 0.24, ribs=4, center=(2.95, 0, 1.50), axis='X'), 1),
    ])
    cl.create_multi_mat_object(bm_rf, "CYC_RF_Feed", [mats["Mat_Brushed_Copper"], mats["Mat_Porcelain_White"]], parent=root)

    # 10. CYC_Exit_Port
    bm_ep = cl.merge_bmeshes([
        (cl.bm_cylinder(0.14, 0.85, segments=24, center=(2.15, 1.15, 1.50), axis='X', bevel=0.006), 0),
        (cl.bm_cylinder(0.22, 0.05, segments=24, center=(2.58, 1.15, 1.50), axis='X', bevel=0.004), 1),
    ])
    cl.create_multi_mat_object(bm_ep, "CYC_Exit_Port", [mats["Mat_Stainless_Chrome"], mats["Mat_Aged_Brass"]], parent=root)

    cl.export_glb(root, os.path.join(cl.MODELS_DIR, "cyclotron.glb"))
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=48, res_x=1280, res_y=800)
    cl.add_bench_floor(24.0)
    cl.render_camera_view(scene, (4.8, -6.8, 4.2), (0.0, 0.0, 1.50), os.path.join(cl.RENDERS_DIR, "phase4_cyclotron.png"), lens=45.0)


def build_mass_spec():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    root = cl.create_empty("MS_Root")
    az = 1.65

    # 1. MS_Base
    bm_base = cl.bm_beveled_box(8.60, 4.60, 0.16, center=(0, 0, 0.08), bevel=0.015)
    cl.finalize_bmesh_to_object(bm_base, "MS_Base", mat=mats["Mat_Bakelite_Dark"], parent=root)

    # 2. MS_Ion_Source (-3.40, 0, 1.65)
    bm_src = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.75, 0.75, 0.75, center=(-3.40, 0, az), bevel=0.015), 0),
        (cl.bm_porcelain_insulator(0.10, 1.10, ribs=5, center=(-3.40, 0, 0.72), axis='Z'), 1),
        (cl.bm_cylinder(0.20, 0.08, segments=24, center=(-2.98, 0, az), axis='X', bevel=0.004), 2),
    ])
    cl.create_multi_mat_object(bm_src, "MS_Ion_Source", [mats["Mat_Graphite_Steel"], mats["Mat_Porcelain_White"], mats["Mat_Aged_Brass"]], parent=root)

    # 3. MS_Wien_Plates
    bm_wp = cl.merge_bmeshes([
        (cl.bm_beveled_box(1.50, 0.85, 0.06, center=(-1.70, 0, az + 0.35), bevel=0.006), 0),
        (cl.bm_beveled_box(1.50, 0.85, 0.06, center=(-1.70, 0, az - 0.35), bevel=0.006), 0),
    ])
    cl.create_multi_mat_object(bm_wp, "MS_Wien_Plates", [mats["Mat_Brushed_Copper"]], parent=root)

    # 4. MS_Wien_Glass
    bm_wg = cl.bm_beveled_box(1.65, 1.05, 0.90, center=(-1.70, 0, az), bevel=0.01)
    cl.finalize_bmesh_to_object(bm_wg, "MS_Wien_Glass", mat=mats["Mat_Borosilicate_Glass"], parent=root)

    # 5. MS_Slit + micrometer drums
    sl_prof = [(0.12, -0.04), (0.65, -0.04), (0.65, 0.04), (0.12, 0.04)]
    bm_sl = cl.merge_bmeshes([
        (cl.bm_lathe(sl_prof, segments=32, axis='X', center=(-0.45, 0, az), closed=True), 0),
        (cl.bm_knurled_knob(0.06, 0.14, ridges=16, center=(-0.45, -0.72, az), axis='Y'), 1),
    ])
    cl.create_multi_mat_object(bm_sl, "MS_Slit", [mats["Mat_Stainless_Chrome"], mats["Mat_Aged_Brass"]], parent=root)

    # 6. MS_Analyzer_Chamber
    bm_ac = cl.bm_cylinder(1.85, 0.24, segments=56, center=(1.55, -1.15, az - 0.25), bevel=0.01)
    cl.finalize_bmesh_to_object(bm_ac, "MS_Analyzer_Chamber", mat=mats["Mat_Aged_Brass"], parent=root)

    # 7. MS_Magnet_Top
    bm_mt = cl.bm_cylinder(1.75, 0.22, segments=56, center=(1.55, -1.15, az + 0.35), bevel=0.01)
    cl.finalize_bmesh_to_object(bm_mt, "MS_Magnet_Top", mat=mats["Mat_Cast_Iron"], parent=root)

    # 8. MS_Detector_Plate
    bm_dp = cl.bm_beveled_box(0.12, 3.10, 0.65, center=(-0.35, -1.85, az), bevel=0.008)
    cl.finalize_bmesh_to_object(bm_dp, "MS_Detector_Plate", mat=mats["Mat_Ivory_Scale"], parent=root)

    cl.export_glb(root, os.path.join(cl.MODELS_DIR, "mass_spec.glb"))
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=48, res_x=1280, res_y=800)
    cl.add_bench_floor(24.0)
    cl.render_camera_view(scene, (0.5, -8.5, 4.2), (0.0, -0.5, az), os.path.join(cl.RENDERS_DIR, "phase4_mass_spec.png"), lens=45.0)


def build_electron_diffraction():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    root = cl.create_empty("DEB_Root")
    az = 1.65

    # 1 & 2. DEB_Stand_Left & DEB_Stand_Right (with knurled brass thumbscrews)
    for name, sx in [("DEB_Stand_Left", -2.40), ("DEB_Stand_Right", 1.20)]:
        bm_st = cl.merge_bmeshes([
            (cl.bm_beveled_box(0.45, 0.45, 0.06, center=(sx, 0, 0.03), bevel=0.008), 0),
            (cl.bm_cylinder(0.04, 1.05, segments=20, center=(sx, 0, 0.58), bevel=0.003), 1),
            (cl.bm_cylinder(0.58, 0.10, segments=36, center=(sx, 0, az), axis='X', bevel=0.006), 2),
            (cl.bm_knurled_knob(0.035, 0.05, ridges=16, center=(sx, -0.60, az), axis='Y'), 2),
        ])
        cl.create_multi_mat_object(bm_st, name, [mats["Mat_Cast_Iron"], mats["Mat_Stainless_Chrome"], mats["Mat_Aged_Brass"]], parent=root)

    # 3. DEB_Glass_Bulb (smooth 16-step S-curve blown-glass bell)
    outer_pts = [(0.56, -3.20), (0.56, -1.20)]
    inner_pts = [(0.52, -3.20), (0.52, -1.20)]
    for i in range(1, 17):
        u = i / 16.0
        s = u * u * (3 - 2 * u)
        x = -1.20 + u * 1.60
        ro = 0.56 + s * (1.45 - 0.56)
        outer_pts.append((ro, x))
        inner_pts.append((ro - 0.04, x))
    outer_pts.append((1.45, 2.20))
    inner_pts.append((1.41, 2.20))
    bm_gb = cl.bm_lathe(outer_pts + list(reversed(inner_pts)), segments=56, axis='X', closed=True)
    bmesh.ops.translate(bm_gb, vec=(0, 0, az), verts=bm_gb.verts)
    cl.finalize_bmesh_to_object(bm_gb, "DEB_Glass_Bulb", mat=mats["Mat_Borosilicate_Glass"], parent=root)

    # 4. DEB_Gun_Assembly
    bm_ga = cl.bm_cylinder(0.24, 1.20, segments=32, center=(-2.40, 0, az), axis='X', bevel=0.008)
    cl.finalize_bmesh_to_object(bm_ga, "DEB_Gun_Assembly", mat=mats["Mat_Graphite_Steel"], parent=root)

    # 5. DEB_Filament_Helix
    bm_fil = cl.bm_helix(0.05, 0.18, turns=7, wire_radius=0.009, steps_per_turn=14, tube_segs=6, axis='X', center=(-2.95, 0, az))
    cl.finalize_bmesh_to_object(bm_fil, "DEB_Filament_Helix", mat=mats["Mat_Tungsten_Hot"], parent=root)

    # 6. DEB_Graphite_Holder (-0.80, 0, az)
    gh_prof = [(0.18, -0.04), (0.36, -0.04), (0.36, 0.04), (0.18, 0.04)]
    bm_gh = cl.bm_lathe(gh_prof, segments=36, axis='X', center=(-0.80, 0, az), closed=True)
    cl.finalize_bmesh_to_object(bm_gh, "DEB_Graphite_Holder", mat=mats["Mat_Aged_Brass"], parent=root)

    # 7. DEB_Phosphor_Screen (+2.20, 0, az)
    bm_ps = cl.bm_cylinder(1.38, 0.04, segments=56, center=(2.20, 0, az), axis='X', bevel=0.006)
    cl.finalize_bmesh_to_object(bm_ps, "DEB_Phosphor_Screen", mat=mats["Mat_Phosphor_P1"], parent=root)

    cl.export_glb(root, os.path.join(cl.MODELS_DIR, "electron_diffraction.glb"))
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=48, res_x=1280, res_y=800)
    cl.add_bench_floor(24.0)
    cl.render_camera_view(scene, (0.2, -7.2, 3.0), (0.0, 0.0, az), os.path.join(cl.RENDERS_DIR, "phase4_electron_diffraction.png"), lens=45.0)


if __name__ == "__main__":
    build_millikan()
    build_franck_hertz()
    build_cyclotron()
    build_mass_spec()
    build_electron_diffraction()
