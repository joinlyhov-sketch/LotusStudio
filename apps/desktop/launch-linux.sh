#!/bin/sh
set -eu
app_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
if [ "${1:-}" = "--doctor" ]; then
    python="$app_dir/resources/python/bin/python3"
    [ -x "$python" ] || python=python3
    "$python" -c 'import sys; print("Python", sys.version.split()[0]); sys.exit(sys.version_info < (3, 10))'
    ffmpeg="${LOTUS_FFMPEG:-ffmpeg}"
    ffprobe="${LOTUS_FFPROBE:-ffprobe}"
    if command -v "$ffmpeg" >/dev/null && command -v "$ffprobe" >/dev/null; then
        "$ffmpeg" -version | sed -n '1p'
        "$ffmpeg" -hide_banner -filters 2>/dev/null | awk '$2 == "subtitles" || $2 == "drawtext" {print $2}'
        "$ffmpeg" -hide_banner -encoders 2>/dev/null | awk '$2 == "libx264" || $2 == "aac" {print $2}'
    else
        printf '%s\n' "FFmpeg and FFprobe are needed for media and MP4. Use Tool setup in Settings to locate them."
    fi
    if command -v "${LOTUS_BLENDER:-blender}" >/dev/null; then
        "${LOTUS_BLENDER:-blender}" --version | sed -n '1p'
    else
        printf '%s\n' "Blender is unavailable. Story editing and SRT export remain available."
    fi
    if [ -r "$app_dir/resources/workspace/assets/fonts/NotoSansKhmer-Regular.ttf" ]; then
        printf '%s\n' "Noto Sans Khmer is bundled."
    fi
    exit
fi
exec "$app_dir/lotus-studio-bin" "$@"
