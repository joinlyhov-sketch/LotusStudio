"""Validated v2 production data and its v1 migration."""
from copy import deepcopy
import re
from pathlib import Path

from .project import ProjectError, validate_project

ID = re.compile(r"[a-z][a-z0-9_-]{0,63}\Z")
FILE_PATH = re.compile(r"media/([0-9a-f]{64})\.([a-z0-9]+)\Z")
BUILTINS = [
    {"id": "person", "kind": "model", "path": "builtin/person",
     "creator": "Lotus Studio", "license": "Original Lotus Studio artwork", "use": "project", "sha256": ""},
    {"id": "animal", "kind": "model", "path": "builtin/animal",
     "creator": "Lotus Studio", "license": "Original Lotus Studio artwork", "use": "project", "sha256": ""},
]
BUILTINS.append({"id": "cartoon", "kind": "model", "path": "builtin/cartoon",
                 "creator": "Lotus Studio", "license": "Original Lotus Studio artwork", "use": "project", "sha256": ""})
EXTENSIONS = {
    "model": ("obj",), "voice": ("wav",), "music": ("wav", "mp3", "ogg", "flac", "m4a"),
    "image": ("png",), "gif": ("gif",), "video": ("mp4",),
}
CLOTHING = ("teal", "ochre", "indigo", "plum")
EXPRESSIONS = ("neutral", "happy", "surprised", "angry")
ACTOR_ACTIONS = ("idle", "talk", "wave", "point", "walk")


def migrate(data):
    validate_project(data)
    if data["version"] == 2:
        return deepcopy(data)
    project = deepcopy(data)
    project.update(version=2, assets=deepcopy(BUILTINS), cast=[
        {"id": "vendor", "name": "អ្នកលក់", "kind": "person", "model": "person", "clothing": "teal"}
    ], profiles=[], overlays=[], music=None)
    for scene in project["scenes"]:
        for shot in scene["shots"]:
            shot["design"] = {"cast": ["vendor"], "environment": "market", "lighting": "morning",
                              "movement": "static", "action": "idle"}
            shot["voice"] = None
    return project


def require(condition, message):
    if not condition:
        raise ProjectError(message)


def fields(obj, keys, label):
    require(isinstance(obj, dict) and set(obj) == set(keys.split()), f"{label} has missing or unsupported fields.")


def label(value, limit=120):
    return isinstance(value, str) and 0 < len(value) <= limit and value.strip() and not re.search(
        r"[\x00-\x1f\ud800-\udfff]", value)


def number(value, minimum, maximum):
    return type(value) in (int, float) and minimum <= value <= maximum


def integer(value, minimum, maximum):
    return type(value) is int and minimum <= value <= maximum


def catalog(items, name, limit):
    require(isinstance(items, list) and len(items) <= limit, f"Use at most {limit} {name}.")
    result = {}
    for item in items:
        key = item.get("id") if isinstance(item, dict) else None
        require(isinstance(key, str) and ID.fullmatch(key), f"Use valid IDs for {name}.")
        require(key not in result, f"Duplicate ID {key} in {name}.")
        result[key] = item
    return result


def reference(key, items, message):
    require(isinstance(key, str) and key in items, message)


