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
SEATED_DROP = .25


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


def flat_material(name, color):
    mat = material(name, color)
    tree = mat.node_tree
    tree.nodes.clear()
    output = tree.nodes.new("ShaderNodeOutputMaterial")
    emission = tree.nodes.new("ShaderNodeEmission")
    emission.inputs[0].default_value = (*color, 1)
    tree.links.new(emission.outputs[0], output.inputs[0])
    return mat


def stroke(name, points, radius, color):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for target, value in zip(spline.points, points):
        target.co = (*value, 1)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    curve.materials.append(color)
    return obj


def joint(name, at, parts):
    pivot = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(pivot)
    pivot.location = at
    for part in parts:
        part.parent = pivot
    return pivot


def portrait_material(code):
    # Image samples and colour inputs are sRGB. Emission shaders expect linear RGB.
    def linear(value):
        value /= 255
        return value/12.92 if value <= .04045 else ((value+.055)/1.055)**2.4
    return flat_material("portrait " + code, tuple(linear(v) for v in bytes.fromhex(code[1:])))


def cartoon(member):
    look = member.get("appearance", {})
    ink = flat_material("graphic ink", (.018, .023, .045))
    white = flat_material("graphic paper", (.97, .97, .95))
    cloth = flat_material("graphic " + member["clothing"], PALETTE[member["clothing"]])
    face, hair, eyes = white, ink, .17
    if portrait := member.get("portrait"):
        face = portrait_material(portrait["skin"])
        hair = portrait_material(portrait["hair"])
        cloth = portrait_material(portrait["shirt"])
        eyes = portrait["eyeSpacing"] * .0043
    accent = flat_material("graphic gold", (.98, .67, .18))
    face_width = .51 if look.get("face", "round") == "round" else .43
    parts = [sphere("Shirt outline", (0, 0, 1.03), (.37, .10, .48), ink),
             sphere("Shirt", (0, -.035, 1.03), (.335, .09, .44), cloth),
             sphere("Head outline", (0, -.025, 1.92), (face_width + .04, .09, .47), ink),
             sphere("Face paper", (0, -.08, 1.92), (face_width, .06, .425), face),
             sphere("Mouth", (0, -.16, 1.73), (.105, .012, .04), ink),
             sphere("Tongue", (0, -.18, 1.68), (.063, .009, .026),
                    flat_material("graphic rose", (.91, .26, .22)))]
    # Smooth, front-facing drawn features on a shallow 3D head.
    for part in parts:
        if part.type == "MESH":
            sub = part.modifiers.new("Smooth cartoon silhouette", "SUBSURF")
            sub.levels = 1
            sub.render_levels = 1
    style = look.get("hair", "side")
    if style != "crop":
        parts.append(stroke("Side hair", [(-face_width*.94,-.12,1.94),(-face_width,-.12,2.14),(-.30,-.12,2.31),(.10,-.12,2.34),(.38,-.12,2.24)], .08, hair))
        if style == "bun":
            parts.append(sphere("Hair bun", (.06,.01,2.37), (.17,.11,.16), hair))
        if style == "bob":
            for side in (-1, 1):
                parts.append(sphere("Bob locks", (side*face_width,.01,1.91), (.12,.09,.43), hair))
            for i in range(5):
                a = i*math.tau/5
                parts.append(sphere("Hair flower", (.36+.055*math.cos(a),-.19,2.23+.055*math.sin(a)), (.04,.02,.04), white))
            parts.append(sphere("Flower centre", (.36,-.21,2.23), (.036,.02,.036), accent))
        parts.append(stroke("Hair accent", [(-.27,-.205,2.31),(-.05,-.205,2.34),(.21,-.205,2.30)], .012, accent))
    else:
        parts.append(stroke("Cropped hair", [(-.37,-.12,2.24),(-.28,-.12,2.30),(.29,-.12,2.30),(.38,-.12,2.22)], .07, hair))
    if look.get("facialHair") == "moustache":
        for side in (-1, 1):
            part = sphere("Moustache", (side*.072,-.165,1.90), (.10,.012,.034), ink)
            part.rotation_euler.y = side*.2
            parts.append(part)
    parts.append(stroke("Smile", [(x,-.177,1.72 + 3*x*x) for x in [-.13,-.09,-.04,0,.04,.09,.13]], .018, ink))
    for side in (-1, 1):
        parts.extend([sphere("Cartoon eye", (side*eyes,-.152,2.02), (.036,.012,.052), ink),
                      sphere("Eye glint", (side*eyes-.009,-.168,2.038), (.011,.005,.013), white),
                      stroke("Brow", [(side*eyes-.075,-.16,2.13),(side*eyes+.075,-.16,2.13)], .023, ink)])
        upper = stroke("Upper arm", [(0,0,0),(side*.055,0,-.24)], .026, ink)
        lower = stroke("Forearm", [(0,0,0),(side*.08,-.01,-.23)], .026, ink)
        hand = sphere("Hand", (side*.08,-.01,-.23), (.055,.035,.055), ink)
        elbow = joint("Elbow", (side*.055,0,-.24), [lower,hand])
        arm = joint("Arm left" if side < 0 else "Arm right", (side*.275,-.03,1.28), [upper,elbow])
        parts.append(arm)
        thigh = stroke("Thigh", [(0,0,0),(0,0,-.27)], .029, ink)
        shin = stroke("Shin", [(0,0,0),(0,0,-.28)], .029, ink)
        shoe = box("Sneaker outline", (0,-.04,-.29), (.17,.22,.085), ink)
        sole = box("Sneaker sole", (0,-.055,-.32), (.17,.23,.025), white)
        knee = joint("Knee", (0,0,-.27), [shin,shoe,sole])
        leg = joint("Leg left" if side < 0 else "Leg right", (side*.14,0,.63), [thigh,knee])
        parts.append(leg)
    pattern = look.get("pattern", "dots")
    if pattern != "plain":
        for row in range(3):
            for side in (-1, 1):
                x, z = side*.15, .83+row*.16
                if pattern == "flowers":
                    for petal in range(5):
                        angle = petal*2*math.pi/5
                        parts.append(sphere("Petal", (x+.028*math.cos(angle),-.13,z+.028*math.sin(angle)), (.018,.009,.023), white))
                parts.append(sphere("Shirt motif", (x,-.145,z), (.022,.009,.022), accent))
    return parts


