const { execFile } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { constants, promises: fs } = require('node:fs');
const path = require('node:path');
const { TextDecoder } = require('node:util');
const { synchronizeAssets, missingAssets } = require('./library.cjs');

const defaultRoot = path.resolve(__dirname, '../..');
const maxProjectBytes = 4 * 1024 * 1024;
const maxRequestBytes = 8 * 1024 * 1024;
const cancelled = { ok: false, code: 'cancelled' };
const failure = (code, message) => ({ ok: false, code, message });

async function callPython(request, signal, root = defaultRoot, runtime) {
  let input;
  try {
    input = JSON.stringify(request);
  } catch {
    return Promise.resolve(failure('invalid_request', 'Project data must be plain JSON.'));
  }
  if (Buffer.byteLength(input) > maxRequestBytes) {
    return Promise.resolve(failure('too_large', 'Project request is too large.'));
  }
  const python = runtime ? await runtime.resolve('python') : { file: 'python3', args: [] };
  if (!python) return failure('missing_python', 'Open Settings, then Tool setup, to locate Python 3.10 or newer.');
  return new Promise(resolve => {
    const child = execFile(python.file, [...python.args, '-E', '-s', '-m', 'studio.bridge'],
      { cwd: root, signal, windowsHide: true, timeout: 5000, maxBuffer: 24 * 1024 * 1024 }, (error, stdout) => {
      if (error) {
        if (error.code === 'ABORT_ERR') {
          resolve(cancelled);
          return;
        }
        const message = error.code === 'ENOENT'
          ? 'Open Settings, then Tool setup, to locate Python 3.10 or newer.'
          : 'Python validation did not finish. Try again or check the local Python setup.';
        resolve(failure('bridge_error', message));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        resolve(failure('bridge_error', 'Python returned an unreadable response.'));
      }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input, 'utf8');
  });
}

async function readSource(file) {
  const handle = await fs.open(file, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const info = await handle.stat();
    if (!info.isFile()) return failure('read_error', 'Choose a regular JSON project file.');
    if (info.size > maxProjectBytes) return failure('too_large', 'Choose a project up to 4 MiB.');
    const buffer = Buffer.alloc(info.size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read(buffer, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset !== info.size) return failure('read_error', 'The project changed while opening. Try again.');
    try {
      return { ok: true, source: new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, offset)) };
    } catch {
      return failure('invalid_encoding', 'Save the project as UTF-8 JSON and open it again.');
    }
  } finally {
    await handle.close();
  }
}

const statFile = file => fs.lstat(file, { bigint: true }).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});

function sameFile(a, b) {
  return b && a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.ctimeNs === b.ctimeNs;
}

async function writeAtomic(file, text, existing, verifyProject) {
  const temporary = path.join(path.dirname(file), '.lotus-' + randomUUID() + '.tmp');
  let ownsTemporary = false;
  try {
    const handle = await fs.open(temporary, 'wx', 0o600);
    ownsTemporary = true;
    try {
      await handle.writeFile(text, 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
    if (verifyProject) {
      const staged = await readSource(temporary);
      if (!staged.ok) return staged;
      const validated = await verifyProject({ op: 'open', source: staged.source });
      if (!validated.ok) return validated;
    }
    if (!existing) {
      await fs.link(temporary, file);
    } else {
      if (!sameFile(existing, await statFile(file))) {
        return failure('conflict', 'The destination changed. Pick another name or try again.');
      }
      await fs.rename(temporary, file);
    }
    return { ok: true, name: path.basename(file) };
  } catch (error) {
    if (error.code === 'EEXIST') {
      return failure('conflict', 'That file already exists. Choose a new filename.');
    }
    return failure('write_error', 'Could not write the file. Check the folder permissions and available space.');
  } finally {
    if (ownsTemporary) await fs.unlink(temporary).catch(() => {});
  }
}

function createDocuments(pick, options = {}) {
  const root = options.root ?? defaultRoot;
  const library = options.library;
  const request = options.request ?? ((body, signal) => callPython(body, signal, root, options.runtime));
  let storyJob;

  async function draftStory(template, seconds, script = '', brief = '') {
    if (storyJob) return failure('busy', 'A story draft is already running.');
    const controller = new AbortController();
    storyJob = controller;
    try {
      const result = await request({ op: 'story', template, seconds, ...(brief ? { script, brief } : script ? { script } : {}) }, controller.signal);
      if (controller.signal.aborted) return cancelled;
      return result.ok ? { ...result, name: 'Template draft' } : result;
    } finally {
      if (storyJob === controller) storyJob = undefined;
    }
  }
  async function openPath(file) {
    try {
      const result = await readSource(file);
      if (!result.ok) return result;
      const parsed = await request({ op: 'open', source: result.source });
      if (!parsed.ok) return parsed;
      if (library) {
        try { await synchronizeAssets(parsed.project, path.dirname(file), library); } catch {}
      }
      return { ...parsed, name: path.basename(file) };
    } catch {
      return failure('read_error', 'Could not read the project. Check the path and file permissions.');
    }
  }

  async function write(project, exportCaptions) {
    const result = await request({ op: exportCaptions ? 'srt' : 'save', project });
    if (!result.ok) return result;
    const file = await pick(exportCaptions ? 'export' : 'save');
    if (!file) return cancelled;
    const extension = exportCaptions ? '.srt' : '.json';
    if (path.extname(file).toLowerCase() !== extension) {
      return failure('extension', 'Choose a filename ending in ' + extension + '.');
    }
    try {
      const existing = await statFile(file);
      if (existing && exportCaptions) {
        return failure('conflict', 'An SRT already exists at that location. Choose a new filename.');
      }
      if (existing) {
        if (!existing.isFile()) return failure('write_error', 'Choose a regular JSON destination.');
        const previous = await openPath(file);
        if (!previous.ok) {
          return failure(previous.code, 'The existing file could not be verified. ' + previous.message);
        }
      }
      if (!exportCaptions && library) await synchronizeAssets(project, library, path.dirname(file));
      return await writeAtomic(file, exportCaptions ? result.captions : result.source, existing,
        exportCaptions ? null : request);
    } catch {
      return failure('write_error', 'Could not access the destination. Choose a writable folder.');
    }
  }

  return {
    importStory: async source => {
      const result = await request({ op: 'open', source });
      return result.ok ? { ...result, name: 'Imported story' } : result;
    },
    draftStory,
    cancelStory: () => {
      storyJob?.abort();
      storyJob = undefined;
      return { ok: true };
    },
    migrate: async project => {
      const result = await request({ op: 'migrate', project });
      return result.ok ? { ...result, name: 'Production project' } : result;
    },
    assetAvailability: async project => {
      const checked = await request({ op: 'validate', project });
      if (!checked.ok) return checked;
      return { ok: true, missing: library ? await missingAssets(project, library) : [] };
    },
    prepareShot: async (project, shot) => {
      const result = await request({ op: 'isolateShot', project, shot });
      return result.ok ? { ...result, name: 'Shot preview' } : result;
    },
    measureVoice: (project, shot) => request({ op: 'measureVoice', project, shot, library }),
    sample: () => openPath(path.join(root, 'examples', 'market.json')),
    open: async () => {
      const file = await pick('open');
      return file ? openPath(file) : cancelled;
    },
    validate: project => request({ op: 'validate', project }),
    saveAs: project => write(project, false),
    exportSrt: project => write(project, true),
  };
}

module.exports = { createDocuments };
