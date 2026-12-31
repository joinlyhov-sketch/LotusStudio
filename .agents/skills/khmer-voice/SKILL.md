---
name: khmer-voice
description: "Use for Lotus Studio M5 — Voice and captions. Import WAV, map speakers to voice profiles and add optional Khmer TTS. Export voice and timed subtitles."
---
# Voice and captions

Read AGENTS.md, docs/ARCHITECTURE.md and the latest handoff. Run the current regression suite first.

## Implementation

Measure decoded audio samples.

Round required frames up.

If speech overruns a shot, offer an explicit retime and reflow later cues.

Cache by provider, voice, speed and text.

Use timed word data only when available.

## Verification

Use a 2.5-second WAV in a 48-frame shot at 24 fps. Offer 60 frames. Confirm following shots shift by 12 frames only after approval. Inspect Khmer marks in the rendered output.

Add regression coverage for this behavior. Document the commands, results and any untested integration in docs/STATUS.md.
