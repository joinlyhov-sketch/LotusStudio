const { spawn, execFile } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { constants, createReadStream, promises: fs } = require('node:fs');
const path = require('node:path');

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const presets = new Set(['draft', 'final', 'hd', 'portrait-hd', 'portrait-draft', 'portrait', 'portrait-letterbox']);
const fail = (code, message) => ({ ok: false, code, message });
const cancelled = { ok: false, code: 'cancelled' };

async function writeJson(file, value) {
  const temporary = file + '.tmp';
  await fs.writeFile(temporary, JSON.stringify(value), { encoding: 'utf8', flag: 'wx', mode: 0o600 });
  await fs.rename(temporary, file);
}

async function loadJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function saveNew(source, file) {
  const temporary = path.join(path.dirname(file), '.lotus-' + randomUUID() + '.tmp');
  let staged = false;
  try {
    await fs.copyFile(source, temporary, constants.COPYFILE_EXCL);
    staged = true;
    await fs.link(temporary, file);
    return { ok: true, name: path.basename(file) };
  } catch (error) {
    return error.code === 'EEXIST'
      ? fail('conflict', 'An export already exists there. Choose a new filename.')
      : fail('write_error', 'Could not copy the export. Check the destination and free space.');
  } finally {
    if (staged) await fs.unlink(temporary).catch(() => {});
  }
}

function createJobs({ root, library, chooseExport, validate, runtime }) {
  const directory = path.join(library, 'jobs');
  let active = '';
  const find = id => ID.test(typeof id === 'string' ? id : '') ? path.join(directory, id) : null;

  async function workerAlive(job) {
    const python = await runtime.resolve('python');
    if (!python) return false;
    return new Promise(resolve => {
      execFile(python.file, [...python.args, '-E', '-s', '-m', 'studio.processes', job], {
        cwd: root, timeout: 3000, windowsHide: true,
      }, error => resolve(!error));
    });
  }

  async function info(id) {
    const folder = find(id);
    if (!folder) return null;
    try {
      const settings = await loadJson(path.join(folder, 'settings.json'));
      const state = await loadJson(path.join(folder, 'status.json'));
      if (active !== id && ['running', 'pending'].includes(state.status) && !await workerAlive(folder)) {
        return { ...state, ...settings, id, status: 'cancelled', message: 'Render interrupted. Resume to reuse verified frames.' };
      }
      const { pid, ...visible } = state;
      return { ...visible, ...settings, id };
    } catch {
      return null;
    }
  }

  async function launch(id, folder, preset) {
    active = id;
    try {
      await fs.rm(path.join(folder, 'cancel'), { force: true });
      await fs.rm(path.join(folder, 'status.json.tmp'), { force: true });
      await writeJson(path.join(folder, 'status.json'), { status: 'pending', stage: 'preparing', completed: 0, total: 0 });
      const [python, blender, env] = await Promise.all([
        runtime.resolve('python'), runtime.resolve('blender'), runtime.mediaEnvironment(),
      ]);
      if (!python) {
        await writeJson(path.join(folder, 'status.json'), {
          status: 'failed', stage: 'preparing', completed: 0, total: 0,
          message: 'Open Settings, then Tool setup, to locate Python 3.10 or newer.',
        });
        active = '';
        return fail('missing_python', 'Open Settings, then Tool setup, to locate Python 3.10 or newer.');
      }
      const child = spawn(python.file, [...python.args, '-E', '-s', '-m', 'studio.render', folder, library,
        '--preset', preset, '--blender', blender?.file ?? 'blender'],
      { cwd: root, env, stdio: 'ignore', detached: true, windowsHide: true });
      const failed = async () => {
        try {
          await writeJson(path.join(folder, 'status.json'), {
            status: 'failed', stage: 'preparing', completed: 0, total: 0,
            message: 'Could not start the render worker. Check Python is installed.',
          });
        } finally {
          if (active === id) active = '';
        }
      };
      child.on('error', () => { void failed().catch(() => {}); });
      child.on('exit', () => { if (active === id) active = ''; });
      child.unref();
      return { ok: true, id };
    } catch {
      active = '';
      return fail('render_error', 'Could not create the render job directory.');
    }
  }

  async function listJobs() {
    const entries = await fs.readdir(directory, { withFileTypes: true }).catch(() => []);
    return (await Promise.all(entries.filter(item => item.isDirectory() && ID.test(item.name))
      .map(item => info(item.name)))).filter(Boolean).sort((a, b) => b.created - a.created);
  }

  const isRunning = job => ['running', 'pending'].includes(job.status);

  return {
    async startRender(project, preset, preview) {
      if (active) return fail('busy', 'Pause or finish the current render.');
      if (!presets.has(preset)) return fail('invalid_request', 'Choose Draft or Final.');
      const validated = await validate(project);
      if (!validated.ok) return validated;
      if ((await listJobs()).some(isRunning) || active) return fail('busy', 'Pause or finish the current render.');
      const id = randomUUID();
      const folder = find(id);
      active = id;
      try {
        await fs.mkdir(folder, { recursive: true, mode: 0o700 });
        await writeJson(path.join(folder, 'project.json'), project);
        if (preview) await writeJson(path.join(folder, 'preview.json'), preview);
        await writeJson(path.join(folder, 'settings.json'), { preset, title: project.title, created: Date.now() });
        return await launch(id, folder, preset);
      } catch {
        active = '';
        return fail('render_error', 'Could not prepare the render job.');
      }
    },
    async latestRender() {
      if (active) return { ok: true, job: await info(active) };
      const jobs = await listJobs();
      const running = jobs.find(isRunning);
      return { ok: true, job: running ?? jobs[0] ?? null };
    },
    async renderStatus(id) {
      const job = await info(id);
      return job ? { ok: true, job } : fail('missing_job', 'This render job is unavailable.');
    },
    async cancelRender(id) {
      const job = await info(id);
      if (!job || !['pending', 'running'].includes(job.status)) {
        return fail('missing_job', 'This render is no longer running.');
      }
      await fs.writeFile(path.join(find(id), 'cancel'), '', { flag: 'a', mode: 0o600 });
      return { ok: true };
    },
    async resumeRender(id) {
      if (active) return fail('busy', 'Pause or finish the current render.');
      const job = await info(id);
      if ((await listJobs()).some(isRunning) || active || !job ||
          !['cancelled', 'failed'].includes(job.status) || !presets.has(job.preset)) {
        return fail('missing_job', 'This job cannot be resumed.');
      }
      return launch(id, find(id), job.preset);
    },
    async output(id) {
      const job = await info(id);
      return job?.status === 'verified' ? path.join(find(id), 'output.mp4') : null;
    },
    async saveRender(id, format) {
      const job = await info(id);
      if (!job || job.status !== 'verified') return fail('missing_job', 'Verify a render before saving it.');
      if (format !== 'mp4' && (format !== 'wav' || !job.audio)) return fail('invalid_request', 'Choose an available render format.');
      const file = path.join(find(id), format === 'wav' ? 'audio.wav' : 'output.mp4');
      const selected = await chooseExport(format);
      if (!selected) return cancelled;
      if (path.extname(selected).toLowerCase() !== '.' + format) return fail('extension', 'Use the selected file extension.');
      return saveNew(file, selected);
    },
  };
}