def animate_actor(actor, design, seconds, speaking, mouth=None):
    action = design["action"]
    expression = design.get("expression", "neutral")
    opened = (mouth if mouth is not None else abs(math.sin(seconds*12))) if speaking and (action in ("talk", "point", "wave") or mouth is not None) else 0
    for part in actor.children:
        if "rest" not in part:
            part["rest"] = list(part.scale)
            part["origin"] = list(part.location)
        part.scale = part["rest"]
        part.location = part["origin"]
        part.hide_render = False
        if part.name.startswith("Mouth"):
            part.scale.z *= 1.5 + 1.4*opened if expression == "surprised" else .2 + 2.8*opened
            if expression == "happy":
                part.scale.x *= 1.2
                part.hide_render = opened < .15
        if part.name.startswith("Tongue"):
            part.hide_render = opened < .65
        if part.name.startswith("Smile"):
            part.hide_render = expression != "happy" or opened >= .15
        if part.name.startswith("Eye glint"):
            part.hide_render = 2.3 < seconds % 3.2 < 2.44
        if part.name.startswith("Cartoon eye"):
            if 2.3 < seconds % 3.2 < 2.44:
                part.scale.z *= .12
            if expression == "surprised":
                part.scale.x *= 1.5
                part.scale.z *= 1.5
        if part.name.startswith("Brow"):
            # Rotate the whole stroke around its own midpoint, not the face origin.
            if "brow_center" not in part:
                points = part.data.splines[0].points
                center = sum(point.co.x for point in points)/len(points)
                for point in points:
                    point.co.x -= center
                    point.co.z -= 2.13
                part["brow_center"] = center
            part.location.x = part["brow_center"]
            part.location.z = 2.13 + (.06 if expression == "surprised" else 0)
            part.rotation_euler.y = (.28 if part["brow_center"] < 0 else -.28) if expression == "angry" else 0
        if part.name.startswith("Arm "):
            side = -1 if "left" in part.name else 1
            part.rotation_euler.y = side * (-.16 + math.sin(seconds*2.5)*.09)
            elbow = next(child for child in part.children if child.name.startswith("Elbow"))
            elbow.rotation_euler.y = -side*.25
            if action == "wave" and side > 0:
                part.rotation_euler.y = -2.35 + math.sin(seconds*5)*.20
                elbow.rotation_euler.y = -.5 + math.sin(seconds*6)*.25
            elif action == "point" and side == (-1 if actor.location.x > 0 else 1):
                part.rotation_euler.y = -side*1.28
                elbow.rotation_euler.y = -side*.65
            elif action == "talk" and speaking:
                part.rotation_euler.y = side*(-.35 + math.sin(seconds*3.5)*.2)
                elbow.rotation_euler.y = -side*(.55 + math.sin(seconds*3)*.2)
        if part.name.startswith("Leg "):
            knee = next(child for child in part.children if child.name.startswith("Knee"))
            sitting = design.get("pose") == "sit" or action == "sit"
            side = -1 if "left" in part.name else 1
            if sitting:
                # Bend toward the camera and splay the knees so both legs read in a front view.
                part.rotation_euler.z = side*.45
                part.rotation_euler.x = -math.pi/2
                knee.rotation_euler.x = math.pi/2
            elif action == "walk":
                stride = seconds*6 + side*math.pi/2
                part.rotation_euler.x = math.sin(stride)*.42
                knee.rotation_euler.x = max(0, math.cos(stride))*.45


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
        parts = cartoon(member) if member["model"] == "cartoon" else animal(color) if member["kind"] == "animal" else person(member, color)
    rig = bpy.data.objects.new(member["id"] + " rig", None)
    bpy.context.collection.objects.link(rig)
    for part in parts:
        part.parent = rig
    return rig


