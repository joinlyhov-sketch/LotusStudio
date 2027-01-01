# Lotus Studio quick start

**First time making a video?** Try [five copy-and-paste examples](prompts/TEST_VIDEOS.md). In this workspace, open the [interactive prompt kit](build/lotus-first-video/Start%20here.html) in your browser or [download the complete kit](build/lotus-first-video.zip). Start with **Two moons** and compare your result with the [six-second draft](build/lotus-first-video/Two%20moons.mp4).

## Open the app on this PC

Open [the extracted Lotus Studio folder](build/releases/linux-mezKpv/LotusStudio/) in your file manager and run `lotus-studio`. You can also open a terminal in the project folder and run the launcher.

This path is for the current workspace. If you cloned the source on another computer, follow the [requirements guide](requirements.md) to obtain or build its package.

```bash
./build/releases/linux-mezKpv/LotusStudio/lotus-studio
```

Lotus Studio opens on **Home**. Python and the Khmer font come with the app.

## Try the actor picture and skill library

Open **New story… → Golden village**. Choose **Kindness on the road** for the story skill and **Three-scene journey** for the video skill. Enter `នាឡិកា` as the story object. Prepare the offline sample and choose **Apply and add actor pictures**. Select an actor, choose a picture, enter the credits and click **Apply cartoon to all shots**. The [step-by-step guide](docs/CARTOON_VIDEO.md) explains how to save your own prefixes, reuse your actors and render the result.

Watch the [six-second example](build/village-journey-06wci5g0/output.mp4) or open [the editable project](build/skills-verified.json) in Lotus Studio 0.6.0. Try the [illustrated test portrait](apps/desktop/test/fixtures/drawn-actor.png) with the creator Lotus Studio and the permission Original illustrated test character.

On the first launch, follow the **First video guide**. It now walks through creating, reviewing and applying a story before editing and rendering. You can skip it and start it again from **Home**.

## Open the app on Windows

1. Download the [Windows x64 ZIP](build/releases/windows-GTHBc9/LotusStudio-windows-x64.zip) for an Intel or AMD PC, or the [Windows ARM64 ZIP](build/releases/windows-7nODTi/LotusStudio-windows-arm64.zip) for a Windows on ARM PC.
2. Right-click the ZIP and choose **Extract All**.
3. Open the extracted **LotusStudio** folder and double-click **Lotus Studio.exe**. Keep the executable with the other extracted files.

See [requirements.md](requirements.md) for other platforms. The Windows ZIPs were checked on Linux. A native Windows launch still needs verification.

## Save your first story

1. On **Home**, choose **New story…**. Pick **Lantern lake** or **Neon market**, set the duration to 9 seconds, and choose **Prepare offline sample**. Leave the optional fields blank to use the included story. To change the scene, try `ផ្សារយប់ ប្លង់ទូលាយ ភ្ញាក់ផ្អើល` in **Scene prompt**.
2. Review the title, duration and shot changes, then choose **Apply reviewed story**. If you edit the JSON, choose **Review JSON** before applying it. You can also choose **Open market sample** on Home to skip story preparation.
3. In **Editor**, select a shot in **Scenes** or on the **Timeline** and edit its caption or duration in the **Inspector**. Use **Play** to preview the subtitles.
4. Choose **Save As…** to save a project JSON. To work on it later, open that JSON from **Home** or **Editor**.
5. Choose **Export SRT** to save a subtitle file.

Open **Settings** from either screen to change the default timeline zoom, subtitle preview size, or default render quality. **Tool setup** is in the same panel.

## Make an MP4

1. Open **Settings**, then **Tool setup**, and make sure Blender, FFmpeg, and FFprobe are ready. This PC now has Blender 5.3.1, Python, FFmpeg and FFprobe. If Blender is not detected, use **Locate…** and select `/usr/local/bin/blender`. Choose **Check again** until every tool says **Ready**.
2. Open **Production** and choose **Enable production** if prompted.
3. In **Render**, choose **Landscape HD** for the boat or **Portrait HD** for the night market. Use **Preview selected shot** to check a short section first. Click **Render MP4** to make the complete video. For speech, add your recorded WAV files in **Voice** before rendering.
4. When the job shows **Verified**, play the result and choose **Save MP4…**.

## Move your story to another PC

Copy the saved project JSON and its sibling `media` folder together. The folder is created when you use imported assets. Copy exported MP4, SRT, or WAV files separately. Install or extract the app package for the new PC, then open the copied project JSON in Lotus Studio.

## Create a cartoon like the reference style

Watch the silent [Lantern lake demo](build/lantern-lake-nr04gdy9/output.mp4) or [Neon market demo](build/neon-market-lrpx86y2/output.mp4) in this workspace. Follow [the cartoon conversation guide](docs/CARTOON_VIDEO.md) for custom dialogue, expressions, recorded voice and portrait video output.
