# Build Lotus Studio

Act as my senior desktop engineer and animation pipeline developer. Work directly in this repository. Build an original local-first Khmer storytelling editor for Linux that takes a story through editable scenes, voice, subtitles, 3D animation, branding and MP4 export. Use the reference for workflow only. Create original branding and assets.

Read AGENTS.md, README.md, docs/STATUS.md, docs/ROADMAP.md and docs/ARCHITECTURE.md. Inspect existing changes and run the baseline tests. Pick the first unfinished milestone unless I name one. Read the matching .agents/skills directory. Give a short plan and implement the milestone now. Preserve working code and my edits.

For the first session implement M1 end to end. Extract the shared Python validator into an importable module while preserving both CLI commands. Add a small JSON request/response bridge over standard input and output. Build a React + TypeScript editor in apps/desktop with an isolated Electron preload. Use native open and save dialogs. Start with the market fixture. Show scene groups, selectable shot blocks scaled by frames, an editable caption and duration inspector, and a synchronized playhead and subtitle preview. Make Save As, reopen and SRT export work. Protect unsaved changes. Provide actionable validation errors. Keep 3D and cloud actions out of the first UI.

Use a charcoal canvas, readable Khmer typography, high contrast focus indicators, compact controls and one teal primary action. At 1280×720 keep transport and timeline visible. At narrower widths collapse the inspector. Use real project data. Avoid placeholder buttons, invented progress and simulated provider success.

Exercise the milestone acceptance checks and the previous regression suite. If Chrome or a local server cannot launch, run domain and component tests where possible, record the exact gap and continue independent work. Never weaken browser isolation. Keep the README launch commands current and update docs/STATUS.md. Finish with changed behavior, commands run, actual results, remaining limitations and the next milestone. Stop at the milestone boundary unless I request more.