def golden_village():
    # Camera faces north along Y. Layered silhouettes give the tracking shots depth.
    sky = flat_material("Honey sky", (1,.42,.16))
    sun = flat_material("Setting sun", (1,.93,.51))
    mist = flat_material("Apricot haze", (1,.61,.27))
    distant = flat_material("Distant hill", (.64,.24,.19))
    leaves = flat_material("Palm leaves", (.077,.115,.055))
    straw = flat_material("Rice fields", (.84,.45,.08))
    timber = flat_material("Dark timber", (.17,.056,.033))
    wood = flat_material("Sunlit wood", (.56,.19,.062))
    roof = flat_material("Tile roof", (.36,.061,.032))
    box("Sky", (0,12,3), (40,.02,20), sky, 0)
    sphere("Sun", (1.41,10,1.55), (.44,.06,.44), sun)
    for i in range(8):
        sphere("Cloud", (i*1.47-5,11,1.4+(i%3)*.22), (.86,.04,.054), mist)
        sphere("Hill", (i*1.9-7,9,-.22), (1.68,.13,.97+i%3*.21), distant)
    box("Rice", (0,6,.18), (30,3,.50), straw, 0)
    box("Road", (0,0,-.11), (60,60,.27), material("Red earth", (.56,.20,.075)), 0)
    for i in range(22):
        x = (i-11)*.49
        sphere("Hedge", (x,4.1,.42), (.51,.21,.35+.09*(i%4)), leaves)
        sphere("Road glint", (x,(i*7%9)*.42-2,.03), (.08+.05*(i%4),.06,.005), wood)
    for x,y,h in [(-3,2,3.35),(-1.48,4.4,2.32),(-1.13,4.7,2.74),(.08,5,2.1),(2.44,3,3.0),(3.32,1.8,2.55)]:
        stroke("Sugar palm", [(x-.1,y,0),(x-.055,y,h*.6),(x,y,h)], .043, timber)
        for j in range(11):
            a = math.tau*j/11
            frond = sphere("Palm crown", (x+.29*math.sin(a),y+.04*math.cos(a),h+.21*math.cos(a)), (.086,.05,.32), leaves)
            frond.rotation_euler.y = a
        for side in (-1,1):
            sphere("Palm fruit", (x+side*.074,y-.12,h-.1), (.07,.07,.10), wood)
    for x,y in [(-2.32,2.75),(3.08,3.62)]:
        for side in (-1,1):
            box("Stilt", (x+side*.56,y,.62), (.09,.09,1.22), timber,0)
            panel = box("Roof", (x+side*.42,y,1.92), (1.04,1.3,.12), roof,0)
            panel.rotation_euler.y = side*.55
        box("House", (x,y,1.15), (1.4,1,.96), wood,0)
        for i in range(9):
            box("Cladding", (x-.68+.17*i,y-.51,1.15), (.016,.02,.95), timber,0)
        box("Window", (x,y-.55,1.2), (.63,.04,.52), timber,0)
        for side in (-1,1):
            box("Window light", (x+side*.14,y-.58,1.2), (.22,.02,.43), mist,0)
    for i in range(19):
        box("Fence post", ((i-9)*.47,1.63,.38), (.054,.08,.7+i%3*.035), timber,0)
    for z in (.32,.58):
        box("Bamboo rail", (0,1.59,z), (10,.07,.053), wood,0)


