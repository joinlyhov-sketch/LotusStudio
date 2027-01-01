"""Compose verified frame sequences with captions, overlays and local audio."""
from pathlib import Path
import shutil

from .processes import media_tool
from .project import ProjectError, srt
from .media import local_input, wav_frames


def motion_coordinates(layer, frame):
    t = f"clip(({frame}-{layer['start']})/{max(1, layer['end'] - layer['start'] - 1)},0,1)"
    x, y = str(layer["x"]), str(layer["y"])
    if layer["motion"] == "sweep":
        x, y = f"{x}+.25*{t}", f"{y}+.18*{t}"
    elif layer["motion"] == "orbit":
        x, y = f"{x}+.12*(cos(2*PI*{t})-1)", f"{y}+.12*sin(2*PI*{t})"
    elif layer["motion"] == "wave":
        x, y = f"{x}+.25*{t}", f"{y}+.08*sin(2*PI*{t})"
    return x, y


def position(layer, frame, width, height, element_width, element_height):
    x, y = motion_coordinates(layer, frame)
    anchor = layer["anchor"]
    horizontal = "1" if anchor.endswith("right") else ".5" if anchor == "center" else "0"
    vertical = "1" if anchor.startswith("bottom") else ".5" if anchor == "center" else "0"
    return f"({x})*{width}-{horizontal}*{element_width}", f"({y})*{height}-{vertical}*{element_height}"


def font_file(job):
    path = Path(__file__).resolve().parent.parent / "assets" / "fonts" / "NotoSansKhmer-Regular.ttf"
    if not path.is_file():
        raise ProjectError("The bundled Noto Sans Khmer font is missing. Restore the app files.")
    fonts = job / "fonts"
    fonts.mkdir(exist_ok=True)
    shutil.copyfile(path, fonts / "khmer.ttf")


