---
name: linux-release
description: "Use for Lotus Studio M8 — Linux release. Package the desktop app and document dependencies for TUXEDO OS."
---
# Linux release

Read AGENTS.md, docs/ARCHITECTURE.md and the latest handoff. Run the current regression suite first.

## Implementation

Build from the committed lockfile.

Resolve worker paths from packaged resources.

Probe Python, FFmpeg filters and codecs, fonts and Blender separately.

Keep user files outside the install directory.

Test on a clean Linux account.

## Verification

Open a Khmer path containing spaces, save and reopen offline. Complete an export and verify fallback messages with Blender absent. Record tested OS and tool versions.

Add regression coverage for this behavior. Document the commands, results and any untested integration in docs/STATUS.md.
