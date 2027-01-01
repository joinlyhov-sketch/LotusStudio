const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, session, shell } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { createDocuments } = require('./documents.cjs');
const { createJobs, assetIntake, mediaResponse } = require('./jobs.cjs');
const { createRuntime, DOWNLOADS } = require('./runtime.cjs');

const origin = 'lotus://studio';
const entry = origin + '/index.html';
const assets = {
  '/index.html': 'text/html; charset=utf-8',
  '/portrait-worker.js': 'text/javascript; charset=utf-8',
  '/editor.js': 'text/javascript; charset=utf-8',
  '/editor.css': 'text/css; charset=utf-8',
};
const mediaTypes = {
  wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', flac: 'audio/flac', m4a: 'audio/mp4',
  png: 'image/png', gif: 'image/gif', mp4: 'video/mp4',
};
const extensions = {
  model: ['obj'], voice: ['wav'], music: ['wav', 'mp3', 'ogg', 'flac', 'm4a'],
  image: ['png'], gif: ['gif'], video: ['mp4'],
};
const csp = "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; media-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const invalid = { ok: false, code: 'invalid_request', message: 'Invalid editor request.' };
const busy = { ok: false, code: 'busy', message: 'A request is already running. Try again.' };

protocol.registerSchemesAsPrivileged([{ scheme: 'lotus', privileges: {
  standard: true, secure: true, stream: true, supportFetchAPI: true,
} }]);

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const library = path.join(app.getPath('userData'), 'library');
  const root = app.isPackaged ? path.join(process.resourcesPath, 'workspace') : path.resolve(__dirname, '../..');
  const runtime = createRuntime({
    resources: app.isPackaged ? process.resourcesPath : undefined,
    configFile: path.join(app.getPath('userData'), 'tools.json'),
  });
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, respond) => respond(false));
  session.defaultSession.setPermissionCheckHandler(() => false);

  const win = new BrowserWindow({
    title: 'Lotus Studio', width: 1280, height: 800, minWidth: 540, minHeight: 590,
    backgroundColor: '#15181b',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'), nodeIntegration: false,
      contextIsolation: true, sandbox: true, devTools: false,
    },
  });
  const contents = win.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', event => event.preventDefault());
  contents.on('will-attach-webview', event => event.preventDefault());
  contents.on('will-prevent-unload', event => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning', message: 'Discard unsaved changes and close Lotus Studio?',
      buttons: ['Keep editing', 'Discard and close'], defaultId: 0, cancelId: 0,
    });
    if (choice === 1) event.preventDefault();
  });

  async function chooseFile(title, name, suffix) {
    const selected = await dialog.showOpenDialog(win, {
      title, properties: ['openFile'], filters: [{ name, extensions: suffix }],
    });
    return selected.canceled ? null : selected.filePaths[0];
  }

  async function chooseSave(title, name, suffix, base) {
    const selected = await dialog.showSaveDialog(win, {
      title, defaultPath: base, filters: [{ name, extensions: [suffix] }],
    });
    return selected.canceled ? null : selected.filePath;
  }

  const documents = createDocuments(mode => {
    if (mode === 'open') return chooseFile('Open project', 'Lotus Studio project', ['json']);
    if (mode === 'save') return chooseSave('Save project as', 'Lotus Studio project', 'json', 'lotus-project.json');
    return chooseSave('Export subtitles', 'SubRip subtitles', 'srt', 'captions.srt');
  }, { root, library, runtime });
  const jobs = createJobs({
    root, library, runtime, validate: documents.validate,
    chooseExport: format => format === 'wav'
      ? chooseSave('Save render audio', 'PCM audio', 'wav', 'lotus-audio.wav')
      : chooseSave('Save verified MP4', 'MPEG-4 video', 'mp4', 'lotus-video.mp4'),
  });

  protocol.handle('lotus', async request => {
    const url = new URL(request.url);
    if (url.host !== 'studio' || request.method !== 'GET') return new Response(null, { status: 404 });
    if (url.pathname === '/NotoSansKhmer-Regular.ttf') {
      const font = await readFile(path.join(root, 'assets', 'fonts', 'NotoSansKhmer-Regular.ttf')).catch(() => null);
      return font ? new Response(font, { headers: { 'Content-Type': 'font/ttf' } }) : new Response(null, { status: 404 });
    }
    if (['/golden-village-preview.webp', '/market-preview.webp', '/lantern-lake-preview.webp', '/neon-market-preview.webp',
         '/cafe-conversation-preview.webp'].includes(url.pathname)) {
      const image = await readFile(path.join(root, 'assets', 'samples', url.pathname.slice(1))).catch(() => null);
      return image ? new Response(image, { headers: { 'Content-Type': 'image/webp' } }) : new Response(null, { status: 404 });
    }
    const media = /^\/media\/([0-9a-f]{64}\.(wav|mp3|ogg|flac|m4a|png|gif|mp4))$/.exec(url.pathname);
    if (media) return mediaResponse(path.join(library, 'media', media[1]), request, mediaTypes[media[2]]);
    const render = /^\/render\/([0-9a-f-]{36})\.mp4$/.exec(url.pathname);
    if (render) {
      const file = await jobs.output(render[1]);
      return file ? mediaResponse(file, request, 'video/mp4') : new Response(null, { status: 404 });
    }
    const type = assets[url.pathname];
    if (!type) return new Response(null, { status: 404 });
    try {
      const content = await readFile(path.join(__dirname, 'dist', path.basename(url.pathname)));
      return new Response(content, { headers: { 'Content-Type': type, 'Content-Security-Policy': csp } });
    } catch {
      return new Response('Build Lotus Studio with npm run build and restart.', {
        status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  });

  async function importAsset(details) {
    const { kind, creator, license, fps } = details;
    if (Object.keys(details).length !== 4 || !Object.hasOwn(extensions, kind)
        || typeof creator !== 'string' || typeof license !== 'string' || ![24, 25, 30].includes(fps)) return invalid;
    const source = await chooseFile('Import local asset', kind, extensions[kind]);
    return source ? assetIntake(root, library, source, { kind, creator, license, fps }, runtime) : { ok: false, code: 'cancelled' };
  }

  async function locateTool(tool) {
    const options = {
      title: 'Locate ' + tool,
      properties: ['openFile'],
      ...(process.platform === 'win32' ? { filters: [{ name: 'Application', extensions: ['exe'] }] }
        : process.platform === 'darwin' ? { filters: [{ name: 'Applications and executables', extensions: ['app', '*'] }] } : {}),
    };
    const selected = await dialog.showOpenDialog(win, options);
    if (selected.canceled) return { ok: false, code: 'cancelled' };
    return await runtime.configure(tool, selected.filePaths[0])
      ? { ok: true }
      : { ok: false, code: 'invalid_tool', message: 'Choose a supported ' + tool + ' executable.' };
  }

  const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const string = value => typeof value === 'string';
  const integer = value => Number.isInteger(value);
  const toolName = value => string(value) && Object.hasOwn(DOWNLOADS, value);
  const operations = {
    sample: [documents.sample],
    open: [documents.open],
    validate: [documents.validate, object],
    saveAs: [documents.saveAs, object],
    exportSrt: [documents.exportSrt, object],
    importStory: [documents.importStory, string],
    draftStory: [documents.draftStory, string, integer, string, string],
    cancelStory: [documents.cancelStory],
    migrate: [documents.migrate, object],
    assetAvailability: [documents.assetAvailability, object],
    importAsset: [importAsset, object],
    measureVoice: [documents.measureVoice, object, string],
    previewShot: [async (project, shot, preset) => {
      if (!['draft', 'portrait-draft', 'portrait-letterbox'].includes(preset)) return invalid;
      const prepared = await documents.prepareShot(project, shot);
      if (!prepared.ok) return prepared;
      return jobs.startRender(prepared.project, preset, prepared.preview);
    }, object, string, string],
    startRender: [jobs.startRender, object, string],
    latestRender: [jobs.latestRender],
    renderStatus: [jobs.renderStatus, string],
    cancelRender: [jobs.cancelRender, string],
    resumeRender: [jobs.resumeRender, string],
    saveRender: [jobs.saveRender, string, string],
    checkSetup: [async () => ({ ok: true, tools: await runtime.check() })],
    locateTool: [locateTool, toolName],
    openToolDownload: [async tool => { await shell.openExternal(DOWNLOADS[tool]); return { ok: true }; }, toolName],
  };

  let dialogBusy = false;
  let validations = 0;
  const usesDialog = new Set(['open', 'saveAs', 'exportSrt', 'importAsset', 'saveRender', 'locateTool']);
  for (const [operation, [invoke, ...checks]] of Object.entries(operations)) {
    const isDialog = usesDialog.has(operation);
    const validates = operation === 'validate' || operation === 'assetAvailability';
    ipcMain.handle('lotus:' + operation, async (event, ...args) => {
      const frame = event.senderFrame;
      if (event.sender !== contents || frame !== contents.mainFrame || frame.url !== entry ||
          args.length !== checks.length || !checks.every((check, index) => check(args[index]))) return invalid;
      if ((isDialog && dialogBusy) || (validates && validations >= 3)) return busy;
      if (isDialog) dialogBusy = true;
      if (validates) validations += 1;
      try {
        return await invoke(...args);
      } catch {
        return { ok: false, code: 'desktop_error', message: 'The desktop operation failed. Try again.' };
      } finally {
        if (isDialog) dialogBusy = false;
        if (validates) validations -= 1;
      }
    });
  }
  return win.loadURL(entry);
}).catch(() => {
  dialog.showErrorBox('Lotus Studio', 'Could not start the desktop editor.');
  app.quit();
});

app.on('window-all-closed', () => app.quit());
