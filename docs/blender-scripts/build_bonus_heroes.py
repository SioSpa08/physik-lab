"""
Builds 2 bonus flagship hero models from the 91-experiment Physik Lab catalog:
  1. xray_tube.glb      (q-xray, XR_Root)
  2. tokamak_fusion.glb (nuc-fusion, TOK_Root)
"""

import math
import os
import sys
import bpy
import bmesh

sys.path.insert(0, "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab/docs/blender-scripts")
import common_lib as cl


def build_xray_tube():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    root = cl.create_empty("XR_Root")
    az = 1.65

    # 1. XR_Base (Bakelite plinth on Z=0 with analog dials & banana posts)
    base_parts = [
        (cl.bm_beveled_box(5.60, 2.40, 0.16, center=(0, 0, 0.08), bevel=0.015), 0),
        (cl.bm_cylinder(0.07, 0.03, segments=24, center=(-1.8, -1.21, 0.09), axis='Y', bevel=0.003), 1),
    ]
    for bx, midx in [(-1.0, 2), (-0.4, 3)]:
        sl, br = cl.bm_banana_post(center=(bx, -1.10, 0.16), axis='Z', scale=0.85)
        base_parts.append((sl, midx))
        base_parts.append((br, 1))
    cl.create_multi_mat_object(
        cl.merge_bmeshes(base_parts), "XR_Base",
        [mats["Mat_Bakelite_Dark"], mats["Mat_Aged_Brass"], mats["Mat_Terminal_Red"], mats["Mat_Terminal_Blue"]],
        parent=root
    )

    # 2 & 3. XR_Stand_Left & XR_Stand_Right
    for sname, sx in [("XR_Stand_Left", -1.90), ("XR_Stand_Right", 1.90)]:
        st_parts = [
            (cl.bm_beveled_box(0.42, 0.42, 0.06, center=(sx, 0, 0.19), bevel=0.008), 0),
            (cl.bm_porcelain_insulator(0.08, 0.90, ribs=5, center=(sx, 0, 0.72), axis='Z'), 1),
            (cl.bm_cylinder(0.54, 0.10, segments=32, center=(sx, 0, az), axis='X', bevel=0.006), 2),
        ]
        cl.create_multi_mat_object(cl.merge_bmeshes(st_parts), sname, [mats["Mat_Cast_Iron"], mats["Mat_Porcelain_White"], mats["Mat_Aged_Brass"]], parent=root)

    # 4. XR_Glass_Envelope (56-seg S-curve blown borosilicate vacuum tube)
    prof = [(0.48, -2.60), (0.52, -2.60), (0.52, -1.00), (1.05, -0.35), (1.05, 0.65),
            (0.52, 1.30), (0.52, 2.50), (0.48, 2.50), (0.48, 1.30), (1.00, 0.65),
            (1.00, -0.35), (0.48, -1.00)]
    bm_gl = cl.bm_lathe(prof, segments=56, axis='X', closed=True)
    bmesh.ops.translate(bm_gl, vec=(0, 0, az), verts=bm_gl.verts)
    cl.finalize_bmesh_to_object(bm_gl, "XR_Glass_Envelope", mat=mats["Mat_Borosilicate_Glass"], parent=root)

    # 5 & 6. XR_Cathode_Cup & XR_Filament_Helix
    bm_cc = cl.bm_cylinder(0.24, 0.42, segments=28, center=(-1.85, 0, az), axis='X', bevel=0.008)
    cl.finalize_bmesh_to_object(bm_cc, "XR_Cathode_Cup", mat=mats["Mat_Graphite_Steel"], parent=root)
    bm_fil = cl.bm_helix(0.06, 0.18, turns=7, wire_radius=0.010, steps_per_turn=14, tube_segs=6, axis='X', center=(-1.55, 0, az))
    cl.finalize_bmesh_to_object(bm_fil, "XR_Filament_Helix", mat=mats["Mat_Tungsten_Hot"], parent=root)

    # 7. XR_Anode_Target (angled copper anode block + cooling radiator fins)
    an_parts = [
        (cl.bm_cylinder(0.32, 1.85, segments=32, center=(1.35, 0, az), axis='X', bevel=0.012), 0),
        (cl.bm_cylinder(0.26, 0.04, segments=28, center=(0.40, 0, az), axis='X', bevel=0.004), 1),
    ]
    for fx in (2.40, 2.52, 2.64, 2.76):
        an_parts.append((cl.bm_cylinder(0.46, 0.03, segments=32, center=(fx, 0, az), axis='X', bevel=0.003), 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(an_parts), "XR_Anode_Target", [mats["Mat_Brushed_Copper"], mats["Mat_Stainless_Chrome"]], parent=root)

    # 8. XR_Lead_Collimator
    col_prof = [(0.16, -0.18), (0.34, -0.18), (0.34, 0.18), (0.16, 0.18)]
    bm_col = cl.bm_lathe(col_prof, segments=32, axis='Y', center=(0.15, -1.08, az), closed=True)
    cl.finalize_bmesh_to_object(bm_col, "XR_Lead_Collimator", mat=mats["Mat_Graphite_Steel"], parent=root)

    cl.export_glb(root, os.path.join(cl.MODELS_DIR, "xray_tube.glb"))
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=48, res_x=1280, res_y=800)
    cl.add_bench_floor(20.0)
    cl.render_camera_view(scene, (0.0, -6.5, 2.8), (0.0, 0.0, az), os.path.join(cl.RENDERS_DIR, "bonus_xray_tube.png"), lens=45.0)


