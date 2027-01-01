# Lotus Studio on Linux

Extract the archive into a folder you own and open the `lotus-studio` launcher. The package includes Electron, Python, the Khmer font, and seven sample stories. Blender 4.5 LTS or later, FFmpeg with libass, drawtext and libx264, and FFprobe are needed for MP4 production. Open **Settings**, then **Tool setup**, to check the tools and locate installed copies. On TUXEDO OS, the `ffmpeg` package typically provides both FFmpeg and FFprobe.

Story editing and SRT export are available offline. For a terminal check of tools on PATH, run `./LotusStudio/lotus-studio --doctor`.

Electron keeps its renderer sandbox enabled. On Linux hosts that restrict unprivileged user namespaces, ask your administrator to configure the included `chrome-sandbox` in a root-owned install directory. Electron expects the helper to be owned by root and have mode 4755 for its setuid sandbox. Follow your system’s Chromium sandbox policy when installing the package. [Electron security guidance](https://www.electronjs.org/docs/latest/tutorial/security)

Projects and their `media` folders can be moved together. The app keeps its media cache, draft jobs and verified renders in its user-data directory. Save MP4 copies a verified result to a new filename. Preserve the original JSON when first enabling production in a version 1 project.

The optional story generator prepares built-in stories offline. Add Khmer narration by importing a PCM WAV. See the [platform requirements](../requirements.md) when moving a project to another PC.
