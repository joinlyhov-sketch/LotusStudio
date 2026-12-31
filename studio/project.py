"""Authoritative project validation and frame timing."""
import json
import re


class ProjectError(ValueError):
    def __init__(self, message, *, code="invalid_project", shot_id=None, field=None):
        super().__init__(message)
        self.code = code
        self.shot_id = shot_id
        self.field = field


def read_project(source):
    def unique_fields(pairs):
        obj = {}
        for key, value in pairs:
            if key in obj:
                raise ProjectError("Remove the repeated JSON field.", code="invalid_json")
            obj[key] = value
        return obj

    def reject_constant(_value):
        raise ProjectError("Use standard JSON numbers.", code="invalid_json")

    try:
        return json.loads(source, object_pairs_hook=unique_fields, parse_constant=reject_constant)
    except json.JSONDecodeError as error:
        raise ProjectError(
            f"Fix the JSON at line {error.lineno}, column {error.colno}.", code="invalid_json"
        ) from error
    except (RecursionError, ValueError) as error:
        if isinstance(error, ProjectError):
            raise
        raise ProjectError("JSON nesting or number size exceeds the limit.", code="invalid_json") from error


def _valid_unicode(value):
    return not re.search(r"[\ud800-\udfff]", value)


def validate_project(data):
    def check(condition, message, **details):
        if not condition:
            raise ProjectError(message, **details)

    def fields(obj, keys, label):
        check(isinstance(obj, dict) and set(obj) == set(keys.split()),
              f"{label} must have exactly these fields: {keys}.")

    def group(items, label):
        check(isinstance(items, list) and items, f"Add at least one {label}.")
        return items

    seen = set()

    def identify(item):
        key = item["id"]
        check(isinstance(key, str) and re.fullmatch("[a-z][a-z0-9_-]{0,63}", key),
              "Use lowercase letters to start each ID. Use up to 64 lowercase letters, digits, underscores or hyphens.")
        check(key not in seen, f"Duplicate ID {key}. Give every scene and shot a unique ID.")
        seen.add(key)
        return key

    check(isinstance(data, dict), "Open a project JSON object.")
    check(type(data.get("version")) is int and data["version"] in (1, 2),
          "Unsupported version. Open a version 1 or 2 project.", code="unsupported_version")
    extended = data["version"] == 2
    fields(data, "version title fps scenes" + (" assets cast profiles overlays music" if extended else ""), "Project")
    title = data["title"]
    check(isinstance(title, str) and title.strip() and _valid_unicode(title), "Enter a valid project title.")
    fps = data["fps"]
    check(type(fps) is int and fps in (24, 25, 30), "Set fps to 24, 25 or 30.")
    rows = []
    start = 0
    for scene in group(data["scenes"], "scene"):
        fields(scene, "id shots", "Scene")
        scene_id = identify(scene)
        for shot in group(scene["shots"], "shot"):
            fields(shot, "id frames camera text" + (" design voice" if extended else ""), f"Shot in {scene_id}")
            shot_id = identify(shot)
            count = shot["frames"]
            check(type(count) is int and 0 < count <= fps * 120,
                  f"Enter a whole number from 1 to {fps * 120} for {shot_id}.",
                  shot_id=shot_id, field="frames")
            check(shot["camera"] in ("wide", "medium", "close"),
                  f"Set the camera for {shot_id} to wide, medium or close.")
            line = shot["text"]
            check(isinstance(line, str) and line.strip() and len(line) <= 160
                  and _valid_unicode(line) and not re.search(r"[\x00-\x1f{}<>\\]", line),
                  f"Enter a single plain caption line of 1–160 characters for {shot_id}.",
                  shot_id=shot_id, field="text")
            end = start + count
            check(end <= fps * 3600, "Shorten the project to one hour or less.",
                  shot_id=shot_id, field="frames")
            rows.append({"id": shot_id, "sceneId": scene_id, "start": start, "end": end, "text": line})
            start = end
    if extended:
        from .production import validate_production
        validate_production(data, start)
    return {"frames": start, "shots": rows}


def timeline(data):
    return [(row["start"], row["end"], row["text"]) for row in validate_project(data)["shots"]]


def srt(rows, fps):
    def stamp(frame):
        ms = (frame * 1000 + fps // 2) // fps
        return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"

    return "".join(f"{i}\n{stamp(a)} --> {stamp(b)}\n{line}\n\n"
                   for i, (a, b, line) in enumerate(rows, 1))
