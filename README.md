# Lotus Studio

Try [a Khmer cartoon](docs/CARTOON_VIDEO.md) in **Home → New story…**. Pick Golden village, choose story and video skills, then review the shots and choose **Apply and add actor pictures**. The bundled [local face detector](assets/models/blazeface/NOTICE.md) helps turn a portrait into editable cartoon settings for Blender. No online account is required.

Lotus Studio is a local desktop editor for Khmer stories. Edit and review story JSON, work on a frame timeline, add cast and WAV narration, and render branded video through Blender and FFmpeg. Save project copies, UTF-8 SRT, verified MP4 and the finished audio mix.

## Run the app

Extract the package for your computer. On Windows, double-click **Lotus Studio.exe**. On Linux, open the **lotus-studio** launcher. Python and the Khmer font are included. Open **Settings**, then **Tool setup**, to check the tools for MP4 production. The [requirements and moving-projects guide](requirements.md) lists platform options and installation steps. A source clone can build its own packages with the commands below.

## Run from source

Use Python 3.10 or newer and Node.js 22.12 or newer. The lockfile includes Electron for development.

```bash
cd apps/desktop
npm ci
npm run build
npm start
```

The app opens on Home. Choose **Open market sample** to load the six-second sample into Editor. In the Inspector, change Arrival to 72 frames and select Stall. The playhead should read `00:00:03:00` and the project duration should read `7.00 s`. Undo and redo the edit, then use Save As, Open and Export SRT to check the saved copy.

The **First video guide** appears on a fresh profile and highlights each action from opening a story to saving a verified MP4. Use **Skip guide** to close it or **First video guide** on Home to start it again.

Use **Home** and **Editor** to move between screens while keeping the current draft. **Settings** opens a centered panel for editor preferences and tool setup.

Open **Story** to prepare an offline sample or review pasted JSON. Open **Production** and choose **Enable production** to migrate the open draft to v2. The Cast, Voice, and Overlays tabs edit the current draft. Local asset intake records the creator and license. A WAV that exceeds its shot duration gets an explicit retime action. The Render tab offers a 480×270 draft and 1920×1080 final preset. It can pause and resume validated frames and play a verified result before saving it.

Run `npm run package:desktop -- win32 x64` from the desktop directory to create a Windows ZIP in `build/releases/`. Use `linux x64` for Linux, or review the [platform guide](requirements.md) for other targets.

## Check the project from source

Run from the repository root with Python 3.10 or newer. No pip install, API key or browser is needed for the baseline.

```bash
python3 -m unittest discover -s tests
python3 -m studio examples/market.json
```

Expect three shots, 144 frames and 6 seconds. Each run creates a fresh build/draft-* directory with captions.srt. Change the first shot from 48 to 72 frames in a copy and the duration becomes 7 seconds.

For a silent caption proof install FFmpeg with libass and libx264. The CLI uses the bundled Noto Sans Khmer font.

```bash
python3 -m studio examples/market.json --preview
```

Open preview.mp4 in the printed folder. Expect white Khmer captions over navy at 0, 2 and 4.5 seconds. Check stacked letters and marks visually. This proof has no characters or camera animation. If a filter or font is missing, SRT export still works.

## Push to GitHub

Create an empty GitHub repository, then run these commands from the LotusStudio folder. Replace the example URL with your repository URL.

```bash
git remote add origin https://github.com/YOUR-USERNAME/LotusStudio.git
git push -u origin main
```

The source commit includes the lockfile, sample projects, and font license. Keep local projects and imported media in `projects/`, and keep generated packages in `build/`. Upload any packages you want others to download as GitHub Release attachments.

## Start building

1. Open MASTER_PROMPT.md and paste its contents into your coding agent at the repository root.
2. Use docs/ROADMAP.md to review the milestones and docs/STATUS.md to resume.
3. AGENTS.md holds project rules. Read the relevant .agents/skills/<name>/SKILL.md manually if your editor does not discover it.
4. For an original story, use prompts/STORY.md with examples/market.json. Save generated JSON as a new file and run the same validation command.

## Repository map

| Path | Ownership |
| --- | --- |
| studio/ | Python project validation, timing, subtitle CLI and desktop bridge |
| tests/ and examples/ | Reproducible regression checks and inputs |
| apps/desktop/ | Electron host, isolated preload, React editor and desktop tests |
| workers/blender/ | Fixed Blender worker for the market and courtyard sets |
| assets/ | Asset intake rules |
| .agents/skills/ | Reusable coding procedures |
| prompts/ | Story and follow-up prompts |
| docs/ | Architecture, milestones, QA and handoff |
