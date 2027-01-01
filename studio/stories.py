"""Offline story templates. Provider output goes through the regular project validator."""
from pathlib import Path
from copy import deepcopy
import re

from .project import ProjectError, read_project, validate_project
from .production import ACTOR_ACTIONS, EXPRESSIONS

TEMPLATES = {"golden-village": "golden-village.json", "lantern-lake": "lantern-lake.json", "neon-market": "neon-market.json",
             "market": "market.json", "lost-basket": "lost-basket.json", "cartoon-conversation": "cartoon-conversation.json", "cafe-conversation": "cafe-conversation.json"}


def fixture_story(template, seconds, script=""):
    if not isinstance(template, str) or template not in TEMPLATES:
        raise ProjectError("Choose an available story template.", code="invalid_request")
    if type(seconds) is not int or not 1 <= seconds <= 360:
        raise ProjectError("Enter a whole duration from 1 to 360 seconds.", code="invalid_request")
    path = Path(__file__).resolve().parent.parent / "examples" / TEMPLATES[template]
    project = read_project(path.read_text(encoding="utf-8"))
    if not isinstance(script, str) or len(script) > 10000:
        raise ProjectError("Enter a dialogue script up to 10,000 characters.")
    if script.strip():
        project = direct_script(project, script, seconds)
        validate_project(project)
        return project
    shots = [shot for scene in project["scenes"] for shot in scene["shots"]]
    total = project["fps"] * seconds
    for index, shot in enumerate(shots):
        shot["frames"] = (index + 1) * total // len(shots) - index * total // len(shots)
    return project


# Directions are local, bounded vocabulary. Never interpret the prompt as code.
CUES = {
    "setting": {
        "golden-village": ("village", "ភូមិ"),
        "lantern-lake": ("boat", "lake", "fireworks", "lantern", "ទូក", "បឹង", "កាំជ្រួច"),
        "neon-market": ("neon", "night market", "night street", "noodles", "ផ្សាររាត្រី", "ផ្សារយប់", "មីឆា"),
        "cafe-conversation": ("cafe", "café", "coffee", "កាហ្វេ"),
        "cartoon-conversation": ("fruit stall", "morning market", "ផ្សារព្រឹក"),
    },
    "camera": {"wide": ("wide", "ប្លង់ទូលាយ"), "medium": ("medium", "ប្លង់មធ្យម"),
               "close": ("close", "closeup", "ប្លង់ជិត")},
    "movement": {"push": ("push in", "push-in", "zoom in", "ពង្រីក"),
                 "track": ("track", "tracking", "តាមដាន"), "static": ("static", "នៅនឹង")},
    "reaction": {"surprised": ("surprised", "surprise", "ភ្ញាក់ផ្អើល"),
                 "happy": ("happy", "smile", "សប្បាយ", "ញញឹម"), "angry": ("angry", "ខឹង")},
    "gesture": {"wave": ("wave", "waving", "គ្រវីដៃ"), "point": ("point", "pointing", "ចង្អុល")},
    "prop": {"phone": ("phone", "ទូរស័ព្ទ"), "table": ("table", "តុអាហារ")},
    "editing": {"comic-cuts": ("comic cuts", "កំប្លែង"), "journey": ("journey", "ដំណើរ"),
                "conversation": ("shot reverse shot", "សន្ទនា")},
}


def prompt_story(template, seconds, script, brief):
    if not isinstance(template, str) or template not in TEMPLATES:
        raise ProjectError("Choose an available story template.", code="invalid_request")
    if not isinstance(brief, str) or not 1 <= len(brief) <= 500:
        raise ProjectError("Enter up to 500 characters of scene directions.")
    text = brief.casefold()
    cues = {}
    for key, choices in CUES.items():
        for value, words in choices.items():
            if any(re.search(r"(?<![a-z])" + re.escape(word) + r"(?![a-z])", text)
                   if word.isascii() else word in text for word in words):
                if key in cues:
                    raise ProjectError(f"Choose one {key} in the scene prompt, then edit individual shots in Cast.")
                cues[key] = value
    if not cues:
        raise ProjectError("No matching direction. Try a boat, night market, café, wide shot or surprised listener.")
    if cues.get("editing") == "journey" and "setting" in cues:
        raise ProjectError("Journey changes locations. Remove the single setting or choose comic cuts.")
    chosen = "golden-village" if cues.get("editing") == "journey" else cues.get("setting", template)
    project = fixture_story(chosen, seconds, script)
    if project["version"] != 2:
        raise ProjectError("Select a cartoon story or name a setting in the prompt.")
    if "editing" in cues:
        direct_cuts(project, cues["editing"])
    for scene in project["scenes"]:
        for shot in scene["shots"]:
            design = shot["design"]
            if "camera" in cues:
                shot["camera"] = cues["camera"]
                design["focus"] = "speaker" if cues["camera"] == "close" else "group"
            if "movement" in cues:
                design["movement"] = cues["movement"]
            if "prop" in cues:
                design["props"] = ["table", "phone"] if cues["prop"] == "phone" else ["table"]
            if "reaction" in cues or "gesture" in cues:
                for actor in ensure_staging(design):
                    if actor["id"] != design["speaker"]:
                        actor["action"] = cues.get("gesture", actor["action"])
                        actor["expression"] = cues.get("reaction", actor["expression"])
    return project, cues


