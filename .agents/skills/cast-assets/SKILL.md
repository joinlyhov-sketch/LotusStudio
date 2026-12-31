---
name: cast-assets
description: "Use for Lotus Studio M3 — Cast and scene design. Add versioned cast, animal, location, lighting and action references."
---
# Cast and scene design

Read AGENTS.md, docs/ARCHITECTURE.md and the latest handoff. Run the current regression suite first.

## Implementation

Define v2 migration defaults for v1.

Use immutable asset IDs with relative paths and usage rights.

Bind each shot to cast IDs, environment, camera movement and action.

Keep missing assets visible in the inspector.

## Verification

Migrate a copy twice without duplicating assets. Reuse one character in two scenes, change clothing once and verify both shots reflect it. Block export for a missing model.

Add regression coverage for this behavior. Document the commands, results and any untested integration in docs/STATUS.md.
