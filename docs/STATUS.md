# Lotus Studio release handoff

## 2027-01-01 · More video skills

Added eight built-in video skills for night market comedy, a café phone reveal, village walking, boat close-ups, a fruit stall, a lake reveal, a wide village view and steady market conversation. Each has a short description in the story picker. They use the existing local direction vocabulary and can be combined with story skills. Conflicting extra directions are rejected during story preparation. The original five skills remain available. Verified the new presets against Python story validation and the desktop skill workflow. Existing projects and saved custom prefixes are unchanged.

## 2027-01-01 · First video prompt kit

The [five test stories](../prompts/TEST_VIDEOS.md) work in 0.6.0 without installing additional tools. The local [first video kit](../build/lotus-first-video.zip) includes an offline HTML guide, text prompts, the original illustrated actor fixture, five editable projects and the six-second **Two moons** draft. These generated files live under `build/` and are separate from the app distribution.

Entered all five examples in the sandboxed Linux x64 package and checked the reviewed titles, shots, locations and durations. Rendered and saved the first example, verified 180 frames of 480×270 H.264 at 30 fps and inspected a frame from each shot. The other four projects passed story preparation only. No speech was supplied. The optional writing-model prompt was not sent to a provider. Chrome checks covered five example selectors, embedded JSON files, copied dialogue values using a test clipboard, and a narrow viewport. ZIP integrity passed. `python3 -m unittest discover -s tests` passed 29 tests including rejection of a literal topic placeholder in the dialogue field.

## 0.6.0 · Actor pictures and reusable skills

Start with the [local launcher](../build/releases/linux-mezKpv/LotusStudio/lotus-studio), [quick start](../document.md) and [actor guide](CARTOON_VIDEO.md). The [reference review](REFERENCE_REBUILD.md) covers the 6-minute screen recording with timestamps. It was inspected locally. No private recording, script, voice or actor picture was sent to a provider.

**New story** offers three Khmer story openings, five video skills, saved editable prefixes, a story object and title, a scene plan and optional reuse of the current A and B cartoon actors. Python assigns camera cuts, reactions and three-location journeys while preserving the line timings. Golden village is an original procedural Blender set. Story writing uses templates. The optional combined prompt is available to copy manually.

**Production → Cast** uses a bundled TensorFlow.js CPU worker with [BlazeFace](../assets/models/blazeface/NOTICE.md). It detects landmarks locally. Colour sampling and simple proportion estimates produce adjustable parameters for the existing Blender cartoon rig. The profile and credits persist in v2 JSON. The photo and raw landmarks are omitted. The desktop lockfile includes the detector and CPU runtime. Existing source checkouts need `npm ci` in `apps/desktop`. Portable builds require no separate model installation.

### Verification

- `python3 -m unittest discover -s tests` passed 27 tests, including invalid portrait fields, unsupported model combinations, conflicting settings and insufficient dialogue for a journey.
- `PYTHONPATH=. python3 tests/qa_preview.py` passed overlay, audio and caption checks. Inspection found a one-frame caption delay at the cut at frame 50. The compositor now samples subtitles at the midpoint of each frame and restores the original timestamps before encoding. Tested alternating one-frame Khmer captions at 24, 25 and 30 fps. SRT export is unchanged.
- `npm --prefix apps/desktop run build` and `npm --prefix apps/desktop test` passed with six desktop checks. The Linux x64 launcher reported Python 3.13.18, Blender 5.3.1, FFmpeg 6.1.1, the required filters, encoders and Khmer font.
- In the packaged Linux x64 app, `test:skills` exercised a saved prefix, three locations, failure on a picture without a face, successful detection on the original illustrated test portrait, actor reuse, project saving and reopening and verified shot playback. `test:night`, `test:guide` and `test:native` covered Khmer directions, missing Blender recovery, saving a verified MP4, media and two window sizes. Use the packaged test setup below with the 0.6.0 executable.
- The [six-second HD demo](../build/village-journey-06wci5g0/output.mp4) uses [this editable project](../build/skills-verified.json). The initial render resumed after interruption with 108 valid frames. The corrected encode used the completed 180 Blender frames. Verified H.264, 1280×720, 30 fps and six seconds. Checked both sides of the scene boundaries at frames 49–50 and 107–108. The example is silent.

- Built and inspected all six [desktop archives](../requirements.md) for Linux, Windows and macOS on x64 and ARM64. Confirmed the detector worker, licence, current compositor, story code and sample assets in each archive. Only the extracted local Linux x64 app uses this host's existing root-owned Chrome sandbox helper. Both Linux archives retain their standard Electron helper.

### Limits

No personal photo was supplied. The detector was exercised with an original illustrated portrait. Check samples and adjust the swatches when lighting affects colours. This workflow creates a stylized character. Exact likeness reconstruction, generated speech, highlighted words, crowd choreography and the full reference overlay gallery remain outside this release. Use recorded PCM WAV for speech. Native testing was limited to Linux x64 on this account. Other platforms require native tests and release signing where applicable.

## 0.5.0 · Directed night scenes

Start with [the quick start](../document.md) or [the cartoon guide](CARTOON_VIDEO.md). The [Linux x64 build](../build/releases/linux-9OJAun/LotusStudio/) is ready to open on this PC. See [the platform guide](../requirements.md) for the six workspace archives. Earlier entries below describe historical builds.

The new 30 fps Lantern lake and Neon market stories support local English and Khmer direction keywords. The editor shows matched directions and captions before applying. Per-character acting, framing, props, shot previews and both HD formats are available in Production. Story guidance now sits below the form to keep the prompt field visible. Python validates the v2 directions and computes frame boundaries. FFmpeg overlay timing now uses the source timestamp rounded to the frame grid. Resume checks include the night artwork.

