"""Durable local render jobs with verified frame checkpoints and MP4 output."""
import argparse
import errno
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import zlib

from .composite import command
from .media import file_hash, load_obj, local_input, probe, wav_frames
from .production import asset_file, used_assets, migrate
from .processes import job_lease, media_tool, stop_child
from .project import ProjectError, read_project, validate_project

ROOT = Path(__file__).resolve().parent.parent
WORKER = ROOT / "workers" / "blender" / "render.py"
PRESETS = {"draft": (480, 270, 3), "final": (1920, 1080, 16)}


class Cancelled(Exception):
    pass


def write_json(path, data):
    staged = path.with_suffix(path.suffix + ".tmp")
    staged.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    os.replace(staged, path)


def png_valid(path, size):
    try:
        with path.open("rb") as file:
            if file.read(8) != b"\x89PNG\r\n\x1a\n":
                return False
            header = file.read(8)
            if header != b"\x00\x00\x00\x0dIHDR":
                return False
            dimensions = file.read(13)
            if len(dimensions) != 13 or struct.unpack(">II", dimensions[:8]) != tuple(size):
                return False
            crc = file.read(4)
            if len(crc) != 4 or int.from_bytes(crc, "big") != zlib.crc32(b"IHDR" + dimensions):
                return False
            data = False
            while chunk := file.read(8):
                if len(chunk) != 8:
                    return False
                length, kind = struct.unpack(">I4s", chunk)
                if length > 16 * 1024 * 1024:
                    return False
                payload = file.read(length)
                crc = file.read(4)
                if len(payload) != length or len(crc) != 4 or int.from_bytes(crc, "big") != zlib.crc32(kind + payload):
                    return False
                if kind == b"IDAT":
                    data = True
                if kind == b"IEND":
                    return data and length == 0 and file.read(1) == b""
    except OSError:
        return False
    return False


def verify_video(path, frames, fps, size, audio):
    info = probe(path, count=True)
    streams = info["streams"]
    video = next((stream for stream in streams if stream["codec_type"] == "video"), {})
    sound = next((stream for stream in streams if stream["codec_type"] == "audio"), {})
    if (video.get("codec_name"), video.get("pix_fmt"), video.get("width"), video.get("height"),
            video.get("nb_read_frames")) != ("h264", "yuv420p", *size, str(frames)):
        raise ProjectError("MP4 verification failed for the frame count, dimensions or codec.")
    if abs(float(video.get("duration", -1)) - frames / fps) > 1 / fps:
        raise ProjectError("MP4 verification failed for video duration.")
    if audio and (sound.get("codec_name") != "aac" or
                  abs(float(sound.get("duration", -1)) - frames / fps) > 1 / fps + 1024 / 48000):
        raise ProjectError("MP4 verification failed for audio duration.")
    subprocess.run([media_tool("ffmpeg"), "-v", "error", "-xerror", *local_input(path), "-i", str(path), "-f", "null", "-"],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=3600)


def extract_audio(job):
    subprocess.run([media_tool("ffmpeg"), "-v", "error", "-nostdin", "-y", *local_input("output.mp4"),
                    "-i", "output.mp4", "-map", "0:a:0", "-vn", "-c:a", "pcm_s16le", "staged-audio.wav"],
                   cwd=job, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=3600)
    os.replace(job / "staged-audio.wav", job / "audio.wav")


def prepare(job, library, project, size):
    timing = validate_project(project)
    args_path = job / "snapshot.json"
    files = {}
    for asset in used_assets(project):
        original = asset_file(asset, library)
        destination = job / asset["path"]
        destination.parent.mkdir(exist_ok=True)
        shutil.copyfile(original, destination)
        if file_hash(destination) != asset["sha256"]:
            raise ProjectError(f"Asset {asset['id']} changed on disk. Import it again.")
        files[asset["id"]] = asset["path"]
    models = {}
    for asset in used_assets(project):
        if asset["kind"] == "model":
            models[asset["id"]] = load_obj(job / files[asset["id"]])
    shot_fields = {shot["id"]: shot for scene in project["scenes"] for shot in scene["shots"]}
    shots = []
    for row in timing["shots"]:
        shot = shot_fields[row["id"]]
        voice = shot["voice"]
        if voice and wav_frames(job / files[voice["asset"]], project["fps"]) > row["end"] - row["start"]:
            raise ProjectError(f"Retime the voice for {row['id']} before rendering.")
        shots.append({"start": row["start"], "end": row["end"], "camera": shot["camera"], "design": shot["design"]})
    snapshot = {"project": project, "size": size, "cast": {member["id"]: member for member in project["cast"]},
                "models": models, "shots": shots, "assets": files, "workerHash": file_hash(WORKER)}
    write_json(args_path, snapshot)
    return snapshot


def check_cancel(job):
    if (job / "cancel").exists():
        raise Cancelled


