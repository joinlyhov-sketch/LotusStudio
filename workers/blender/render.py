"""Trusted Blender worker. Reads a validated, job-owned snapshot."""
import json
import math
import os
from pathlib import Path
import sys

import bpy
from mathutils import Vector


PALETTE = {
    "teal": (.07, .45, .37), "ochre": (.71, .34, .10),
    "indigo": (.17, .25, .55), "plum": (.44, .16, .33),
}


def material(name, color, roughness=.72):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    node = mat.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = (*color, 1)
    node.inputs["Roughness"].default_value = roughness
    return mat


def box(name, position, dimensions, color, bevel=.035):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        modifier = obj.modifiers.new("Soft edges", "BEVEL")
        modifier.width = bevel
        modifier.segments = 2
        obj.modifiers.new("Corner normals", "WEIGHTED_NORMAL")
    obj.data.materials.append(color)
    return obj


def sphere(name, position, size, color):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=position)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(color)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def person(member, color):
    skin = material("warm clay", (.62, .30, .17))
    hair = material("dark glaze", (.055, .036, .023))
    body = [
        sphere("Clothing", (0, 0, .89), (.24, .17, .38), color),
        sphere("Face", (0, 0, 1.36), (.22, .18, .23), skin),
        sphere("Hair", (0, .025, 1.49), (.222, .185, .14), hair),
    ]
    for side in (-1, 1):
        body.extend([
            sphere("Arm", (side * .23, -.015, .9), (.065, .074, .23), skin),
            sphere("Leg", (side * .105, 0, .35), (.088, .087, .24), color),
            box("Foot", (side * .105, -.055, .16), (.15, .24, .13), hair),
            sphere("Eye", (side * .074, -.165, 1.386), (.018, .021, .021), hair),
        ])
    return body


def animal(color):
    eyes = material("dark glaze", (.055, .036, .023))
    fur = material("buff fur", (.64, .35, .15))
    body = [sphere("Body", (0, .10, .39), (.19, .34, .20), fur),
            sphere("Head", (0, -.18, .52), (.187, .18, .17), fur),
            sphere("Tail", (0, .41, .49), (.065, .16, .065), fur),
            sphere("Collar", (0, -.11, .42), (.18, .08, .13), color)]
    for side in (-1, 1):
        body.extend([
            sphere("Ear", (side * .13, -.13, .62), (.073, .08, .13), fur),
            sphere("Eye", (side * .074, -.33, .55), (.019, .019, .021), eyes),
            sphere("Front foot", (side * .115, -.10, .21), (.062, .07, .14), fur),
            sphere("Back foot", (side * .115, .28, .21), (.062, .07, .14), fur),
        ])
    return body


def cast_object(member, mesh):
    color = material(member["clothing"], PALETTE[member["clothing"]])
    if mesh:
        geo = bpy.data.meshes.new(member["id"])
        geo.from_pydata(*[mesh[0], [], mesh[1]])
        geo.update()
        model = bpy.data.objects.new(member["id"], geo)
        bpy.context.collection.objects.link(model)
        model.data.materials.append(color)
        parts = [model]
    else:
        parts = animal(color) if member["kind"] == "animal" else person(member, color)
    rig = bpy.data.objects.new(member["id"] + " rig", None)
    bpy.context.collection.objects.link(rig)
    for part in parts:
        part.parent = rig
    return rig


