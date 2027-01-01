# Run Lotus Studio

Choose a package for the operating system and processor on the computer you will use. A Windows PC needs the Windows ZIP. Keep the files in the extracted folder together. The table links to packages generated in this workspace. From a fresh source clone, build the package with the commands below or download one from a release if available.

| Computer | Package | Open after extracting |
| --- | --- | --- |
| Windows 11 on Intel or AMD | [Windows x64 ZIP](build/releases/windows-GTHBc9/LotusStudio-windows-x64.zip) | Double-click `Lotus Studio.exe` |
| Windows 11 on ARM | [Windows ARM64 ZIP](build/releases/windows-7nODTi/LotusStudio-windows-arm64.zip) | Double-click `Lotus Studio.exe` |
| Linux on Intel or AMD | [Linux x64 archive](build/releases/linux-mezKpv/LotusStudio-linux-x64.tar.gz) | Open the executable `lotus-studio` launcher |
| Linux on ARM | [Linux ARM64 archive](build/releases/linux-TnUSMx/LotusStudio-linux-arm64.tar.gz) | Open the executable `lotus-studio` launcher |
| macOS 13 or later on Apple Silicon | [macOS ARM64 evaluation ZIP](build/releases/macos-SqkMY1/LotusStudio-macos-arm64.zip) | Open `Lotus Studio.app` after signing and verification |
| macOS 13 or later on Intel | [macOS Intel evaluation ZIP](build/releases/macos-NDo5Oz/LotusStudio-macos-x64.zip) | Open `Lotus Studio.app` after signing and verification |

On Windows, right-click the downloaded ZIP and choose **Extract All**. Open the extracted **LotusStudio** folder and double-click **Lotus Studio.exe**. You can pin or create a shortcut to that executable. Windows builds need a real Windows smoke test before broad distribution. The local packages have no Lotus Studio publisher signature or Apple notarization. [Electron signing and notarization guide](https://www.electronjs.org/docs/latest/tutorial/code-signing)

On Linux, use your archive manager to extract the archive. Open the **LotusStudio** folder and run **lotus-studio**. If your file manager displays scripts as text, use its **Run as Program** action when available. Some Linux installs need administrator help configuring the Chromium sandbox. [Linux setup guide](docs/LINUX.md)

## What you need

For actor pictures, story and video skills and Golden village, use Lotus Studio 0.6.0 or newer. The local face model is bundled in the desktop app. See [the cartoon guide](docs/CARTOON_VIDEO.md) for examples in Khmer and English.

- The packages include Electron, Python, and the Khmer font. You can open and edit project files, preview captions, prepare offline story samples, and export SRT from a fresh package.
- For MP4 production, install Blender 4.5 LTS or later and a full FFmpeg build with FFprobe, H.264 through libx264, AAC, subtitles, and drawtext.
- Open **Settings**, then **Tool setup**, in Lotus Studio. If an app is unavailable, choose **Official download**, install or extract it, and choose **Check again**. If it still shows as unavailable, choose **Locate…** and pick the executable. On Windows these are usually `blender.exe`, `ffmpeg.exe`, and `ffprobe.exe`. When both FFmpeg tools are in the same folder, locating FFmpeg also checks for FFprobe there.
- Rendering 3D footage uses more time, memory, and disk space than subtitle editing. Start with the **Draft** preset on a new computer.

[Blender downloads](https://www.blender.org/download/) · [FFmpeg downloads](https://ffmpeg.org/download.html) · [Noto Sans Khmer and license](https://github.com/notofonts/khmer/releases/tag/NotoSansKhmer-v2.004)

## Move a story to another computer

1. Use **Save As…** and save the project into its own folder.
2. Copy the project JSON and its sibling `media` folder together. The `media` folder is present when the project uses imported assets. On the other PC, extract or install the package for that operating system, then use **Open…** on the copied JSON.
3. Copy any SRT, WAV, and MP4 exports you want to keep. Render jobs and their partial frames are stored on the computer that started them.

## Build from source

These commands are for maintaining or packaging the app. Use Node.js 22.12 or newer, npm, and Python 3.10 or newer on the build computer. Run `npm ci` in `apps/desktop` once, then choose a target. The build downloads pinned Electron and portable Python archives. Packaging uses `tar`, and ZIP packaging on Linux and macOS uses `zip`.

```bash
cd apps/desktop
npm ci
npm run package:desktop -- win32 x64
npm run package:desktop -- win32 arm64
npm run package:desktop -- linux x64
npm run package:desktop -- darwin arm64
```

Archives go to `build/releases/`. For broad macOS distribution, build and verify on a Mac and sign and notarize the app. See [QA status](docs/STATUS.md) for the platforms exercised so far. [Portable Python runtime source](https://github.com/astral-sh/python-build-standalone/releases/tag/20261215)
