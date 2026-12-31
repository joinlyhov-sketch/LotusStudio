# Lotus Studio release handoff

## First video guide in 0.3.0

The guide appears on a fresh profile. Its pointer follows the project, editor, tool setup, and render controls. It waits for the checked tools, tracks the active render by job ID, and shows completion after a successful MP4 save. **Skip guide** hides it, and **First video guide** on Home reopens it.

The 12 Python tests and 6 desktop tests passed. The first-video Electron test passed in both the development build and the Linux x64 package. It exercised skip and replay, locating a missing Blender executable, project editing, rendering, verified playback, cancelling the save dialog, and saving the MP4. The Windows, macOS, and Linux ARM64 packages were checked for the 0.3.0 manifest and guide bundle. Native tests on those targets remain pending. The [quick start](../document.md) and [platform guide](../requirements.md) link to the new packages.

## Home and Settings in 0.2.0

Lotus Studio starts on Home. **New story…**, **Open project…**, and **Open market sample** are separate actions. Going Home and returning to Editor preserves the active draft, edits, and playhead. The centered **Settings** panel is available from both pages. It keeps tool setup, default timeline zoom, subtitle preview size, and default render quality together. Preferences are saved in the local app profile.

All 12 Python tests and 5 desktop tests passed, including a failed sample load that preserved an unsaved draft. Native Linux QA verified Home, sample opening, centered Settings, preference persistence after reload, navigation with unsaved edits, and preview and export workflows at 1280×720 and 760×720. The source run exercised a Blender render and the Linux x64 package exercised the missing-Blender fallback. All six archives contain the 0.2.0 manifest and sample artwork. Native Windows, macOS, and Linux ARM64 launches remain untested. The [quick start](../document.md) and [platform guide](../requirements.md) point to the updated packages.

## Portable desktop builds

The [requirements and moving-projects guide](../requirements.md) gives the point-and-click launch steps and lists the Windows, Linux, and macOS downloads. The packages include architecture-matched Electron, Python 3.13.18 and Noto Sans Khmer. **Setup** detects Python, Blender, FFmpeg and FFprobe. Users can locate installed executables with the file picker. Tool paths are stored with the local app settings. Python uses portable job leases and local process cancellation on Windows and POSIX.

| Package | Verification |
| --- | --- |
| [Windows x64](../build/releases/windows-y3Vqyq/LotusStudio-windows-x64.zip) and [Windows ARM64](../build/releases/windows-QSFExD/LotusStudio-windows-arm64.zip) | Validated every ZIP member and the PE architecture of Electron and bundled Python. The Windows Setup discovery, selected paths containing spaces and settings persistence passed in a unit test. A native Windows launch remains to be verified. |
| [Linux x64](../build/releases/linux-VciaXe/LotusStudio-linux-x64.tar.gz) | Passed on TUXEDO OS. A fresh packaged profile loaded the bundled font and Python, verified Setup, opened and saved projects, imported media, rendered and played MP4, and showed the fallback when Blender was absent. |
| [Linux ARM64](../build/releases/linux-JfQYKi/LotusStudio-linux-arm64.tar.gz) | Verified the runtime, bundled Python and archive structure. Native ARM64 Linux testing remains to be done. |
| [macOS Intel](../build/releases/macos-dsoF3i/LotusStudio-macos-x64.zip) and [macOS Apple Silicon](../build/releases/macos-jdQz2Y/LotusStudio-macos-arm64.zip) | Validated both ZIPs, app bundle structure and executable architectures. The bundles report minimum macOS 13.0. Native launch, signing and notarization remain to be done. |

The current regression suite passed 12 Python tests and 5 desktop tests, including an exclusive worker lease failure path and Windows tool discovery. The Linux x64 QA copy uses the host's existing Chromium sandbox helper. The portable archive includes the original Electron helper for installation under the target host's policy.

## Initial Linux release

M1 through M8 are implemented in the Linux desktop build. Electron and the React editor live in `apps/desktop/`. Python validation, media intake, composition and job orchestration live in `studio/`. The fixed Blender worker lives in `workers/blender/`. Version 1 projects can be opened and edited directly. Enabling production creates an editable v2 draft. Save As can keep a separate copy with its media beside it.

## Verified on TUXEDO OS 24.04.5 LTS