def set_piece(environment):
    if environment == "golden-village":
        return golden_village()
    ivory = material("survey floor", (.66, .54, .37))
    timber = material("palm timber", (.23, .11, .052))
    pale = material("terracotta", (.56, .27, .14))
    green = material("leaf glaze", (.19, .36, .23))
    cloth = material("cream textile", (.87, .69, .35))
    fruit = material("mango yellow", (.87, .49, .055))
    box("Ground", (0, 0, -.18), (200, 200, .3), ivory, 0)
    box("Plinth", (0, 0, -.055), (8.8, 6.8, .18), pale, .1)
    if environment in ("market", "street-cafe"):
        for side in (-1, 1):
            box("Stall post", (side * 1.35, 1.12, 1.23), (.11, .12, 2.42), timber)
        for index in range(8):
            stripe = box("Canopy stripe", (-1.42 + .405 * index, .83, 2.52), (.403, 1.55, .095),
                         green if index % 2 else cloth)
            stripe.rotation_euler.x = -.18
        box("Countertop", (0, 1.05, 1.02), (2.85, .68, .14), timber)
        box("Counter front", (0, 1.20, .5), (2.55, .41, .95), cloth)
        if environment == "street-cafe":
            box("Cafe chalkboard", (0, 1.45, 1.8), (2.5, .08, 1.32), green)
            for side in (-1, 1):
                for row in range(4):
                    box("Menu line", (side*.8, 1.39, 1.6+row*.18), (.56, .03, .04), cloth)
            box("Cup emblem", (0, 1.37, 1.78), (.51, .04, .35), cloth, .04)
            box("Saucer emblem", (0, 1.37, 1.54), (.67, .04, .05), cloth)
            stroke("Handle", [(.2,1.37,1.89),(.38,1.37,1.89),(.38,1.37,1.76),(.2,1.37,1.68)], .035, cloth)
            for x in (-.12, 0, .12):
                stroke("Steam", [(x,1.37,2.02),(x+.04,1.37,2.10),(x,1.37,2.18)], .018, cloth)
        else:
            for index in range(11):
                sphere("Mango", (-1.05 + index * .21, 1.02 + .14 * (index % 2), 1.15),
                       (.115, .067, .071), fruit)
    else:
        box("Courtyard wall", (0, 1.65, .85), (6.3, .21, 1.75), cloth)
        box("Bench", (-1.8, .62, .30), (1.5, .42, .16), timber)
    for index in range(5):
        x = (index - 2) * 2.25
        wall = material("Street wall " + str(index), [(.42,.57,.34),(.67,.46,.25),(.55,.64,.62),(.65,.42,.35),(.67,.65,.43)][index])
        box("Street building", (x, 4.5, 2.2), (2.15, 1.0, 4.4), wall)
        for floor in range(2):
            for side in (-1,1):
                box("Window frame", (x+side*.46, 3.97, 1.3+floor*1.6), (.63,.08,.85), timber)
                box("Window glass", (x+side*.46, 3.91, 1.3+floor*1.6), (.49,.03,.69), green)
    for index in range(9):
        box("Paving joint", ((index-4)*1.1, 0, .045), (.018, 6, .008), timber, 0)
    for side in (-1, 1):
        box("Cafe seat", (side*1.65, -.3, .47), (.45,.45,.10), green)
        for leg in (-1,1):
            box("Chair leg", (side*1.65+leg*.16, -.3, .23), (.05,.35,.46), timber)
        box("Planter", (side * 2.6, .65, .23), (.61, .62, .48), pale)
        for index in range(5):
            sprig = sphere("Leaf", (side * 2.6 + (index - 2) * .13, .62, .71 + .035 * index),
                           (.16, .1, .3), green)
            sprig.rotation_euler.y = (index - 2) * .35


