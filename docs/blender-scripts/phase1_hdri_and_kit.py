"""
Phase 1: Oppenheimer Studio HDRI (studio_oppenheimer.hdr) & Modular Lab Kit (lab_kit.glb).
"""

import math
import os
import sys
import json
import bpy
import bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab/docs/blender-scripts")
import common_lib as cl


def bake_oppenheimer_hdri():
    scene = cl.reset_scene()
    cl.setup_cycles_world(scene, hdri_path=None, samples=48, res_x=1024, res_y=512)

    # Matte charcoal studio cyclorama
    world = bpy.data.worlds.new("Studio_Bake_World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.015, 0.017, 0.022, 1.0)
    bg.inputs["Strength"].default_value = 0.035

    def add_softbox(name, loc, target, size_x, size_y, color_rgb, strength):
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
        bmesh.ops.scale(bm, vec=(size_x, size_y, 1.0), verts=bm.verts)
        mat = bpy.data.materials.new(name + "_Mat")
        mat.use_nodes = True
        nt_m = mat.node_tree
        nt_m.nodes.clear()
        out = nt_m.nodes.new("ShaderNodeOutputMaterial")
        em = nt_m.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (*color_rgb, 1.0)
        em.inputs["Strength"].default_value = strength
        nt_m.links.new(em.outputs["Emission"], out.inputs["Surface"])
        obj = cl.finalize_bmesh_to_object(bm, name, mat=mat, location=loc, smooth=False)
        direction = Vector(target) - Vector(loc)
        obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        return obj

    # 1. Warm Tungsten Key Softbox (3200K, upper-front-left)
    add_softbox("Key_Softbox_3200K", (-4.5, -3.5, 4.2), (0, 0, 0), 5.0, 3.6, (1.0, 0.72, 0.44), 14.0)
    # 2. Cool Daylight Zenith Rim Strip (6200K, overhead-rear)
    add_softbox("Rim_Strip_6200K", (0.5, 4.2, 5.2), (0, 0, 0), 9.0, 1.1, (0.68, 0.84, 1.0), 18.0)
    # 3. Subtle Warm Side Fill / Bounce Card (3800K, lower-right)
    add_softbox("Fill_Bounce_3800K", (4.8, -2.5, 1.2), (0, 0, 0), 4.2, 2.8, (1.0, 0.82, 0.62), 3.2)

    cam_data = bpy.data.cameras.new("HDRI_Pano_Cam")
    cam_data.type = 'PANO'
    cam_data.panorama_type = 'EQUIRECTANGULAR'
    cam_obj = bpy.data.objects.new("HDRI_Pano_Cam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0, 0, 0)
    cam_obj.rotation_euler = (math.pi / 2, 0, 0)
    scene.camera = cam_obj

    scene.render.image_settings.file_format = 'HDR'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.filepath = cl.HDRI_PATH
    os.makedirs(os.path.dirname(cl.HDRI_PATH), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print(f"[HDRI] Baked {cl.HDRI_PATH} ({os.path.getsize(cl.HDRI_PATH)} bytes)")


def render_hdri_lookdev():
    scene = cl.reset_scene()
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=64, res_x=1280, res_y=640)
    mats = cl.get_or_create_materials()
    cl.add_bench_floor(20.0)

    sphere_mats = [
        "Mat_Aged_Brass",
        "Mat_Brushed_Copper",
        "Mat_Graphite_Steel",
        "Mat_Porcelain_White",
        "Mat_Borosilicate_Glass",
    ]
    for i, mname in enumerate(sphere_mats):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=0.45)
        x = (i - 2) * 1.15
        cl.finalize_bmesh_to_object(bm, f"Sphere_{mname}", mat=mats[mname], location=(x, 0, 0.45), smooth=True)

    out_png = os.path.join(cl.RENDERS_DIR, "phase1_hdri_lookdev.png")
    cl.render_camera_view(scene, (0.0, -4.6, 1.65), (0.0, 0.0, 0.45), out_png, lens=50.0)


def build_lab_kit():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    root = cl.create_empty("LabKit_Root")

    # 1. Kit_Optical_Bench_1m (1.0m triangular Zeiss rail + ivory cm strip + 2 leveling feet)
    bm_rail = cl.merge_bmeshes([
        (cl.bm_beveled_box(1.0, 0.14, 0.04, center=(0, 0, 0.06), bevel=0.004), 0),
        (cl.bm_beveled_box(1.0, 0.06, 0.07, center=(0, 0, 0.11), bevel=0.005), 0),
        (cl.bm_beveled_box(0.96, 0.024, 0.004, center=(0, -0.055, 0.082), bevel=0.001), 1),
        (cl.bm_cylinder(0.032, 0.04, segments=20, center=(-0.44, 0, 0.02), bevel=0.003), 2),
        (cl.bm_cylinder(0.032, 0.04, segments=20, center=(0.44, 0, 0.02), bevel=0.003), 2),
    ])
    cl.create_multi_mat_object(
        bm_rail, "Kit_Optical_Bench_1m",
        [mats["Mat_Graphite_Steel"], mats["Mat_Ivory_Scale"], mats["Mat_Aged_Brass"]],
        parent=root, location=(-2.0, -1.0, 0.0)
    )

    # 2. Kit_Bench_Carriage
    bm_car = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.14, 0.16, 0.08, center=(0, 0, 0.04), bevel=0.005), 0),
        (cl.bm_knurled_knob(0.025, 0.03, ridges=16, center=(0, -0.095, 0.04), axis='Y'), 1),
    ])
    cl.create_multi_mat_object(
        bm_car, "Kit_Bench_Carriage",
        [mats["Mat_Graphite_Steel"], mats["Mat_Aged_Brass"]],
        parent=root, location=(-1.0, -1.0, 0.0)
    )

    # 3. Kit_Stand_Base_Heavy (cast iron A-frame + 3 rubber feet + brass collar + chrome rod)
    bm_stand = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.42, 0.09, 0.05, center=(0, 0, 0.045), bevel=0.008), 0),
        (cl.bm_beveled_box(0.09, 0.42, 0.05, center=(0, 0, 0.045), bevel=0.008), 0),
        (cl.bm_cylinder(0.035, 0.02, segments=16, center=(-0.18, 0, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.035, 0.02, segments=16, center=(0.18, 0.16, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.035, 0.02, segments=16, center=(0.18, -0.16, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.048, 0.08, segments=24, center=(0, 0, 0.10), bevel=0.004), 2),
        (cl.bm_cylinder(0.018, 0.55, segments=20, center=(0, 0, 0.39), bevel=0.002), 3),
    ])
    cl.create_multi_mat_object(
        bm_stand, "Kit_Stand_Base_Heavy",
        [mats["Mat_Cast_Iron"], mats["Mat_Rubber_Black"], mats["Mat_Aged_Brass"], mats["Mat_Stainless_Chrome"]],
        parent=root, location=(0.0, -1.0, 0.0)
    )

    # 4. Kit_Bosshead_Clamp
    bm_boss = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.07, 0.07, 0.08, center=(0, 0, 0.04), bevel=0.005), 0),
        (cl.bm_knurled_knob(0.022, 0.035, ridges=14, center=(0.052, 0, 0.04), axis='X'), 1),
        (cl.bm_knurled_knob(0.022, 0.035, ridges=14, center=(0, -0.052, 0.04), axis='Y'), 1),
    ])
    cl.create_multi_mat_object(
        bm_boss, "Kit_Bosshead_Clamp",
        [mats["Mat_Graphite_Steel"], mats["Mat_Aged_Brass"]],
        parent=root, location=(1.0, -1.0, 0.0)
    )

    # 5. Kit_Tube_Clamp (hinged 2-jaw clamp with cork inner pads + brass wingnut)
    bm_clamp = cl.merge_bmeshes([
        (cl.bm_cylinder(0.11, 0.05, segments=28, center=(0, 0, 0.025), bevel=0.003), 0),
        (cl.bm_cylinder(0.095, 0.052, segments=24, center=(0, 0, 0.025), bevel=0.002), 1),
        (cl.bm_knurled_knob(0.022, 0.04, ridges=14, center=(0.13, 0, 0.025), axis='X'), 2),
    ])
    cl.create_multi_mat_object(
        bm_clamp, "Kit_Tube_Clamp",
        [mats["Mat_Graphite_Steel"], mats["Mat_Cork_Liner"], mats["Mat_Aged_Brass"]],
        parent=root, location=(2.0, -1.0, 0.0)
    )

    # 6. Kit_PSU_Bakelite (1.45 x 0.85 x 0.72, feet on Z=0, analog meter, 2 brass knobs, 4 banana posts)
    psu_parts = [
        (cl.bm_beveled_box(1.45, 0.85, 0.66, center=(0, 0, 0.37), bevel=0.015), 0),
        (cl.bm_cylinder(0.04, 0.04, segments=16, center=(-0.62, -0.34, 0.02), bevel=0.004), 1),
        (cl.bm_cylinder(0.04, 0.04, segments=16, center=(0.62, -0.34, 0.02), bevel=0.004), 1),
        (cl.bm_cylinder(0.04, 0.04, segments=16, center=(-0.62, 0.34, 0.02), bevel=0.004), 1),
        (cl.bm_cylinder(0.04, 0.04, segments=16, center=(0.62, 0.34, 0.02), bevel=0.004), 1),
        # Analog meter bezel + ivory face
        (cl.bm_cylinder(0.18, 0.04, segments=32, center=(-0.36, -0.43, 0.46), axis='Y', bevel=0.004), 2),
        (cl.bm_cylinder(0.15, 0.02, segments=28, center=(-0.36, -0.44, 0.46), axis='Y', bevel=0.001), 3),
        # 2 knurled brass rotary knobs
        (cl.bm_knurled_knob(0.08, 0.06, ridges=24, center=(0.18, -0.45, 0.48), axis='Y'), 2),
        (cl.bm_knurled_knob(0.08, 0.06, ridges=24, center=(0.48, -0.45, 0.48), axis='Y'), 2),
    ]
    for idx, (bx, mat_idx) in enumerate([(-0.45, 4), (-0.15, 5), (0.15, 4), (0.45, 5)]):
        sl, br = cl.bm_banana_post(center=(bx, -0.43, 0.18), axis='Y', scale=0.85)
        psu_parts.append((sl, mat_idx))
        psu_parts.append((br, 2))
    cl.create_multi_mat_object(
        cl.merge_bmeshes(psu_parts), "Kit_PSU_Bakelite",
        [mats["Mat_Bakelite_Dark"], mats["Mat_Rubber_Black"], mats["Mat_Aged_Brass"],
         mats["Mat_Ivory_Scale"], mats["Mat_Terminal_Red"], mats["Mat_Terminal_Blue"]],
        parent=root, location=(-1.5, 0.6, 0.0)
    )

    # 7 & 8. Kit_Banana_Post_Red & Kit_Banana_Post_Blue
    sl_r, br_r = cl.bm_banana_post(center=(0, 0, 0), axis='Z', scale=1.2)
    cl.create_multi_mat_object(
        cl.merge_bmeshes([(sl_r, 0), (br_r, 1)]), "Kit_Banana_Post_Red",
        [mats["Mat_Terminal_Red"], mats["Mat_Aged_Brass"]],
        parent=root, location=(0.0, 0.6, 0.0)
    )
    sl_b, br_b = cl.bm_banana_post(center=(0, 0, 0), axis='Z', scale=1.2)
    cl.create_multi_mat_object(
        cl.merge_bmeshes([(sl_b, 0), (br_b, 1)]), "Kit_Banana_Post_Blue",
        [mats["Mat_Terminal_Blue"], mats["Mat_Aged_Brass"]],
        parent=root, location=(0.5, 0.6, 0.0)
    )

    # 9. Kit_Ceramic_Insulator
    bm_ins = cl.merge_bmeshes([
        (cl.bm_porcelain_insulator(0.055, 0.22, ribs=5, center=(0, 0, 0.13), axis='Z'), 0),
        (cl.bm_cylinder(0.038, 0.02, segments=20, center=(0, 0, 0.01), bevel=0.002), 1),
        (cl.bm_cylinder(0.038, 0.02, segments=20, center=(0, 0, 0.25), bevel=0.002), 1),
    ])
    cl.create_multi_mat_object(
        bm_ins, "Kit_Ceramic_Insulator",
        [mats["Mat_Porcelain_White"], mats["Mat_Aged_Brass"]],
        parent=root, location=(1.0, 0.6, 0.0)
    )

    # 10. Kit_Copper_Coil_Unit
    bm_coil = cl.merge_bmeshes([
        (cl.bm_cylinder(0.18, 0.03, segments=32, center=(0, 0, 0.015), bevel=0.003), 0),
        (cl.bm_cylinder(0.15, 0.24, segments=32, center=(0, 0, 0.15), bevel=0.004), 1),
        (cl.bm_cylinder(0.18, 0.03, segments=32, center=(0, 0, 0.285), bevel=0.003), 0),
    ])
    cl.create_multi_mat_object(
        bm_coil, "Kit_Copper_Coil_Unit",
        [mats["Mat_Graphite_Steel"], mats["Mat_Copper_Winding"]],
        parent=root, location=(1.6, 0.6, 0.0)
    )

    # 11. Kit_Lens_Holder_Brass
    bm_lens = cl.merge_bmeshes([
        (cl.bm_cylinder(0.02, 0.20, segments=16, center=(0, 0, 0.10), bevel=0.002), 1),
        (cl.bm_lathe([(0.16, -0.02), (0.20, -0.02), (0.20, 0.02), (0.16, 0.02)], segments=32, axis='Y', center=(0, 0, 0.38), closed=True), 0),
    ])
    cl.create_multi_mat_object(
        bm_lens, "Kit_Lens_Holder_Brass",
        [mats["Mat_Aged_Brass"], mats["Mat_Stainless_Chrome"]],
        parent=root, location=(2.2, 0.6, 0.0)
    )

    # 12. Kit_Analog_Gauge + Kit_Analog_Gauge_Needle
    bm_gauge = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.32, 0.22, 0.34, center=(0, 0, 0.17), bevel=0.01), 0),
        (cl.bm_cylinder(0.12, 0.03, segments=32, center=(0, -0.11, 0.20), axis='Y', bevel=0.003), 1),
        (cl.bm_cylinder(0.10, 0.01, segments=28, center=(0, -0.12, 0.20), axis='Y', bevel=0.001), 2),
    ])
    gauge_obj = cl.create_multi_mat_object(
        bm_gauge, "Kit_Analog_Gauge",
        [mats["Mat_Bakelite_Dark"], mats["Mat_Aged_Brass"], mats["Mat_Ivory_Scale"]],
        parent=root, location=(2.8, 0.6, 0.0)
    )
    bm_needle = cl.bm_beveled_box(0.006, 0.004, 0.08, center=(0, 0, 0.04), bevel=0.001)
    cl.finalize_bmesh_to_object(
        bm_needle, "Kit_Analog_Gauge_Needle", mat=mats["Mat_Terminal_Red"],
        parent=gauge_obj, location=(0.0, -0.13, 0.16), smooth=False
    )

    glb_path = os.path.join(cl.MODELS_DIR, "lab_kit.glb")
    cl.export_glb(root, glb_path)

    # Render contact sheet
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=64, res_x=1440, res_y=900)
    cl.add_bench_floor(20.0)
    out_png = os.path.join(cl.RENDERS_DIR, "phase1_lab_kit_sheet.png")
    cl.render_camera_view(scene, (0.4, -5.2, 2.8), (0.4, -0.1, 0.25), out_png, lens=42.0)


if __name__ == "__main__":
    bake_oppenheimer_hdri()
    render_hdri_lookdev()
    build_lab_kit()
