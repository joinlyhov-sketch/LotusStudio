# Reference-led rebuild

## Editor walkthrough · video_2026-12-30_23-33-57.mp4

The local recording runs 6 minutes 4.2 seconds. FFprobe reports 10,926 video frames at 30 fps, 1280×720 H.264 and stereo 44.1 kHz AAC. These measurements describe the screen recording. The project shown inside it has a different running time. The inspection used local frames sampled every ten seconds and closer views of the editor at the times below. The audio track was measured without listening or transcribing. The recording and its private messaging sidebar stay outside the app package.

| Recording time | What is visible | How it informed Lotus Studio |
| --- | --- | --- |
| 0:08 and 1:44 | Seven scene cards in a completed job, a lit interior and a night forest | Review scene order before applying. Preview selected shots in Blender. |
| 2:05–2:15 | Two speaking figures in a room, then a market. Faces use simple eyes, dark hair outlines, a bun and a flower. | Shared cast settings across shots, bun and bob options and a flower on the bob. |
| 2:26 | Skill Library, AI Story Skills and Character Profile controls, a timeline with seven scenes and several tracks | Separate the story opening from camera and editing directions. Keep actor appearance independent of the script. |
| 2:36–2:41 | Watermark font and style controls | Existing Lotus Studio overlays support text and imported graphics. The full font gallery is still a gap. |
| 2:54–3:03 | Warm light, rural buildings, palms, two foreground actors and background activity | A new original village set with a sunset, raised houses, palms and fencing. Crowd animation remains future work. |
| 3:20–4:19 | Overlay position and motion controls and repeated live previews | Retain the existing overlay tools. A full motion preset gallery and live Blender preview remain future work. |
| 4:42 | A closer shot with an angry actor, a surprised listener and highlighted Khmer captions | Editable expressions and camera cuts. Current subtitles are timed by line. Word highlighting remains future work. |
| 4:56–5:45 | Output folder, rendering stages, an animated interlude and a completed MP4 | Use the verified job result and Save MP4. No reference interlude was copied. |
| 6:00 | The exported market conversation plays in a separate player | Verify exported frame count and playback independently. |

The visible controls do not reveal the reference app's internal prompts, model or rigging algorithm. The [new workflow](CARTOON_VIDEO.md) uses original templates and a local landmark detector. The sample recording supplies design direction only.

Reference: `sample_learn_to_build/sample_skills_video_that_I_want_to_create_on_app_as_create_prompt.mp4`.
Measured duration 77.97 seconds, 720×1280, 30 fps. A landscape cartoon is centered in a portrait canvas. Audio exists, but the inspection environment could not hear it; no claims about its voices or music are used in this plan.

## Additional references

The [lake reference](https://www.facebook.com/share/v/18A8UefLkd/) and [night market reference](https://www.facebook.com/share/v/19qUMd2EMX/) exposed public preview images and Khmer descriptions. Full playback was unavailable. Those previews informed the setting, aspect ratio and comic premise. Timing, acting, cuts and sound from the reels remain unverified.

The 0.5.0 templates use original Khmer dialogue, animated Blender characters and two original backgrounds generated with OpenAI image generation. Each scene supports six built-in shots at 30 fps, custom dialogue and offline keyword directions. The [cartoon guide](CARTOON_VIDEO.md) covers the controls. The two locally rendered demos are silent.

## Observations and acceptance targets

| Evidence | Required app behavior | Rebuild target |
| --- | --- | --- |
| 0–8 s: two distinct flat-faced characters in a market | Reusable cast with distinct faces and clothing | Original graphic faces, varied hair and facial hair |
| 15–39 s: café table, chairs and a phone between speakers | Persistent location and optional props | Street café set and declared table/phone props |
| 40–43 s: alternating reactions and arm gestures | Direct each character separately | Per-character expression, action, standing/seated pose and position |
| Wide and closer views throughout | Control composition and speaker framing | Group/speaker focus and selected-shot preview |
| Khmer captions throughout | Editable dialogue and frame-based timing | Python-owned script parsing and allocation; no splitting Khmer sequences |
| Centered scene with black portrait margins | Export predictable aspect ratios | Existing centered 720×1280 preset retained |

## Build order

1. Add optional, validated direction data to v2 projects. Old projects must load without mutation. Reject unsupported fields and missing cast IDs.
2. Add a street-café conversation template and speaker-labelled dialogue. Python allocates durations and validates the result before review/apply.
3. Improve the original cartoon artwork and add independent acting, scene props and focus controls in Blender.
4. Add controls to Production and a selected-shot render preview using a copied project snapshot. Rebase overlay intervals in Python and exclude unrelated shots.
5. Render a short scene, inspect wide/close and reaction frames, test invalid directions and scripts, run the full Python gate and desktop checks, then package the app.

## Scope still requiring further work

Arbitrary prose-to-film generation, automatic Khmer voice generation, phoneme lip sync, imported animated rigs, arbitrary prop assets and production-level art direction are separate remaining milestones. Local scripted direction and recorded WAV speech remain the supported workflow. No private content is sent to providers and no provider costs are incurred by this rebuild.

Completion means the implemented controls affect actual verified output, not that the reference's entire visual quality has been matched. Native tests on Windows/macOS remain required before claiming parity there.