def direct_cuts(project, style):
    """Arrange already timed shots. The script always controls the speaking actor."""
    shots = [shot for scene in project["scenes"] for shot in scene["shots"]]
    journey = style == "journey"
    if journey and len(shots) < 3:
        raise ProjectError("Use at least three dialogue lines for the three Journey locations.")
    count = 3 if journey else 1
    scenes = []
    for i in range(count):
        group = shots[i*len(shots)//count:(i+1)*len(shots)//count]
        place = ("golden-village", "neon-market", "lantern-lake")[i]
        scenes.append({"id": place if journey else "conversation", "shots": group})
        for index, shot in enumerate(group):
            design = shot["design"]
            if journey:
                design["environment"] = place
            if index == 0:
                camera, move = "wide", "track"
            elif style == "conversation":
                camera, move = "close", "static"
            elif index == len(group)-1:
                camera, move = "medium", "push"
            else:
                camera, move = ("close", "push") if index % 2 else ("medium", "static")
            shot["camera"] = camera
            design.update(focus="speaker" if camera == "close" else "group", movement=move)
            if style == "comic-cuts":
                for actor in ensure_staging(design):
                    if actor["id"] != design["speaker"]:
                        actor["expression"] = "surprised" if index % 2 else "happy"
                        actor["action"] = "point" if index == len(group)-1 else "idle"
    project["scenes"] = scenes


def ensure_staging(design):
    if not design.get("staging"):
        design["staging"] = [
            {"id": key, "x": (i - (len(design["cast"])-1)/2)*1.2, "depth": -.35 - i*.05,
             "scale": 1, "facing": 0, "pose": "stand",
             "action": "talk" if key == design["speaker"] else "idle",
             "expression": design.get("expression", "neutral") if key == design["speaker"] else "neutral"}
            for i, key in enumerate(design["cast"])
        ]
    return design["staging"]


def direct_script(template, script, seconds):
    project = deepcopy(template)
    lines = [line.strip() for line in script.splitlines() if line.strip()]
    total = seconds * project["fps"]
    if not 1 <= len(lines) <= min(60, total):
        raise ProjectError("Use 1–60 dialogue lines and enough duration for each line.")
    limit = project["fps"] * 120
    if total > limit * len(lines):
        raise ProjectError("Add more dialogue lines or shorten the story. Each line can last up to 120 seconds.")
    base = [shot for scene in project["scenes"] for shot in scene["shots"]]
    cast = project.get("cast", [])
    aliases = {alias: member["id"] for index, member in enumerate(cast)
               for alias in (member["id"], member["name"], chr(65 + index))}
    shots = []
    for index, line in enumerate(lines):
        shot = deepcopy(base[index % len(base)])
        shot["id"] = f"line-{index + 1}"
        speaker = None
        expression, action = "neutral", "talk"
        if aliases and ":" in line:
            match = re.fullmatch(r"([^:\[\]]+?)(?:\s*\[([a-z]+)(?:,\s*([a-z]+))?\])?:\s*(.+)", line)
            if not match or match[1].strip() not in aliases:
                raise ProjectError(f"Line {index + 1}: use a cast name or A/B before the colon.")
            speaker = aliases[match[1].strip()]
            expression, action = match[2] or "neutral", match[3] or "talk"
            if expression not in EXPRESSIONS or action not in ACTOR_ACTIONS:
                raise ProjectError(f"Line {index + 1}: choose a supported expression and action.")
            line = match[4].strip()
        shot["text"] = line
        if "design" in shot:
            shot["voice"] = None
            design = shot["design"]
            speaker = speaker or design.get("speaker") or (design["cast"][0] if design["cast"] else None)
            design["speaker"] = speaker
            if speaker and speaker not in design["cast"]:
                raise ProjectError(f"Line {index + 1}: the speaker must be present in the shot.")
            design["expression"] = expression
            for actor in ensure_staging(design):
                actor["action"] = action if actor["id"] == speaker else "idle"
                actor["expression"] = expression if actor["id"] == speaker else "neutral"
                if actor["action"] == "walk":
                    actor["pose"] = "stand"
        shots.append(shot)
    # Reserve a frame per line. Redistribute time from shots that hit the cap.
    pending = shots.copy()
    while pending:
        remaining = total - len(pending)
        weight = sum(len(shot["text"]) for shot in pending)
        previous = cumulative = 0
        for shot in pending:
            cumulative += len(shot["text"])
            end = remaining * cumulative // weight
            shot["frames"] = 1 + end - previous
            previous = end
        capped = [shot for shot in pending if shot["frames"] > limit]
        if not capped:
            break
        pending = [shot for shot in pending if shot["frames"] <= limit]
        for shot in capped:
            shot["frames"] = limit
            total -= limit
    project["title"] = shots[0]["text"]
    project["scenes"] = [{"id": "dialogue-scene", "shots": shots}]
    return project


def shot_preview(project, shot_id):
    """Copy one shot and keep source timing separate from the editable v2 schema."""
    timing = validate_project(project)
    row = next((item for item in timing["shots"] if item["id"] == shot_id), None)
    if row is None:
        raise ProjectError("Select an existing shot to preview.")
    start, end = row["start"], row["end"]
    shot = next(shot for scene in project["scenes"] for shot in scene["shots"] if shot["id"] == shot_id)
    result = deepcopy({**project, "title": "Shot preview · " + shot_id,
                       "scenes": [{"id": row["sceneId"], "shots": [shot]}]})
    ranges = {}
    if result["version"] == 2:
        layers = []
        for layer in result["overlays"]:
            first, stop = layer["start"], layer["end"]
            if first >= end or stop <= start:
                continue
            ranges[layer["id"]] = [first, stop]
            layer.update(start=max(start, first) - start, end=min(end, stop) - start)
            layers.append(layer)
        result["overlays"] = layers
    validate_project(result)
    return result, {"start": start, "ranges": ranges}


def isolate_shot(project, shot_id):
    return shot_preview(project, shot_id)[0]
