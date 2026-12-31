---
name: story-skills
description: "Use for Lotus Studio M2 — Story import and generation. Provide an editable story template library, manual JSON import and optional generation adapter."
---
# Story import and generation

Read AGENTS.md, docs/ARCHITECTURE.md and the latest handoff. Run the current regression suite first.

## Implementation

Start with prompts/STORY.md.

Separate provider transport from validation.

Check requested length against total frames.

Show a diff by shot ID before replacing any work.

Support retry and cancellation with a local fixture provider.

## Verification

Import a valid Khmer story offline. Reject malformed JSON, unsupported fields and duplicate IDs without changing the open story. Cancel a pending request.

Add regression coverage for this behavior. Document the commands, results and any untested integration in docs/STATUS.md.