def command(project, timing, assets, job, size, preset, preview=None):
    width, height = size
    fps = project["fps"]
    samples_per_frame = 48000 // fps
    total = timing["frames"]
    offset = preview["start"] if preview else 0
    duration = total / fps
    font_file(job)
    job.joinpath("captions.srt").write_text(
        srt(((r["start"], r["end"], r["text"]) for r in timing["shots"]), fps), encoding="utf-8")
    args = [media_tool("ffmpeg"), "-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-filter_complex_threads", "2",
            "-framerate", str(fps), "-start_number", "0", "-i", "frames/frame-%06d.png"]
    filters = ["[0:v]format=rgba[base]"]
    index = 1
    previous = "base"
    layers = sorted(project["overlays"], key=lambda row: row["z"])
    for order, layer in enumerate(layers):
        if layer["hidden"] or layer["opacity"] == 0:
            continue
        tag = f"v{order}"
        first, last = layer["start"], layer["end"] - 1
        # Visibility is local to the clip. Motion and media stay on the
        # original timeline, including layers already active at the cut.
        source = layer
        if preview:
            start, end = preview["ranges"][layer["id"]]
            source = {**layer, "start": start, "end": end}
        clock = f"n+{offset}" if offset else "n"
        if layer["kind"] == "text":
            name = f"text-{order}.txt"
            job.joinpath(name).write_text(layer["value"], encoding="utf-8")
            x, y = position(source, clock, width, height, "tw", "th")
            font_size = max(8, round(height * layer["scale"] * .25))
            filters.append(
                f"[{previous}]drawtext=fontfile=fonts/khmer.ttf:textfile={name}:expansion=none:"
                f"fontsize={font_size}:fontcolor=white@{layer['opacity']}:"
                f"x='{x}':y='{y}':enable='between(n,{first},{last})'[{tag}]")
        else:
            if layer["kind"] == "image":
                args += ["-loop", "1", "-framerate", str(fps)]
            else:
                args += ["-stream_loop", "-1"]
            file = assets[layer["value"]]
            args += local_input(file) + ["-i", file]
            # Framesync can delay a secondary input. Use the output timestamp
            # for both movement and the exclusive cut, independent of buffering.
            tick = f"round(t*{fps})"
            x, y = position(source, f"{tick}+{offset}", width, height, "w", "h")
            overlay_width = max(2, round(width * layer["scale"]))
            elapsed = max(0, offset - source["start"])
            trim = f"trim=start_frame={elapsed}," if elapsed and layer["kind"] != "image" else ""
            filters.append(f"[{index}:v]fps={fps},{trim}scale={overlay_width}:-1,format=rgba,"
                           f"colorchannelmixer=aa={layer['opacity']},setpts=PTS-STARTPTS+{first}[overlay{order}]")
            filters.append(f"[{previous}][overlay{order}]overlay=x='{x}':y='{y}':format=rgb:"
                           f"enable='between({tick},{first},{last})'[{tag}]")
            index += 1
        previous = tag
    cartoon = any(member["model"] == "cartoon" for member in project["cast"])
    style = "FontSize=26,MarginV=14" if cartoon and width > height else "FontSize=19,MarginV=28"
    subtitles = f"subtitles=captions.srt:fontsdir=fonts:force_style='FontName=Noto Sans Khmer,Alignment=2,{style}'"
    padding = ",pad=720:1280:0:(oh-ih)/2:black" if preset == "portrait-letterbox" else ""
    # libass sees integer milliseconds. Sample inside each frame so rounding
    # 50/30 s to 1667 ms cannot hold the previous line for a frame at a cut.
    # Restore the exact frame timestamp before encoding. Exported SRT is unchanged.
    filters.append(f"[{previous}]settb=1/{2*fps},setpts=PTS+1,{subtitles},"
                   f"setpts=PTS-1,settb=1/{fps}{padding},format=yuv420p[video]")
    tracks = []
    shots_by_id = {shot["id"]: shot for scene in project["scenes"] for shot in scene["shots"]}
    for row in timing["shots"]:
        voice = shots_by_id[row["id"]]["voice"]
        if voice is None:
            continue
        file = assets[voice["asset"]]
        length = row["end"] - row["start"]
        if wav_frames(job / file, fps) > length:
            raise ProjectError(f"Retime the voice for {row['id']} before rendering.")
        args += local_input(file) + ["-i", file]
        name = "voice" + str(index)
        filters.append(f"[{index}:a]aresample=48000,aformat=channel_layouts=stereo,"
                       f"atrim=end_sample={length * samples_per_frame},adelay={row['start'] * samples_per_frame}S:all=1[{name}]")
        tracks.append(name)
        index += 1
    music = project["music"]
    if music:
        file = assets[music["asset"]]
        args += ["-stream_loop", "-1"] + local_input(file) + ["-i", file]
        filters.append(f"[{index}:a]aresample=48000,aformat=channel_layouts=stereo,"
                       f"atrim=start_sample={offset * samples_per_frame}:end_sample={(offset + total) * samples_per_frame},"
                       f"asetpts=PTS-STARTPTS,volume={music['volume']}[music]")
        tracks.append("music")
    args += ["-filter_complex", ";".join(
        filters + (["".join(f"[{name}]" for name in tracks) +
                    f"amix=inputs={len(tracks)}:normalize=0,apad=whole_len={total * samples_per_frame},"
                    f"alimiter=limit=0.95:level=0:latency=1,atrim=end_sample={total * samples_per_frame}[audio]"] if tracks else [])
    ), "-map", "[video]"]
    if tracks:
        args += ["-map", "[audio]", "-c:a", "aac", "-b:a", "160k"]
    args += ["-c:v", "libx264", "-threads", "4", "-preset", "fast" if preset == "draft" else "medium",
             "-crf", "21" if preset == "draft" else "18", "-t", f"{duration:.9f}",
             "-movflags", "+faststart", "-progress", "pipe:1", "-nostats", "staged.mp4"]
    return args, bool(tracks)
