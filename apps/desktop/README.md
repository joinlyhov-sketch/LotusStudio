# Lotus Studio desktop editor

From this directory, run `npm ci`, `npm run build` and `npm start` with Node.js 22.12 or newer and Python 3.10 or newer. Electron is pinned in the lockfile. The development build uses Python modules, Khmer fonts and samples from the source workspace.

- `main.cjs` owns the window, file dialogs and IPC dispatch. `documents.cjs` owns the Python process and file operations.
- `preload.cjs` exposes the desktop operations to the isolated renderer.
- `src/` contains the React and TypeScript editor. `npm run build` type-checks it and writes the local bundle to `dist/`.
- `npm test` runs the editor component and file integration checks with the real Python bridge and test-supplied dialog selections.
- `npm run test:native` exercises sandboxed Electron. Set `LOTUS_QA_RENDER=1` and provide Blender on PATH or in `LOTUS_BLENDER` to include MP4 rendering and playback.
- `npm run test:guide` exercises the first-run guide through a real render and save. Set `LOTUS_GUIDE_BLENDER` to the Blender executable to also check how the guide handles a missing tool and locates it.
- `npm run package:desktop -- win32 x64` creates a Windows ZIP. Use `win32 arm64`, `linux x64`, `linux arm64`, `darwin x64`, or `darwin arm64` for the other packages. The archives include Electron, an architecture-matched Python runtime and the Khmer font. See the [platform requirements](../../requirements.md).

Use Space to play or pause when focus is outside inputs and buttons. Use the left and right arrows to step frames. With the ruler focused, Home and End jump to the first and last frame. Ctrl+O opens, Ctrl+S opens Save As, Ctrl+Z undoes, and Ctrl+Shift+Z or Ctrl+Y redoes. Use the Inspector button to edit the selected shot in a narrow window.

Save As writes v1 or v2 JSON and copies available v2 file assets into a sibling `media` directory. Export SRT writes a new UTF-8 subtitle file. Select a new filename when the export destination already exists.