The release was built with Node.js 26.13.0, npm 11.20.0 and Electron 45.8.3. QA used Python 3.12.3, Blender 4.5.3 LTS, FFmpeg and FFprobe 6.1.1, and Noto Sans Khmer.

| Milestone | Result |
| --- | --- |
| M1 timeline | Passed. Arrival at 72 frames moves Stall to 3 seconds and the total to 7 seconds. Undo restores 6 seconds. Redo, Save As, reopen and SRT preserve the edit. Sandboxed Electron showed the transport and timeline at 1280×720 and the collapsible inspector at 760×720. |
| M2 stories | Passed. The offline Lost Basket template was imported, reviewed and applied at 9 seconds. Invalid JSON, unsupported versions and duplicate IDs were rejected. The local adapter cancellation and retry were tested with a controlled pending request. |
| M3 production data | Passed. Migration is idempotent and preserves v1 input. Shared cast resolves the same clothing in both scenes. A missing referenced model or file blocks rendering. A v2 project and its content-addressed OBJ reopened in a fresh profile. |
| M4 Blender drafts | Passed. A two-view 24-frame draft produced readable PNGs and a verified H.264 MP4. Inspected the first, middle and last frames with Khmer captions. |
| M5 voice | Passed. Native Electron imported a 2.5-second WAV, offered 60 frames at 24 fps, and left timing at 48 frames until approval. The following shot shifted by 12 frames. The MP4 audio mix is available as PCM WAV. |
| M6 overlays | Passed. The package showed the imported 50% PNG logo in the preview and sought animated GIF and video layers with the playhead. FFmpeg output matched the expected PNG blend at frames 0, 12 and 23, kept a hidden layer invisible and retained audible test audio. |
| M7 render queue | Passed. Paused at 12 frames, corrupted a checkpoint and resumed to 24 readable frames. A clean run had the same frame count. H.264 and AAC both measured 1.000 seconds. A truncated MP4 was rejected. The extracted app played and saved a verified MP4. A separate final-preset smoke produced verified 1920×1080 H.264. |
| M8 package | Passed on an extracted x64 archive with fresh Electron profiles. Native GTK Open, Cancel and Save As were exercised in an isolated X display. Khmer filenames were exercised through the native app with test-supplied selections. The packaged app exported with Blender installed and reported the missing-Blender fallback in a separate run. A separate OS login was not created. |

## Reproduce

- `python3 -m unittest discover -s tests` passed 11 tests.
- `python3 -m studio examples/market.json` and `python3 -m studio examples/market.json --preview` both passed with 144 frames over six seconds.
- `npm --prefix apps/desktop run build` and `npm --prefix apps/desktop test` passed. The desktop run has four checks.
- `LOTUS_BLENDER=/path/to/blender python3 tests/qa_render.py` runs the real Blender, FFmpeg and FFprobe checks against a disposable job. The test signal and PNG swatch are generated fixtures.
- `npm --prefix apps/desktop run test:native` runs the sandboxed desktop checks. Set `LOTUS_QA_RENDER=1` for verified playback, `LOTUS_QA_EXTENDED_MEDIA=1` for animated overlays, and `LOTUS_QA_MISSING_BLENDER=1` with a missing `LOTUS_BLENDER` path for the fallback. The optional `LOTUS_REAL_DIALOGS` setting takes an xdotool executable on an isolated X display.
- `npm --prefix apps/desktop run package:linux` created `build/releases/linux-WIV3xJ/LotusStudio-linux-x64.tar.gz`. The archive SHA-256 is `0c79520e8f93487bf62bbad155ca3085fda5a30cf68f92a0aa45cf8f7a0bb4bb`.

## Setup and scope

This TUXEDO host restricts unprivileged user namespaces. The extracted QA copy uses the existing root-owned Chromium sandbox helper. The release archive includes Electron's original helper for installation under the destination's sandbox policy. No system security settings were changed. The app and workers run as the local user.

The story template adapter runs offline. No hosted story generation or Khmer TTS provider is configured. WAV intake supports local narration and voice profiles. Media rights are recorded at import, and release packaging does not publish anything.

The source repository was initialized on `main` with the dependency lockfile. Generated packages, local projects, media and credentials are excluded. See the README for connecting an empty GitHub repository and pushing the source.