def set_piece(environment):
    ivory = material("survey floor", (.66, .54, .37))
    timber = material("palm timber", (.23, .11, .052))
    pale = material("terracotta", (.56, .27, .14))
    green = material("leaf glaze", (.19, .36, .23))
    cloth = material("cream textile", (.87, .69, .35))
    fruit = material("mango yellow", (.87, .49, .055))
    box("Ground", (0, 0, -.18), (200, 200, .3), ivory, 0)
    box("Plinth", (0, 0, -.055), (8.8, 6.8, .18), pale, .1)
    if environment == "market":
        for side in (-1, 1):
            box("Stall post", (side * 1.35, 1.12, 1.23), (.11, .12, 2.42), timber)
        for index in range(8):
            stripe = box("Canopy stripe", (-1.42 + .405 * index, .83, 2.52), (.403, 1.55, .095),
                         green if index % 2 else cloth)
            stripe.rotation_euler.x = -.18
        box("Countertop", (0, 1.05, 1.02), (2.85, .68, .14), timber)
        box("Counter front", (0, 1.20, .5), (2.55, .41, .95), cloth)
        for index in range(11):
            sphere("Mango", (-1.05 + index * .21, 1.02 + .14 * (index % 2), 1.15),
                   (.115, .067, .071), fruit)
    else:
        box("Courtyard wall", (0, 1.65, .85), (6.3, .21, 1.75), cloth)
        box("Bench", (-1.8, .62, .30), (1.5, .42, .16), timber)
    for side in (-1, 1):
        box("Planter", (side * 2.6, .65, .23), (.61, .62, .48), pale)
        for index in range(5):
            sprig = sphere("Leaf", (side * 2.6 + (index - 2) * .13, .62, .71 + .035 * index),
                           (.16, .1, .3), green)
            sprig.rotation_euler.y = (index - 2) * .35


def point_at(obj, location):
    obj.rotation_euler = (Vector(location) - obj.location).to_track_quat("-Z", "Y").to_euler()


def shot_scene(spec, shot, width, height, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.seed = 27
    scene.render.threads_mode = "FIXED"
    scene.render.threads = min(6, os.cpu_count() or 1)
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (.31, .43, .57, 1)
    scene.world.node_tree.nodes.get("Background").inputs[1].default_value = .35
    design = shot["design"]
    set_piece(design["environment"])
    bpy.ops.object.light_add(type="AREA", location=(1, -3.6, 6.5))
    key = bpy.context.object
    key.data.energy = 1150 if design["lighting"] == "morning" else 570
    key.data.color = (1, .88, .69) if design["lighting"] == "morning" else (1, .56, .34)
    key.data.shape = "DISK"
    key.data.size = 5
    point_at(key, (0, 0, .5))
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = {"wide": 7.2, "medium": 4.9, "close": 3.2}[shot["camera"]]
    scene.camera = camera
    actors = []
    for key in design["cast"]:
        member = spec["cast"][key]
        actors.append(cast_object(member, spec["models"].get(member["model"])))
    return scene, camera, actors


def render(snapshot, jobs, output):
    spec = json.loads(snapshot.read_text(encoding="utf-8"))
    width, height, samples = spec["size"]
    for shot in spec["shots"]:
        shot_jobs = [frame for frame in jobs if shot["start"] <= frame < shot["end"]]
        if not shot_jobs:
            continue
        scene, camera, actors = shot_scene(spec, shot, width, height, samples)
        design = shot["design"]
        for frame in shot_jobs:
            scene.frame_set(frame + 1)
            progress = (frame - shot["start"]) / max(shot["end"] - shot["start"] - 1, 1)
            pan = (progress - .5) * 2 if design["movement"] == "track" else 0
            close = shot["camera"] == "close"
            camera.location = (2.9 + pan, -7.7 + pan * .3, 3.5 if close else 4.5)
            point_at(camera, (pan * .16, .22, 1.13 if close else 1.04))
            for index, actor in enumerate(actors):
                walk = .72 * (progress - .5) if design["action"] == "walk" else 0
                actor.location = ((index - (len(actors) - 1) / 2) * .63 + walk, -.35 - index * .08, 0)
                actor.rotation_euler.z = -.15 + (math.pi * progress if design["action"] == "turn" else 0)
            staged = output / "staged.png"
            scene.render.filepath = str(staged)
            bpy.ops.render.render(write_still=True)
            os.replace(staged, output / f"frame-{frame:06}.png")
            print(f"LOTUS_FRAME {frame}", flush=True)


if __name__ == "__main__":
    snapshot, indexes, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
    render(snapshot, json.loads(indexes.read_text(encoding="utf-8")), output)
