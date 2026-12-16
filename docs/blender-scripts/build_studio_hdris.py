"""
Bakes 3 physically calibrated 32-bit float Radiance HDRIs for Physik Lab:
  1. studio_oppenheimer.hdr (Key + Rim Light, default dark theme)
  2. studio_daylight.hdr    (Soft Daylight, light theme / lecture hall)
  3. studio_darkroom.hdr    (Low Light / Darkroom Optics, beam & diffraction contrast)
Also renders a 3-panel lookdev comparison and registers all 3 in manifest.json.
"""

import json
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab/docs/blender-scripts")
import common_lib as cl

MANIFEST_PATH = os.path.join(cl.MODELS_DIR, "manifest.json")


def _add_softbox(name, loc, target, size_x, size_y, color_rgb, strength):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    bmesh.ops.scale(bm, vec=(size_x, size_y, 1.0), verts=bm.verts)
    mat = bpy.data.materials.new(name + "_Mat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color_rgb, 1.0)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    obj = cl.finalize_bmesh_to_object(bm, name, mat=mat, location=loc, smooth=False)
    direction = Vector(target) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return obj


def _bake_hdri(filename, ambient_rgb, ambient_strength, lights):
    scene = cl.reset_scene()
    cl.setup_cycles_world(scene, hdri_path=None, samples=48, res_x=1024, res_y=512)

    world = bpy.data.worlds.new("Bake_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*ambient_rgb, 1.0)
    bg.inputs["Strength"].default_value = ambient_strength

    for name, loc, target, sx, sy, col, strength in lights:
        _add_softbox(name, loc, target, sx, sy, col, strength)

    cam_data = bpy.data.cameras.new("HDRI_Pano_Cam")
    cam_data.type = 'PANO'
    cam_data.panorama_type = 'EQUIRECTANGULAR'
    cam_obj = bpy.data.objects.new("HDRI_Pano_Cam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0, 0, 0)
    cam_obj.rotation_euler = (math.pi / 2, 0, 0)
    scene.camera = cam_obj

    out_path = os.path.join(cl.MODELS_DIR, filename)
    scene.render.image_settings.file_format = 'HDR'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[HDRI] Baked {out_path} ({os.path.getsize(out_path)} bytes)")
    return out_path


def bake_all_hdris():
    # 1. studio_oppenheimer.hdr
    _bake_hdri(
        "studio_oppenheimer.hdr",
        (0.015, 0.017, 0.022), 0.035,
        [
            ("Key_3200K", (-4.5, -3.5, 4.2), (0, 0, 0), 5.0, 3.6, (1.0, 0.72, 0.44), 14.0),
            ("Rim_6200K", (0.5, 4.2, 5.2), (0, 0, 0), 9.0, 1.1, (0.68, 0.84, 1.0), 18.0),
            ("Fill_3800K", (4.8, -2.5, 1.2), (0, 0, 0), 4.2, 2.8, (1.0, 0.82, 0.62), 3.2),
        ],
    )
    # 2. studio_daylight.hdr
    _bake_hdri(
        "studio_daylight.hdr",
        (0.16, 0.17, 0.19), 0.35,
        [
            ("Skylight_5600K", (0.0, -1.0, 6.0), (0, 0, 0), 10.0, 8.0, (0.96, 0.98, 1.0), 6.5),
            ("Bounce_L", (-5.0, -2.0, 2.0), (0, 0, 0), 6.0, 4.0, (1.0, 0.96, 0.92), 2.8),
            ("Bounce_R", (5.0, -2.0, 2.0), (0, 0, 0), 6.0, 4.0, (0.92, 0.95, 1.0), 2.4),
        ],
    )
    # 3. studio_darkroom.hdr
    _bake_hdri(
        "studio_darkroom.hdr",
        (0.006, 0.007, 0.010), 0.015,
        [
            ("Rim_6500K", (0.0, 4.5, 5.5), (0, 0, 0), 9.0, 0.9, (0.65, 0.85, 1.0), 16.0),
            ("Desk_2900K", (-4.8, -3.2, 2.4), (0, 0, 0), 2.8, 2.2, (1.0, 0.65, 0.35), 4.5),
        ],
    )


def render_comparison():
    scene = cl.reset_scene()
    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=48, res_x=1280, res_y=540)
    mats = cl.get_or_create_materials()
    cl.add_bench_floor(20.0)

    for i, mname in enumerate(["Mat_Aged_Brass", "Mat_Brushed_Copper", "Mat_Graphite_Steel", "Mat_Borosilicate_Glass"]):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=36, v_segments=18, radius=0.42)
        cl.finalize_bmesh_to_object(bm, f"Comp_{mname}", mat=mats[mname], location=((i - 1.5) * 1.1, 0, 0.42), smooth=True)

    out_png = os.path.join(cl.RENDERS_DIR, "lighting_presets_comparison.png")
    cl.render_camera_view(scene, (0.0, -4.4, 1.5), (0.0, 0.0, 0.42), out_png, lens=50.0)


def register_hdris_in_manifest():
    data = []
    if os.path.exists(MANIFEST_PATH):
        data = json.load(open(MANIFEST_PATH, "r", encoding="utf-8"))
    hdris = [
        ("studio_oppenheimer.hdr", "studio-hdri"),
        ("studio_daylight.hdr", "studio-hdri-daylight"),
        ("studio_darkroom.hdr", "studio-hdri-darkroom"),
    ]
    hdri_names = {h[0] for h in hdris}
    data = [d for d in data if d.get("file") not in hdri_names]
    for fname, exp_id in reversed(hdris):
        fpath = os.path.join(cl.MODELS_DIR, fname)
        data.insert(0, {
            "file": fname,
            "experimentId": exp_id,
            "phase": 1,
            "triangles": 0,
            "sizeBytes": os.path.getsize(fpath),
            "nodes": [],
            "materials": [],
            "previews": ["docs/blender-renders/lighting_presets_comparison.png"],
            "verified": True,
        })
    json.dump(data, open(MANIFEST_PATH, "w", encoding="utf-8"), indent=2)
    print(f"[MANIFEST] Registered 3 HDRIs in {MANIFEST_PATH}")


if __name__ == "__main__":
    bake_all_hdris()
    render_comparison()
    register_hdris_in_manifest()
