"""Compare the same frames and track in a full export and a shot preview using FFmpeg."""
from pathlib import Path
import shutil
import subprocess
import tempfile
import wave

from qa_render import SIZE, pixel
from studio.media import intake
from studio.render import run, write_json
from studio.stories import fixture_story, shot_preview


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *args], check=True, timeout=15)


def compose(folder, name, project, preview=None):
    job = folder / name
    frames = job / "frames"
    frames.mkdir(parents=True)
    count = sum(shot["frames"] for scene in project["scenes"] for shot in scene["shots"])
    for frame in range(count):
        shutil.copyfile(folder / "black.png", frames / f"frame-{frame:06}.png")
    write_json(job / "project.json", project)
    if preview:
        write_json(job / "preview.json", preview)
    assert run(job, folder, "no-blender-needed", "draft"), (job / "status.json").read_text()
    with wave.open(str(job / "audio.wav"), "rb") as audio:
        assert audio.getframerate() == 48000 and audio.getnchannels() == 2
        pcm = audio.readframes(count * 2000)
    return job / "output.mp4", pcm


def check_caption_cuts(folder):
    for fps in (24, 25, 30):
        job = folder / f"cut-{fps}"
        frames = job / "frames"
        frames.mkdir(parents=True)
        script = "\n".join("ក" if i % 2 else "កកកកកកកកកកកក" for i in range(fps))
        project = fixture_story("golden-village", 1, script)
        project["fps"] = fps
        for index, shot in enumerate(project["scenes"][0]["shots"]):
            shot["frames"] = 1
            shutil.copyfile(folder / "black.png", frames / f"frame-{index:06}.png")
        write_json(job / "project.json", project)
        assert run(job, folder, "no-blender-needed", "draft"), (job / "status.json").read_text()
        raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(job / "output.mp4"),
                                       "-pix_fmt", "gray", "-f", "rawvideo", "-"], timeout=15)
        stride = SIZE[0]*SIZE[1]
        assert len(raw) == stride*fps
        levels = [sum(raw[i:i+stride]) for i in range(0, len(raw), stride)]
        assert min(levels[1::2]) > 0 and min(levels[::2]) > 4*max(levels[1::2]), (fps, levels)
    print("Verified one-frame Khmer captions at every frame boundary for 24, 25 and 30 fps.")


def main():
    with tempfile.TemporaryDirectory(prefix="lotus-preview-") as temp:
        folder = Path(temp)
        project = fixture_story("cafe-conversation", 1, "A: សួស្តី!\nB: សួស្តី!\nA: អរគុណ!")
        for shot, length in zip(project["scenes"][0]["shots"], (8, 12, 4)):
            shot["frames"] = length
        ffmpeg("-f", "lavfi", "-i", f"color=black:s={SIZE[0]}x{SIZE[1]}",
               "-frames:v", "1", "-threads", "1", folder / "black.png")
        check_caption_cuts(folder)
        # The switch from red to green happens exactly at the preview cut.
        ffmpeg("-f", "lavfi", "-i", "color=red:s=64x32:r=24:d=1",
               "-vf", "drawbox=color=lime:t=fill:enable='gte(n,6)'", "-c:v", "libx264", folder / "swatch.mp4")
        with wave.open(str(folder / "pulse.wav"), "wb") as signal:
            signal.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
            # A 1 kHz burst survives the AAC low-pass filter. Alternating
            # every sample put the entire timing marker at 24 kHz.
            pulse = (b"\x00\x20" * 24 + b"\x00\xe0" * 24) * 41
            signal.writeframes(bytes(40000) + pulse + bytes(56000 - len(pulse)))
        video = intake(folder / "swatch.mp4", folder, "video", "QA", "Original swatch", 24)["asset"]
        track = intake(folder / "pulse.wav", folder, "music", "QA", "Original test pulse", 24)["asset"]
        project["assets"].extend([video, track])
        project["music"] = {"asset": track["id"], "volume": .75}
        project["overlays"] = [{
            "id": "moving", "kind": "video", "value": video["id"], "start": 2, "end": 17,
            "x": .1, "y": .1, "anchor": "top-left", "scale": .1, "opacity": 1,
            "motion": "sweep", "hidden": False, "z": 0,
        }]
        full, audio = compose(folder, "full", project)
        clip, preview = shot_preview(project, "line-2")
        short, sliced = compose(folder, "shot", clip, preview)
        for local in (0, 4, 8, 9, 11):
            t = min(1, (local + 6) / 14)
            x, y = int((.1 + .25*t) * SIZE[0]) + 24, int((.1 + .18*t) * SIZE[1]) + 12
            for video, frame in ((short, local), (full, 8 + local)):
                red, green, blue = pixel(video, frame, x, y)
                assert red < 20 and blue < 20 and (green > 225 if local < 9 else green < 20), (
                    video, frame, red, green, blue)
        for data, offset in ((audio, 8), (sliced, 0)):
            levels = [max(abs(sample) for sample in memoryview(
                data[i * 8000:(i + 1) * 8000]).cast("h")) for i in range(offset, offset + 12)]
            assert levels[2] > 2000 and levels[0] < 500 and max(levels[5:]) < 500, levels
        print("Verified shot preview matches the full export at the cut, during motion and at the exclusive end. "
              "The PCM timing pulse stays on the same source frame.")


if __name__ == "__main__":
    main()
