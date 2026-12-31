"""Offline story templates. Provider output goes through the regular project validator."""
from pathlib import Path

from .project import ProjectError, read_project

TEMPLATES = {"market": "market.json", "lost-basket": "lost-basket.json"}


def fixture_story(template, seconds):
    if not isinstance(template, str) or template not in TEMPLATES:
        raise ProjectError("Choose an available story template.", code="invalid_request")
    if type(seconds) is not int or not 1 <= seconds <= 360:
        raise ProjectError("Enter a whole duration from 1 to 360 seconds.", code="invalid_request")
    path = Path(__file__).resolve().parent.parent / "examples" / TEMPLATES[template]
    project = read_project(path.read_text(encoding="utf-8"))
    shots = [shot for scene in project["scenes"] for shot in scene["shots"]]
    total = project["fps"] * seconds
    for index, shot in enumerate(shots):
        shot["frames"] = (index + 1) * total // len(shots) - index * total // len(shots)
    return project
