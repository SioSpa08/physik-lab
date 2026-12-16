"""
Phase 3: Flagship Hero #2 - Fadenstrahlrohr & Helmholtz-Spulen (fadenstrahl.glb).
"""

import math
import os
import sys
import bpy
import bmesh

sys.path.insert(0, "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab/docs/blender-scripts")
import common_lib as cl


def build_fadenstrahl():
    scene = cl.reset_scene()
    mats = cl.get_or_create_materials()
    root = cl.create_empty("FS_Root")
    cy = 2.180  # Bulb & coil center Z in Blender Z-up

    # 1. FS_Bakelite_Base: flush on Z=0, centered (0, 0, 0.080), 5.800 x 4.600 x 0.160
    base_parts = [
        (cl.bm_beveled_box(5.800, 4.600, 0.140, center=(0, 0, 0.090), bevel=0.015), 0),
        (cl.bm_beveled_box(1.40, 0.04, 0.06, center=(0, -2.30, 0.085), bevel=0.004), 2),
    ]
    for fx in (-2.55, 2.55):
        for fy in (-1.95, 1.95):
            base_parts.append((cl.bm_cylinder(0.10, 0.02, segments=16, center=(fx, fy, 0.010), bevel=0.002), 1))
    cl.create_multi_mat_object(
        cl.merge_bmeshes(base_parts), "FS_Bakelite_Base",
        [mats["Mat_Bakelite_Dark"], mats["Mat_Rubber_Black"], mats["Mat_Aged_Brass"]],
        parent=root
    )

    # 2. FS_Bulb_Neck: Z = 0.160 to 0.540 at (0, 0)
    neck_parts = [
        (cl.bm_cylinder(0.38, 0.36, segments=36, center=(0, 0, 0.34), bevel=0.012), 0),
        (cl.bm_cylinder(0.41, 0.06, segments=36, center=(0, 0, 0.52), bevel=0.006), 1),
    ]
    cl.create_multi_mat_object(
        cl.merge_bmeshes(neck_parts), "FS_Bulb_Neck",
        [mats["Mat_Bakelite_Dark"], mats["Mat_Aged_Brass"]],
        parent=root
    )

    # 3. FS_Glass_Bulb: 64x32 spherical thin-walled bulb at (0, 0, 2.180), outer R=1.660, wall=0.035
    # Build via lathe from bottom neck flare up to top pole
    outer_pts = []
    inner_pts = []
    steps = 32
    for i in range(steps + 1):
        # angle from -78 deg (neck) to +90 deg (top pole)
        ang = math.radians(-78.0 + (i / steps) * 168.0)
        r_out = max(0.001, 1.660 * math.cos(ang))
        z_out = cy + 1.660 * math.sin(ang)
        r_in = max(0.001, 1.625 * math.cos(ang))
        z_in = cy + 1.625 * math.sin(ang)
        outer_pts.append((r_out, z_out))
        inner_pts.append((r_in, z_in))
    bulb_prof = outer_pts + list(reversed(inner_pts))
    bm_bulb = cl.bm_lathe(bulb_prof, segments=64, axis='Z', closed=True)
    cl.finalize_bmesh_to_object(bm_bulb, "FS_Glass_Bulb", mat=mats["Mat_Borosilicate_Glass"], parent=root)

    # 4 & 5. FS_Helmholtz_Front (Y=-1.480) & FS_Helmholtz_Back (Y=+1.480), mean R=2.050
    def make_helmholtz_coil(name, y_pos):
        r_in, r_out = 1.94, 2.16
        hw = 0.12
        bobbin_prof = [
            (r_in, -hw), (r_out, -hw), (r_out, -hw + 0.02), (r_in + 0.02, -hw + 0.02),
            (r_in + 0.02, hw - 0.02), (r_out, hw - 0.02), (r_out, hw), (r_in, hw)
        ]
        bm_bob = cl.bm_lathe(bobbin_prof, segments=64, axis='Y', center=(0, y_pos, cy), closed=True)
        wind_prof = [(r_in + 0.02, -hw + 0.02), (r_out - 0.015, -hw + 0.02), (r_out - 0.015, hw - 0.02), (r_in + 0.02, hw - 0.02)]
        bm_wind = cl.bm_lathe(wind_prof, segments=64, axis='Y', center=(0, y_pos, cy), closed=True)
        # 2 heavy bolted cast-steel stanchion legs at X = +-1.450
        st_l = cl.bm_beveled_box(0.18, 0.24, 0.85, center=(-1.450, y_pos, 0.58), bevel=0.008)
        st_r = cl.bm_beveled_box(0.18, 0.24, 0.85, center=(1.450, y_pos, 0.58), bevel=0.008)
        sl1, br1 = cl.bm_banana_post(center=(-0.25, y_pos, 0.22), axis='Y', scale=0.8)
        sl2, br2 = cl.bm_banana_post(center=(0.25, y_pos, 0.22), axis='Y', scale=0.8)
        bm_all = cl.merge_bmeshes([
            (bm_bob, 0), (bm_wind, 1), (st_l, 0), (st_r, 0),
            (sl1, 2), (br1, 3), (sl2, 3), (br2, 3)
        ])
        cl.create_multi_mat_object(
            bm_all, name,
            [mats["Mat_Graphite_Steel"], mats["Mat_Copper_Winding"], mats["Mat_Terminal_Red"], mats["Mat_Aged_Brass"]],
            parent=root
        )

    make_helmholtz_coil("FS_Helmholtz_Front", -1.480)
    make_helmholtz_coil("FS_Helmholtz_Back", +1.480)

    # 6. FS_Gun_Stem: Internal glass/ceramic stem rising from bulb neck (0, 0, 0.50) to (-0.580, 0, 1.060)
    bm_stem = cl.merge_bmeshes([
        (cl.bm_cylinder(0.05, 0.56, segments=20, center=(-0.29, 0, 0.78), bevel=0.004), 0),
        (cl.bm_beveled_box(0.68, 0.08, 0.05, center=(-0.29, 0, 0.52), bevel=0.004), 1),
    ])
    cl.create_multi_mat_object(bm_stem, "FS_Gun_Stem", [mats["Mat_Porcelain_White"], mats["Mat_Graphite_Steel"]], parent=root)

    # 7. FS_Gun_Assembly at (-0.580, 0.000, 1.060) aimed along +X
    gx, gz = -0.580, 1.060
    bm_gun = cl.merge_bmeshes([
        (cl.bm_lathe([(0.10, -0.18), (0.14, -0.18), (0.14, 0.14), (0.04, 0.14), (0.04, 0.11), (0.10, 0.11)], segments=28, axis='X', center=(gx, 0, gz), closed=True), 0),
        (cl.bm_cylinder(0.08, 0.06, segments=24, center=(gx + 0.18, 0, gz), axis='X', bevel=0.004), 1),
    ])
    cl.create_multi_mat_object(bm_gun, "FS_Gun_Assembly", [mats["Mat_Graphite_Steel"], mats["Mat_Stainless_Chrome"]], parent=root)

    # 8. FS_Filament_Helix (Mat_Tungsten_Hot) at (-0.580, 0.000, 1.060)
    bm_fil = cl.bm_helix(radius=0.032, length=0.12, turns=7, wire_radius=0.006, steps_per_turn=14, tube_segs=6, axis='X', center=(gx, 0, gz))
    cl.finalize_bmesh_to_object(bm_fil, "FS_Filament_Helix", mat=mats["Mat_Tungsten_Hot"], parent=root)

    # 9. FS_Mirror_Scale at (+0.050, +0.350, 2.180), height 2.650
    bm_scale = cl.merge_bmeshes([
        (cl.bm_beveled_box(0.14, 0.03, 2.650, center=(0.050, 0.350, cy), bevel=0.004), 0),
        (cl.bm_beveled_box(0.16, 0.04, 0.08, center=(0.050, 0.350, cy + 1.32), bevel=0.004), 1),
        (cl.bm_beveled_box(0.16, 0.04, 0.08, center=(0.050, 0.350, cy - 1.32), bevel=0.004), 1),
    ])
    cl.create_multi_mat_object(bm_scale, "FS_Mirror_Scale", [mats["Mat_Ivory_Scale"], mats["Mat_Aged_Brass"]], parent=root)

    # 10. FS_PSU_Unit at (-2.000, -1.750, 0.160), size 1.200 x 0.650 x 0.480
    px, py, pz = -2.000, -1.750, 0.160
    psu_parts = [
        (cl.bm_beveled_box(1.200, 0.650, 0.480, center=(px, py, pz + 0.240), bevel=0.012), 0),
        (cl.bm_cylinder(0.12, 0.025, segments=24, center=(px - 0.32, py - 0.33, pz + 0.30), axis='Y', bevel=0.003), 1),
        (cl.bm_cylinder(0.10, 0.015, segments=20, center=(px - 0.32, py - 0.34, pz + 0.30), axis='Y', bevel=0.001), 2),
        (cl.bm_knurled_knob(0.055, 0.045, ridges=18, center=(px + 0.05, py - 0.34, pz + 0.30), axis='Y'), 1),
        (cl.bm_knurled_knob(0.055, 0.045, ridges=18, center=(px + 0.26, py - 0.34, pz + 0.30), axis='Y'), 1),
        (cl.bm_knurled_knob(0.055, 0.045, ridges=18, center=(px + 0.46, py - 0.34, pz + 0.30), axis='Y'), 1),
    ]
    cl.create_multi_mat_object(
        cl.merge_bmeshes(psu_parts), "FS_PSU_Unit",
        [mats["Mat_Bakelite_Dark"], mats["Mat_Aged_Brass"], mats["Mat_Ivory_Scale"]],
        parent=root
    )

    glb_path = os.path.join(cl.MODELS_DIR, "fadenstrahl.glb")
    cl.export_glb(root, glb_path)

    cl.setup_cycles_world(scene, hdri_path=cl.HDRI_PATH, samples=64, res_x=1440, res_y=900)
    cl.add_bench_floor(24.0)
    cl.render_camera_view(scene, (4.8, -6.2, 3.6), (0.0, 0.0, cy), os.path.join(cl.RENDERS_DIR, "phase3_fadenstrahl_overview.png"), lens=45.0)
    cl.render_camera_view(scene, (0.3, -2.0, 1.4), (-0.58, 0.0, 1.06), os.path.join(cl.RENDERS_DIR, "phase3_fadenstrahl_gun_macro.png"), lens=65.0)


if __name__ == "__main__":
    build_fadenstrahl()
