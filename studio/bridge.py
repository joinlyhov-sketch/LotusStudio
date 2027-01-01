"""Process one bounded UTF-8 JSON request over stdin."""
import json
import sys
import wave

from .media import wav_frames
from .project import ProjectError, read_project, srt, validate_project
from .production import asset_file, migrate
from .stories import fixture_story, prompt_story, shot_preview

MAX_REQUEST_BYTES = 8 * 1024 * 1024
MAX_PROJECT_BYTES = 4 * 1024 * 1024


def respond(request):
    if not isinstance(request, dict):
        raise ProjectError("Expected a request object.", code="invalid_request")

    op = request.get("op")
    if op == "open" and set(request) == {"op", "source"} and isinstance(request["source"], str):
        if len(request["source"].encode("utf-8")) > MAX_PROJECT_BYTES:
            raise ProjectError("Choose a project up to 4 MiB.", code="too_large")
        project = read_project(request["source"])
        return {"ok": True, "project": project, **validate_project(project)}

    if op == "story" and set(request) in ({"op", "template", "seconds"}, {"op", "template", "seconds", "script"},
                                          {"op", "template", "seconds", "script", "brief"}):
        cues = {}
        if "brief" in request:
            project, cues = prompt_story(request["template"], request["seconds"], request["script"], request["brief"])
        else:
            project = fixture_story(request["template"], request["seconds"], request.get("script", ""))
        timing = validate_project(project)
        if timing["frames"] != project["fps"] * request["seconds"]:
            raise ProjectError("The story duration did not match the requested length.")
        return {"ok": True, "project": project, "cues": cues, **timing}

    if op == "isolateShot" and set(request) == {"op", "project", "shot"} and isinstance(request["shot"], str):
        project, preview = shot_preview(request["project"], request["shot"])
        return {"ok": True, "project": project, "preview": preview, **validate_project(project)}

    if op == "migrate" and set(request) == {"op", "project"}:
        project = migrate(request["project"])
        return {"ok": True, "project": project, **validate_project(project)}

    if op == "measureVoice" and set(request) == {"op", "project", "shot", "library"}:
        project = request["project"]
        validate_project(project)
        if project["version"] == 2:
            shot = next((item for scene in project["scenes"] for item in scene["shots"]
                         if item["id"] == request["shot"]), None)
            if shot and shot["voice"]:
                asset = next(item for item in project["assets"] if item["id"] == shot["voice"]["asset"])
                path = asset_file(asset, request["library"])
                try:
                    return {"ok": True, "requiredFrames": wav_frames(path, project["fps"])}
                except (OSError, EOFError, wave.Error) as error:
                    raise ProjectError("Could not decode the attached WAV file.") from error
        raise ProjectError("Attach a WAV file to this shot before measuring it.")

    if op in ("validate", "srt", "save") and set(request) == {"op", "project"}:
        project = request["project"]
        timing = validate_project(project)
        if op == "validate":
            return {"ok": True, **timing}
        if op == "save":
            source = json.dumps(project, ensure_ascii=False, indent=2) + "\n"
            if len(source.encode("utf-8")) > MAX_PROJECT_BYTES:
                raise ProjectError("Shorten the project to fit within 4 MiB.", code="too_large")
            return {"ok": True, "source": source}
        rows = ((row["start"], row["end"], row["text"]) for row in timing["shots"])
        return {"ok": True, "captions": srt(rows, project["fps"])}

    raise ProjectError("Unrecognized request or fields.", code="invalid_request")


def main():
    try:
        raw = sys.stdin.buffer.read(MAX_REQUEST_BYTES + 1)
        if len(raw) > MAX_REQUEST_BYTES:
            raise ProjectError("Project request is too large.", code="too_large")
        result = respond(read_project(raw.decode("utf-8")))
    except UnicodeError:
        result = {"ok": False, "code": "invalid_encoding", "message": "Use valid UTF-8 text."}
    except ProjectError as error:
        result = {"ok": False, "code": error.code, "message": str(error)}
        if error.shot_id:
            result.update(shotId=error.shot_id, field=error.field)
    sys.stdout.buffer.write((json.dumps(result, ensure_ascii=False) + "\n").encode("utf-8"))


if __name__ == "__main__":
    main()
