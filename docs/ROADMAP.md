# Delivery plan

M0 is the working CLI. Complete the following milestones in order. Each row of work ends with a reproducible acceptance check.

## M1 • Desktop editor

Use [editor-timeline](../.agents/skills/editor-timeline/SKILL.md). Open v1, select shots, edit frames and captions, scrub, undo, redo, save a copy and export SRT.

**Acceptance** — Change arrival to 72 frames. Stall starts at 3 seconds and total becomes 7 seconds. Undo restores 6. Redo, save and reopen. Verify SRT boundaries and reject duplicate IDs.

## M2 • Story import and generation

Use [story-skills](../.agents/skills/story-skills/SKILL.md). Provide an editable story template library, manual JSON import and optional generation adapter.

**Acceptance** — Import a valid Khmer story offline. Reject malformed JSON, unsupported fields and duplicate IDs without changing the open story. Cancel a pending request.

## M3 • Cast and scene design

Use [cast-assets](../.agents/skills/cast-assets/SKILL.md). Add versioned cast, animal, location, lighting and action references.

**Acceptance** — Migrate a copy twice without duplicating assets. Reuse one character in two scenes, change clothing once and verify both shots reflect it. Block export for a missing model.

## M4 • 3D draft renderer

Use [blender-shots](../.agents/skills/blender-shots/SKILL.md). Produce a camera-driven local draft from approved shots.

**Acceptance** — Render a 24-frame draft with two different views. Verify 24 readable images and inspect first, middle and last frames. Missing Blender must leave the editor usable.

## M5 • Voice and captions

Use [khmer-voice](../.agents/skills/khmer-voice/SKILL.md). Import WAV, map speakers to voice profiles and add optional Khmer TTS. Export voice and timed subtitles.

**Acceptance** — Use a 2.5-second WAV in a 48-frame shot at 24 fps. Offer 60 frames. Confirm following shots shift by 12 frames only after approval. Inspect Khmer marks in the rendered output.

## M6 • Overlays and sound

Use [overlay-studio](../.agents/skills/overlay-studio/SKILL.md). Add text, PNG logo, GIF and video layers, opacity, scaling, animation and a music track.

**Acceptance** — Place a logo top right at 50% opacity. Compare preview and export at 0%, 50% and last active frame. Verify hidden layers stay hidden and audio remains audible.

## M7 • Final export

Use [render-queue](../.agents/skills/render-queue/SKILL.md). Add draft and final presets, job progress, cancel, resume and local MP4 playback.

**Acceptance** — Cancel halfway and resume. Compare frame count to a clean run. Check audio and video duration within one frame plus codec delay. Reject truncated output and preserve existing exports.

## M8 • Linux release

Use [linux-release](../.agents/skills/linux-release/SKILL.md). Package the desktop app and document dependencies for TUXEDO OS.

**Acceptance** — Open a Khmer path containing spaces, save and reopen offline. Complete an export and verify fallback messages with Blender absent. Record tested OS and tool versions.