def stage_directions(design, toon):
    cast = design["cast"]
    overrides = {item["id"]: item for item in design.get("staging", [])}
    spacing = min(1.2 if toon else .63, 6 / max(1, len(cast) - 1))
    return [{
        "id": key, "x": (index - (len(cast)-1)/2)*spacing, "depth": -.35 - index*.05,
        "scale": 1, "facing": 0, "pose": "sit" if design["action"] == "sit" else "stand",
        "action": design["action"], "expression": design.get("expression", "neutral"),
        **overrides.get(key, {}),
    } for index, key in enumerate(cast)]


def scene_props(design, directions):
    wood = material("cafe walnut", (.25,.09,.035))
    red = material("cafe coral", (.85,.16,.07))
    blue = material("cafe blue", (.035,.32,.65))
    cream = material("ceramic", (.93,.87,.69))
    if design["environment"] == "street-cafe":
        for side in (-1,1):
            for row in range(3):
                box("Cafe wall tile", (side*3.3,2.4,row*.24+.18), (.6,.1,.20), blue)
            for stripe in range(5):
                box("Shop awning", (side*3+stripe*.18-.36,3,2.8), (.18,1,.08), red if stripe%2 else cream)
            box("Street doorway", (side*3.2,3.85,1), (.8,.08,2), wood)
        for column in range(10):
            for row in range(5):
                box("Terrace tile", ((column-4.5)*.62,(row-2)*.7,.055), (.60,.68,.018), cream if (row+column)%4 else red,0)
        stroke("Overhead cable", [(-5,3.1,3.9),(-2,3.1,3.45),(2,3.1,3.45),(5,3.1,3.9)], .018, wood)
        for index in range(5):
            sphere("Cafe lantern", ((index-2)*1.4,3.0,3.35), (.10,.10,.15), cream)
    for staged in directions:
        if staged["pose"] == "sit":
            x, y, scale = staged["x"], staged["depth"], staged["scale"]
            floor = .065 if design["environment"] == "street-cafe" else .04
            seat = floor + (.57 - SEATED_DROP)*scale
            box("Actor stool", (x,y,seat), (.55*scale,.42*scale,.08), blue)
            for side in (-1,1):
                box("Stool legs", (x+side*.16*scale,y,seat/2), (.055,.33*scale,seat), blue)
    if "table" in design.get("props", []):
        sphere("Round cafe tabletop", (0,-.65,.82), (.62,.39,.065), red)
        box("Table stem", (0,-.65,.43), (.10,.10,.76), wood)
        box("Table foot", (0,-.65,.07), (.6,.45,.08), wood)
        for side in (-1,1):
            sphere("Saucer", (side*.38,-.76,.91), (.13,.10,.025), cream)
            sphere("Cup", (side*.38,-.76,.97), (.07,.065,.06), cream)
            sphere("Tea", (side*.38,-.76,1.02), (.055,.05,.008), wood)
    if "phone" in design.get("props", []):
        ink = flat_material("phone border", (.02,.025,.04))
        screen = flat_material("phone screen", (.10,.32,.39))
        gold = flat_material("phone buttons", (.97,.68,.24))
        if "table" not in design.get("props", []):
            box("Display post", (0,-.65,.46), (.08,.08,.83), wood)
            box("Display foot", (0,-.65,.09), (.4,.33,.08), wood)
        box("Phone stand", (0,-.65,.93), (.32,.18,.12), wood)
        box("Phone case", (0,-.65,1.38), (.43,.09,.86), red)
        box("Phone bezel", (0,-.705,1.38), (.37,.025,.78), ink)
        box("Phone display", (0,-.725,1.40), (.33,.02,.65), screen)
        for index in range(3):
            box("Phone thumbnail", ((index-1)*.10,-.74,1.13), (.07,.01,.07), gold)
        sphere("Phone icon", (0,-.75,1.47), (.10,.009,.13), gold)


