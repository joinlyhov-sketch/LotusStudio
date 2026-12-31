---
name: blender-shots
description: "Use for Lotus Studio M4 — 3D draft renderer. Produce a camera-driven local draft from approved shots."
---
# 3D draft renderer

Read AGENTS.md, docs/ARCHITECTURE.md and the latest handoff. Run the current regression suite first.

## Implementation

Build an original geometric test set with floor, market stall, light and camera.

Map each shot to a separate frame range.

Keyframe a tracking camera and object movement.

Use a fixed Python worker, CPU fallback and deterministic seed.

Capture frame events and exit status.

## Verification

Render a 24-frame draft with two different views. Verify 24 readable images and inspect first, middle and last frames. Missing Blender must leave the editor usable.

Add regression coverage for this behavior. Document the commands, results and any untested integration in docs/STATUS.md.
