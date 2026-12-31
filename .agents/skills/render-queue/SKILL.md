---
name: render-queue
description: "Use for Lotus Studio M7 — Final export. Add draft and final presets, job progress, cancel, resume and local MP4 playback."
---
# Final export

Read AGENTS.md, docs/ARCHITECTURE.md and the latest handoff. Run the current regression suite first.

## Implementation

Snapshot inputs.

Compose 1920×1080 H.264 yuv420p with AAC when audio exists.

Use a staging path and parse FFmpeg progress.

Validate cached frames before resume.

Surface stage errors and disk space failures.

## Verification

Cancel halfway and resume. Compare frame count to a clean run. Check audio and video duration within one frame plus codec delay. Reject truncated output and preserve existing exports.

Add regression coverage for this behavior. Document the commands, results and any untested integration in docs/STATUS.md.
