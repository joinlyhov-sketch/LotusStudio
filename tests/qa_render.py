"""Real-tool QA command: LOTUS_BLENDER=/path/to/blender python3 tests/qa_render.py."""
import json
import math
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import time
import wave

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from studio.media import file_hash, intake, probe
from studio.production import migrate
from studio.project import read_project
from studio.render import png_valid, verify_video, write_json

SIZE = (480, 270)
BLENDER = os.environ.get("LOTUS_BLENDER", "blender")
TOTAL = 24


def progress(job):
    return json.loads((job / "status.json").read_text()) if (job / "status.json").exists() else {}


def launch(job, library):
    return subprocess.Popen([sys.executable, "-m", "studio.render", str(job), str(library),
                             "--blender", BLENDER, "--preset", "draft"], cwd=ROOT)


def pixel(file, frame, x, y):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-v", "error", "-i", str(file), "-vf",
                          f"select='eq(n,{frame})',format=rgb24,crop=1:1:{x}:{y}", "-frames:v", "1",
                          "-f", "rawvideo", "-"], check=True, capture_output=True)
    return list(out.stdout)


def make_media(folder, project):
    image, take = folder / "logo.png", folder / "signal.wav"
    # A solid magenta test swatch and a short PCM timing signal.
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=c=magenta:s=64x32",
                    "-frames:v", "1", "-threads", "1", str(image)], check=True)
    with wave.open(str(take), "wb") as signal:
        signal.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
        signal.writeframes(b"".join(struct.pack("<h", int(2500 * math.sin(2 * math.pi * 520 * index / 48000)))
                                    for index in range(14400)))
    logo = intake(image, folder, "image", "QA", "Original test swatch", 24)["asset"]
    voice = intake(take, folder, "voice", "QA", "Original PCM test signal", 24)["asset"]
    project["assets"].extend([logo, voice])
    project["profiles"] = [{"id": "qa", "name": "QA", "language": "km"}]
    project["scenes"][0]["shots"][0]["voice"] = {"profile": "qa", "asset": voice["id"]}
    project["overlays"] = [{
        "id": "logo", "kind": "image", "value": logo["id"], "start": 0, "end": TOTAL,
        "x": .96, "y": .08, "anchor": "top-right", "scale": .18, "opacity": .5,
        "motion": "static", "hidden": False, "z": 0,
    }, {
        "id": "hidden", "kind": "image", "value": logo["id"], "start": 0, "end": TOTAL,
        "x": .0, "y": .0, "anchor": "top-left", "scale": .18, "opacity": 1,
        "motion": "static", "hidden": True, "z": 1,
    }]


def verify_pixels(with_logo, baseline):
    for frame in (0, 12, TOTAL - 1):
        result = pixel(with_logo, frame, 431, 30)
        source = pixel(baseline, frame, 431, 30)
        expected = [(a + b) // 2 for a, b in zip(source, [255, 0, 255])]
        assert max(abs(a - b) for a, b in zip(result, expected)) < 18, (frame, result, source, expected)
        result = pixel(with_logo, frame, 35, 17)
        source = pixel(baseline, frame, 35, 17)
        assert max(abs(a - b) for a, b in zip(result, source)) < 12, (frame, result, source)


def main():
    with tempfile.TemporaryDirectory(prefix="lotus-pipeline-") as directory:
        folder = Path(directory)
        resumed, clean = folder / "resumed", folder / "clean"
        resumed.mkdir()
        clean.mkdir()
        project = migrate(read_project((ROOT / "examples/market.json").read_text(encoding="utf-8")))
        project["scenes"] = project["scenes"][:1]
        for shot in project["scenes"][0]["shots"]:
            shot["frames"] = 12
        project["scenes"][0]["shots"][1]["design"]["movement"] = "track"
        make_media(folder, project)
        write_json(resumed / "project.json", project)
        process = launch(resumed, folder)
        try:
            deadline = time.monotonic() + 150
            while process.poll() is None and time.monotonic() < deadline:
                if progress(resumed).get("completed", 0) >= TOTAL // 2:
                    (resumed / "cancel").touch()
                    break
                time.sleep(.05)
            process.wait(timeout=20)
        finally:
            if process.poll() is None:
                process.terminate()
                process.wait()
        cancelled = progress(resumed)
        assert cancelled["status"] == "cancelled" and 0 < cancelled["completed"] < TOTAL, cancelled
        (resumed / "cancel").unlink()
        first = resumed / "frames" / "frame-000000.png"
        first_hash = file_hash(first)
        second = resumed / "frames" / "frame-000001.png"
        second.write_bytes(b"truncated")
        assert launch(resumed, folder).wait(timeout=180) == 0, progress(resumed)
        assert file_hash(first) == first_hash
        assert png_valid(second, SIZE)
        assert len(list((resumed / "frames").glob("frame-*.png"))) == TOTAL
        project["overlays"] = []
        write_json(clean / "project.json", project)
        assert launch(clean, folder).wait(timeout=180) == 0, progress(clean)
        final = resumed / "output.mp4"
        baseline = clean / "output.mp4"
        verify_video(final, TOTAL, 24, SIZE, True)
        verify_video(baseline, TOTAL, 24, SIZE, True)
        verify_pixels(final, baseline)
        audio = subprocess.run(["ffmpeg", "-v", "error", "-i", str(final), "-map", "0:a:0", "-f", "s16le", "-"],
                               check=True, capture_output=True).stdout
        assert max(abs(value) for (value,) in struct.iter_unpack("<h", audio)) > 1000
        damaged = folder / "truncated.mp4"
        damaged.write_bytes(final.read_bytes()[:final.stat().st_size // 2])
        try:
            verify_video(damaged, TOTAL, 24, SIZE, True)
        except (ValueError, subprocess.SubprocessError):
            pass
        else:
            raise AssertionError("Truncated MP4 was accepted")
        print(f"Paused at {cancelled['completed']} frames and resumed to {TOTAL}. "
              f"Frames, overlay pixels, hidden layer, audible PCM signal and MP4 rejection passed. "
              f"Stream durations: {[stream['duration'] for stream in probe(final)['streams']]}.")
        if result := os.environ.get("LOTUS_QA_MP4"):
            Path(result).write_bytes(final.read_bytes())


if __name__ == "__main__":
    main()
