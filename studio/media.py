"""Local media intake and sample-accurate voice measurements."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import wave

from .processes import media_tool
from .production import EXTENSIONS, require, label

MAX_MEDIA = 512 * 1024 * 1024
DEMUXERS = {"png": "png_pipe", "gif": "gif", "mp4": "mov", "m4a": "mov", "wav": "wav",
            "mp3": "mp3", "ogg": "ogg", "flac": "flac"}


def local_input(path):
    suffix = Path(path).suffix.lower().lstrip(".")
    return ["-protocol_whitelist", "file,pipe", "-f", DEMUXERS[suffix]]


def probe(path, *, count=False):
    command = [media_tool("ffprobe"), "-v", "error"] + (["-count_frames"] if count else [])
    result = subprocess.run(
        command + local_input(path) + ["-show_streams", "-show_format", "-of", "json", os.fspath(path)],
        capture_output=True, timeout=3600 if count else 30, check=True)
    return json.loads(result.stdout)


def wav_frames(path, fps):
    with wave.open(os.fspath(path), "rb") as audio:
        require(audio.getnchannels() in (1, 2) and 8000 <= audio.getframerate() <= 192000
                and 1 <= audio.getsampwidth() <= 4, "Choose a mono or stereo PCM WAV file.")
        sample_bytes = audio.getnchannels() * audio.getsampwidth()
        samples = 0
        while data := audio.readframes(65536):
            require(len(data) % sample_bytes == 0, "The WAV file contains an incomplete sample.")
            samples += len(data) // sample_bytes
        require(samples == audio.getnframes() and samples > 0, "The WAV file is empty or truncated.")
        return (samples * fps + audio.getframerate() - 1) // audio.getframerate()


def load_obj(path):
    """Read bounded geometry only, with no texture, material or external includes."""
    require(path.stat().st_size <= 5 * 1024 * 1024, "Choose an OBJ model up to 5 MiB.")
    vertices, faces = [], []
    for line in path.read_text(encoding="utf-8").splitlines():
        parts = line.split()
        if not parts or parts[0].startswith("#"):
            continue
        if parts[0] == "v":
            require(len(parts) == 4, "OBJ vertices must have three coordinates.")
            coordinates = [float(part) for part in parts[1:]]
            require(all(-10000 <= value <= 10000 for value in coordinates), "OBJ coordinates are out of range.")
            vertices.append(coordinates)
        elif parts[0] == "f":
            face = [int(part.split("/")[0]) - 1 for part in parts[1:]]
            require(3 <= len(face) <= 16 and min(face) >= 0, "Use positive OBJ face indices and at most 16 vertices per face.")
            faces.append(face)
        require(len(vertices) <= 20000 and len(faces) <= 20000, "The OBJ exceeds 20,000 vertices or faces.")
    require(vertices and faces and max(max(face) for face in faces) < len(vertices), "The OBJ has no usable mesh.")
    return vertices, faces


def intake(source, root, kind, creator, license_name, fps):
    require(isinstance(kind, str) and kind in EXTENSIONS, "Choose a supported asset type.")
    require(label(creator) and label(license_name), "Record the creator and usage license.")
    require(type(fps) is int and fps in (24, 25, 30), "Choose a supported frame rate.")
    source = Path(source)
    suffix = source.suffix.lower().lstrip(".")
    require(suffix in EXTENSIONS[kind], f"Choose a supported {kind} file.")
    require(source.is_file() and 0 < source.stat().st_size <= MAX_MEDIA, "Choose a file up to 512 MiB.")
    directory = Path(root) / "media"
    directory.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256()
    saved = None
    measured = None
    try:
        with tempfile.NamedTemporaryFile(dir=directory, suffix="." + suffix, delete=False) as staged:
            saved = Path(staged.name)
            with source.open("rb") as incoming:
                size = 0
                while chunk := incoming.read(1024 * 1024):
                    size += len(chunk)
                    require(size <= MAX_MEDIA, "Choose a file up to 512 MiB.")
                    digest.update(chunk)
                    staged.write(chunk)
        if kind == "voice":
            measured = wav_frames(saved, fps)
        elif kind == "model":
            load_obj(saved)
        else:
            streams = probe(saved)["streams"]
            expected = "audio" if kind == "music" else "video"
            require(any(stream["codec_type"] == expected for stream in streams), f"The file has no valid {expected} stream.")
        checksum = digest.hexdigest()
        target = directory / f"{checksum}.{suffix}"
        try:
            os.link(saved, target)
        except FileExistsError:
            require(target.is_file() and not target.is_symlink()
                    and file_hash(target) == checksum, "An existing local asset has different contents.")
        return {"asset": {"id": f"{kind}-{checksum[:24]}", "kind": kind, "path": f"media/{target.name}",
                          "creator": creator, "license": license_name, "use": "project", "sha256": checksum},
                "requiredFrames": measured}
    finally:
        if saved:
            saved.unlink(missing_ok=True)


def file_hash(file):
    digest = hashlib.sha256()
    with Path(file).open("rb") as handle:
        while chunk := handle.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()