The [lake demo](../build/lantern-lake-nr04gdy9/output.mp4) is 1280×720 and the [market demo](../build/neon-market-lrpx86y2/output.mp4) is 720×1280. Both passed H.264 verification at 270 frames over 9 seconds. Inspected frames 0, 135 and 269 of each. Both are silent. The original Blender models and generated backgrounds are credited in the cartoon guide. The Facebook references exposed public previews and descriptions only. See [reference observations](REFERENCE_REBUILD.md) for limits.

### Checks on TUXEDO OS 24.04.5 LTS x64

- `python3 -m unittest discover -s tests` passed 24 tests. Rejected conflicting and unknown directions, unsupported fields and changed preview timing.
- `PYTHONPATH=. python3 tests/qa_preview.py` passed the comparison of full and isolated overlay motion, exclusive ends and audio timing.
- `npm --prefix apps/desktop run build` and `npm --prefix apps/desktop test` passed with six desktop checks. `npm --prefix apps/desktop run package:linux` built the local release. The launcher's `--doctor` checked Python 3.13.18, Blender 5.3.1, FFmpeg 6.1.1, drawtext, subtitles, libx264, AAC and the Khmer font. Tool setup also found FFprobe.
- For the packaged checks set `LOTUS_PACKAGED=1` and `LOTUS_ELECTRON` to the absolute path of the extracted `lotus-studio-bin`. Run from the repository root with `npm --prefix apps/desktop run` followed by the test name.
- `test:night` passed the visual asset load, conflicting prompt error, Khmer prompt, project save and reopen with a Khmer filename containing a space, and 15-frame portrait shot playback.
- `test:guide` passed for both built-in and custom dialogue through verified playback and MP4 save. The second run used `LOTUS_GUIDE_CUSTOM_SCRIPT=1` and `LOTUS_GUIDE_BLENDER=/usr/local/bin/blender`. The test excludes that directory from its own search path to simulate missing Blender before selecting the installed executable.
- `test:native` with `LOTUS_QA_RENDER=1` and `LOTUS_QA_EXTENDED_MEDIA=1` passed editing, media and verified render checks at 1280×720 and 760×720. Tests used fresh app profiles and automated file picker selections on the existing Linux account. Only the extracted Linux x64 copy uses the existing root-owned Chrome sandbox helper. No system sandbox settings changed.
- Built x64 and ARM64 archives for Linux, Windows and macOS. Checked archive contents, version and matching artwork, scene files, guide, worker, story parser and editor bundle. The Linux archives retain the original Electron helper.

### Remaining work

Native Windows, macOS and Linux ARM64 tests, a separate clean Linux login, signing and notarization remain pending. Prompt matching uses a fixed vocabulary. Arbitrary scene generation, speech synthesis and phoneme lip sync remain outside this build. Import authorized PCM WAV recordings for voice. No provider receives project data.

## Cartoon conversation extension

Added an original two-character cartoon template and editable dialogue input, optional validated speaker/expression directions, animated mouths/eyes/limbs, camera push movement, street dressing, portrait presets and centered landscape-in-portrait export. Imported WAV energy drives mouth opening per absolute frame. The app still uses local templates and imported recorded voice; arbitrary AI prompt-to-video, generated Khmer speech and phoneme lip sync are not implemented. See [the cartoon guide](CARTOON_VIDEO.md).

Blender 5.3.1 is now installed at `/usr/local/bin/blender`. The first real 24-frame portrait draft passed H.264/frame-count/duration verification. The Python suite passes 14 tests, including rejected missing speakers/invalid expressions and voice silence/end behavior. Six desktop tests and the TypeScript build pass. Sandboxed native QA passed from Home through template preparation, review, editing, rendering, verification and successful MP4 saving. A separate native check passed custom Khmer script creation and rejected invalid caption text. The source and local extracted Linux build use the existing root-owned Chrome sandbox helper; no system sandbox setting was changed. The distributable archive retains Electron’s original helper.


## Story creation guide and local setup (2026-12-31)

The first-run guide now leads through **New story…**, **Prepare offline sample**, the review, and **Apply reviewed story** before the editor and render steps. Closing Story workspace returns the guide to the Home choice. The quick start describes the same path and explains that the editable prompt is for a separate model. The pointer still supports opening the market sample or a saved project. The updated Linux x64 archive is [here](../build/releases/linux-Z3BUzY/LotusStudio-linux-x64.tar.gz).

On this PC, Python 3 and FFmpeg/FFprobe are available; FFmpeg reports libx264 and AAC encoders. Blender is not installed. The official Blender 4.5.6 user archive download was attempted, but the available mirror delivered about 150 KB/s, so installation and a real MP4 render remain pending. The system package requires an administrator password and is Blender 4.0.2, below the app's required 4.5. Native Electron guide QA is also blocked because this host's Electron sandbox helper is not configured as root-owned mode 4755. No sandbox setting was changed. The Python and desktop unit suites and TypeScript build pass; the native story guide run did not launch for that sandbox reason.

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

Linux 0.4.0 package: `build/releases/linux-hFfWkK/LotusStudio-linux-x64.tar.gz`. The local extracted launcher is linked in document.md. Windows, macOS and ARM packages have not been rebuilt for these cartoon features.

The 96-frame, four-second centered-scene render passed H.264/yuv420p, 720×1280 dimensions, frame-count, duration and full decode verification: `build/cartoon-demo-5qqkk7lb/output.mp4`. It is silent because no WAV was supplied. A separately rendered portrait frame was visually inspected after reframing. The final extracted Linux package passed custom-script creation and invalid-script rejection in sandboxed Electron.