async function assetIntake(root, library, source, details, runtime) {
  const [python, env] = await Promise.all([runtime.resolve('python'), runtime.mediaEnvironment()]);
  if (!python) return fail('missing_python', 'Open Settings, then Tool setup, to locate Python 3.10 or newer.');
  return new Promise(resolve => {
    const child = execFile(python.file, [...python.args, '-E', '-s', '-m', 'studio.assets_cli'],
      { cwd: root, env, timeout: 180000, maxBuffer: 1024 * 1024, windowsHide: true }, (error, stdout) => {
        if (!error) {
          try { resolve(JSON.parse(stdout)); return; } catch {}
        }
        resolve(fail('media_error', 'Could not import the asset. Check Python, FFprobe and the media format.'));
      });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify({ ...details, source, root: library }));
  });
}

async function mediaResponse(file, request, type) {
  const info = await fs.stat(file).catch(() => null);
  if (!info?.isFile()) return new Response(null, { status: 404 });
  let start = 0;
  let end = info.size - 1;
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
  const range = request.headers.get('range');
  if (range) {
    const parsed = /^bytes=(\d+)-(\d*)$/.exec(range);
    if (!parsed) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + info.size } });
    start = Number(parsed[1]);
    end = parsed[2] ? Math.min(Number(parsed[2]), end) : end;
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + info.size } });
    headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
  }
  headers['Content-Length'] = String(end - start + 1);
  const { Readable } = require('node:stream');
  return new Response(Readable.toWeb(createReadStream(file, { start, end })), { status: range ? 206 : 200, headers });
}

module.exports = { createJobs, assetIntake, mediaResponse };