def execute(args, job, consume):
    check_cancel(job)
    with subprocess.Popen(args, cwd=job, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                          text=True, encoding="utf-8", errors="replace", start_new_session=os.name != "nt") as child:
        try:
            for line in child.stdout:
                check_cancel(job)
                consume(line.rstrip())
            check_cancel(job)
            code = child.wait()
            if code:
                raise ProjectError(f"{Path(args[0]).name} stopped with exit code {code}.")
        except BaseException:
            stop_child(child)
            raise


def run(job, library, blender, preset, overrides=None):
    job = Path(job).resolve()
    library = Path(library).resolve()
    with job_lease(job) as acquired:
        return _run(job, library, blender, preset, overrides) if acquired else False


def _run(job, library, blender, preset, overrides):
    state = {"status": "pending", "stage": "preparing", "completed": 0, "total": 0, "pid": os.getpid()}

    def status(**changes):
        state.update(changes)
        write_json(job / "status.json", state)

    status()
    try:
        project = migrate(read_project((job / "project.json").read_text(encoding="utf-8")))
        total = validate_project(project)["frames"]
        size = overrides or PRESETS[preset]
        status(status="running", total=total)
        check_cancel(job)
        existing = (job / "snapshot.json").exists()
        if existing:
            snapshot = read_project((job / "snapshot.json").read_text(encoding="utf-8"))
            if (snapshot["project"] != project or snapshot["size"] != list(size)
                    or snapshot["workerHash"] != file_hash(WORKER)):
                raise ProjectError("The render snapshot or worker changed. Start a new job.")
            for asset in used_assets(project):
                if file_hash(job / snapshot["assets"][asset["id"]]) != asset["sha256"]:
                    raise ProjectError("A cached asset changed. Start a new job.")
        else:
            snapshot = prepare(job, library, project, size)
        timing = validate_project(project)
        output = job / "frames"
        output.mkdir(exist_ok=True)
        frame_size = size[:2]
        if (job / "output.mp4").is_file():
            audio = bool(project["music"] or any(
                shot["voice"] for scene in project["scenes"] for shot in scene["shots"]
            ))
            verify_video(job / "output.mp4", total, project["fps"], frame_size, audio)
            if audio and not (job / "audio.wav").exists():
                extract_audio(job)
            status(status="verified", stage="finished", completed=total, audio=audio)
            return True
        missing = {index for index in range(total) if not png_valid(output / f"frame-{index:06}.png", frame_size)}
        status(completed=total - len(missing), stage="rendering")
        if missing:
            if not shutil.which(blender):
                raise ProjectError("Blender is unavailable. Open Settings, then Tool setup, to locate Blender 4.5 or newer.")
            write_json(job / "indexes.json", sorted(missing))

            def frame_done(line):
                if not line.startswith("LOTUS_FRAME "):
                    return
                suffix = line.removeprefix("LOTUS_FRAME ")
                if suffix.isdecimal():
                    index = int(suffix)
                    if index in missing and png_valid(output / f"frame-{index:06}.png", frame_size):
                        missing.remove(index)
                        status(completed=total - len(missing))

            execute([blender, "-b", "--factory-startup", "--disable-autoexec", "--python-exit-code", "2",
                     "--python", str(WORKER), "--", "snapshot.json", "indexes.json", "frames"], job, frame_done)
            if missing:
                raise ProjectError("Blender did not finish all readable frames.")
        status(stage="compositing", composited=0)
        args, audio = command(project, timing, snapshot["assets"], job, frame_size, preset)
        def composite_done(line):
            name, _, value = line.partition("=")
            if name == "frame" and value.strip().isdecimal():
                encoded = min(total, int(value))
                if encoded > state["composited"]:
                    status(composited=encoded)

        execute(args, job, composite_done)
        status(stage="verifying")
        check_cancel(job)
        verify_video(job / "staged.mp4", total, project["fps"], frame_size, audio)
        check_cancel(job)
        os.link(job / "staged.mp4", job / "output.mp4")
        (job / "staged.mp4").unlink()
        if audio:
            extract_audio(job)
        status(status="verified", stage="finished", audio=audio)
        return True
    except Cancelled:
        status(status="cancelled", message="Render paused. Verified frames are available to resume.")
    except ProjectError as error:
        status(status="failed", message=str(error))
    except FileNotFoundError:
        status(status="failed", message="A required file or video tool is unavailable. Check Tool setup in Settings for Blender, FFmpeg and FFprobe.")
    except (OSError, subprocess.SubprocessError, ValueError) as error:
        message = ("The render directory is out of disk space." if getattr(error, "errno", None) == errno.ENOSPC
                   else "The render could not be completed. Check the input media and required tools.")
        status(status="failed", message=message)
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("job", type=Path)
    parser.add_argument("library", type=Path)
    parser.add_argument("--blender", default="blender")
    parser.add_argument("--preset", choices=PRESETS, required=True)
    args = parser.parse_args()
    raise SystemExit(0 if run(args.job, args.library, args.blender, args.preset) else 1)


if __name__ == "__main__":
    main()
