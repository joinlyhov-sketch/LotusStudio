---
name: overlay-studio
description: "Use for Lotus Studio M6 — Overlays and sound. Add text, PNG logo, GIF and video layers, opacity, scaling, animation and a music track."
---
# Overlays and sound

Read AGENTS.md, docs/ARCHITECTURE.md and the latest handoff. Run the current regression suite first.

## Implementation

Use normalized positions, anchor, z-order and half-open active ranges.

Evaluate motion from the frame index in preview and export.

Implement static and diagonal sweep first.

Add orbit and wave after parity tests.

Mix authorized audio with narration and monitor clipping.

## Verification

Place a logo top right at 50% opacity. Compare preview and export at 0%, 50% and last active frame. Verify hidden layers stay hidden and audio remains audible.

Add regression coverage for this behavior. Document the commands, results and any untested integration in docs/STATUS.md.