def night_set(environment, camera, width, height):
    # The plate stays behind the 3D stage. Fit by cover, keeping square pixels.
    image = bpy.data.images.load(str(Path("backdrops", environment + ".png").resolve()))
    plate_mat = flat_material("Night scenery", (1, 1, 1))
    nodes = plate_mat.node_tree
    texture = nodes.nodes.new("ShaderNodeTexImage")
    texture.image = image
    nodes.links.new(texture.outputs["Color"], nodes.nodes.get("Emission").inputs["Color"])
    bpy.ops.mesh.primitive_plane_add(size=2)
    plate = bpy.context.object
    plate.name = "Night scenery"
    plate.data.materials.append(plate_mat)
    plate.parent = camera
    plate.visible_shadow = False
    plate.visible_diffuse = False
    aspect = image.size[0] / image.size[1]
    factor = max(width / aspect, height) / max(width, height) / 2
    gold = flat_material("Lantern glow", (1, .74, .23))
    coral = flat_material("Lacquer", (.77, .065, .08))
    navy = flat_material("Night ink", (.018, .018, .058))
    peach = flat_material("Lantern paper", (1, .32, .085))
    mint = flat_material("Jade trim", (.02, .52, .48))
    bursts = []
    if environment == "lantern-lake":
        # Curved gunwales and a planked hull, with the actors standing between them.
        for row in range(6):
            points = [(x/10, -1.22, .37 - row*.105 + .006*(x/10)**4) for x in range(-34+row,35-row)]
            stroke("Hull", points, .063, [gold, coral, coral, navy, mint, gold][row])
        for i in range(-14,15):
            x = i*.2
            sphere("Brass stud", (x,-1.29,.20+.006*x**4), (.03,.02,.03), gold)
        stroke("Far gunwale", [(x/10,1.2,.50+.006*(x/10)**4) for x in range(-34,35)], .07, gold)
        box("Deck", (0,0,-.04), (5.05,2.35,.12), flat_material("Rosewood", (.22,.047,.021)))
        for row in range(5):
            stroke("Inside hull", [(i/10,.86,.1*row+.006*(i/10)**4) for i in range(-30,31)],
                   .059, flat_material("Varnish", (.27+.023*row,.068,.033)))
        for side in (-1,1):
            x = side*2.58
            stroke("Lantern mast", [(x,0,.45),(x,0,1.96),(x-side*.38,0,2.1),(x-side*.38,0,1.86)], .025, navy)
            x -= side*.38
            sphere("Floating light", (x,0,1.72), (.17,.16,.22), peach)
            for z in [1.52,1.92]:
                box("Lamp cap", (x,0,z), (.20,.19,.05), gold)
            for z in [1.65,1.72,1.79]:
                stroke("Lamp ribs", [(x-.14,-.1,z),(x,-.17,z),(x+.14,-.1,z)], .009, gold)
        for i, (x,z,shade) in enumerate([(-1.85,2.78,gold),(1.75,2.65,mint),(.05,2.98,peach)]):
            rays = []
            for j in range(16):
                a = 2*math.pi*j/16
                r = .56 if j%2 else .76
                rays.append(stroke("Spark", [(d*math.cos(a),0,d*math.sin(a)-d*d*.19)
                                             for d in (r-.16,r-.08,r)], .012, shade))
            bursts.append(joint("Firework", (x,2.8,z), rays))
    else:
        for side in (-1,1):
            x = side*1.53
            box("Food cart", (x,.74,.53), (.65,.55,.86), navy)
            for k in range(5):
                box("Painted slat", (x+(k-2)*.12,.44,.56), (.09,.04,.67), coral if k%2 else peach)
            box("Counter", (x,.74,1), (.79,.66,.085), gold)
            for k in range(3):
                sphere("Fruit", (x+(k-1)*.16,.58,1.12), (.095,.09,.10), mint if k%2 else peach)
            for dx in [-.28,.28]:
                stroke("Canopy pole", [(x+dx,.81,1),(x+dx,.81,2.23)], .022, navy)
            for k in range(7):
                box("Canopy", (x+(k-3)*.12,.7,2.25), (.12,.68,.14), mint if k%2 else gold)
        for i in range(17):
            x = (i-8)*.23
            sphere("Festoon bulb", (x,1.6,3.10+.20*x*x), (.045,.04,.064), gold if i%2 else peach)
        stroke("Festoon cable", [(i*.23,1.6,3.17+.20*(i*.23)**2) for i in range(-8,9)], .012, navy)
    def update(seconds, pan, zoom):
        size = camera.data.ortho_scale * factor * 1.1 / zoom
        plate.location = (-pan*size*.025, 0, -18)
        plate.scale = (size*aspect,size,1)
        for i, burst in enumerate(bursts):
            t = (seconds*.65 + i*.34) % 1
            burst.scale = (max(.001, math.sqrt(t)*(1 if t < .79 else (1-t)/.21)),)*3
    return update


