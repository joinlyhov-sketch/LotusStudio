# Lotus Studio quick start

## Open the app on this PC

Open [the extracted Lotus Studio folder](build/releases/linux-uy49HW/LotusStudio/) in your file manager and run `lotus-studio`. You can also open a terminal in the project folder and run the launcher.

This path is for the current workspace. If you cloned the source on another computer, follow the [requirements guide](requirements.md) to obtain or build its package.

```bash
./build/releases/linux-uy49HW/LotusStudio/lotus-studio
```

Lotus Studio opens on **Home**. Python and the Khmer font come with the app.

On the first launch, follow the **First video guide**. It points to the controls for opening a story, checking the render tools, and saving your first verified MP4. You can skip it and start it again from **Home**.

## Open the app on Windows

1. Download the [Windows x64 ZIP](build/releases/windows-2TkIYH/LotusStudio-windows-x64.zip) for an Intel or AMD PC, or the [Windows ARM64 ZIP](build/releases/windows-Nbt7z1/LotusStudio-windows-arm64.zip) for a Windows on ARM PC.
2. Right-click the ZIP and choose **Extract All**.
3. Open the extracted **LotusStudio** folder and double-click **Lotus Studio.exe**. Keep the executable with the other extracted files.

See [requirements.md](requirements.md) for other platforms. The Windows ZIPs were checked on Linux. A native Windows launch still needs verification.

## Save your first story

1. On **Home**, choose **Open market sample** to try the sample, **New story…** to start a story, or **Open project…** to open a saved project.
2. In **Editor**, select a shot in **Scenes** or on the **Timeline** and edit its caption or duration in the **Inspector**. Use **Play** to preview the subtitles.
3. Choose **Save As…** to save a project JSON. To work on it later, open that JSON from **Home** or **Editor**.
4. Choose **Export SRT** to save a subtitle file.

Open **Settings** from either screen to change the default timeline zoom, subtitle preview size, or default render quality. **Tool setup** is in the same panel.

## Make an MP4

1. Open **Settings**, then **Tool setup**, and make sure Blender, FFmpeg, and FFprobe are ready. Use **Official download** or **Locate…** if a tool is missing.
2. Open **Production** and choose **Enable production** if prompted.
3. Open the **Render** tab, choose **Draft**, and select **Render MP4**.
4. When the job shows **Verified**, play the result and choose **Save MP4…**.

## Move your story to another PC

Copy the saved project JSON and its sibling `media` folder together. The folder is created when you use imported assets. Copy exported MP4, SRT, or WAV files separately. Install or extract the app package for the new PC, then open the copied project JSON in Lotus Studio.
