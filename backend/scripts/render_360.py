"""
Headless Blender 360-degree product turntable renderer with category framing/lighting presets.
Usage:
  blender --background --python render_360.py -- --input model.glb --output ./frames --frames 36 --width 1200 --height 1200 --direction cw --background transparent --preset electronics
"""
import argparse
import math
import os
import sys
import json
import bpy
from mathutils import Vector

CATEGORY_PRESETS = {
    "clothing": {"elev": 0.45, "radius": 4.2, "lens": 52.0, "key": 260, "fill": 160, "rim": 210},
    "shoes": {"elev": 0.92, "radius": 3.5, "lens": 55.0, "key": 300, "fill": 150, "rim": 220},
    "electronics": {"elev": 0.85, "radius": 3.7, "lens": 50.0, "key": 320, "fill": 140, "rim": 250},
    "accessories": {"elev": 0.88, "radius": 3.4, "lens": 58.0, "key": 290, "fill": 165, "rim": 240},
    "furniture": {"elev": 1.05, "radius": 4.5, "lens": 42.0, "key": 340, "fill": 175, "rim": 200},
    "other": {"elev": 0.72, "radius": 3.9, "lens": 50.0, "key": 280, "fill": 150, "rim": 210},
}


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--frames", type=int, default=36)
    parser.add_argument("--width", type=int, default=1200)
    parser.add_argument("--height", type=int, default=1200)
    parser.add_argument("--direction", choices=["cw", "ccw"], default="cw")
    parser.add_argument("--background", default="transparent")
    parser.add_argument("--preset", default="other")
    return parser.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_model(filepath):
    ext = os.path.splitext(filepath)[1].lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=filepath)
    elif ext == ".obj":
        if hasattr(bpy.ops.wm, "obj_import"):
            bpy.ops.wm.obj_import(filepath=filepath)
        else:
            bpy.ops.import_scene.obj(filepath=filepath)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=filepath)
    else:
        raise ValueError(f"Unsupported 3D model extension: {ext}")


def normalize_and_center_meshes():
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not meshes:
        raise RuntimeError("No mesh geometry found in imported 3D model")

    min_co = Vector((float("inf"), float("inf"), float("inf")))
    max_co = Vector((float("-inf"), float("-inf"), float("-inf")))

    for obj in meshes:
        for corner in obj.bound_box:
            world_pt = obj.matrix_world @ Vector(corner)
            min_co.x = min(min_co.x, world_pt.x)
            min_co.y = min(min_co.y, world_pt.y)
            min_co.z = min(min_co.z, world_pt.z)
            max_co.x = max(max_co.x, world_pt.x)
            max_co.y = max(max_co.y, world_pt.y)
            max_co.z = max(max_co.z, world_pt.z)

    center = (min_co + max_co) * 0.5
    dims = max_co - min_co
    max_dim = max(dims.x, dims.y, dims.z, 1e-5)
    scale_factor = 2.0 / max_dim

    root = bpy.data.objects.new("ArchiveModelRoot", None)
    bpy.context.collection.objects.link(root)

    for obj in bpy.context.scene.objects:
        if obj != root and obj.parent is None:
            obj.parent = root
            obj.location -= center

    root.scale = (scale_factor, scale_factor, scale_factor)
    bpy.context.view_layer.update()
    return {
        "originalDims": [round(dims.x, 4), round(dims.y, 4), round(dims.z, 4)],
        "scaleFactor": round(scale_factor, 5),
    }


def setup_studio_lighting(preset_cfg):
    def add_area(name, loc, energy, size, color=(1.0, 0.98, 0.95)):
        light_data = bpy.data.lights.new(name=name, type="AREA")
        light_data.energy = energy
        light_data.size = size
        light_data.color = color
        light_obj = bpy.data.objects.new(name=name, object_data=light_data)
        light_obj.location = loc
        direction = Vector((0, 0, 0)) - Vector(loc)
        light_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        bpy.context.collection.objects.link(light_obj)

    add_area("KeyLight", (3.6, -3.4, 3.8), preset_cfg["key"], 3.0, (1.0, 0.96, 0.9))
    add_area("FillLight", (-3.8, -2.5, 2.2), preset_cfg["fill"], 4.0, (0.92, 0.94, 1.0))
    add_area("RimLight", (0.2, 4.2, 3.0), preset_cfg["rim"], 3.2, (0.98, 0.92, 0.85))


def configure_render(width, height, background):
    scene = bpy.context.scene
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    if "BLENDER_EEVEE_NEXT" in engines:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
    elif "BLENDER_EEVEE" in engines:
        scene.render.engine = "BLENDER_EEVEE"
    else:
        scene.render.engine = "CYCLES"
        scene.cycles.samples = 32

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    world = bpy.data.worlds.new("ArchiveWorld")
    scene.world = world
    world.use_nodes = True
    bg_node = world.node_tree.nodes.get("Background")

    if background == "transparent":
        scene.render.film_transparent = True
        if bg_node:
            bg_node.inputs[0].default_value = (0.04, 0.04, 0.04, 1.0)
            bg_node.inputs[1].default_value = 0.65
    else:
        scene.render.film_transparent = False
        hex_str = background.lstrip("#")
        if len(hex_str) == 6:
            r = int(hex_str[0:2], 16) / 255.0
            g = int(hex_str[2:4], 16) / 255.0
            b = int(hex_str[4:6], 16) / 255.0
        else:
            r, g, b = 0.05, 0.05, 0.05
        if bg_node:
            bg_node.inputs[0].default_value = (r, g, b, 1.0)
            bg_node.inputs[1].default_value = 1.0


def main():
    args = parse_args()
    os.makedirs(args.output, exist_ok=True)
    preset_cfg = CATEGORY_PRESETS.get(args.preset.lower(), CATEGORY_PRESETS["other"])

    clear_scene()
    import_model(args.input)
    bbox_meta = normalize_and_center_meshes()
    setup_studio_lighting(preset_cfg)
    configure_render(args.width, args.height, args.background)

    cam_data = bpy.data.cameras.new("ArchiveCam")
    cam_data.lens = preset_cfg["lens"]
    cam_obj = bpy.data.objects.new("ArchiveCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    radius = preset_cfg["radius"]
    elev = preset_cfg["elev"]
    sign = 1.0 if args.direction == "cw" else -1.0

    for idx in range(args.frames):
        # Uniform angular spacing so frame[0] and frame[N-1] form a seamless 360-degree loop
        angle = sign * (2.0 * math.pi * idx) / float(args.frames)
        x = radius * math.sin(angle)
        y = -radius * math.cos(angle)
        cam_obj.location = (x, y, elev)
        direction = Vector((0.0, 0.0, 0.0)) - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

        out_path = os.path.join(args.output, f"frame_{idx + 1:04d}.png")
        bpy.context.scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)

    meta = {"preset": args.preset, "frames": args.frames, **bbox_meta}
    meta_tmp = os.path.join(args.output, "meta.json.tmp")
    meta_final = os.path.join(args.output, "meta.json")
    with open(meta_tmp, "w", encoding="utf-8") as f:
        json.dump(meta, f)
    os.replace(meta_tmp, meta_final)
    print("BLENDER_META:" + json.dumps(meta))


if __name__ == "__main__":
    main()