def point_at(obj, location):
    obj.rotation_euler = (Vector(location) - obj.location).to_track_quat("-Z", "Y").to_euler()


def shot_scene(spec, shot, width, height, samples, directions, toon):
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
    night = design["environment"] in ("lantern-lake", "neon-market")
    if not night:
        set_piece(design["environment"])
    else:
        scene.cycles.max_bounces = 1
        scene.cycles.use_denoising = False
        scene.cycles.samples = min(samples, 8)
        scene.render.use_persistent_data = True
    scene_props(design, directions)
    if toon or night:
        scene.view_settings.view_transform = "Standard"
    bpy.ops.object.light_add(type="AREA", location=(1, -3.6, 6.5))
    key = bpy.context.object
    key.data.energy = 1150 if design["lighting"] == "morning" else 570
    key.data.color = (1, .88, .69) if design["lighting"] == "morning" else (1, .56, .34)
    key.data.shape = "DISK"
    key.data.size = 5
    point_at(key, (0, 0, .5))
    if design["environment"] == "golden-village":
        bpy.ops.object.light_add(type="SUN", location=(2,4,3))
        bpy.context.object.data.energy = 2.8
        bpy.context.object.data.color = (1,.65,.30)
        bpy.context.object.data.angle = .13
        point_at(bpy.context.object, (0,0,0))
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    camera.data.type = "ORTHO"
    scene.camera = camera
    actors = []
    for key in design["cast"]:
        member = spec["cast"][key]
        actors.append(cast_object(member, spec["models"].get(member["model"])))
    update_set = night_set(design["environment"], camera, width, height) if night else None
    if design["environment"] == "neon-market":
        shadow = flat_material("Street shadow", (.09,.035,.135))
        for actor in actors:
            foot = sphere("Contact shadow", (0,.03,-.02), (.39,.14,.028), shadow)
            foot.parent = actor
    return scene, camera, actors, update_set


