"""
Automated Blender QA Audit & Manifest Updater for Physik Lab `.glb` & `.hdr` assets.
Usage:
  blender --background --python qa_audit.py -- <glb_path> <experiment_id> <phase> <tri_budget> <required_nodes_csv> [previews_csv]
"""

import json
import math
import os
import struct
import sys
import bpy
from mathutils import Vector

ROOT_DIR = "/Users/sionspaeth/.gemini/antigravity/scratch/physik-lab"
MANIFEST_PATH = os.path.join(ROOT_DIR, "public", "models", "manifest.json")
MAX_BYTES = 1_258_291  # 1.2 MiB


def read_glb_json(filepath):
    with open(filepath, "rb") as f:
        magic, version, length = struct.unpack("<III", f.read(12))
        assert magic == 0x46546C67, "Not a valid GLB file"
        chunk_len, chunk_type = struct.unpack("<II", f.read(8))
        assert chunk_type == 0x4E4F534A, "First chunk is not JSON"
        return json.loads(f.read(chunk_len).decode("utf-8"))


def update_manifest(entry):
    os.makedirs(os.path.dirname(MANIFEST_PATH), exist_ok=True)
    data = []
    if os.path.exists(MANIFEST_PATH):
        try:
            with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
                loaded = json.load(f)
                if isinstance(loaded, list):
                    data = loaded
        except Exception:
            data = []

    data = [d for d in data if not (isinstance(d, dict) and d.get("file") == entry["file"])]
    data.append(entry)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    print(f"[MANIFEST] Updated {MANIFEST_PATH} with {entry['file']}")


def audit_glb(glb_path, experiment_id, phase, tri_budget, required_nodes, previews):
    size_bytes = os.path.getsize(glb_path)
    glb_json = read_glb_json(glb_path)
    gltf_nodes = [n.get("name", "") for n in glb_json.get("nodes", [])]
    gltf_mats = [m.get("name", "") for m in glb_json.get("materials", [])]

    # Re-import into fresh scene for exact triangle & Y-up bounding box audit
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)

    total_tris = 0
    min_y = float("inf")
    max_y = float("-inf")
    non_finite = 0
    node_names = set()

    for obj in bpy.context.scene.objects:
        node_names.add(obj.name)
        if obj.type == 'MESH':
            mesh = obj.data
            mesh.calc_loop_triangles()
            total_tris += len(mesh.loop_triangles)
            mw = obj.matrix_world
            for v in mesh.vertices:
                wp = mw @ v.co
                if not (math.isfinite(wp.x) and math.isfinite(wp.y) and math.isfinite(wp.z)):
                    non_finite += 1
                # Note: Blender glTF importer converts Y-up back to Blender Z-up!
                # So Blender Z on re-import == glTF Y-up!
                if wp.z < min_y:
                    min_y = wp.z
                if wp.z > max_y:
                    max_y = wp.z

    missing_nodes = [n for n in required_nodes if n not in node_names and n not in gltf_nodes]
    size_ok = size_bytes <= MAX_BYTES
    tris_ok = total_tris <= tri_budget
    floor_ok = abs(min_y) <= 0.015
    finite_ok = non_finite == 0
    nodes_ok = len(missing_nodes) == 0

    passed = size_ok and tris_ok and floor_ok and finite_ok and nodes_ok

    print("=" * 72)
    print(f"QA AUDIT: {os.path.basename(glb_path)} ({experiment_id}, Phase {phase})")
    print(f"  File size : {size_bytes:,} bytes (limit {MAX_BYTES:,}) -> {'PASS' if size_ok else 'FAIL'}")
    print(f"  Triangles : {total_tris:,} (budget {tri_budget:,}) -> {'PASS' if tris_ok else 'FAIL'}")
    print(f"  Floor Y   : {min_y:.4f} (max {max_y:.4f}) -> {'PASS' if floor_ok else 'FAIL'}")
    print(f"  Non-finite: {non_finite} -> {'PASS' if finite_ok else 'FAIL'}")
    print(f"  Nodes ({len(required_nodes)}): {'PASS' if nodes_ok else 'FAIL - missing: ' + str(missing_nodes)}")
    print(f"  Materials : {gltf_mats}")
    print(f"  OVERALL   : {'PASS' if passed else 'FAIL'}")
    print("=" * 72)

    entry = {
        "file": os.path.basename(glb_path),
        "experimentId": experiment_id,
        "phase": phase,
        "triangles": total_tris,
        "sizeBytes": size_bytes,
        "nodes": required_nodes,
        "materials": gltf_mats,
        "previews": previews,
        "verified": passed,
    }
    update_manifest(entry)
    if not passed:
        sys.exit(1)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:]
    glb_path = argv[0]
    exp_id = argv[1]
    phase = int(argv[2])
    tri_budget = int(argv[3])
    req_nodes = [s.strip() for s in argv[4].split(",") if s.strip()]
    previews = [s.strip() for s in argv[5].split(",") if s.strip()] if len(argv) > 5 else []
    audit_glb(glb_path, exp_id, phase, tri_budget, req_nodes, previews)
