# Architecture and contracts

## Existing v1

The sample JSON is the editable source of truth. Exact keys are enforced by `studio/project.py`. Root fields are version (integer 1), title (nonblank), fps (24, 25 or 30) and scenes (nonempty list). Each scene owns id and nonempty shots. Each shot owns id, frames, camera and text. IDs match [a-z][a-z0-9_-]{0,63} and are globally unique. Camera is wide, medium or close. Each shot lasts 1 frame through 120 seconds. Limit a project to one hour. Text is one plain line of 1–160 characters without control codes U+0000–001F, braces, angle brackets or backslashes. Use shorter captions for readability.

For shot i, start equals the sum of preceding frame counts. End equals start plus frames. At frame 48 the sample switches to stall. Round absolute boundaries once to milliseconds for SRT. Store edits in frames. Never accumulate rounded milliseconds.

## M1 desktop bridge

Electron main owns file dialogs and calls `python3 -E -s -m studio.bridge` with one UTF-8 JSON request per process. The `open` operation parses project text and returns the project and timing. The `validate` operation takes a project and returns `frames` plus `shots` with IDs and absolute frame ranges. The `save` and `srt` operations return serialized project and subtitle text. Errors include a code and an actionable message. Edit validation also returns the shot ID and field when available. Requests are limited to 8 MiB, project files to 4 MiB, and each Python invocation to five seconds.

The isolated preload exposes named editor, local asset, and render operations. The sandboxed renderer has a restrictive content security policy and loads built assets, local previews, and verified renders from an allowlisted local protocol. It keeps its saved snapshot separate from the draft and uses the last validated absolute frame ranges for preview. Main writes to a sibling temporary file, verifies the staged project in Python, then atomically puts it at the selected destination. Exports require a new filename. [Electron security guidance](https://www.electronjs.org/docs/latest/tutorial/security)

Home opens without reading a project. Choosing the market sample or a saved file opens the Editor after validation. Home and Editor share the in-memory draft and edit history. Settings stores view and render defaults in the local app profile. The Tool setup section uses the existing desktop operations for executable detection and selection.

The first-video guide reads the same tool checks and render events as the main interface. It follows the job ID returned when a render starts, advances on verification and completes on a successful MP4 save. Its dismissal is stored in the local app profile. The pointer only highlights controls. Users choose when to open, render and save.

## v2 production data

Python validates both formats. The `migrate` operation validates v1 before returning a v2 draft. Repeating migration leaves v2 data equivalent. The v2 root adds `assets`, `cast`, `profiles`, `overlays`, and `music`. Shots add `design` and `voice`. Cast members share model references and clothing. The original Blender worker supplies built-in person and animal geometry and the market and courtyard sets. File assets use content-addressed relative paths, a SHA-256 digest, and creator and usage-rights records. Save As copies available assets to the project's sibling media folder. Render preparation checks every referenced asset digest again.

## Local production pipeline

A render job owns its project snapshot, input asset copies, frame files, status and output. Progress counts readable PNG checkpoints. Pausing retains valid frames and stops the local process group. Resume checks the snapshot, asset and worker hashes and rebuilds damaged frames. The compositor uses absolute frame bounds and 48 kHz audio offsets. FFprobe checks stream type, duration, dimensions and frame count. FFmpeg decodes the staged MP4 before the verified result becomes available for playback or copy.