def render(snapshot, jobs, output):
    spec = json.loads(snapshot.read_text(encoding="utf-8"))
    width, height, samples = spec["size"]
    for shot in spec["shots"]:
        shot_jobs = [frame for frame in jobs if shot["start"] <= frame < shot["end"]]
        if not shot_jobs:
            continue
        design = shot["design"]
        toon = any(spec["cast"][key]["model"] == "cartoon" for key in design["cast"])
        directions = stage_directions(design, toon)
        scene, camera, actors, update_set = shot_scene(spec, shot, width, height, samples, directions, toon)
        speaker = design.get("speaker") or (design["cast"][0] if design["cast"] else None)
        close = shot["camera"] == "close"
        for frame in shot_jobs:
            scene.frame_set(frame + 1)
            progress = (frame - shot["start"]) / max(shot["end"] - shot["start"] - 1, 1)
            pan = (progress - .5) * 2 if design["movement"] == "track" else 0
            actor_positions = []
            for actor, acting in zip(actors, directions):
                key = acting["id"]
                action = acting["action"]
                sitting = acting["pose"] == "sit"
                walk = .72 * (progress - .5) if action == "walk" and not sitting else 0
                x, y, scale = acting["x"] + walk, acting["depth"], acting["scale"]
                floor = .065 if design["environment"] == "street-cafe" else .04
                z = floor - (SEATED_DROP*scale if sitting else 0)
                actor.location = (x,y,z)
                actor.scale = (scale,)*3
                actor.rotation_euler.z = math.radians(acting["facing"]) + (math.pi*progress if action == "turn" else 0)
                if design.get("focus") != "speaker" or key == speaker:
                    actor_positions.append((x, y, z, scale))
                animate_actor(actor, acting, (frame-shot["start"])/spec["project"]["fps"],
                              key == speaker, shot["mouth"][frame-shot["start"]] if shot.get("mouth") is not None else None)
            focus_x = focus_y = 0
            target_z = 1.13 if close else 1.04
            base_scale = {"wide": 6.8, "medium": 4.6, "close": 2.8}[shot["camera"]]
            if actor_positions:
                left = min(x - .65*s for x, y, z, s in actor_positions)
                right = max(x + .65*s for x, y, z, s in actor_positions)
                focus_x = (left + right)/2
                focus_y = sum(y for x, y, z, s in actor_positions)/len(actor_positions)
                if toon:
                    aim = {"wide": 1.36, "medium": 1.52, "close": 1.87}[shot["camera"]]
                    target_z = max(z + aim*s for x, y, z, s in actor_positions)
                    base_scale *= max(s for x, y, z, s in actor_positions)
                    if height > width and design.get("focus") == "speaker":
                        base_scale *= .8
            zoom = 1 - .15*progress if design["movement"] == "push" else 1
            camera.data.ortho_scale = base_scale*zoom
            if toon and actor_positions:
                # Keep the framed faces inside both landscape and portrait compositions.
                span = (right-left) * max(1, height/width)
                camera.data.ortho_scale = max(base_scale*zoom, span)
            camera.location = (focus_x+pan if toon else 2.9+pan,-7.7+pan*.3,target_z+.58 if toon else 3.5 if close else 4.5)
            point_at(camera,(focus_x+pan*.16,focus_y,target_z))
            if update_set:
                offset = (spec.get("preview") or {}).get("start", 0)
                update_set((frame + offset) / spec["project"]["fps"], pan, zoom)
            staged = output / "staged.png"
            scene.render.filepath = str(staged)
            bpy.ops.render.render(write_still=True)
            os.replace(staged, output / f"frame-{frame:06}.png")
            print(f"LOTUS_FRAME {frame}", flush=True)


if __name__ == "__main__":
    snapshot, indexes, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
    render(snapshot, json.loads(indexes.read_text(encoding="utf-8")), output)