def validate_production(data, total):
    assets = catalog(data["assets"], "assets", 200)
    builtins = {asset["id"]: asset for asset in BUILTINS}
    for key, asset in assets.items():
        fields(asset, "id kind path creator license use sha256", "Asset")
        if key in builtins:
            require(asset == builtins[key], f"Built-in asset {key} cannot be changed.")
            continue
        require(all(label(asset[field]) for field in ("creator", "license"))
                and asset["use"] == "project", f"Record usage rights for {key}.")
        kind = asset["kind"]
        match = FILE_PATH.fullmatch(asset["path"]) if isinstance(asset["path"], str) else None
        require(isinstance(kind, str) and kind in EXTENSIONS and match
                and match.group(1) == asset["sha256"] and match.group(2) in EXTENSIONS[kind],
                f"Invalid asset file reference for {key}.")
    cast = catalog(data["cast"], "cast members", 40)
    for member in cast.values():
        fields(member, "id name kind model clothing" +
               "".join(" " + key for key in ("appearance", "portrait") if key in member), "Cast member")
        if "portrait" in member:
            portrait = member["portrait"]
            fields(portrait, "skin hair shirt eyeSpacing creator permission", "Actor picture settings")
            require(member["model"] == "cartoon" and member["kind"] == "person",
                    "Use the cartoon person model for actor pictures.")
            require(all(isinstance(portrait[key], str) and re.fullmatch(r"#[0-9a-fA-F]{6}", portrait[key])
                        for key in ("skin", "hair", "shirt"))
                    and integer(portrait["eyeSpacing"], 32, 49), "Choose valid cartoon colours and eye spacing.")
            require(label(portrait["creator"]) and label(portrait["permission"]),
                    "Record the actor picture creator and permission.")
        if "appearance" in member:
            look = member["appearance"]
            fields(look, "face hair facialHair pattern", "Character appearance")
            require(look["face"] in ("round", "oval") and look["hair"] in ("side", "crop", "bob", "bun")
                    and look["facialHair"] in ("none", "moustache")
                    and look["pattern"] in ("plain", "dots", "flowers"), "Choose a supported character appearance.")
        require(label(member["name"]) and member["kind"] in ("person", "animal")
                and member["clothing"] in CLOTHING, "Choose a cast name, type and clothing.")
        reference(member["model"], assets, f"Missing model for {member['id']}.")
        require(assets[member["model"]]["kind"] == "model", f"Choose a model for {member['id']}.")
    profiles = catalog(data["profiles"], "voice profiles", 40)
    for profile in profiles.values():
        fields(profile, "id name language", "Voice profile")
        require(label(profile["name"]) and label(profile["language"], 16), "Enter a voice profile name and language.")
    for scene in data["scenes"]:
        for shot in scene["shots"]:
            design = shot["design"]
            require(isinstance(design, dict), "Choose a supported shot design.")
            fields(design, "cast environment lighting movement action" +
                   (" expression" if "expression" in design else "") +
                   (" speaker" if "speaker" in design else "") +
                   "".join(" " + field for field in ("staging", "props", "focus") if field in design), "Shot design")
            require(design.get("expression", "neutral") in EXPRESSIONS, "Choose a supported expression.")
            require(isinstance(design["cast"], list) and len(design["cast"]) <= 12, "Use at most 12 cast per shot.")
            require(design.get("speaker") is None or (isinstance(design["speaker"], str) and design["speaker"] in design["cast"]), "Choose a speaker present in this shot.")
            for key in design["cast"]:
                reference(key, cast, f"Missing cast member for {shot['id']}.")
            require(len(set(design["cast"])) == len(design["cast"]), f"Duplicate cast member in {shot['id']}.")
            require(design["environment"] in ("market", "courtyard", "street-cafe", "lantern-lake", "neon-market", "golden-village")
                    and design["lighting"] in ("morning", "dusk")
                    and design["movement"] in ("static", "track", "push")
                    and design["action"] in ("idle", "walk", "turn", "talk", "wave", "sit"), "Choose a supported shot design.")
            require(design.get("focus", "group") in ("group", "speaker"), "Choose group or speaker framing.")
            require(design.get("focus") != "speaker" or design["cast"], "Add a character for speaker framing.")
            props = design.get("props", [])
            require(isinstance(props, list) and len(props) <= 2 and all(isinstance(prop, str) and prop in ("table", "phone") for prop in props)
                    and len(set(props)) == len(props), "Choose supported, distinct props.")
            staging = catalog(design.get("staging", []), "actor directions", 12)
            for actor in staging.values():
                fields(actor, "id x depth scale pose action expression facing", "Actor direction")
                require(actor["id"] in design["cast"], "Only direct a character present in this shot.")
                require(number(actor["x"], -3, 3) and number(actor["depth"], -1, 2)
                        and number(actor["scale"], .5, 1.5) and number(actor["facing"], -45, 45), "Keep actor placement within the stage.")
                require(actor["pose"] in ("stand", "sit") and actor["action"] in ACTOR_ACTIONS
                        and actor["expression"] in EXPRESSIONS, "Choose a supported actor performance.")
                require(actor["pose"] != "sit" or actor["action"] != "walk", "Choose a standing pose to walk.")
            if shot["voice"] is not None:
                voice = shot["voice"]
                fields(voice, "asset profile", "Shot voice")
                reference(voice["profile"], profiles, f"Missing voice profile for {shot['id']}.")
                reference(voice["asset"], assets, f"Missing voice take for {shot['id']}.")
                require(assets[voice["asset"]]["kind"] == "voice", "Choose a WAV voice take.")
    overlays = catalog(data["overlays"], "overlays", 12)
    for layer in overlays.values():
        fields(layer, "id kind value start end x y anchor scale opacity motion hidden z", "Overlay")
        require(integer(layer["start"], 0, total - 1) and integer(layer["end"], 1, total)
                and layer["start"] < layer["end"], f"Fit the active range of {layer['id']} within the project.")
        require(all(number(layer[key], 0, 1) for key in ("x", "y", "opacity"))
                and number(layer["scale"], .02, 1) and integer(layer["z"], -100, 100)
                and type(layer["hidden"]) is bool and layer["anchor"] in ("top-left", "top-right", "center", "bottom-right")
                and layer["motion"] in ("static", "sweep", "orbit", "wave"), "Choose a valid overlay position and style.")
        if layer["kind"] == "text":
            require(label(layer["value"], 160), "Enter one line of overlay text.")
        else:
            require(layer["kind"] in ("image", "gif", "video"), "Choose a supported overlay type.")
            reference(layer["value"], assets, "Choose an overlay asset.")
            require(assets[layer["value"]]["kind"] == layer["kind"], "Overlay type and asset must match.")
    if data["music"] is not None:
        music = data["music"]
        fields(music, "asset volume", "Music track")
        reference(music["asset"], assets, "Choose a music asset.")
        require(assets[music["asset"]]["kind"] == "music" and number(music["volume"], 0, 1),
                "Choose a music file and volume from 0 to 100 percent.")


def asset_file(asset, root):
    """Resolve a previously validated file asset strictly within the local library."""
    base = Path(root).resolve()
    file = (base / asset["path"]).resolve()
    require(file.is_relative_to(base) and file.is_file(), f"Missing local {asset['kind']} asset {asset['id']}.")
    return file


def used_assets(project):
    members = {member["id"]: member for member in project["cast"]}
    used = {layer["value"] for layer in project["overlays"] if not layer["hidden"] and layer["kind"] != "text"}
    for scene in project["scenes"]:
        for shot in scene["shots"]:
            used.update(members[key]["model"] for key in shot["design"]["cast"])
            if shot["voice"]:
                used.add(shot["voice"]["asset"])
    if project["music"]:
        used.add(project["music"]["asset"])
    return [asset for asset in project["assets"] if asset["id"] in used and not asset["path"].startswith("builtin/")]
