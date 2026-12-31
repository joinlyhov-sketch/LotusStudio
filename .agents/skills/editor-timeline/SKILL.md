---
name: editor-timeline
description: "Use for Lotus Studio M1 — Desktop editor. Open v1, select shots, edit frames and captions, scrub, undo, redo, save a copy and export SRT."
---
# Desktop editor

Read AGENTS.md, docs/ARCHITECTURE.md and the latest handoff. Run the current regression suite first.

## Implementation

Keep an immutable saved snapshot and a separate draft.

Group typing into undo commands.

Derive block widths from frames and zoom.

Seek from elapsed time using the project fps.

Disable export on invalid drafts and preserve inputs on errors.

## Verification

Change arrival to 72 frames. Stall starts at 3 seconds and total becomes 7 seconds. Undo restores 6. Redo, save and reopen. Verify SRT boundaries and reject duplicate IDs.

Add regression coverage for this behavior. Document the commands, results and any untested integration in docs/STATUS.md.
