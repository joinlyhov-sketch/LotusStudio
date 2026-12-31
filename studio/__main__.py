"""Lotus Studio v1 timing and subtitle proof."""
import argparse
import subprocess
import tempfile
from pathlib import Path


from .composite import font_file
from .processes import media_tool
from .project import read_project, srt, timeline


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("project", type=Path)
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    data = read_project(args.project.read_text(encoding="utf-8"))
    rows = timeline(data)
    fps = data["fps"]
    frames = rows[-1][1]
    Path("build").mkdir(exist_ok=True)
    out = Path(tempfile.mkdtemp(dir="build", prefix="draft-"))
    (out / "captions.srt").write_text(srt(rows, fps), encoding="utf-8")
    print(f"{len(rows)} shots, {frames} frames, {frames/fps:.3f}s in {out}")
    if args.preview:
        font_file(out)
        subprocess.run([media_tool("ffmpeg"), "-nostdin", "-v", "error", "-f", "lavfi", "-i",
                        f"color=c=0x142235:s=960x540:r={fps}", "-frames:v", str(frames),
                        "-vf", "subtitles=captions.srt:fontsdir=fonts:force_style='FontName=Noto Sans Khmer,FontSize=19,Alignment=2'",
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "preview.mp4"],
                       cwd=out, check=True)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error))