def build_tokamak_fusion():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    # Add plasma material
    p_mat = bpy.data.materials.new("Mat_Tokamak_Plasma")
    p_mat.use_nodes = True
    bsdf = p_mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = cl.hex_to_rgba("#E879F9")
    bsdf.inputs["Emission Color"].default_value = cl.hex_to_rgba("#D946EF")
    bsdf.inputs["Emission Strength"].default_value = 3.8
    bsdf.inputs["Alpha"].default_value = 0.72
    p_mat.blend_method = 'BLEND' if hasattr(p_mat, 'blend_method') else 'HASHED'

    root = cl.create_empty("TOK_Root")
    cz = 1.65

    # 1. TOK_Base (flush on Z=0)
    bm_base = cl.bm_cylinder(3.20, 0.22, segments=48, center=(0, 0, 0.11), bevel=0.015)
    cl.finalize_bmesh_to_object(bm_base, "TOK_Base", mat=mats["Mat_Cast_Iron"], parent=root)

    # 2. TOK_Central_Solenoid
    bm_sol = cl.bm_cylinder(0.55, 2.85, segments=36, center=(0, 0, 1.65), bevel=0.015)
    cl.finalize_bmesh_to_object(bm_sol, "TOK_Central_Solenoid", mat=mats["Mat_Copper_Winding"], parent=root)

    # 3. TOK_Vacuum_Vessel (270-deg cutaway torus so plasma is visible)
    bm_vv = bmesh.new()
    R, r = 1.75, 0.58
    u_segs, v_segs = 36, 20
    rings = []
    for iu in range(u_segs + 1):
        u_ang = math.radians(30.0 + (iu / u_segs) * 270.0)
        cx, cy = R * math.cos(u_ang), R * math.sin(u_ang)
        ring = []
        for iv in range(v_segs):
            v_ang = (iv / v_segs) * 2.0 * math.pi
            px = (R + r * math.cos(v_ang)) * math.cos(u_ang)
            py = (R + r * math.cos(v_ang)) * math.sin(u_ang)
            pz = cz + r * math.sin(v_ang)
            ring.append(bm_vv.verts.new((px, py, pz)))
        rings.append(ring)
    for iu in range(u_segs):
        for iv in range(v_segs):
            ivn = (iv + 1) % v_segs
            bm_vv.faces.new((rings[iu][iv], rings[iu][ivn], rings[iu + 1][ivn], rings[iu + 1][iv]))
    bm_vv.faces.new(list(reversed(rings[0])))
    bm_vv.faces.new(rings[-1])
    cl.finalize_bmesh_to_object(bm_vv, "TOK_Vacuum_Vessel", mat=mats["Mat_Stainless_Chrome"], parent=root)

    # 4. TOK_TF_Coils (12 D-shaped copper toroidal coils)
    tf_parts = []
    for k in range(12):
        ang = (k / 12.0) * 2.0 * math.pi
        if -math.pi * 0.45 < ang < math.pi * 0.05:
            continue  # leave cutaway window open
        cx, cy = 1.75 * math.cos(ang), 1.75 * math.sin(ang)
        bm_c = cl.bm_lathe([(0.72, -0.07), (0.92, -0.07), (0.92, 0.07), (0.72, 0.07)], segments=28, axis='Y', closed=True)
        bmesh.ops.rotate(bm_c, verts=bm_c.verts, cent=(0, 0, 0), matrix=bpy.data.objects.new("_", None).rotation_euler.to_matrix())
        from mathutils import Matrix
        bmesh.ops.rotate(bm_c, verts=bm_c.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(ang, 3, 'Z'))
        bmesh.ops.translate(bm_c, vec=(cx, cy, cz), verts=bm_c.verts)
        tf_parts.append((bm_c, 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(tf_parts), "TOK_TF_Coils", [mats["Mat_Brushed_Copper"]], parent=root)

    # 5. TOK_PF_Coils (4 outer poloidal ring coils)
    pf_parts = []
    for pz in (0.75, 1.25, 2.05, 2.55):
        pf_parts.append((cl.bm_lathe([(2.75, -0.06), (2.92, -0.06), (2.92, 0.06), (2.75, 0.06)], segments=48, axis='Z', center=(0, 0, pz), closed=True), 0))
    cl.create_multi_mat_object(cl.merge_bmeshes(pf_parts), "TOK_PF_Coils", [mats["Mat_Aged_Brass"]], parent=root)

    # 6. TOK_Plasma_Torus
    bm_pl = cl.bm_lathe([(1.42, -0.32), (2.08, -0.32), (2.08, 0.32), (1.42, 0.32)], segments=48, axis='Z', center=(0, 0, cz), closed=True)
    cl.finalize_bmesh_to_object(bm_pl, "TOK_Plasma_Torus", mat=p_mat, parent=root)

    cl.export_glb(root, os.path.join(cl.MODELS_DIR, "tokamak_fusion.glb"))
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=48, res_x=1280, res_y=800)
    cl.add_bench_floor(24.0)
    cl.render_camera_view(scene, (5.8, -5.8, 3.8), (0.0, 0.0, cz), os.path.join(cl.RENDERS_DIR, "bonus_tokamak_fusion.png"), lens=45.0)


if __name__ == "__main__":
    build_xray_tube()
    build_tokamak_fusion()
